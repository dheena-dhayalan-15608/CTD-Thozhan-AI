"use strict";
/* Finds the CTD lesson notes that fit a question. Plain keyword search (BM25) over a file that ships with
   the function: no vector database, no extra calls, and about a millisecond per question. That is enough
   for a course of this size; swap search() for embeddings if the lessons grow into the thousands. */

const STOP = new Set(("a an and are as at be but by can do does did for from get give had has have how i if in into is it its just like make me mean means my need no not of on or our please should show so some tell than that the their them then there these they this to too use used using want was we were what when where which while who why will with work works would write you your about between difference explain example help know learn new one two thing things understand code program programming computer language en enna epdi " +
  "என்ன எப்படி ஏன் ஒரு இது அது என்றால் என்பது எனக்கு பற்றி மற்றும் சொல்லு விளக்கு").split(" "));

/* Letters, marks (Tamil vowel signs) and digits; keeps names such as print_name and .py whole enough. */
const WORD = /[\p{L}\p{M}\p{N}_]+/gu;
function stem(w) {
  if (!/^[a-z]+$/.test(w) || w.length < 4) return w;
  return w.replace(/ies$/, "y").replace(/([^s])s$/, "$1").replace(/ing$/, m => (w.length > 6 ? "" : m)).replace(/ed$/, m => (w.length > 5 ? "" : m)).replace(/e$/, "");
}
function terms(text) {
  return (String(text).toLowerCase().normalize("NFC").match(WORD) || []).filter(w => !STOP.has(w) && (w.length > 1 || /\p{L}\p{M}/u.test(w))).map(stem);
}

function createSearch(data) {
  const docs = [];
  for (const l of data.lessons) for (const c of l.chunks) {
    const title = new Set(terms(l.title + " " + (l.titleTa || "") + " " + (c.words || "")));
    const list = terms(c.text), tf = new Map();
    for (const t of list) tf.set(t, (tf.get(t) || 0) + 1);
    for (const t of title) tf.set(t, (tf.get(t) || 0) + 3);
    docs.push({ lesson: l, text: c.text, tf, title, len: list.length + 1 });
  }
  const df = new Map();
  for (const d of docs) for (const t of d.tf.keys()) df.set(t, (df.get(t) || 0) + 1);
  const avg = docs.reduce((a, d) => a + d.len, 0) / (docs.length || 1);

  /** The best notes for a question, one per lesson, or none when nothing fits well. */
  return function search(question, { max = 2, min = 5 } = {}) {
    const q = [...new Set(terms(question))];
    if (!q.length) return [];
    const scored = [];
    for (const d of docs) {
      let s = 0, known = 0;
      for (const t of q) {
        const f = d.tf.get(t);
        if (!f) continue;
        const idf = Math.log(1 + (docs.length - df.get(t) + 0.5) / (df.get(t) + 0.5));
        s += idf * (f * 2.2) / (f + 1.2 * (0.25 + 0.75 * d.len / avg));
        known++;
      }
      /* a question mostly about something else should not pull in a lesson over one shared word */
      s *= Math.sqrt(known / Math.min(q.length, 6));
      /* "What are variables?" has one common word, but it is exactly what a lesson is called */
      if (s >= min || (known === q.length && q.every(t => d.title.has(t)))) scored.push({ s, d });
    }
    scored.sort((a, b) => b.s - a.s);
    const out = [];
    for (const { s, d } of scored) {
      if (out.some(h => h.id === d.lesson.id) || s < scored[0].s * 0.55) continue;
      out.push({ id: d.lesson.id, title: d.lesson.title, titleTa: d.lesson.titleTa || "", courseName: d.lesson.courseName, href: d.lesson.href, text: d.text, score: s });
      if (out.length === max) break;
    }
    return out;
  };
}

module.exports = { createSearch, terms };
