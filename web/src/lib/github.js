/* Reads one file from a public GitHub repository, straight from the learner's browser. No account is used, so private
   repositories cannot be opened, and GitHub allows about 60 such requests an hour. */
const MAX = 400000;
export class GithubError extends Error { constructor(code) { super(code); this.code = code; } }
const PART = /^[\w.-]{1,100}$/;

/** A link to a file, or to a repository (then its README), or "owner/name". Returns null when it is neither. */
export function parse(text) {
  const s = text.trim().replace(/[?#].*$/, "").replace(/\/+$/, "").replace(/^(?:https?:\/\/)?(?:www\.)?/i, "");
  const raw = /^raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/(.+)$/i.exec(s);
  if (raw) return PART.test(raw[1]) && PART.test(raw[2]) && raw[3].includes("/") ? { owner: raw[1], repo: raw[2], path: raw[3].replace(/^refs\/heads\//, "") } : null;
  const parts = s.replace(/^github\.com\//i, "").split("/");
  if (/^github\.com$/i.test(s) || parts.length < 2 || parts[0].includes(".") || !PART.test(parts[0]) || !PART.test(parts[1])) return null;
  const at = { owner: parts[0], repo: parts[1].replace(/\.git$/, "") };
  if (parts.length === 2) return { ...at, path: "" };
  if (parts[2] === "tree" && parts.length === 4) return { ...at, path: "" };
  return parts[2] === "blob" && parts.length > 4 ? { ...at, path: parts.slice(3).join("/") } : null;
}
/** Returns a File that can be attached like any other. Throws GithubError. */
export async function fromGithub(text) {
  const at = parse(text);
  if (!at) throw new GithubError("gh_link");
  const url = at.path ? `https://raw.githubusercontent.com/${at.owner}/${at.repo}/${at.path}` : `https://api.github.com/repos/${at.owner}/${at.repo}/readme`;
  let res;
  try { res = await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer", ...(at.path ? {} : { headers: { Accept: "application/vnd.github.raw+json" } }) }); } catch { throw new GithubError("gh_offline"); }
  if (res.status === 404) throw new GithubError("gh_none");
  if (res.status === 403 || res.status === 429) throw new GithubError("gh_busy");
  if (!res.ok) throw new GithubError("gh_offline");
  const body = await res.text();
  if (body.length > MAX) throw new GithubError("gh_big");
  if (body.includes("\0")) throw new GithubError("gh_kind");
  const name = at.path ? decodeURIComponent(at.path.split("/").pop()) : at.repo + "-README.md";
  return new File([body], name, { type: "text/plain" });
}
