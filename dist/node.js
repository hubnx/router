// hubnx Router's Node entry (`@hubnx/router/node`): what needs Node or Electron's Node, never a browser. Sign in with
// ChatGPT's callback server, this computer's chip, and the speed record's file in the data folder.
export { chatGPTSession, chatGptUsagePage, newHostId, signInWithChatGPT, signOutOfChatGPT } from "./chatgpt-sign-in.js";
export { firstLocalModelForThisComputer, isAppleSilicon, localModelForThisComputer, localModelsFittingThisComputer } from "./this-computer.js";
export { noteLocalSpeed, readLocalSpeeds } from "./local-speed-file.js";
export { connectOpenRouter } from "./connect-openrouter.js";
