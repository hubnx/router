// hubnx Router's Node entry (`@hubnx/router/node`): what needs Node or Electron's Node, never a browser. Sign in with
// ChatGPT's callback server, this computer's chip, and the speed record's file in the data folder.
export { chatGPTSession, chatGptUsagePage, newHostId, signInWithChatGPT, signOutOfChatGPT, type ChatGPTCredential } from "./chatgpt-sign-in.ts";
export { firstLocalModelForThisComputer, isAppleSilicon, localModelForThisComputer, localModelsFittingThisComputer } from "./this-computer.ts";
export { noteLocalSpeed, readLocalSpeeds, type WriteWhole } from "./local-speed-file.ts";
export { connectOpenRouter, type ConnectOpenRouterOptions, type ConnectPages } from "./connect-openrouter.ts";
