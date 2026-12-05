// Chapter Quiz — multiple choice self-assessment (quiz.html?id=<lesson-id>)
// Data: lessons/<id>/quiz.json (see docs/QUIZ_AUTHORING_SPEC.md). Options are shuffled at every attempt.

import { mountThemeSwitcher, setCourseNamespace } from "./theme.js";
import { loadCourseConfig } from "./config.js";
import { renderSlideMath, registerMathMacros } from "./math.js";
import { buildLessonSceneUrl } from "./search.js";
import { setQuizNamespace, getLessonQuizStats, recordAnswer, recordAttempt } from "./quiz-store.js";

const params = new URLSearchParams(window.location.search);
const rootEl = document.documentElement;
const USE_CLEAN_URLS = rootEl.dataset.cleanUrls === "true";
const LESSON_ID = params.get("id") || "";
const QUICK_SIZE = 10;
const LETTERS = ["A", "B", "C", "D"];

const dom = {
  root: document.getElementById("quiz-root"),
  chapTag: document.getElementById("quiz-chap-tag"),
  titleBar: document.getElementById("quiz-title-bar"),
  lessonLink: document.getElementById("quiz-lesson-link"),
  backCatalog: document.getElementById("quiz-back-catalog"),
  themeSwitcher: document.getElementById("quiz-theme-switcher")
};

const state = {
  quiz: null,
  topicsById: new Map(),
  nextQuizLesson: null,
  mode: "full",
  selectedTopics: new Set(),
  run: null,
  view: "start"
};

const ICON_ARROW = `<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="M13 6l6 6-6 6"/></svg>`;
const ICON_PLAY = `<svg class="ui-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.14v13.72a1 1 0 0 0 1.52.85l11.02-6.86a1 1 0 0 0 0-1.7L9.52 4.29A1 1 0 0 0 8 5.14z"/></svg>`;
const ICON_CHECK = `<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>`;
const ICON_X = `<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>`;

function escapeHtml(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Escape everything, then re-enable only <code>, <b>, <i> (no attributes). */
function rich(s) {
  return escapeHtml(s).replace(/&lt;(\/?)(code|b|i)&gt;/g, "<$1$2>");
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function fmtDuration(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function sceneUrl(sceneNum) {
  const idx = Math.max(0, (Number(sceneNum) || 1) - 1);
  return buildLessonSceneUrl(LESSON_ID, idx, ".", USE_CLEAN_URLS);
}

function quizUrl(lessonId) {
  return `quiz.html?id=${encodeURIComponent(lessonId)}`;
}

function questionScene(q) {
  return q.scene || state.topicsById.get(q.topic)?.scene || 1;
}

function renderMath() {
  try {
    renderSlideMath(dom.root);
  } catch {}
}

function showError(title, html) {
  dom.root.innerHTML = `<section class="quiz-card quiz-empty"><span class="quiz-kicker">${escapeHtml(title)}</span><p class="quiz-lead">${html}</p><div class="quiz-actions"><a class="quiz-btn quiz-btn-primary" href="${USE_CLEAN_URLS ? "./" : "index.html"}">Torna ai capitoli</a></div></section>`;
}

// ---------------------------------------------------------------------------
// Start screen
// ---------------------------------------------------------------------------

function poolForMode(mode) {
  const all = state.quiz.questions;
  if (mode === "review") {
    const wrong = new Set(getLessonQuizStats(LESSON_ID).wrong);
    return all.filter((q) => wrong.has(q.id));
  }
  return all.filter((q) => state.selectedTopics.has(q.topic));
}

function pickQuestions(mode) {
  const pool = poolForMode(mode);
  if (mode !== "quick" || pool.length <= QUICK_SIZE) return shuffle(pool);
  // Round-robin over shuffled topics: a short session still spans as many topics as possible.
  const byTopic = new Map();
  for (const q of shuffle(pool)) {
    if (!byTopic.has(q.topic)) byTopic.set(q.topic, []);
    byTopic.get(q.topic).push(q);
  }
  const buckets = shuffle([...byTopic.values()]);
  const picked = [];
  while (picked.length < QUICK_SIZE) {
    let progressed = false;
    for (const b of buckets) {
      if (b.length && picked.length < QUICK_SIZE) {
        picked.push(b.pop());
        progressed = true;
      }
    }
    if (!progressed) break;
  }
  return shuffle(picked);
}

function renderStart() {
  state.view = "start";
  const quiz = state.quiz;
  const stats = getLessonQuizStats(LESSON_ID);
  const total = quiz.questions.length;
  const reviewCount = poolForMode("review").length;
  if (state.mode === "review" && reviewCount === 0) state.mode = "full";
  const chap = String(quiz.chapter || "").padStart(2, "0");
  const allSelected = state.selectedTopics.size === quiz.topics.length;

  const modeBtn = (id, title, sub, disabled = false) => `
    <button type="button" class="quiz-mode${state.mode === id ? " active" : ""}" role="radio" aria-checked="${state.mode === id}" data-mode="${id}" ${disabled ? "disabled" : ""}>
      <span class="quiz-mode-title">${title}</span>
      <span class="quiz-mode-sub">${sub}</span>
    </button>`;

  const filteredCount = poolForMode("full").length;
  const topicChips = quiz.topics
    .map((t) => {
      const n = quiz.questions.filter((q) => q.topic === t.id).length;
      const on = state.selectedTopics.has(t.id);
      return `<button type="button" class="quiz-topic-chip${on ? " active" : ""}" aria-pressed="${on}" data-topic="${escapeHtml(t.id)}">${escapeHtml(t.title)}<span class="quiz-topic-count">${n}</span></button>`;
    })
    .join("");

  dom.root.innerHTML = `
    <section class="quiz-card quiz-intro">
      <span class="quiz-kicker">Quiz di autoverifica · Cap. ${chap}</span>
      <h1 class="quiz-h1">${escapeHtml(quiz.title)}</h1>
      <p class="quiz-lead">Domande a risposta multipla su tutti gli argomenti del capitolo. Ogni domanda ha 4 opzioni e una sola risposta corretta; l'ordine di domande e opzioni cambia a ogni tentativo.</p>
      <div class="quiz-stats">
        <span class="stat-chip"><strong>${total}</strong> domande</span>
        <span class="stat-chip"><strong>${quiz.topics.length}</strong> argomenti</span>
        <span class="stat-chip"><strong>${stats.best === null ? "—" : `${stats.best}%`}</strong> miglior risultato</span>
        <span class="stat-chip"><strong>${stats.attempts}</strong> ${stats.attempts === 1 ? "tentativo" : "tentativi"}</span>
      </div>

      <h2 class="quiz-h3">Modalità</h2>
      <div class="quiz-modes" role="radiogroup" aria-label="Modalità del quiz">
        ${modeBtn("full", "Completo", `${filteredCount} domande · ~${Math.max(1, Math.round(filteredCount * 0.75))} min`)}
        ${modeBtn("quick", "Sessione rapida", `${Math.min(QUICK_SIZE, filteredCount)} domande da argomenti diversi`)}
        ${modeBtn("review", "Ripassa errori", reviewCount ? `${reviewCount} ${reviewCount === 1 ? "domanda sbagliata" : "domande sbagliate"}` : "Nessun errore da ripassare", reviewCount === 0)}
      </div>

      <details class="quiz-topics"${allSelected ? "" : " open"}>
        <summary>
          <span>Argomenti</span>
          <span class="quiz-topics-sum">${allSelected ? "tutti selezionati" : `${state.selectedTopics.size} di ${quiz.topics.length} selezionati`}</span>
        </summary>
        <div class="quiz-topic-tools">
          <button type="button" class="quiz-link-btn" data-topics="all">Seleziona tutti</button>
          <button type="button" class="quiz-link-btn" data-topics="none">Deseleziona tutti</button>
        </div>
        <div class="quiz-topic-chips">${topicChips}</div>
      </details>

      <div class="quiz-actions">
        <button id="quiz-start" type="button" class="quiz-btn quiz-btn-primary">${ICON_PLAY}<span>Inizia il quiz</span></button>
      </div>
      <p class="quiz-hint">Scorciatoie: <kbd>1</kbd>–<kbd>4</kbd> o <kbd>A</kbd>–<kbd>D</kbd> per scegliere, <kbd>Invio</kbd> per confermare e proseguire.</p>
    </section>
  `;

  const startBtn = document.getElementById("quiz-start");
  const usable = state.mode === "review" ? reviewCount > 0 : filteredCount > 0;
  startBtn.disabled = !usable;

  dom.root.querySelectorAll(".quiz-mode").forEach((b) =>
    b.addEventListener("click", () => {
      state.mode = b.dataset.mode;
      renderStart();
    })
  );
  dom.root.querySelectorAll(".quiz-topic-chip").forEach((b) =>
    b.addEventListener("click", () => {
      const id = b.dataset.topic;
      if (state.selectedTopics.has(id)) state.selectedTopics.delete(id);
      else state.selectedTopics.add(id);
      renderStart();
      dom.root.querySelector(".quiz-topics")?.setAttribute("open", "");
    })
  );
  dom.root.querySelectorAll("[data-topics]").forEach((b) =>
    b.addEventListener("click", () => {
      state.selectedTopics = b.dataset.topics === "all" ? new Set(quiz.topics.map((t) => t.id)) : new Set();
      renderStart();
      dom.root.querySelector(".quiz-topics")?.setAttribute("open", "");
    })
  );
  startBtn.addEventListener("click", startRun);
}

// ---------------------------------------------------------------------------
// Question flow
// ---------------------------------------------------------------------------

function startRun() {
  const questions = pickQuestions(state.mode);
  if (questions.length === 0) return;
  state.run = {
    mode: state.mode,
    items: questions.map((q) => ({ q, order: shuffle([0, 1, 2, 3]), chosen: null, correct: null })),
    index: 0,
    selected: null,
    confirmed: false,
    startedAt: Date.now()
  };
  renderQuestion();
}

function renderQuestion() {
  state.view = "run";
  const run = state.run;
  const item = run.items[run.index];
  const q = item.q;
  const total = run.items.length;
  const answered = run.items.filter((it) => it.chosen !== null);
  const okCount = answered.filter((it) => it.correct).length;
  const koCount = answered.length - okCount;
  const pct = Math.round((run.index / total) * 100);
  const level = [1, 2, 3].includes(q.difficulty) ? q.difficulty : 2;
  const levelLabel = ["", "Base", "Intermedio", "Avanzato"][level];

  const options = item.order
    .map(
      (origIdx, pos) => `
      <button type="button" class="quiz-option" role="radio" aria-checked="false" data-pos="${pos}">
        <span class="quiz-letter">${LETTERS[pos]}</span>
        <span class="quiz-opt-text">${rich(q.options[origIdx])}</span>
        <span class="quiz-opt-mark" aria-hidden="true"></span>
      </button>`
    )
    .join("");

  dom.root.innerHTML = `
    <section class="quiz-run">
      <div class="quiz-progress-head">
        <span class="quiz-counter">Domanda <strong>${run.index + 1}</strong> di ${total}</span>
        <span class="quiz-live-score" aria-label="${okCount} corrette, ${koCount} sbagliate">
          <span class="ok">${ICON_CHECK}${okCount}</span><span class="ko">${ICON_X}${koCount}</span>
        </span>
        <button id="quiz-quit" type="button" class="quiz-link-btn">Termina</button>
      </div>
      <div class="quiz-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${run.index}"><div class="quiz-progress-fill" style="width:${pct}%"></div></div>

      <article class="quiz-card quiz-question">
        <div class="quiz-q-meta">
          <span class="quiz-diff" data-level="${level}" title="Difficoltà ${levelLabel}"><i></i><i></i><i></i><span>${levelLabel}</span></span>
        </div>
        <h2 id="quiz-stem" class="quiz-stem" tabindex="-1">${rich(q.stem)}</h2>
        <div class="quiz-options" role="radiogroup" aria-labelledby="quiz-stem">${options}</div>
        <div id="quiz-feedback" class="quiz-feedback" hidden></div>
      </article>

      <div class="quiz-actions quiz-actions-run">
        <button id="quiz-primary" type="button" class="quiz-btn quiz-btn-primary" disabled>Conferma</button>
      </div>
    </section>
  `;

  dom.root.querySelectorAll(".quiz-option").forEach((b) =>
    b.addEventListener("click", () => selectOption(Number(b.dataset.pos)))
  );
  document.getElementById("quiz-primary").addEventListener("click", primaryAction);
  document.getElementById("quiz-quit").addEventListener("click", quitRun);
  renderMath();
  window.scrollTo({ top: 0, behavior: "auto" });
  document.getElementById("quiz-stem")?.focus({ preventScroll: true });
}

function selectOption(pos) {
  const run = state.run;
  if (!run || run.confirmed) return;
  run.selected = pos;
  dom.root.querySelectorAll(".quiz-option").forEach((b) => {
    const on = Number(b.dataset.pos) === pos;
    b.classList.toggle("selected", on);
    b.setAttribute("aria-checked", String(on));
  });
  const primary = document.getElementById("quiz-primary");
  if (primary) primary.disabled = false;
}

function confirmAnswer() {
  const run = state.run;
  if (!run || run.confirmed || run.selected === null) return;
  const item = run.items[run.index];
  const q = item.q;
  const correctPos = item.order.indexOf(q.answer);
  item.chosen = item.order[run.selected];
  item.correct = item.chosen === q.answer;
  run.confirmed = true;
  recordAnswer(LESSON_ID, q.id, item.correct);

  dom.root.querySelectorAll(".quiz-option").forEach((b) => {
    const pos = Number(b.dataset.pos);
    b.disabled = true;
    b.classList.toggle("correct", pos === correctPos);
    b.classList.toggle("wrong", pos === run.selected && !item.correct);
    b.classList.toggle("dimmed", pos !== correctPos && pos !== run.selected);
    const mark = b.querySelector(".quiz-opt-mark");
    if (mark) mark.innerHTML = pos === correctPos ? ICON_CHECK : pos === run.selected ? ICON_X : "";
  });

  const topic = state.topicsById.get(q.topic);
  const fb = document.getElementById("quiz-feedback");
  fb.className = `quiz-feedback ${item.correct ? "ok" : "ko"}`;
  fb.innerHTML = `
    <div class="quiz-verdict">${item.correct ? `${ICON_CHECK}<span>Corretto</span>` : `${ICON_X}<span>Sbagliato — la risposta corretta è la <strong>${LETTERS[correctPos]}</strong></span>`}</div>
    <p class="quiz-expl">${rich(q.explanation)}</p>
    <div class="quiz-fb-foot">
      ${topic ? `<span class="quiz-topic-tag">${escapeHtml(topic.title)}</span>` : ""}
      <a class="quiz-review-link" href="${escapeHtml(sceneUrl(questionScene(q)))}" target="_blank" rel="noopener">Rivedi la scena ${questionScene(q)} ${ICON_ARROW}</a>
    </div>
  `;
  fb.hidden = false;

  const last = run.index === run.items.length - 1;
  const primary = document.getElementById("quiz-primary");
  primary.innerHTML = last ? `<span>Vedi il risultato</span>${ICON_ARROW}` : `<span>Prossima domanda</span>${ICON_ARROW}`;
  primary.disabled = false;
  primary.focus({ preventScroll: true });
  renderMath();

  const okCount = run.items.filter((it) => it.correct === true).length;
  const koCount = run.items.filter((it) => it.correct === false).length;
  const live = dom.root.querySelector(".quiz-live-score");
  if (live) {
    live.innerHTML = `<span class="ok">${ICON_CHECK}${okCount}</span><span class="ko">${ICON_X}${koCount}</span>`;
    live.setAttribute("aria-label", `${okCount} corrette, ${koCount} sbagliate`);
  }
  if (window.matchMedia("(max-width: 680px)").matches) {
    fb.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
}

function nextQuestion() {
  const run = state.run;
  if (!run || !run.confirmed) return;
  if (run.index >= run.items.length - 1) {
    finishRun();
    return;
  }
  run.index += 1;
  run.selected = null;
  run.confirmed = false;
  renderQuestion();
}

function primaryAction() {
  const run = state.run;
  if (!run) return;
  if (run.confirmed) nextQuestion();
  else confirmAnswer();
}

function quitRun() {
  const run = state.run;
  if (!run) return;
  const answered = run.items.filter((it) => it.chosen !== null).length;
  if (answered === 0) {
    state.run = null;
    renderStart();
    return;
  }
  if (!window.confirm(`Terminare il quiz? Il risultato sarà calcolato sulle ${answered} domande a cui hai risposto.`)) return;
  finishRun();
}

// ---------------------------------------------------------------------------
// Results
// ---------------------------------------------------------------------------

function verdictFor(pct) {
  if (pct >= 90) return "Padronanza eccellente";
  if (pct >= 75) return "Ottimo lavoro";
  if (pct >= 60) return "Buona base, rinforza i punti deboli";
  if (pct >= 40) return "Serve un ripasso mirato";
  return "Da ripassare con calma";
}

function finishRun() {
  state.view = "result";
  const run = state.run;
  const answered = run.items.filter((it) => it.chosen !== null);
  const okCount = answered.filter((it) => it.correct).length;
  const pct = answered.length ? Math.round((okCount / answered.length) * 100) : 0;
  const completed = answered.length === run.items.length;
  const minForBest = Math.min(QUICK_SIZE, state.quiz.questions.length);
  const entry = recordAttempt(LESSON_ID, pct, completed ? answered.length : 0, minForBest);
  const elapsed = fmtDuration(Date.now() - run.startedAt);

  // Per-topic breakdown, weakest first
  const perTopic = new Map();
  for (const it of answered) {
    const t = perTopic.get(it.q.topic) || { ok: 0, n: 0 };
    t.n += 1;
    if (it.correct) t.ok += 1;
    perTopic.set(it.q.topic, t);
  }
  const topicRows = [...perTopic.entries()]
    .map(([id, v]) => ({ id, ...v, pct: Math.round((v.ok / v.n) * 100), topic: state.topicsById.get(id) }))
    .sort((a, b) => a.pct - b.pct || b.n - a.n)
    .map(
      (r) => `
      <li class="quiz-topic-row${r.pct < 60 ? " weak" : ""}">
        <span class="quiz-topic-name">${escapeHtml(r.topic?.title || r.id)}</span>
        <span class="quiz-topic-bar"><span style="width:${r.pct}%"></span></span>
        <span class="quiz-topic-score">${r.ok}/${r.n}</span>
        <a class="quiz-review-link" href="${escapeHtml(sceneUrl(r.topic?.scene || 1))}" target="_blank" rel="noopener" title="Rivedi la scena ${r.topic?.scene || 1}">Rivedi ${ICON_ARROW}</a>
      </li>`
    )
    .join("");

  const wrongItems = answered.filter((it) => !it.correct);
  const wrongList = wrongItems
    .map((it) => {
      const q = it.q;
      return `
      <details class="quiz-wrong">
        <summary>${rich(q.stem)}</summary>
        <div class="quiz-wrong-body">
          <p class="quiz-wrong-line ko">${ICON_X}<span><strong>Tua risposta:</strong> ${rich(q.options[it.chosen])}</span></p>
          <p class="quiz-wrong-line ok">${ICON_CHECK}<span><strong>Corretta:</strong> ${rich(q.options[q.answer])}</span></p>
          <p class="quiz-expl">${rich(q.explanation)}</p>
          <a class="quiz-review-link" href="${escapeHtml(sceneUrl(questionScene(q)))}" target="_blank" rel="noopener">Rivedi la scena ${questionScene(q)} ${ICON_ARROW}</a>
        </div>
      </details>`;
    })
    .join("");

  const reviewCount = getLessonQuizStats(LESSON_ID).wrong.length;
  const next = state.nextQuizLesson;

  dom.root.innerHTML = `
    <section class="quiz-card quiz-result">
      <div class="quiz-result-top">
        <div class="quiz-ring${pct >= 60 ? " pass" : ""}" style="--pct:${pct}" role="img" aria-label="Punteggio ${pct}%"><span>${pct}%</span></div>
        <div class="quiz-result-text">
          <span class="quiz-kicker">Risultato${completed ? "" : " parziale"}</span>
          <h1 class="quiz-h1">${verdictFor(pct)}</h1>
          <p class="quiz-lead"><strong>${okCount}</strong> risposte corrette su <strong>${answered.length}</strong> · tempo ${elapsed}${typeof entry.best === "number" ? ` · miglior risultato ${entry.best}%` : ""}</p>
        </div>
      </div>

      ${topicRows ? `<h2 class="quiz-h3">Per argomento</h2><ul class="quiz-topic-rows">${topicRows}</ul>` : ""}

      ${wrongItems.length ? `<h2 class="quiz-h3">Risposte sbagliate (${wrongItems.length})</h2><div class="quiz-wrong-list">${wrongList}</div>` : `<p class="quiz-perfect">${ICON_CHECK}<span>Nessun errore in questo tentativo.</span></p>`}

      <div class="quiz-actions quiz-actions-result">
        ${reviewCount ? `<button id="quiz-again-review" type="button" class="quiz-btn quiz-btn-primary">Ripassa errori (${reviewCount})</button>` : ""}
        <button id="quiz-again" type="button" class="quiz-btn ${reviewCount ? "quiz-btn-ghost" : "quiz-btn-primary"}">Nuovo tentativo</button>
        ${next ? `<a class="quiz-btn quiz-btn-ghost" href="${escapeHtml(quizUrl(next.id))}"><span>Quiz Cap. ${String(next.chapter).padStart(2, "0")}</span>${ICON_ARROW}</a>` : ""}
      </div>
    </section>
  `;

  document.getElementById("quiz-again")?.addEventListener("click", () => {
    state.run = null;
    if (state.mode === "review") state.mode = "full";
    renderStart();
  });
  document.getElementById("quiz-again-review")?.addEventListener("click", () => {
    state.mode = "review";
    startRun();
  });
  renderMath();
  window.scrollTo({ top: 0, behavior: "auto" });
}

// ---------------------------------------------------------------------------
// Keyboard
// ---------------------------------------------------------------------------

document.addEventListener("keydown", (e) => {
  if (state.view !== "run" || !state.run) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const tag = e.target?.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
  const k = e.key.toLowerCase();
  const map = { 1: 0, 2: 1, 3: 2, 4: 3, a: 0, b: 1, c: 2, d: 3 };
  if (k in map && !state.run.confirmed) {
    e.preventDefault();
    selectOption(map[k]);
  } else if (e.key === "Enter") {
    if (e.target?.closest?.("a, summary")) return;
    e.preventDefault();
    primaryAction();
  }
});

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------

async function initQuiz() {
  const cfg = await loadCourseConfig(".");
  setCourseNamespace(cfg.slug);
  setQuizNamespace(cfg.slug);
  registerMathMacros(cfg.math_macros);
  mountThemeSwitcher(dom.themeSwitcher, cfg.default_theme);
  if (dom.backCatalog && USE_CLEAN_URLS) dom.backCatalog.href = "./";

  if (!LESSON_ID) {
    showError("Quiz non specificato", "Apri un quiz dalla sezione <strong>Quiz</strong> del catalogo.");
    return;
  }
  dom.lessonLink.href = sceneUrl(1);

  try {
    const res = await fetch(`lessons/${encodeURIComponent(LESSON_ID)}/quiz.json`, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    state.quiz = await res.json();
  } catch {
    showError("Quiz non disponibile", `Il capitolo <code>${escapeHtml(LESSON_ID)}</code> non ha ancora un quiz.`);
    return;
  }

  const quiz = state.quiz;
  quiz.topics = Array.isArray(quiz.topics) ? quiz.topics : [];
  quiz.questions = (Array.isArray(quiz.questions) ? quiz.questions : []).filter(
    (q) => Array.isArray(q.options) && q.options.length === 4 && Number.isInteger(q.answer)
  );
  state.topicsById = new Map(quiz.topics.map((t) => [t.id, t]));
  state.selectedTopics = new Set(quiz.topics.map((t) => t.id));

  const chap = String(quiz.chapter || "").padStart(2, "0");
  document.title = `Quiz · Cap. ${chap} · ${quiz.title} — ${cfg.title}`;
  dom.chapTag.textContent = `Quiz · Cap. ${chap}`;
  dom.titleBar.textContent = quiz.title;

  try {
    const mRes = await fetch("lessons/manifest.json", { cache: "no-store" });
    if (mRes.ok) {
      const manifest = await mRes.json();
      const withQuiz = (manifest.lessons || []).filter((l) => l.status === "ready" && l.quiz_questions > 0);
      const idx = withQuiz.findIndex((l) => l.id === LESSON_ID);
      if (idx >= 0 && idx + 1 < withQuiz.length) state.nextQuizLesson = withQuiz[idx + 1];
    }
  } catch {}

  renderStart();

  window.__QUIZ__ = {
    getState: () => ({ view: state.view, mode: state.mode, index: state.run?.index ?? null, total: state.run?.items.length ?? null })
  };
}

initQuiz();
