/* Programming languages: names, file names, and which ones Code Kalam can run. */
import { CODE_KALAM } from "../config.js";

const LANGS = {
  python: ["Python", "main.py", "python"], javascript: ["JavaScript", "main.js", "javascript"], html: ["HTML", "index.html", "html"], sql: ["SQL", "query.sql", "sql"],
  java: ["Java", "Main.java", "java"], kotlin: ["Kotlin", "Main.kt", "kotlin"], swift: ["Swift", "main.swift", "swift"],
  typescript: ["TypeScript", "main.ts"], css: ["CSS", "style.css"], bash: ["Terminal", "script.sh"], json: ["JSON", "data.json"], c: ["C", "main.c"], cpp: ["C++", "main.cpp"]
};
const ALSO = { py: "python", python3: "python", js: "javascript", jsx: "javascript", node: "javascript", ts: "typescript", tsx: "typescript", htm: "html", xml: "html", vue: "html", kt: "kotlin", sh: "bash", shell: "bash", zsh: "bash", console: "bash", mysql: "sql", sqlite: "sql", postgresql: "sql", "c++": "cpp" };

export function language(tag) {
  const raw = String(tag || "").trim().toLowerCase().split(/\s/)[0], id = ALSO[raw] || raw, l = LANGS[id];
  return l ? { id, name: l[0], file: l[1], kalam: l[2] || "" } : { id: "", name: raw, file: "code.txt", kalam: "" };
}

/** The address that opens this code in Code Kalam (the same #open= hand-over Niral Stack uses). */
export function kalamLink(lang, code) {
  let bin = "";
  new TextEncoder().encode(JSON.stringify({ lang, code })).forEach(b => { bin += String.fromCharCode(b); });
  return CODE_KALAM + "#open=" + btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
