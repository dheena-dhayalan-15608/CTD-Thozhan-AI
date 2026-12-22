/* The base models to compare. Each is reached through the same code the live site uses, so what is tested is
   Amen (rules, lesson notes and all), not the bare model. gap: seconds to wait between questions, to stay
   inside a free plan's tokens-a-minute limit. Prices and limits change: check them on each host's own page. */
export const MODELS = {
  "gpt-oss-120b": { url: "https://api.groq.com/openai/v1", key: "AMEN_API_KEY", model: "openai/gpt-oss-120b", gap: 18 },
  "qwen3.8-27b": { url: "https://api.groq.com/openai/v1", key: "AMEN_API_KEY", model: "qwen/qwen3.8-27b", gap: 18 },
  "sarvam-105b": { url: "https://api.sarvam.ai/v2", key: "SARVAM_API_KEY", model: "sarvam-105b", gap: 2, maxTokens: 3500, extra: { reasoning_effort: "low" } },
  "gemma-4-31b": { url: "https://generativelanguage.googleapis.com/v1beta/openai", key: "GEMINI_API_KEY", model: "gemma-4-31b-it", gap: 5, maxTokens: 3500 }
};
