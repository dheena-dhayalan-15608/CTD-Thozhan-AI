/* The learner's Learn Spaces: which there are, and how many people wait at the door of those they own. What is inside one
   is read when it is opened, so that it is never old. An invitation that was opened before signing in waits here too. */
import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { request } from "../api.js";
import { account } from "../account.js";
import { useSettings } from "./settings.js";

const INVITE = "thozhan-join", WEEK = 7 * 86400000;
export const SPACE = /^[a-z0-9]{14}$/;
export const useSpaces = defineStore("spaces", () => {
  const settings = useSettings();
  const list = ref([]), ready = ref(false), failed = ref(false), invite = ref(null);
  const age = () => ({ age: settings.age });
  const waiting = computed(() => (account.user ? list.value.reduce((n, s) => n + (s.waiting || 0), 0) : 0));
  const inside = computed(() => list.value.filter(s => s.state !== "asked"));
  async function load() { if (!account.user) return; failed.value = false; try { list.value = (await request("GET", "/spaces")).spaces; ready.value = true; } catch { failed.value = true; } }
  const call = (method, path, body) => request(method, "/spaces" + path, body && { ...age(), ...body });
  async function create(name) { const { id } = await call("POST", "", { name }); await load(); return id; }

  /* #join-<space>-<code>. The part after # never reaches a server's log */
  function readInvite() {
    const m = /^#join-([a-z0-9]{14})-([a-z0-9]{12})$/.exec(location.hash);
    try {
      if (m) { localStorage.setItem(INVITE, JSON.stringify({ id: m[1], code: m[2], at: Date.now() })); history.replaceState(null, "", location.pathname + location.search); }
      const d = JSON.parse(localStorage.getItem(INVITE));
      invite.value = d && SPACE.test(d.id) && Date.now() - d.at < WEEK ? d : null;
    } catch { invite.value = m ? { id: m[1], code: m[2] } : null; }
    return invite.value;
  }
  function dropInvite() { invite.value = null; try { localStorage.removeItem(INVITE); } catch { /* storage blocked */ } }
  const linkOf = (id, code) => location.origin + location.pathname + "#join-" + id + "-" + code;
  return { list, inside, ready, failed, waiting, invite, load, call, create, readInvite, dropInvite, linkOf };
});
