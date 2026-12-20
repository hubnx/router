// hubnx Router's main entry: the model layer, for a browser, Node, Electron or a Tauri webview. It uses only web-standard
// APIs (fetch, AbortSignal, TextDecoder, crypto), never `node:` anything, directly or through a file it imports
// (browser-entry.test.ts checks it); what needs Node is in the entry `./node` (node.ts).
export * from "./types.ts";
export { anthropicProvider, type AnthropicSettings } from "./anthropic.ts";
export { openAICompatibleProvider, type OpenAICompatibleSettings } from "./openai-compatible.ts";
export { openAIResponsesProvider, type OpenAIResponsesSettings } from "./openai-responses.ts";
export { openAICompatiblePresets, type OpenAICompatiblePresetName } from "./openai-compatible-presets.ts";
export { credentialNeeded, freePlan, isModelRoute, modelRoutes, providerFor, routeName, routePayer, searchesTheWeb, staysOnThisComputer, type CredentialKind, type ModelRoute } from "./routes.ts";
export { keyPlacement, type KeyFormat, type KeyPlacement, type PlacedRoute } from "./keys.ts";
export { callCost, costFromPrice, reminderCostUsd, type CallCost } from "./cost.ts";
export { modelPrices, priceOn, searchPrices, type ModelPrice, type TokenPrices } from "./prices.ts";
export { contextWindowOf } from "./context-windows.ts";
export { contextTokensFor, downloadMinutes, firstLocalModel, keyedChoices, localModelFor, localModelsFitting, lowestCostModel, planModel, startingTier, type KeyedChoice, type LocalModel, type ModelTier, type TierChoice } from "./choices.ts";
export { contextModelName, ollamaModels, ollamaPlace, pullOllamaModel, ollamaModelSizes, deleteOllamaModel, withOllamaContext } from "./ollama.ts";
export { lmStudioModels, usableLmStudioModels, withLmStudioContext, type LmStudioModel } from "./lm-studio.ts";
export { knownWithoutGraphicsChip, slowReplySeconds, slowReplySecondsUnplaced, strongerQuickHere, withLocalSpeed, type LocalSpeeds, type Place, type SpeedSample } from "./local-speed.ts";
export { isFreeModelId, openRouterCatalog, openRouterFreeAllowance, openRouterFreeModels, trialOnlyHosts, trialOnlyTerms, type CatalogModel, type FreeAllowance, type FreeModel } from "./openrouter.ts";
export { openRouterCallbackPath, openRouterConnectAddress, openRouterConnectMinutes, openRouterKeyTrade } from "./openrouter-connect.ts";
export { huggingFaceCatalog, type HuggingFaceDecoder, type HuggingFaceRate } from "./hugging-face.ts";
export { cannotSeePicturesWords, pictureRefusal, seesPictures, type PictureSight } from "./sees-pictures.ts";
export { chatGPTPlanModels, type PlanModel } from "./chatgpt-models.ts";
