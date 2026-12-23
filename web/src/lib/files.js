/* Reads the text out of a learner's file, in the browser: the file itself is never sent anywhere. Long files are cut
   into parts that fit with one question, and the learner chooses the part. The PDF and Word readers are loaded only
   when they are needed. */
const MAX_BYTES = 20 * 1024 * 1024, MAX_PAGES = 300;
export const ACCEPT = ".pdf,.docx,.txt,.md,.csv,.tsv,.json,.xml,.html,.css,.js,.mjs,.ts,.jsx,.tsx,.vue,.py,.java,.c,.h,.cpp,.cs,.go,.rs,.rb,.php,.kt,.swift,.sql,.sh,.yml,.yaml,.toml,.ini,.log,text/*";

export class FileError extends Error { constructor(code) { super(code); this.code = code; } }

/** The same measure as size() in functions/amen/lib/validate.js: a Tamil letter costs the model about five English ones. */
export const size = text => { let n = 0; for (let i = 0; i < text.length; i++) n += text.charCodeAt(i) > 127 ? 5 : 1; return n; };

/* Many PDFs keep Tamil in the order it is drawn: the signs \u0bc6 \u0bc7 \u0bc8 come before their letter, not after it. No
   correct text has one of them at the start of a word, so a page where that happens often is put back in order. PDFs made by
   Chrome also give no letter for some shapes of the sign \u0bbf, which then arrive as an empty character after a letter. */
const LETTER = "(?:\u0b95\u0bcd\u0bb7|[\u0b95-\u0bb9])";
export function tamilInOrder(text) {
  text = text.replace(/([\u0b95-\u0bb9])\0/g, "$1\u0bbf").replace(/\0/g, "").replace(/[\ufb00-\ufb06]/g, c => c.normalize("NFKC"));
  const all = (text.match(/[\u0bc6-\u0bc8]/g) || []).length, early = (text.match(/(^|[^\u0b95-\u0bb9])[\u0bc6-\u0bc8]/g) || []).length;
  if (!early || early < all / 5) return text;
  return text.replace(new RegExp(`([\u0bc6-\u0bc8])(${LETTER})`, "g"), "$2$1").normalize("NFC");
}

async function pdfPages(bytes) {
  const [pdfjs, { default: PdfWorker }] = await Promise.all([import("pdfjs-dist/legacy/build/pdf.min.mjs"), import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?worker")]);
  const worker = new PdfWorker(), port = new pdfjs.PDFWorker({ port: worker });
  try {
    const doc = await pdfjs.getDocument({ data: bytes, worker: port, isEvalSupported: false, disableFontFace: true, verbosity: 0 }).promise;
    const pages = [];
    for (let i = 1; i <= Math.min(doc.numPages, MAX_PAGES); i++) {
      const { items } = await (await doc.getPage(i)).getTextContent({ disableNormalization: true });
      pages.push(tamilInOrder(items.map(it => (it.str || "") + (it.hasEOL ? "\n" : "")).join("")).trim());
    }
    return pages;
  } catch (e) { throw new FileError(e?.name === "PasswordException" ? "locked" : "unreadable"); }
  finally { port.destroy(); worker.terminate(); }
}

async function wordText(bytes) {
  const { unzipSync, strFromU8 } = await import("fflate");
  let xml;
  try { xml = unzipSync(bytes, { filter: f => f.name === "word/document.xml" && f.originalSize < 30e6 })["word/document.xml"]; } catch { /* not a zip */ }
  if (!xml) throw new FileError("unreadable");
  const doc = new DOMParser().parseFromString(strFromU8(xml), "application/xml");
  return [...doc.getElementsByTagNameNS("*", "p")].map(p => [...p.getElementsByTagNameNS("*", "*")].map(n => ({ t: n.textContent, tab: "\t", br: "\n" })[n.localName] ?? "").join("")).join("\n");
}

function plainText(bytes) {
  const utf16 = bytes[0] === 0xff && bytes[1] === 0xfe ? "utf-16le" : bytes[0] === 0xfe && bytes[1] === 0xff ? "utf-16be" : "";
  if (!utf16 && bytes.subarray(0, 8000).includes(0)) throw new FileError("type");
  try { return new TextDecoder(utf16 || "utf-8", { fatal: true }).decode(bytes); } catch { return new TextDecoder("windows-1252").decode(bytes); }
}

/** Cuts one long text at line ends where it can, and inside a line where it must. The page uses no look-behind patterns:
    one of them would stop all of it on iPhones older than iOS 16.4. */
function pieces(text, room) {
  const out = [];
  let now = "", used = 0;
  const close = () => { if (now.trim()) out.push(now.trim()); now = ""; used = 0; };
  for (const line of text.match(/[^\n]*\n|[^\n]+/g) || []) {
    const n = size(line);
    if (used + n > room) close();
    if (n <= room) { now += line; used += n; continue; }
    for (const word of line.match(/\S{1,200}\s?|\s/g)) { const w = size(word); if (used + w > room) close(); now += word; used += w; }
  }
  close();
  return out;
}

/** pages: the texts of a PDF's pages, or one text. Gives [{ part: "pages 1-3 of 12", text }]. */
export function toParts(pages, room) {
  const chunks = [];
  pages.forEach((text, i) => {
    for (const piece of pieces(text, room)) {
      const last = chunks[chunks.length - 1], n = size(piece);
      if (last && last.to < i + 1 && last.n + n + 2 <= room) { last.text += "\n\n" + piece; last.n += n + 2; last.to = i + 1; } else chunks.push({ from: i + 1, to: i + 1, n, text: piece });
    }
  });
  if (chunks.length < 2) return chunks.map(c => ({ part: "", text: c.text }));
  if (pages.length < 2) return chunks.map((c, i) => ({ part: `part ${i + 1} of ${chunks.length}`, text: c.text }));
  return chunks.map((c, i) => {
    const same = chunks.filter(x => x.from === c.from && x.to === c.to), which = same.length > 1 ? `, piece ${same.indexOf(c) + 1}` : "";
    return { part: (c.from === c.to ? `page ${c.from} of ${pages.length}` : `pages ${c.from}-${c.to} of ${pages.length}`) + which, text: c.text };
  });
}

/** Gives { name, parts }, or throws FileError: big, type, picture, locked, unreadable, scanned, empty, broken. */
export async function readFile(file, room) {
  if (file.size > MAX_BYTES) throw new FileError("big");
  const name = file.name || "file.txt", ext = /\.([^.]+)$/.exec(name)?.[1].toLowerCase();
  if (/^image\//.test(file.type)) throw new FileError("picture");
  if (/^(doc|ppt|pptx|xls|xlsx|odt|zip|rar|mp3|mp4)$/.test(ext)) throw new FileError("type");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const pdf = ext === "pdf" || file.type === "application/pdf";
  const pages = pdf ? await pdfPages(bytes) : [ext === "docx" ? await wordText(bytes) : plainText(bytes)];
  const all = pages.join("");
  if (!all.trim()) throw new FileError(pdf ? "scanned" : "empty");
  /* PDFs made with old Tamil fonts give signs that belong to no language */
  if ((all.match(/[\ue000-\uf8ff\ufffd]/g) || []).length > all.length / 10) throw new FileError("broken");
  return { name: name.slice(0, 80), parts: toParts(pages.map(p => p.replace(/\r\n?/g, "\n")), room) };
}
