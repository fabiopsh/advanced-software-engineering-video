// Quiz quality gate: schema, coverage and anti-giveaway heuristics for lessons/<slug>/quiz.json
// Usage:
//   node videolezioni/scripts/verify_quiz.mjs [lesson-id] [--verbose] [--sync-manifest]
// Exit code 1 on any hard error. Warnings are printed but do not fail the gate.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const LESSONS = path.join(ROOT, "lessons");
const MANIFEST = path.join(LESSONS, "manifest.json");

const args = process.argv.slice(2);
const filter = args.find((a) => !a.startsWith("--")) || null;
const verbose = args.includes("--verbose");
const syncManifest = args.includes("--sync-manifest");
const skipManifest = args.includes("--no-manifest");

const FORBIDDEN = [
  /tutte le (precedenti|risposte|opzioni)/i,
  /nessuna delle (precedenti|risposte|opzioni)/i,
  /all of the above/i,
  /none of the above/i,
  /^(a|b|c|d)[).:]\s/i
];
const ABSOLUTES = /\b(sempre|mai|solo|soltanto|esclusivamente|unicamente|nessun[oa]?|qualsiasi|ogni)\b/i;
const STOPWORDS = new Set(
  "della delle dello degli dell nella nelle nello negli quale quali quando perché perche come dove sono viene vengono essere hanno anche questo questa questi queste quello quella quelli quelle tutti tutte tutto ogni loro però mentre dopo prima senza verso circa sulla sulle sullo sugli alla alle allo agli dalla dalle dallo dagli invece ciascun ciascuna altro altra altri altre stesso stessa stessi stesse proprio propria cosa fatto modo parte caso molto meno tanto tale tali deve devono puoi possono ancora sempre affermazione corretta corretto seguenti seguente risposta".split(" ")
);

function norm(s) {
  return String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\\\(|\\\)/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function contentWords(s) {
  return new Set(norm(s).split(" ").filter((w) => w.length >= 5 && !STOPWORDS.has(w)));
}

function textLen(s) {
  return norm(s).length;
}

function readJson(p) {
  return JSON.parse(fs.readFileSync(p, "utf8").replace(/^\uFEFF/, ""));
}

const manifest = readJson(MANIFEST);
const lessonsById = new Map(manifest.lessons.map((l) => [l.id, l]));

let candidates = fs
  .readdirSync(LESSONS, { withFileTypes: true })
  .filter((d) => d.isDirectory() && fs.existsSync(path.join(LESSONS, d.name, "quiz.json")))
  .map((d) => d.name)
  .sort();
if (filter) candidates = candidates.filter((id) => id === filter);

if (candidates.length === 0) {
  console.log(filter ? `Nessun quiz.json per "${filter}".` : "Nessun quiz.json trovato.");
  process.exit(filter ? 1 : 0);
}

let totalErrors = 0;
let totalWarnings = 0;
let manifestDirty = false;

for (const id of candidates) {
  const errors = [];
  const warnings = [];
  const quizPath = path.join(LESSONS, id, "quiz.json");
  let quiz;
  try {
    quiz = readJson(quizPath);
  } catch (err) {
    console.log(`✗ ${id}: JSON non valido (${err.message})`);
    totalErrors++;
    continue;
  }

  let scenesCount = 0;
  try {
    scenesCount = readJson(path.join(LESSONS, id, "lesson.json")).scenes.length;
  } catch {
    warnings.push("lesson.json assente: controllo scene saltato");
  }

  if (quiz.lesson_id !== id) errors.push(`lesson_id "${quiz.lesson_id}" diverso dalla cartella "${id}"`);
  const topics = Array.isArray(quiz.topics) ? quiz.topics : [];
  const questions = Array.isArray(quiz.questions) ? quiz.questions : [];
  if (topics.length === 0) errors.push("topics vuoto");
  if (questions.length === 0) errors.push("questions vuoto");

  const topicIds = new Set();
  for (const t of topics) {
    if (!t.id || !t.title) errors.push(`topic senza id/title: ${JSON.stringify(t)}`);
    if (topicIds.has(t.id)) errors.push(`topic duplicato: ${t.id}`);
    topicIds.add(t.id);
    if (scenesCount && (!Number.isInteger(t.scene) || t.scene < 1 || t.scene > scenesCount)) {
      errors.push(`topic ${t.id}: scene ${t.scene} fuori da 1..${scenesCount}`);
    }
  }

  const perTopic = new Map([...topicIds].map((t) => [t, 0]));
  const qIds = new Set();
  const stems = new Set();
  let longestCorrect = 0;
  let sumCorrectLen = 0;
  let sumDistractorLen = 0;
  let absCorrect = 0;
  let absDistractor = 0;
  let negatives = 0;
  const diff = { 1: 0, 2: 0, 3: 0 };

  questions.forEach((q, i) => {
    const tag = q.id || `#${i + 1}`;
    if (!q.id) errors.push(`${tag}: id mancante`);
    if (qIds.has(q.id)) errors.push(`${tag}: id duplicato`);
    qIds.add(q.id);

    if (!topicIds.has(q.topic)) errors.push(`${tag}: topic "${q.topic}" inesistente`);
    else perTopic.set(q.topic, perTopic.get(q.topic) + 1);

    if (![1, 2, 3].includes(q.difficulty)) errors.push(`${tag}: difficulty deve essere 1, 2 o 3`);
    else diff[q.difficulty]++;

    if (typeof q.stem !== "string" || textLen(q.stem) < 25) errors.push(`${tag}: stem mancante o troppo corto`);
    const stemKey = norm(q.stem);
    if (stems.has(stemKey)) errors.push(`${tag}: stem duplicato`);
    stems.add(stemKey);
    if (/\bNON\b/.test(q.stem || "")) negatives++;

    if (typeof q.explanation !== "string" || textLen(q.explanation) < 30) {
      errors.push(`${tag}: explanation mancante o troppo corta`);
    }
    if (q.scene !== undefined && scenesCount && (!Number.isInteger(q.scene) || q.scene < 1 || q.scene > scenesCount)) {
      errors.push(`${tag}: scene ${q.scene} fuori da 1..${scenesCount}`);
    }

    const opts = q.options;
    if (!Array.isArray(opts) || opts.length !== 4 || opts.some((o) => typeof o !== "string" || !o.trim())) {
      errors.push(`${tag}: servono esattamente 4 opzioni non vuote`);
      return;
    }
    if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3) {
      errors.push(`${tag}: answer deve essere un intero 0..3`);
      return;
    }
    const normed = opts.map(norm);
    if (new Set(normed).size !== 4) errors.push(`${tag}: opzioni duplicate`);
    for (const o of opts) {
      if (FORBIDDEN.some((re) => re.test(o.trim()))) errors.push(`${tag}: opzione vietata "${o}"`);
    }

    const lens = opts.map(textLen);
    const correctLen = lens[q.answer];
    const distractorLens = lens.filter((_, k) => k !== q.answer);
    const meanD = distractorLens.reduce((a, b) => a + b, 0) / 3;
    const maxD = Math.max(...distractorLens);
    sumCorrectLen += correctLen;
    sumDistractorLen += meanD;
    if (correctLen > maxD) longestCorrect++;
    if (meanD > 0 && correctLen > meanD * 1.5 && correctLen - meanD > 25) {
      warnings.push(`${tag}: corretta molto più lunga dei distrattori (${correctLen} vs media ${Math.round(meanD)})`);
    }
    const minAll = Math.min(...lens);
    const maxAll = Math.max(...lens);
    if (minAll > 0 && maxAll / minAll > 2.6 && maxAll - minAll > 40) {
      warnings.push(`${tag}: lunghezze opzioni molto disomogenee (${minAll}..${maxAll})`);
    }

    if (ABSOLUTES.test(opts[q.answer])) absCorrect++;
    absDistractor += opts.filter((o, k) => k !== q.answer && ABSOLUTES.test(o)).length;

    // Stem echo: distinctive stem words present only in the correct option
    const stemW = contentWords(q.stem);
    const correctW = contentWords(opts[q.answer]);
    const distractorW = new Set(opts.filter((_, k) => k !== q.answer).flatMap((o) => [...contentWords(o)]));
    const echoes = [...correctW].filter((w) => stemW.has(w) && !distractorW.has(w));
    if (echoes.length >= 2) {
      warnings.push(`${tag}: lo stem richiama parole presenti solo nella corretta (${echoes.join(", ")})`);
    }
  });

  for (const [t, n] of perTopic) {
    if (n === 0) errors.push(`topic "${t}" senza domande`);
  }

  const n = questions.length;
  if (n > 0) {
    const longestPct = longestCorrect / n;
    const lenRatio = sumDistractorLen > 0 ? sumCorrectLen / sumDistractorLen : 1;
    if (longestPct > 0.4) {
      errors.push(`la corretta è l'opzione più lunga nel ${Math.round(longestPct * 100)}% delle domande (max 40%)`);
    }
    if (lenRatio > 1.2) {
      errors.push(`lunghezza media corretta / distrattori = ${lenRatio.toFixed(2)} (max 1.20)`);
    }
    const absRateC = absCorrect / n;
    const absRateD = absDistractor / (3 * n);
    if (absRateD > 0.12 && absRateD > absRateC * 2) {
      warnings.push(`assoluti (sempre/mai/solo…) concentrati nei distrattori: ${Math.round(absRateD * 100)}% vs ${Math.round(absRateC * 100)}% nelle corrette`);
    }
    if (negatives / n > 0.2) warnings.push(`domande in negativo (NON) = ${Math.round((negatives / n) * 100)}% (consigliato ≤ 15%)`);
    if (n < 20) warnings.push(`solo ${n} domande (consigliate 28–45)`);
    const answerDist = [0, 0, 0, 0];
    questions.forEach((q) => Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4 && answerDist[q.answer]++);

    if (verbose) {
      console.log(
        `  ${id}: ${n} domande, ${topics.length} topic | diff 1/2/3 = ${diff[1]}/${diff[2]}/${diff[3]} | ` +
          `corretta più lunga ${Math.round(longestPct * 100)}% | rapporto lunghezze ${lenRatio.toFixed(2)} | ` +
          `posizioni ${answerDist.join("/")}`
      );
      console.log(`    domande per topic: ${[...perTopic].map(([t, c]) => `${t}=${c}`).join(", ")}`);
    }
  }

  const lessonEntry = lessonsById.get(id);
  if (skipManifest) {
    // Parallel authoring mode: manifest sync is done once at the end.
  } else if (!lessonEntry) {
    warnings.push("capitolo assente dal manifest");
  } else if (lessonEntry.quiz_questions !== n) {
    if (syncManifest) {
      lessonEntry.quiz_questions = n;
      manifestDirty = true;
    } else {
      errors.push(`manifest.quiz_questions = ${lessonEntry.quiz_questions ?? "assente"}, atteso ${n} (esegui npm run quiz:sync)`);
    }
  }

  totalErrors += errors.length;
  totalWarnings += warnings.length;
  const status = errors.length ? "✗" : "✓";
  console.log(`${status} ${id}: ${n} domande, ${errors.length} errori, ${warnings.length} avvisi`);
  for (const e of errors) console.log(`    ERRORE  ${e}`);
  if (verbose || errors.length) for (const w of warnings) console.log(`    avviso  ${w}`);
}

if (manifestDirty) {
  const eol = fs.readFileSync(MANIFEST, "utf8").includes("\r\n") ? "\r\n" : "\n";
  fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2).replace(/\n/g, eol) + eol, "utf8");
  console.log("manifest.json aggiornato (quiz_questions).");
}

console.log(`\nQuiz gate: ${totalErrors} errori, ${totalWarnings} avvisi.`);
process.exit(totalErrors > 0 ? 1 : 0);
