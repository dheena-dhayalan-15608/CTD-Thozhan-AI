/* The sign-in box is Catalyst's own page in a frame, on this site's address. It encrypts the email address together with the time,
   and when the server cannot use what it gets (it came too late, for example), it answers "Invalid email address or mobile number",
   although the address is right. So then the box is loaded again and asked once more. Passwords are never read here. */
const HIDDEN = /[\u00AD\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/g;      // characters that nobody sees, and that come along with a copied address
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REFUSED = "IAM.NEW.SIGNIN.INVALID.LOOKUP.IDENTIFIER";

/** Call this once for each frame, before it loads.
    ready(): a page of the box can be used. again(): it is loaded once more. trouble: what to say when that did not help. */
export function tendSignIn(frame, { theme, ready, again, trouble }) {
  const tried = new Set();
  let next = "";
  frame.addEventListener("load", () => {
    try {
      const page = frame.contentDocument, box = page.getElementById("login_id");
      page.documentElement.setAttribute("data-theme", theme());
      if (box) tend(page, box);
    } catch { /* another address */ }
    ready();
  });
  function tend(page, box) {
    const clean = () => { const seen = box.value.replace(HIDDEN, ""); if (seen !== box.value) box.value = seen; };
    box.addEventListener("input", clean);
    const said = page.querySelector("#login_id_container .fielderror");
    if (said) new MutationObserver(() => {
      const email = box.value.trim(), words = frame.contentWindow?.I18N?.get?.(REFUSED);
      if (!words || said.textContent.trim() !== words.trim() || !EMAIL.test(email)) return;
      if (tried.has(email)) { said.textContent = trouble(); return; }
      tried.add(email); next = email;
      again();
      frame.contentWindow.location.reload();
    }).observe(said, { childList: true, characterData: true, subtree: true });
    if (next) { box.value = next; next = ""; page.getElementById("nextbtn")?.click(); }
  }
}
