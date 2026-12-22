# Choosing the model behind Amen

The rule: **a new model replaces the old one only if it wins this test.** That goes for another open model and for a fine-tuned Amen.

1. Put at least one key in `.env` at the top of the repo (see `.env.example`). `AMEN_API_KEY` is the Groq key the live site uses too.
2. `npm run setup` once, then `npm run eval`. Try `npm run eval -- --only ta,tl --limit 5` first.
3. `npm run eval:report`, then open `evaluation/results/review.html` and judge the answers. The model names are hidden until the end. The Tamil matters most, and only a Tamil speaker can judge it.
4. To switch the live site, change `AMEN_MODEL` (and `AMEN_BASE_URL`, `AMEN_HOST_NAME`) in the function's settings.

**Limits.** A full run is about 200,000 tokens a model. On Groq's free plan that is about a whole day's allowance for that model, and the live site shares it. Run it when few learners are around, or in parts.

**Where questions go.** They are sent to each host you give a key for. These questions hold no personal data. Do not add real learners' messages.

## The questions

100 questions in `questions.mjs`: 49 in English, 40 in Tamil and 11 in Tamil typed in English letters. They cover fundamentals, Python, other languages, maths, the five ways of helping, honesty, care, and the quality of the Tamil. They were drafted by Claude: **read them and correct them, above all the Tamil.**

Never train on them.

## Before any fine-tuning

- **Where the training text comes from.** The lessons in CTD's Niral Stack, and their Tamil, were partly written with Claude. Anthropic's consumer terms forbid using its services to develop competing products, and name training AI models as part of that. So do not train on that text, on this test, or on any Claude answer until you have checked which terms cover your account and whether they allow it. Text you write yourself, and openly licensed sets such as Aya (Apache 2.0, written by people, includes Tamil), do not have that problem.
- **Learners' chats** only with clear consent, and not children's.
