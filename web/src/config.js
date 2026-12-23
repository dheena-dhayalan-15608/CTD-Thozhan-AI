/* Settings for the page. */
export const API_BASE = (import.meta.env.VITE_AMEN_API || "").replace(/\/+$/, "");
export const CODE_KALAM = "https://eaas-ctd-codekalam.onslate.in/";
export const NIRAL_STACK = "https://eaas-ctd-niral-stack.onslate.in/";
/* Until CTD's Niral Stack opens, its lesson pages show "Coming soon", so lesson notes are read here instead.
   Set this to true on the day it opens, and every note gets a link to its full lesson. */
export const LESSONS_OPEN = false;
export const CONTACT_EMAIL = "dhayalan.deenu.prem@zohomail.in";
export const MODES = ["answer", "simple", "guide", "quiz", "debug"];
export const MAX_QUESTION = 8000;
/* privacy.html and safe-use.html, always the newest */
export const pageLink = name => `./${name}.html?v=${__BUILT__}`;
