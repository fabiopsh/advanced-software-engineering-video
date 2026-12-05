// Quiz progress store (localStorage): best/last score, attempts and the set of questions to review.
// Namespaced by course slug like theme.js, so different courses on the same origin never collide.

let ns = "lectio";

export function setQuizNamespace(slug) {
  if (slug && typeof slug === "string") {
    ns = slug.replace(/[^a-z0-9_-]+/gi, "_").toLowerCase();
  }
}

function key() {
  return `${ns}_quiz_v1`;
}

export function loadQuizStore() {
  try {
    const raw = localStorage.getItem(key());
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && parsed.lessons) return parsed;
    }
  } catch {}
  return { lessons: {} };
}

function saveStore(store) {
  try {
    localStorage.setItem(key(), JSON.stringify(store));
  } catch {}
}

export function getLessonQuizStats(lessonId) {
  const entry = loadQuizStore().lessons[lessonId];
  return {
    attempts: entry?.attempts || 0,
    best: typeof entry?.best === "number" ? entry.best : null,
    last: typeof entry?.last === "number" ? entry.last : null,
    wrong: Array.isArray(entry?.wrong) ? entry.wrong : []
  };
}

/** Record one answered question: wrong answers enter the review set, right answers leave it. */
export function recordAnswer(lessonId, questionId, isCorrect) {
  const store = loadQuizStore();
  const entry = store.lessons[lessonId] || { attempts: 0, best: null, last: null, wrong: [] };
  const wrong = new Set(entry.wrong || []);
  if (isCorrect) wrong.delete(questionId);
  else wrong.add(questionId);
  entry.wrong = [...wrong];
  entry.updated = Date.now();
  store.lessons[lessonId] = entry;
  saveStore(store);
}

/** Record a finished attempt. Only attempts with at least `minForBest` answers can set the best score. */
export function recordAttempt(lessonId, pct, answered, minForBest = 10) {
  const store = loadQuizStore();
  const entry = store.lessons[lessonId] || { attempts: 0, best: null, last: null, wrong: [] };
  entry.attempts = (entry.attempts || 0) + 1;
  entry.last = pct;
  if (answered >= minForBest && (typeof entry.best !== "number" || pct > entry.best)) entry.best = pct;
  entry.updated = Date.now();
  store.lessons[lessonId] = entry;
  saveStore(store);
  return entry;
}
