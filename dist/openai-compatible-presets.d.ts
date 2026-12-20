import type { OpenAICompatibleSettings } from "./openai-compatible.ts";
export type OpenAICompatiblePreset = Pick<OpenAICompatibleSettings, "displayName" | "baseUrl" | "requestCostInUsage" | "webSearch" | "answerFromThinking"> & {
    readonly needsKey: boolean;
    /** A runner on the person's own computer: its calls cost no money, so the spending cap skips them. */
    readonly runsOnThisComputer: boolean;
    /** The date a live call through this preset last succeeded, or null if none has yet. */
    readonly checkedLive: string | null;
    /**
     * A free plan with no card, whose use renews and may be used as the person likes (model-package.md › Routing on the
     * device › Free models marked): over its limits a call is refused, never charged. Where the person sees their limits.
     */
    readonly freePlan?: {
        readonly limitsPage: string;
    };
};
declare const paidServiceNames: {
    readonly moonshot: "Moonshot (Kimi)";
    readonly alibaba: "Alibaba Model Studio (Qwen)";
    readonly cerebras: "Cerebras";
    readonly fireworks: "Fireworks";
    readonly huggingface: "Hugging Face Inference Providers";
};
export declare function paidCompatiblePreset(service: keyof typeof paidServiceNames, baseUrl: `https://${string}`): OpenAICompatiblePreset;
export declare const openAICompatiblePresets: {
    readonly openrouter: {
        readonly displayName: "OpenRouter";
        readonly baseUrl: "https://openrouter.ai/api/v1";
        readonly requestCostInUsage: true;
        readonly webSearch: true;
        readonly needsKey: true;
        readonly runsOnThisComputer: false;
        readonly checkedLive: null;
    };
    readonly xai: {
        readonly displayName: "xAI";
        readonly baseUrl: "https://api.x.ai/v1";
        readonly needsKey: true;
        readonly runsOnThisComputer: false;
        readonly checkedLive: null;
    };
    readonly deepseek: {
        readonly displayName: "DeepSeek";
        readonly baseUrl: "https://api.deepseek.com/v1";
        readonly needsKey: true;
        readonly runsOnThisComputer: false;
        readonly checkedLive: null;
    };
    readonly mistral: {
        readonly displayName: "Mistral";
        readonly baseUrl: "https://api.mistral.ai/v1";
        readonly needsKey: true;
        readonly runsOnThisComputer: false;
        readonly checkedLive: null;
    };
    readonly groq: {
        readonly displayName: "Groq";
        readonly baseUrl: "https://api.groq.com/openai/v1";
        readonly needsKey: true;
        readonly runsOnThisComputer: false;
        readonly checkedLive: null;
        readonly freePlan: {
            readonly limitsPage: "https://console.groq.com/settings/limits";
        };
    };
    readonly google: {
        readonly displayName: "Google (Gemini)";
        readonly baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai";
        readonly needsKey: true;
        readonly runsOnThisComputer: false;
        readonly checkedLive: null;
    };
    readonly zai: {
        readonly displayName: "Z.ai (GLM)";
        readonly baseUrl: "https://api.z.ai/api/paas/v4";
        readonly needsKey: true;
        readonly runsOnThisComputer: false;
        readonly checkedLive: null;
    };
    readonly minimax: {
        readonly displayName: "MiniMax";
        readonly baseUrl: "https://api.minimax.io/v1";
        readonly needsKey: true;
        readonly runsOnThisComputer: false;
        readonly checkedLive: null;
    };
    readonly together: {
        readonly displayName: "Together AI";
        readonly baseUrl: "https://api.together.ai/v1";
        readonly needsKey: true;
        readonly runsOnThisComputer: false;
        readonly checkedLive: null;
    };
    readonly ollama: {
        readonly displayName: "Ollama";
        readonly baseUrl: "http://127.0.0.1:11434/v1";
        readonly needsKey: false;
        readonly runsOnThisComputer: true;
        readonly answerFromThinking: true;
        readonly checkedLive: "2026-11-13";
    };
    readonly lmstudio: {
        readonly displayName: "LM Studio";
        readonly baseUrl: "http://127.0.0.1:1234/v1";
        readonly needsKey: false;
        readonly runsOnThisComputer: true;
        readonly answerFromThinking: true;
        readonly checkedLive: null;
    };
};
export type OpenAICompatiblePresetName = keyof typeof openAICompatiblePresets;
export {};
