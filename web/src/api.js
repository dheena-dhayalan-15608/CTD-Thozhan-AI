/* Calls to Amen (functions/amen). Errors carry a short code; the page turns it into words (t("e_" + code)). */
import { API_BASE } from "./config.js";
import { token } from "./account.js";

export class ApiError extends Error {
  constructor(code, status) { super(code); this.code = code; this.status = status || 0; }
}

async function call(method, path, body, signal, leaving) {
  if (!API_BASE) throw new ApiError("not_ready");
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const key = await token();
  if (key) headers.Authorization = key;
  const text = body === undefined ? undefined : JSON.stringify(body);
  let res;
  /* keepalive lets a small save finish after the page is closed; browsers allow 64 KB */
  try { res = await fetch(API_BASE + path, { method, headers, signal, body: text, ...(leaving && (text?.length || 0) < 20000 ? { keepalive: true } : {}) }); }
  catch (e) { if (signal?.aborted) throw e; throw new ApiError("offline"); }
  if (res.ok) return res;
  const d = await res.json().catch(() => null);
  /* Catalyst's own gateway errors have no code of ours: 504 means the 30-second limit, 429 too many at once */
  throw new ApiError(typeof d?.error === "string" ? d.error : res.status === 504 ? "slow" : res.status === 429 ? "busy" : "server", res.status);
}
export async function request(method, path, body) { return (await call(method, path, body, undefined, document.hidden)).json(); }

/** Sends a chat and calls on.start, on.text and on.done as the answer arrives. Throws ApiError. */
export async function streamChat(body, { signal, on }) {
  const res = await call("POST", "/chat", body, signal);
  const reader = res.body.getReader(), dec = new TextDecoder();
  let buf = "", finished = false;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      buf += dec.decode(value, { stream: !done });
      let i;
      while ((i = buf.indexOf("\n\n")) >= 0) {
        const block = buf.slice(0, i);
        buf = buf.slice(i + 2);
        const event = /^event: (.*)$/m.exec(block)?.[1], raw = /^data: (.*)$/m.exec(block)?.[1];
        if (!event || !raw) continue;
        const d = JSON.parse(raw);
        if (event === "error") throw new ApiError(d.error);
        if (event === "done") finished = true;
        on[event]?.(d);
      }
      if (done) break;
    }
  } catch (e) {
    if (signal?.aborted || e instanceof ApiError) throw e;
    throw new ApiError("offline");
  }
  /* the server went away before saying it had finished: treat it like running out of time */
  if (!finished) on.done({ finish: "time" });
}
