hubnx Router runs inside your app, with no server in between: it is not a hosted service or a URL router.

It is the model layer of hubnx Agent as a package of its own, under the MIT license. It talks to the AI services your app's person chooses: Anthropic, OpenAI, any OpenAI-compatible service with its presets, OpenRouter, Ollama, LM Studio, and Sign in with ChatGPT.

Free ways in, so a person can start without paying: **Connect OpenRouter** in one click (OpenRouter's OAuth with PKCE; the person agrees on openrouter.ai and your app gets a key on their own account, with nothing to copy), OpenRouter's **free models** that call tools, each one's hosts checked so a model served on trial-only terms is never offered, with the day's free allowance, and **Groq's free plan**, which needs no card. It knows each model's price and what a call cost, offers the person's tiers (best, balanced, lowest cost) and the model to run on their own computer, times how fast a local model answers, and says whether a model sees pictures. Every call is a plain `fetch` from your own process.

Three entries:

- `@hubnx/router` runs in a browser, Node, Electron or a Tauri webview. It uses only `fetch`, `AbortSignal`, `TextDecoder` and `crypto`, never anything from `node:` (a test checks this).
- `@hubnx/router/node` holds what needs Node: Sign in with ChatGPT's callback server, `connectOpenRouter` (the verifier, the listener on both loopback addresses and the wait), this computer's chip, and the speed record's file in a data folder.
- `@hubnx/router/host` is for the part of your app that holds the person's keys. No key ever enters the package: its providers take only a `fetch`, `keyPlacement(route)` says where a route's key goes (`{ origin, header, format }`), and `fetchAddingKey(placement, getKey)` returns a `fetch` that adds it for that origin and refuses every other. `tradeOpenRouterCode` is here too, since its answer is a key; a host in another language reads the same trade from `openRouterKeyTrade`.

We want this to be the best way to let people use their own AI in your app, and we keep improving it as we build hubnx Agent. Which service or model would you need that isn't here? [Tell us in an issue](https://github.com/hubnx/router/issues).

`LICENSES/openclaw-MIT.txt` is OpenClaw's license, kept because the layer was written after reading theirs.
