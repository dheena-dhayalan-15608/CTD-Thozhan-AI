# CTD Thozhan AI

A free AI tutor for CTD's Academy, in English and Tamil. *Thozhan* (தோழன்) means friend. The tutor is called **Amen**.

Site: https://eaas-ctd-thozhan-ai.onslate.in

**Learners need no key and no account.** They open the page and ask. The model and the search are paid for or covered by free allowances on the site's side, so daily limits keep them available to everyone.

## What Amen is

Amen is **not a model trained from scratch**. It is an existing model (Claude, or an open model such as GLM 4.7 Flash on Zoho Catalyst QuickML) with CTD's own layer on top: how it teaches, five ways of helping, notes from the CTD's Niral Stack lessons, and a web search when a question needs today's facts. The About box on the site says so too. Keep that line: learners should know, and many open-model licences ask for it.

| Part | Where |
|---|---|
| Who Amen is and how it teaches | `functions/amen/lib/persona.js` |
| Finding the lesson notes that fit a question | `functions/amen/lib/lessons.js`, `functions/amen/data/lessons.json` |
| Talking to Claude | `functions/amen/lib/claude.js` |
| Talking to Catalyst's own model | `functions/amen/lib/quickml.js` |
| Talking to any other model host instead | `functions/amen/lib/provider.js` |
| Deciding when to search the web, and searching | `functions/amen/lib/web.js` |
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

Without a key, a **stand-in model and search** reply with fixed test text. Catalyst's model works only on Catalyst, so for real answers on your computer copy `.env.example` to `.env` and add a key from another host. `.env` is never committed.

Tests: `npm test` (backend), `npm run test:web` (the page in a real browser; run `npx playwright install chromium` in `web/` once, or use the Chrome you have with `CHROME=1 npm run test:web`).

## Put it live

The page runs on Catalyst Slate and Amen runs as a Catalyst function. **Both must be in the same Catalyst project**, or sign-in will not reach Amen.

1. **Choose the model.** Either way, the key goes in the function's settings (step 4) and learners never see it.

   **Claude:** make an API key at platform.claude.com, add credit, and set a monthly spend limit there. A Claude Pro plan does not cover this. Then go to step 2.

   **Or Catalyst QuickML:** QuickML > Generative AI > LLM Serving > choose GLM 4.7 Flash > open the playground. Leave the instructions empty (Amen sends its own), set Max Tokens to about 1200 and Temperature to about 0.4, turn conversation mode off, and save the configuration. Then Endpoints > Create Endpoint > LLM Configuration. Copy the **endpoint key**. The model and these numbers cannot be changed afterwards; make a new endpoint instead.
   While you are there, compare the **sample request** on the endpoint's page with `askModel` in `functions/amen/index.js`. It sends `prompt`; Zoho's public pages do not show the exact form.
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
4. **Add the settings.** Functions > amen > Configuration > Environment Variables: `AMEN_CLAUDE_API_KEY` **or** `AMEN_QUICKML_ENDPOINT` (the endpoint key), `AMEN_TOTAL_DAILY` (see Costs below) and, for web search, `EXA_API_KEY` from exa.ai. Never put them in a file in this repo. Check they are still there after later deploys.
5. **Check the security rules** of `amen`: authentication `optional` (guests may ask questions), methods GET, POST, PUT and DELETE.
6. **Allow the page's address.** Authentication > Whitelisting > Authorized Domains: add `eaas-ctd-thozhan-ai.onslate.in` with CORS on. The function sends no CORS headers itself, because two sets make browsers refuse the reply.
7. **Turn on sign-in.** Authentication > Embedded, with Public Signup on.
8. **Tell the page where Amen is.** Put the function's address in `web/.env.production`, for example `VITE_AMEN_API=https://your-project-123456.catalystserverless.in/server/amen`, then commit. It is not a secret. Slate builds with `npm run build` and publishes `dist/`.
9. **Check** `<that address>/health`. It should say `"ready": true` and, with a search key, `"web": true`. Then ask a question on the site.

Until step 8 is done, the site opens but says that Amen is not connected yet.

### Settings (environment variables of the function)

| Name | Default | What it does |
|---|---|---|
| `AMEN_CLAUDE_API_KEY` | none | A Claude API key. When set, Amen runs on Claude and the other model settings are not used |
| `AMEN_CLAUDE_MODEL` | `claude-sonnet-5-6` | The Claude model. `claude-haiku-5-5` costs about a twentieth as much |
| `AMEN_CLAUDE_FALLBACK` | `claude-haiku-5-5` | Used when the first is overloaded or declines. `none` turns it off |
| `AMEN_CLAUDE_EFFORT` | `low` | How hard Claude thinks: `low`, `medium` or `high`. Higher is slower and costs more, and must still fit in Catalyst's 30 seconds |
| `AMEN_CLAUDE_MAX_TOKENS` | `3000` | Longest single reply, including Claude's thinking |
| `AMEN_QUICKML_ENDPOINT` | none | The QuickML endpoint key. When set, Amen runs on Catalyst's own model and the other host settings are not used |
| `AMEN_MODEL_NAME` | `GLM 4.7 Flash` | Shown in the About box. Change it if the endpoint uses another model |
| `EXA_API_KEY` | none | Turns on web search. Without it, Amen answers without searching and the button is hidden |
| `AMEN_API_KEY` | none | Another model host's key. Needed only without `AMEN_QUICKML_ENDPOINT` |
| `AMEN_BASE_URL` | `https://api.groq.com/openai/v1` | The model host |
| `AMEN_MODEL` | `openai/gpt-oss-120b` | The open model Amen is built on |
| `AMEN_FALLBACK_MODEL` | `openai/gpt-oss-20b` | Used when the first is busy. `none` turns it off. With another host, name one yourself |
| `AMEN_HOST_NAME` | `Groq` | Shown in the About box. Change it when you change the host |
| `AMEN_MAX_TOKENS` | `1600` | Longest single reply; longer answers continue by themselves |
| `AMEN_EXTRA` | low reasoning for gpt-oss | Extra request fields, as JSON |
| `AMEN_GUEST_DAILY` | `10` | Questions a day for each guest address. People behind one school or mobile network can share an address |
| `AMEN_MEMBER_DAILY` | `40` | Questions a day for each signed-in learner |
| `AMEN_TOTAL_DAILY` | `200` with Claude, otherwise `0` (no limit) | Questions a day for the whole site. **Set this: QuickML charges after its free allowance** |
| `AMEN_SALT` | built in | Mixed into guest addresses before they are counted, so the address itself is never stored |

## Costs

Checked in December 2026; look at Zoho's and Exa's pricing pages before launch.

- **Claude:** no free allowance. At 1,500 tokens in and 500 out, 1,000 answers cost very roughly $8 on Sonnet 5.6 or $0.40 on Haiku 5.5; thinking, searches, long chats and Tamil add to that. The daily total of 200 keeps Sonnet 5.6 near $1.60 a day.
- **QuickML:** 1,000,000 tokens in and 500,000 out free each month, then paid. An answer uses very roughly 1,500 in and 500 out, more with a search or a long chat. That is about **650 free answers a month**, or 20 a day. `AMEN_TOTAL_DAILY=20` stays near the free allowance; a higher number costs money.
- **Exa:** about 2,500 free searches a month, no card needed. When they run out, Amen says it could not check the web and answers anyway.
- **Data Store:** each save of a signed-in learner's chat inserts and deletes rows, and the free plan has 1,000 deletes a month.

## Not checked yet

These need a live Catalyst project and real keys, so they have only been tried with stand-ins:

- **the call to the QuickML endpoint** (step 1), and whether answers come back within 26 seconds;
- **answers from Claude**, and whether they come back within 24 seconds;
- real web searches;
- real answers from the model, above all **how good its Tamil is**. If it falls short, make an endpoint with another model;
- sign-in, sign-up and saved chats on the live site.

## Good to know

- **30 seconds.** Catalyst stops a function after 30 seconds. Amen stops itself first. QuickML sends the whole answer at once, so an answer that takes too long is lost and the learner is asked to try again: keep Max Tokens modest. Hosts that send word by word keep what was written, and the page asks for the rest, up to three times.
- **Web search.** Amen searches by itself for questions about today (prices, dates, news, versions, who holds a post), or when the learner turns on Search the web. The rule is `needsWeb` in `functions/amen/lib/web.js`.
- **Lessons.** After changing lessons in CTD's Niral Stack, run `node scripts/build-lessons.mjs ../CTD-Niral-Stack` and deploy the function. Quiz questions, tasks and their answers are left out on purpose.
- **Lesson links.** CTD's Niral Stack is not open yet, so lesson notes are read inside the chat. On opening day, set `LESSONS_OPEN` to `true` in `web/src/config.js`.
- **Children.** Anthropic asks sites that under-18s can use to add safeguards such as age checks, content filtering and monitoring, to say publicly that they follow child-safety and privacy law, and to tell users they are talking to an AI ("Responsible Use of Anthropic's Models: Guidelines for Organizations Serving Minors", support.claude.com). This site has only the rules in `persona.js` and the About box so far. Decide this before launch.
- **Privacy.** Questions go to the model host (Anthropic with Claude, Zoho with QuickML). A question that is searched also goes to Exa. Guests' chats stay in their browser. Signed-in learners' chats are stored in `AmenChats`, and the learner can delete them all from the Account box. Deleting the account itself is by email for now. A public site needs a privacy policy that says this; have it checked by someone qualified.
- **Sign-in styles.** `web/public/css/` is copied from CTD's Niral Stack, with this site's colours and fonts.
