# CTD Thozhan AI

A free AI tutor for CTD's Academy, in English and Tamil. *Thozhan* (தோழன்) means friend. The tutor is called **Amen**.

Site: https://coding-tamizhan-deenu-ai.onslate.in

**Learners need no key and no account.** They open the page and ask. The model and the search are paid for or covered by free allowances on the site's side, so daily limits keep them available to everyone.

## What Amen is

Amen is **not a model trained from scratch**. It is an existing model (Qwen 3.8 on Groq's free plan, a model on Zoho Catalyst QuickML, or Claude) with CTD's own layer on top: how it teaches, five ways of helping, notes from the CTD's Niral Stack lessons, and a web search when a question needs today's facts. The Privacy page says so too, and names the model and the company that runs it, so **change it there, in both languages, when you change either**. Keep that line: learners should know, and many open-model licences ask for it.

| Part | Where |
|---|---|
| Who Amen is and how it teaches | `functions/amen/lib/persona.js` |
| Finding the lesson notes that fit a question | `functions/amen/lib/lessons.js`, `functions/amen/data/lessons.json` |
| Talking to Claude | `functions/amen/lib/claude.js` |
| Talking to Catalyst's own model | `functions/amen/lib/quickml.js` |
| Talking to any other model host instead | `functions/amen/lib/provider.js` |
| Deciding when to search the web, and searching | `functions/amen/lib/web.js` |
| Checking questions and answers, spotting danger, removing private details | `functions/amen/lib/guard.js` |
| Daily question limits | `functions/amen/lib/limits.js` |
| Skills: the first ones, one file each. The owner (`OWNER` in `functions/amen/app.js`, or `AMEN_OWNER` in the settings) changes them on the page, under Settings > Skills or + > Manage skills | `functions/amen/skills/`, `functions/amen/lib/skills.js` |
| Voice typing: recording in the browser, and turning it into text with Whisper on Groq | `web/src/lib/voice.js`, `web/src/components/VoiceStrip.vue`, `functions/amen/lib/voice.js` |
| The Scheduler: days, repeats and the calendar file | `web/src/lib/days.js`, `web/src/stores/planner.js`, `web/src/components/PlannerPage.vue` |
| Progress: study days, streaks and topics | `web/src/stores/progress.js`, `web/src/components/ProgressPage.vue` |
| HelpDesk: the team's chat (Zoho SalesIQ). This site must be on the brand's list of websites in SalesIQ, or Zoho sends an empty script and the page offers email | `web/src/lib/salesiq.js`, `web/src/lib/salesiq-look.js` (its colours), `web/src/components/ConnectPage.vue`, `SALESIQ` in `web/src/config.js` |
| Extensions: the calendar link and GitHub files | `functions/amen/lib/calendar.js`, `web/src/lib/github.js`, `web/src/components/ExtensionsPage.vue` |
| Activity log: what happened in an account, one row for each entry, written in the same call as the change | `functions/amen/lib/activity.js`, `web/src/lib/activity.js`, `web/src/components/ActivityPage.vue` |
| Customize: learners' own skills, hooks and plugins, the shared library and the owner's approval | `functions/amen/lib/custom.js`, `web/src/lib/custom.js`, `web/src/stores/customize.js`, `web/src/components/CustomizePage.vue`, `CustomForm.vue`, `CustomThing.vue` |
| Learners' own text in Tamil, by the browser's own translator (Translator API): what is translated and what is not, and when it is fetched. Nothing is sent anywhere, and only the original is kept | `web/src/lib/translate.js`, `web/src/stores/translate.js`, `web/src/components/Machine.vue` |
| Plugins as zip files: `plugin.json` (name, about, hooks, questions) and `skills/<name>/SKILL.md`; the page offers a sample | `web/src/lib/plugin.js`, `web/src/components/CustomZip.vue` |
| Settings: the panel, its menu and its parts, and the cards that turn tools on and off | `web/src/components/SettingsPage.vue`, `ToolsPanel.vue`, `LooksPanel.vue` |
| Learn Spaces: shared projects, their members, invitations, shared chats, notes, plan and comments | `functions/amen/lib/spaces.js` (it says how the rows are kept), `web/src/stores/spaces.js`, `web/src/components/SpacePage.vue`, `SpaceMembers.vue`, `SpaceThing.vue`, `JoinDialog.vue` |
| MCP servers from the library: public https addresses only, and only the tools the owner ticked | `functions/amen/lib/mcp.js` |
| Lists kept in the browser and the account | `web/src/lib/synced.js` |
| Shortcuts: a message that starts with `/` | `commands` in `web/src/components/Composer.vue` |
| Reading PDF, Word, text and code files, in the browser | `web/src/lib/files.js` |
| Saved chats, projects, study notes (`_notebook`), study plan (`_planner`) and memory notes for signed-in learners | `functions/amen/lib/chats.js` |
| The routes, and the Catalyst wiring | `functions/amen/app.js`, `functions/amen/index.js` |
| The page (Vue 3, Vite, Pinia) | `web/` |
| For search engines: the pages that say what the site is, `robots.txt`, `sitemap.xml` and the picture shown with a shared link (`share.jpg`). A new page goes in the sitemap too; the home page's own words are in `web/index.html`. When what Amen can do changes, change these pages, in both languages | `web/public/ai-for-education.html`, `ai-for-education-ta.html`, `study-with-ai.html` |
| Colours and fonts, taken from the portfolio | top of `web/src/styles/main.css` |
| The drawings behind the page: CTD's own, one tile that repeats (Tamil letters from Baloo Thambi 2, SIL Open Font License) | `web/public/doodles.svg` |
| All words on the page, English and Tamil | `web/src/i18n.js` |

## Try it on your computer

Needs Node.js 22 or newer.

```
npm run setup
npm run dev:api      # in one terminal
npm run dev:web      # in another, then open the address it prints
```

Without a key, a **stand-in model and search** reply with fixed test text. Catalyst's model works only on Catalyst, so for real answers on your computer copy `.env.example` to `.env` and add a key from another host. `.env` is never committed.

Tests: `npm test` (backend), `npm run test:web` (the page in a real browser; run `npx playwright install chromium` in `web/` once, or use the Chrome you have with `CHROME=1 npm run test:web`, or another Chromium browser by its path: `CHROME=/Applications/Ulaa.app/Contents/MacOS/Ulaa npm run test:web`).

## Put it live

The page runs on Catalyst Slate and Amen runs as a Catalyst function. **Both must be in the same Catalyst project**, or sign-in will not reach Amen.

1. **Choose the model.** Whichever you choose, the key goes in the function's settings (step 4) and learners never see it.

   **Qwen on Groq, free:** make an account and an API key at console.groq.com, on the Free plan, with no card. Nothing can be charged; when the day's allowance is used up, Amen says so and asks the learner to come back tomorrow. See Costs for how many questions that is. Leave `AMEN_CLAUDE_API_KEY` and `AMEN_QUICKML_ENDPOINT` out, because they come first when set.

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

   Make a second table, `AmenReports`, with the same permissions (App User: everything off). Learners' reports and counts of stopped messages go here. Look at it often: a report is how you find out that something went wrong.

   | Column | Type |
   |---|---|
   | `kind` | Var Char (20): `report` or `blocked` |
   | `reason` | Var Char (40) |
   | `age` | Var Char (10) |
   | `question` | Text |
   | `answer` | Text |

3. **Deploy the function** from the top folder: `catalyst init` (choose the existing project, keep the files), `npm --prefix functions/amen install`, then `catalyst deploy --only functions:amen`.
4. **Add the settings.** Functions > amen > Configuration > Environment Variables: `AMEN_API_KEY` (Groq), **or** `AMEN_CLAUDE_API_KEY`, **or** `AMEN_QUICKML_ENDPOINT` (the endpoint key), `AMEN_TOTAL_DAILY` (see Costs below) and, for web search, `EXA_API_KEY` from exa.ai. Never put them in a file in this repo. Check they are still there after later deploys.
5. **Check the security rules** of `amen`: authentication `optional` (guests may ask questions), methods GET, POST, PUT and DELETE.
6. **Allow the page's address.** Authentication > Whitelisting > Authorized Domains: add `coding-tamizhan-deenu-ai.onslate.in` with CORS on. The function sends no CORS headers itself, because two sets make browsers refuse the reply.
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
| `AMEN_MODEL_NAME` | `GLM 4.7 Flash` | Given by `/health`. Change it if the endpoint uses another model |
| `EXA_API_KEY` | none | Turns on web search. Without it, Amen answers without searching and the button is hidden |
| `AMEN_API_KEY` | none | A Groq key, or another host's. Used only when neither of the two above is set |
| `AMEN_BASE_URL` | `https://api.groq.com/openai/v1` | The model host |
| `AMEN_MODEL` | `qwen/qwen3.8-27b` | The open model Amen is built on |
| `AMEN_FALLBACK_MODEL` | `openai/gpt-oss-120b` | Used when the first is busy. `none` turns it off. With another host, name one yourself |
| `AMEN_HOST_NAME` | `Groq` | Given by `/health`. Change it when you change the host |
| `AMEN_MAX_TOKENS` | `1600` | Longest single reply; longer answers continue by themselves |
| `AMEN_EXTRA` | low reasoning for gpt-oss, none for Qwen | Extra request fields, as JSON |
| `AMEN_GUEST_DAILY` | `5` on Groq, otherwise `10` | Questions a day for each guest address. People behind one school or mobile network can share an address |
| `AMEN_MEMBER_DAILY` | `10` on Groq, otherwise `40` | Questions a day for each signed-in learner |
| `AMEN_TOTAL_DAILY` | `80` on Groq, `200` with Claude, otherwise `0` (no limit) | Questions a day for the whole site. **Set this: QuickML charges after its free allowance** |
| `AMEN_VOICE` | on when `AMEN_API_KEY` is a Groq key | `off` hides voice typing |
| `AMEN_VOICE_DAILY` | `15` | Voice recordings a day for each signed-in learner |
| `AMEN_VOICE_URL` | Groq | Another host's `/audio/transcriptions` address, with the same key |
| `AMEN_CALENDAR` | on | `off` stops calendar sync for everyone and hides Extensions. Calendar apps keep asking for changes, and the free Data Store counts reads: each app that asks once an hour is about 700 reads a month |
| `AMEN_SALT` | built in | Mixed into guest addresses before they are counted, so the address itself is never stored |

## Children

Many learners are under 18, so the site asks for an age group before the first chat. An age that is missing counts as under 18.

| | Under 18 | 18 and over |
|---|---|---|
| Account and saved chats | No. Chats stay in the browser, and the server refuses to save them | Yes |
| Web search | No | Yes |
| Voice typing | No. The server refuses the recording | Yes, with an account |
| Phone numbers, email addresses, Aadhaar numbers | Removed before the model sees them, outside code | Sent as typed |
| Each question | Checked first. If the check cannot be made, there is no answer | Checked first. If the check cannot be made, it goes on |
| Each answer | Checked before it is shown | Shown as it is written, and taken back if the check says so |

Clear words of self-harm bring up the helplines (Tele-MANAS 14416, Childline 1098, emergency 112) at once, even with no model connected. Check these numbers now and then; they are in `web/src/i18n.js`, `web/public/safe-use.html` and `persona.js`.

What this does not do: it cannot tell a child's real age, and no filter catches everything. Before launch, have someone qualified check `privacy.html`, `safe-use.html`, India's DPDP Act and Rules (the duties about children's data are due from May 2027) and Anthropic's "Responsible Use of Anthropic's Models: Guidelines for Organizations Serving Minors". Questions from under-18s still go to the model host.

## Costs

Checked in December 2026; look at Zoho's and Exa's pricing pages before launch.

- **Qwen on Groq:** free. The Free plan gives each model 100 requests and 200,000 tokens a day, 10 requests and 8,000 tokens a minute, for the whole site together (Groq cut the requests from 1,000 to 100 on 14 December 2026, and can do so again). Qwen answers; gpt-oss-20b, then gpt-oss-120b, do the checks. That comes to very roughly **80 answers a day and two to four a minute**. Groq calls Qwen 3.8 a preview model, so it can be withdrawn; gpt-oss-120b then answers by itself. Groq's agreement says it does not train on what is sent.
- **Voice typing on Groq:** free. Each of the two Whisper models has 100 recordings and two hours of sound a day for the whole site, so about **200 recordings a day**, of a minute at most. When one is used up the other takes over; when both are, learners are told to type.
- **Claude:** no free allowance. At 1,500 tokens in and 500 out, 1,000 answers cost very roughly $8 on Sonnet 5.6 or $0.40 on Haiku 5.5; thinking, searches, long chats and Tamil add to that. The daily total of 200 keeps Sonnet 5.6 near $1.60 a day.
- **QuickML:** 1,000,000 tokens in and 500,000 out free each month, then paid. An answer uses very roughly 1,500 in and 500 out, more with a search or a long chat. That is about **650 free answers a month**, or 20 a day. `AMEN_TOTAL_DAILY=20` stays near the free allowance; a higher number costs money.
- **Exa:** about 2,500 free searches a month, no card needed. When they run out, Amen says it could not check the web and answers anyway.
- **Data Store:** the free plan has 10,000 selects, 5,000 inserts, 1,000 updates and 1,000 deletes a month, for all your Catalyst projects together. A signed-in learner's chat is therefore saved after a pause and not at every answer, and its older copies are cleared about once in five saves (`functions/amen/lib/chats.js`). Look at the usage page in the console now and then.
- **Cache:** the free plan has 1,000 reads a month, and each question reads two counts, so it covers about 500 questions a month. Without the cache the counts carry on in memory.

- **Checks:** each question costs two more very small model calls (Haiku 5.5 with Claude; gpt-oss-20b on Groq; the same endpoint with QuickML, which roughly doubles its use).

## Not checked yet

These need a live Catalyst project and real keys, so they have only been tried with stand-ins:

- **the call to the QuickML endpoint** (step 1), and whether answers come back within 26 seconds;
- **answers from Claude**, and whether they come back within 24 seconds;
- **how well the safety checks judge real messages**, above all in Tamil and in Tamil written in English letters. Try many before launch;
- **how well voice typing hears Tamil**, and Tamil mixed with English words, on ordinary phones. Every recording is shown to the learner before it is sent, so mistakes can be corrected;
- real web searches;
- real answers from the model, above all **how good its Tamil is**. If it falls short, make an endpoint with another model;
- sign-in, sign-up and saved chats on the live site.

## Good to know

- **30 seconds.** Catalyst stops a function after 30 seconds. Amen stops writing at 24, which leaves time to check the answer. QuickML sends the whole answer at once, so an answer that takes too long is lost and the learner is asked to try again: keep Max Tokens modest. Hosts that send word by word keep what was written, and the page asks for the rest, up to three times.
- **Web search.** Amen searches by itself for questions about today (prices, dates, news, versions, who holds a post), or when the learner turns on Search the web. The rule is `needsWeb` in `functions/amen/lib/web.js`.
- **Lessons.** After changing lessons in CTD's Niral Stack, run `node scripts/build-lessons.mjs ../CTD-Niral-Stack` and deploy the function. Quiz questions, tasks and their answers are left out on purpose.
- **Lesson links.** CTD's Niral Stack is not open yet, so lesson notes are read inside the chat. On opening day, set `LESSONS_OPEN` to `true` in `web/src/config.js`.
- **Privacy.** Questions go to the model host (Groq with Qwen, Anthropic with Claude, Zoho with QuickML). A question that is searched also goes to Exa. Guests' chats stay in their browser. Signed-in learners' chats, projects (`_projects`), study notes (`_notebook`), study plan (`_planner`), progress (`_progress`), the secret of their calendar link (`_feed`), memory notes (`_memory`) and chosen picture (`_profile`) are stored in `AmenChats`, their names in Catalyst's list of users, and the learner can delete them, or the whole account, in Settings. A public site needs a privacy policy that says this; have it checked by someone qualified.
- **Sign-in styles.** `web/public/css/` is copied from CTD's Niral Stack, with this site's colours and fonts.
