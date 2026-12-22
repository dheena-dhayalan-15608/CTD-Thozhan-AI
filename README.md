# CTD Thozhan AI

A free AI tutor for CTD's Academy, in English and Tamil. *Thozhan* (தோழன்) means friend. The tutor is called **Amen**.

Site: https://eaas-ctd-thozhan-ai.onslate.in

## What Amen is

Amen is **not a model trained from scratch**. It is an existing open model (`openai/gpt-oss-120b` unless you change it) with CTD's own layer on top: how it teaches, five ways of helping, and notes from the CTD's Niral Stack lessons. The About box on the site says so too. Keep that line: learners should know, and many open-model licences ask for it.

| Part | Where |
|---|---|
| Who Amen is and how it teaches | `functions/amen/lib/persona.js` |
| Finding the lesson notes that fit a question | `functions/amen/lib/lessons.js`, `functions/amen/data/lessons.json` |
| Talking to the open model, with a second model when the first is busy | `functions/amen/lib/provider.js` |
| Daily question limits | `functions/amen/lib/limits.js` |
| Saved chats for signed-in learners | `functions/amen/lib/chats.js` |
| The routes, and the Catalyst wiring | `functions/amen/app.js`, `functions/amen/index.js` |
| The page (Vue 3, Vite, Pinia) | `web/` |
| Colours and fonts, taken from the portfolio | top of `web/src/styles/main.css` |
| All words on the page, English and Tamil | `web/src/i18n.js` |

## Try it on your computer

Needs Node.js 22 or newer.

```
npm run setup
npm run dev:api      # in one terminal
npm run dev:web      # in another, then open the address it prints
```

Without a key, a **stand-in model** replies with fixed test text. For real answers, copy `.env.example` to `.env` and put your key in it. `.env` is never committed.

Tests: `npm test` (backend), `npm run test:web` (the page in a real browser; run `npx playwright install chromium` in `web/` once, or use the Chrome you have with `CHROME=1 npm run test:web`).

## Put it live

The page runs on Catalyst Slate and Amen runs as a Catalyst function. **Both must be in the same Catalyst project**, or sign-in will not reach Amen.

1. **Get a model key.** The default host is Groq (console.groq.com). Any host with an OpenAI-style API works: see the settings below.
2. **Create the table.** Data Store > new table `AmenChats`, with these columns. In its permissions, turn everything off for App User: only the function should read it.

   | Column | Type |
   |---|---|
   | `owner` | Var Char (60) |
   | `chat_id` | Var Char (60) |
   | `title` | Var Char (150) |
   | `rev` | BigInt |
   | `part` | Int |
   | `parts` | Int |
   | `body` | Text |

3. **Deploy the function** from the top folder: `catalyst init` (choose the existing project, keep the files), `npm --prefix functions/amen install`, then `catalyst deploy --only functions:amen`.
4. **Add the key.** Functions > amen > Configuration > Environment Variables > `AMEN_API_KEY`. Never put it in a file in this repo. Check it is still there after later deploys.
5. **Check the security rules** of `amen`: authentication `optional` (guests may ask questions), methods GET, POST, PUT and DELETE.
6. **Allow the page's address.** Authentication > Whitelisting > Authorized Domains: add `eaas-ctd-thozhan-ai.onslate.in` with CORS on. The function sends no CORS headers itself, because two sets make browsers refuse the reply.
7. **Turn on sign-in.** Authentication > Embedded, with Public Signup on.
8. **Tell the page where Amen is.** Put the function's address in `web/.env.production`, for example `VITE_AMEN_API=https://your-project-123456.catalystserverless.in/server/amen`, then commit. It is not a secret. Slate builds with `npm run build` and publishes `dist/`.
9. **Check** `<that address>/health`. It should say `"ready": true`. Then ask a question on the site.

Until step 8 is done, the site opens but says that Amen is not connected yet.

### Settings (environment variables of the function)

| Name | Default | What it does |
|---|---|---|
| `AMEN_API_KEY` | none | The model host's key. Required |
| `AMEN_BASE_URL` | `https://api.groq.com/openai/v1` | The model host |
| `AMEN_MODEL` | `openai/gpt-oss-120b` | The open model Amen is built on |
| `AMEN_FALLBACK_MODEL` | `openai/gpt-oss-20b` | Used when the first is busy. `none` turns it off. With another host, name one yourself |
| `AMEN_HOST_NAME` | `Groq` | Shown in the About box. Change it when you change the host |
| `AMEN_MAX_TOKENS` | `1600` | Longest single reply; longer answers continue by themselves |
| `AMEN_EXTRA` | low reasoning for gpt-oss | Extra request fields, as JSON |
| `AMEN_GUEST_DAILY` | `10` | Questions a day for each guest address. People behind one school or mobile network can share an address |
| `AMEN_MEMBER_DAILY` | `40` | Questions a day for each signed-in learner |
| `AMEN_TOTAL_DAILY` | `0` (no limit) | Questions a day for the whole site. **Set this if the model host charges you** |
| `AMEN_SALT` | built in | Mixed into guest addresses before they are counted, so the address itself is never stored |

## Not checked yet

These need a live Catalyst project and a real key, so they have only been tried with stand-ins:

- real answers from the model, above all **how good its Tamil is**. If it falls short, change `AMEN_MODEL`;
- whether Catalyst passes the answer on word by word. If it holds the reply back, everything still works, but the answer appears all at once;
- sign-in, sign-up and saved chats on the live site.

## Good to know

- **30 seconds.** Catalyst stops a function after 30 seconds. Amen stops itself at 24, keeps what it wrote, and the page asks for the rest, up to three times.
- **Lessons.** After changing lessons in CTD's Niral Stack, run `node scripts/build-lessons.mjs ../CTD-Niral-Stack` and deploy the function. Quiz questions, tasks and their answers are left out on purpose.
- **Lesson links.** CTD's Niral Stack is not open yet, so lesson notes are read inside the chat. On opening day, set `LESSONS_OPEN` to `true` in `web/src/config.js`.
- **Privacy.** Questions go to the model host. Guests' chats stay in their browser. Signed-in learners' chats are stored in `AmenChats`, and the learner can delete them all from the Account box. Deleting the account itself is by email for now. A public site needs a privacy policy that says this; have it checked by someone qualified.
- **Sign-in styles.** `web/public/css/` is copied from CTD's Niral Stack, with this site's colours and fonts.
