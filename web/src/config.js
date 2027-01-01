/* Settings for the page. */
export const API_BASE = (import.meta.env.VITE_AMEN_API || "").replace(/\/+$/, "");
export const CODE_KALAM = "https://coding-tamizhan-deenu-kalam.onslate.in/";
export const NIRAL_STACK = "https://coding-tamizhan-deenu-niral-stack.onslate.in/";
/* Until CTD's Niral Stack opens, its lesson pages show "Coming soon", so lesson notes are read here instead.
   Set this to true on the day it opens, and every note gets a link to its full lesson. */
export const LESSONS_OPEN = false;
/* the chat widget on HelpDesk. In SalesIQ, this site must be on the list of websites of the brand it belongs to. */
export const SALESIQ = "https://salesiq.zohopublic.in/widget?wc=siqd41ddc76ba31bcb4edac714da6ca0c6ddd1e2b04f29ffdc195fa6ab38fefc849";
export const CONTACT_EMAIL = "dhayalan.deenu.prem@zohomail.in";
export const MODES = ["answer", "simple", "guide", "quiz", "debug"];
export const MAX_QUESTION = 8000;
/* the pages in web/public, always the newest */
export const pageLink = name => `./${name}.html?v=${__BUILT__}`;
