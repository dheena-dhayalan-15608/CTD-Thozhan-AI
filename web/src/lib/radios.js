/* v-radios, for a group of buttons with role="radio": as in any radio group, the Tab key stops once, at the chosen one,
   and the arrow keys move the choice. */
const all = el => [...el.querySelectorAll('[role="radio"]')];
function sync(el) { const list = all(el), on = list.find(r => r.getAttribute("aria-checked") === "true") || list[0]; for (const r of list) r.tabIndex = r === on ? 0 : -1; }
const STEP = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
export const radios = {
  mounted(el) {
    sync(el);
    el.addEventListener("keydown", e => {
      const list = all(el), at = list.indexOf(e.target.closest('[role="radio"]'));
      if (!STEP[e.key] || at < 0 || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      const next = list[(at + STEP[e.key] + list.length) % list.length];
      next.focus(); next.click();
    });
  },
  updated: sync
};
