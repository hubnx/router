// hubnx Router's main entry: the model layer, for a browser, Node, Electron or a Tauri webview. It uses only web-standard
// APIs (fetch, AbortSignal, TextDecoder, crypto), never `node:` anything, directly or through a file it imports
// (browser-entry.test.ts checks it); what needs Node is in the entry `./node` (node.ts).
export * from "./types.js";
export { anthropicProvider } from "./anthropic.js";
export { openAICompatibleProvider } from "./openai-compatible.js";
export { openAIResponsesProvider } from "./openai-responses.js";
export { openAICompatiblePresets } from "./openai-compatible-presets.js";
export { credentialNeeded, freePlan, isModelRoute, modelRoutes, providerFor, routeName, routePayer, searchesTheWeb, staysOnThisComputer } from "./routes.js";
export { keyPlacement } from "./keys.js";
export { callCost, costFromPrice, reminderCostUsd } from "./cost.js";
export { modelPrices, priceOn, searchPrices } from "./prices.js";
export { contextWindowOf } from "./context-windows.js";
export { contextTokensFor, downloadMinutes, firstLocalModel, keyedChoices, localModelFor, localModelsFitting, lowestCostModel, planModel, startingTier } from "./choices.js";
export { contextModelName, ollamaModels, ollamaPlace, pullOllamaModel, ollamaModelSizes, deleteOllamaModel, withOllamaContext } from "./ollama.js";
export { lmStudioModels, usableLmStudioModels, withLmStudioContext } from "./lm-studio.js";
export { knownWithoutGraphicsChip, slowReplySeconds, slowReplySecondsUnplaced, strongerQuickHere, withLocalSpeed } from "./local-speed.js";
export { isFreeModelId, openRouterCatalog, openRouterFreeAllowance, openRouterFreeModels, trialOnlyHosts, trialOnlyTerms } from "./openrouter.js";
export { openRouterCallbackPath, openRouterConnectAddress, openRouterConnectMinutes, openRouterKeyTrade } from "./openrouter-connect.js";
export { huggingFaceCatalog } from "./hugging-face.js";
export { cannotSeePicturesWords, pictureRefusal, seesPictures } from "./sees-pictures.js";
export { chatGPTPlanModels } from "./chatgpt-models.js";
