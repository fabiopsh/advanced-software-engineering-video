# QUIZ_AUTHORING_SPEC.md — Quiz a risposta multipla per capitolo

Ogni capitolo può avere un file `videolezioni/lessons/<slug>/quiz.json` con domande a risposta multipla
(4 opzioni, 1 sola corretta). Il quiz è servito dalla pagina `quiz.html?id=<slug>` e non tocca il player.

Gate obbligatorio dopo ogni modifica:

```bash
npm run verify:quiz            # tutti i capitoli con quiz.json
npm run verify:quiz -- 10-kubernetes --verbose
npm run quiz:sync              # aggiorna quiz_questions nel manifest
```

---

## 1. Schema

```json
{
  "lesson_id": "10-kubernetes",
  "chapter": 10,
  "title": "Kubernetes",
  "version": 1,
  "topics": [
    { "id": "desired-state", "title": "Desired state management", "scene": 1 }
  ],
  "questions": [
    {
      "id": "q01",
      "topic": "desired-state",
      "difficulty": 2,
      "stem": "Testo della domanda (italiano).",
      "options": ["Opzione 1", "Opzione 2", "Opzione 3", "Opzione 4"],
      "answer": 2,
      "explanation": "Perché la 3 è corretta e perché il distrattore più attraente è sbagliato.",
      "scene": 1
    }
  ]
}
```

| Campo | Regola |
|---|---|
| `lesson_id` | uguale allo slug della cartella e a `lesson.json`. |
| `topics[]` | inventario completo degli argomenti del capitolo (sezioni e sottosezioni del `.tex`). `id` kebab-case univoco, `scene` 1-based (scena del `lesson.json` che lo tratta). |
| `questions[].id` | `q01`, `q02`, … univoci. |
| `topic` | deve esistere in `topics`. Ogni topic ha almeno 1 domanda. |
| `difficulty` | `1` = definizione precisa, `2` = distinzione/confronto, `3` = applicazione a uno scenario o ragionamento a più passi. |
| `options` | esattamente 4 stringhe non vuote e distinte. Nessuna lettera "A)" nel testo: la UI le aggiunge. |
| `answer` | indice 0–3 dell'opzione corretta. La UI mescola le opzioni a ogni tentativo. |
| `explanation` | 1–3 frasi. Spiega la risposta giusta e smonta il distrattore più insidioso. |
| `scene` | opzionale, 1-based. Default: `scene` del topic. Serve al link "Rivedi la scena". |

Formule: usare `\( … \)` (KaTeX inline), es. `\(\lvert 0\rangle\)`. Codice inline: backtick non supportati, scrivere
`<code>…</code>` solo se indispensabile (il testo è inserito come HTML sanificato: ammessi solo `<code>`, `<b>`, `<i>`).

---

## 2. Copertura

1. Fonte primaria: `sources/appunti/capitoli/<slug>.tex` (appunti completi). Secondaria: `videolezioni/lessons/<slug>/lesson.json` (per mappare le scene) e `sources/appunti/fonti/*.md` (slide originali).
2. Prima costruisci l'inventario `topics` da tutte le `\section` / `\subsection` / box `definizione`, `domande`.
3. Numero di domande proporzionale alla densità: argomento ricco (molte definizioni, confronti, liste) = 3–5 domande; argomento breve = 1–2. Sezioni `\aggiunta` ("contenuto aggiuntivo") = massimo 1–2 domande.
4. Totale indicativo: **28–45 domande** per capitolo.
5. I box `domande` del `.tex` (domande d'esame) devono essere tutti coperti da almeno una domanda.
6. Mix difficoltà: circa 20% livello 1, 40% livello 2, 40% livello 3.

---

## 3. Regole anti-indizio (la parte importante)

Lo studente non deve poter indovinare la risposta senza conoscere l'argomento.

### 3.1 Domanda (stem)
- Non ripetere nello stem parole distintive che compaiono **solo** nell'opzione corretta.
- Nessun indizio grammaticale: tutte e 4 le opzioni concordano con lo stem in genere, numero e articolo. Non chiudere lo stem con "un", "una", "l'", "gli".
- Preferisci scenari concreti ("Un team deve…, quale…") e confronti a domande "Che cos'è X?".
- Domande in negativo ("Quale affermazione **NON** è corretta?") al massimo il 15% e con `NON` maiuscolo.

### 3.2 Opzioni
- **Omogenee**: stessa struttura sintattica, stesso livello di dettaglio, lunghezza simile (entro ±25% l'una dall'altra). La corretta **non** deve essere sistematicamente la più lunga o la più sfumata: in almeno metà delle domande deve essere più corta o uguale a uno dei distrattori.
- **Distrattori plausibili**, costruiti con:
  - concetti reali dello stesso capitolo o del corso facilmente confondibili (es. ReplicaSet/Deployment, liveness/readiness, Continuous Delivery/Deployment, autenticazione/autorizzazione, Branch by Abstraction/Strangler Fig);
  - affermazioni quasi corrette con un solo dettaglio sbagliato (componente, ordine, numero, responsabilità scambiata);
  - misconcezioni tipiche dello studente;
  - effetti invertiti (causa/conseguenza scambiate).
- Vietati: "tutte le precedenti", "nessuna delle precedenti", "sia … sia …" come combinazione di altre opzioni, opzioni scherzose o palesemente assurde.
- Assoluti ("sempre", "mai", "solo", "esclusivamente"): se compaiono nei distrattori devono comparire con la stessa frequenza anche nelle corrette.
- Una sola risposta difendibile: nessun distrattore deve essere "anche giusto" secondo gli appunti.

### 3.3 Varietà
Alterna tipologie: scenario applicativo, confronto, causa→effetto, sequenza/ordine di passi, interpretazione di un frammento (YAML, comando git, Dockerfile, circuito), dettaglio preciso degli appunti (numeri, nomi, autori).

---

## 4. Checklist finale

- [ ] `npm run verify:quiz -- <slug>` esce con 0 errori (gli avvisi vanno letti e, se fondati, corretti).
- [ ] Ogni topic ha ≥ 1 domanda; nessun topic importante del `.tex` manca.
- [ ] Rilette 5 domande a caso coprendo la risposta: non si indovina dalla forma.
- [ ] `npm run quiz:sync` eseguito.
