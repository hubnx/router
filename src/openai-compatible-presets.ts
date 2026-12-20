// Where each OpenAI-compatible service answers, and its quirks. One entry per service; the person picks
// one and pastes a key (or nothing, for a local runner). A base URL is checked against the service's own
// docs the first time it's used live; `checkedLive` records which have been.

import type { OpenAICompatibleSettings } from "./openai-compatible.ts";

export type OpenAICompatiblePreset = Pick<
  OpenAICompatibleSettings,
  "displayName" | "baseUrl" | "requestCostInUsage" | "webSearch" | "answerFromThinking"
> & {
  readonly needsKey: boolean;
  /** A runner on the person's own computer: its calls cost no money, so the spending cap skips them. */
  readonly runsOnThisComputer: boolean;
  /** The date a live call through this preset last succeeded, or null if none has yet. */
  readonly checkedLive: string | null;
  /**
   * A free plan with no card, whose use renews and may be used as the person likes (model-package.md › Routing on the
   * device › Free models marked): over its limits a call is refused, never charged. Where the person sees their limits.
   */
  readonly freePlan?: { readonly limitsPage: string };
};

// Keep these names out of the route list until each maker's exact base can be set in openAICompatiblePresets.
// Cerebras offers a one-time trial, which doesn't qualify as a free plan.
const paidServiceNames = {
  moonshot: "Moonshot (Kimi)",
  alibaba: "Alibaba Model Studio (Qwen)",
  cerebras: "Cerebras",
  fireworks: "Fireworks",
  huggingface: "Hugging Face Inference Providers",
} as const;

export function paidCompatiblePreset(service: keyof typeof paidServiceNames, baseUrl: `https://${string}`): OpenAICompatiblePreset {
  return { displayName: paidServiceNames[service], baseUrl, needsKey: true, runsOnThisComputer: false, checkedLive: null };
}

export const openAICompatiblePresets = {
  openrouter: {
    displayName: "OpenRouter",
    baseUrl: "https://openrouter.ai/api/v1",
    requestCostInUsage: true,
    // Its `openrouter:web_search` server tool (beta), the model\'s own search where it has one, Exa\'s otherwise.
    webSearch: true,
    needsKey: true, runsOnThisComputer: false,
    checkedLive: null,
  },
  xai: { displayName: "xAI", baseUrl: "https://api.x.ai/v1", needsKey: true, runsOnThisComputer: false, checkedLive: null },
  deepseek: { displayName: "DeepSeek", baseUrl: "https://api.deepseek.com/v1", needsKey: true, runsOnThisComputer: false, checkedLive: null },
  mistral: { displayName: "Mistral", baseUrl: "https://api.mistral.ai/v1", needsKey: true, runsOnThisComputer: false, checkedLive: null },
  // Groq's free plan (its rate-limits and billing pages, read 2026-12-18): no card; limits per model, about 10 requests a
  // minute, 100 a day and 8,000 tokens a minute for its tool models, so a reply with several steps may wait a minute; a
  // 429 over them, never a charge.
  groq: { displayName: "Groq", baseUrl: "https://api.groq.com/openai/v1", needsKey: true, runsOnThisComputer: false, checkedLive: null, freePlan: { limitsPage: "https://console.groq.com/settings/limits" } },
  // Every form's paid presets (models-and-imports.md › Every form; each company's own pages, read 2026-12-18). Google's
  // free tier is not marked free: its terms allow it for business use only, never to people in the EEA, Switzerland or
  // the UK, and Google may read and train on its input (decided 2026-11-13).
  google: { displayName: "Google (Gemini)", baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai", needsKey: true, runsOnThisComputer: false, checkedLive: null },
  zai: { displayName: "Z.ai (GLM)", baseUrl: "https://api.z.ai/api/paas/v4", needsKey: true, runsOnThisComputer: false, checkedLive: null },
  minimax: { displayName: "MiniMax", baseUrl: "https://api.minimax.io/v1", needsKey: true, runsOnThisComputer: false, checkedLive: null },
  together: { displayName: "Together AI", baseUrl: "https://api.together.ai/v1", needsKey: true, runsOnThisComputer: false, checkedLive: null },
  ollama: { displayName: "Ollama", baseUrl: "http://127.0.0.1:11434/v1", needsKey: false, runsOnThisComputer: true, answerFromThinking: true, checkedLive: "2026-11-13" },
  lmstudio: { displayName: "LM Studio", baseUrl: "http://127.0.0.1:1234/v1", needsKey: false, runsOnThisComputer: true, answerFromThinking: true, checkedLive: null },
} as const satisfies Record<string, OpenAICompatiblePreset>;

export type OpenAICompatiblePresetName = keyof typeof openAICompatiblePresets;
