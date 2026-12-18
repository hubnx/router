// The provider for every service that speaks OpenAI's Chat Completions format: OpenRouter, local runners
// (Ollama, LM Studio, llama.cpp) and many others (presets in openai-compatible-presets.ts). OpenAI itself has
// its own provider (openai-responses.ts): only its Responses API reports cache writes and takes Sign in with ChatGPT.
// One provider for all of them is why OpenClaw's 67 model plugins aren't rewritten (docs/port/ledger.csv).
// It's plain fetch, without OpenAI's library: the format is a stable public one, and fewer packages means
// fewer to trust in an app that holds people's keys.
import { isFreeModelId } from "./openrouter.js";
import { postForStream, readJsonEvents } from "./http.js";
import { settleToolCall } from "./tool-calls.js";
import { ModelError, } from "./types.js";
export function openAICompatibleProvider(settings) {
    const send = settings.fetch ?? fetch;
    return {
        displayName: settings.displayName,
        ...(settings.webSearch ? { webSearch: "capped" } : {}),
        async *stream(request) {
            const body = await postForStream({
                provider: settings.displayName,
                url: `${settings.baseUrl}/chat/completions`,
                headers: { ...settings.extraHeaders },
                body: requestBody(settings, request),
                signal: request.signal,
                fetch: send,
            });
            yield* readCompletionStream(settings.displayName, body, request.signal, { answerFromThinking: settings.answerFromThinking === true });
        },
    };
}
export function requestBody(settings, request) {
    // A free model's call never carries OpenRouter's web search: each search is charged to credits (its web search page,
    // 2026-12-18), and a free model is chosen so that nothing is.
    const searching = Boolean(request.webSearch && settings.webSearch && !isFreeModelId(request.model));
    const tools = [...request.tools.map(toWireTool), ...(searching ? [{ type: "openrouter:web_search" }] : [])];
    return {
        model: request.model,
        messages: [{ role: "system", content: request.system }, ...request.messages.filter((message) => !isEmptyAssistantTurn(message)).map(toWireMessage)],
        ...(tools.length > 0 ? { tools } : {}),
        // OpenRouter's cap on its server tools in one request: its `max_uses` reaches only Anthropic's models.
        ...(searching && request.webSearch ? { max_tool_calls: request.webSearch.maxUses } : {}),
        max_tokens: request.maxOutputTokens,
        stream: true,
        // Without this the stream carries no token counts, and the spending cap would be blind.
        stream_options: { include_usage: true },
        ...(settings.requestCostInUsage ? { usage: { include: true } } : {}),
    };
}
function toWireMessage(message) {
    switch (message.role) {
        case "user": {
            const onlyText = message.content.every((part) => part.type === "text");
            // Some local runners accept only a plain string, so text-only turns are sent as one.
            if (onlyText)
                return { role: "user", content: message.content.map((part) => part.text).join("\n\n") };
            return {
                role: "user",
                content: message.content.map((part) => part.type === "text"
                    ? { type: "text", text: part.text }
                    : { type: "image_url", image_url: { url: `data:${part.mediaType};base64,${part.base64}` } }),
            };
        }
        case "assistant": {
            // A held-back call is sent too, so its error answer has a call to answer. Its input is sent only if it
            // parses, since some runners parse what they're sent back.
            const calls = [
                ...message.toolCalls.map((call) => ({ id: call.id, name: call.name, arguments: JSON.stringify(call.input) })),
                ...(message.heldBackCalls ?? []).map((call) => ({ id: call.id, name: call.name, arguments: isJson(call.rawInput) ? call.rawInput : "{}" })),
            ];
            return {
                role: "assistant",
                content: message.text === "" ? null : message.text,
                // DeepSeek refuses a tool conversation unless each turn's reasoning comes back with it.
                ...(message.replay?.format === "chat-completions" && message.replay.reasoningContent !== "" ? { reasoning_content: message.replay.reasoningContent } : {}),
                ...(calls.length > 0
                    ? { tool_calls: calls.map((call) => ({ id: call.id, type: "function", function: { name: call.name, arguments: call.arguments } })) }
                    : {}),
            };
        }
        case "tool":
            // Chat Completions has no failure flag on a tool result, so a failure says so in words.
            return {
                role: "tool",
                tool_call_id: message.toolCallId,
                content: message.outcome === "failed" ? `The tool failed: ${message.output}` : message.output,
            };
    }
}
function toWireTool(tool) {
    return { type: "function", function: { name: tool.name, description: tool.description, parameters: tool.inputSchema } };
}
/** An assistant turn with neither words nor calls (a reasoning model that spent its budget thinking): strict servers refuse `content: null` without calls, so it isn't sent. */
function isEmptyAssistantTurn(message) {
    return message.role === "assistant" && message.text === "" && message.toolCalls.length === 0 && (message.heldBackCalls?.length ?? 0) === 0;
}
function isJson(text) {
    try {
        JSON.parse(text);
        return true;
    }
    catch {
        return false;
    }
}
/** Turns the streamed chunks into ModelEvents: text as it arrives, each tool call once it's complete. */
export async function* readCompletionStream(provider, body, signal, options = {}) {
    // A tool call's id and name come in its first chunk and its arguments in pieces after, matched by index.
    const toolCalls = new Map();
    let finishReason = null;
    let usage = null;
    let reasoningContent = "";
    let thinking = "";
    let wroteText = false;
    const sources = new Map();
    try {
        for await (const event of readJsonEvents(provider, body, signal, { endMarker: "[DONE]" })) {
            const chunk = event.data;
            if (chunk.usage)
                usage = toUsage(provider, chunk.usage);
            if (chunk.error) {
                throw new ModelError({ kind: "overloaded", provider, message: chunk.error.message ?? "The provider reported an error mid-reply" });
            }
            const choice = chunk.choices?.[0];
            if (choice?.delta?.content) {
                wroteText = true;
                yield { type: "text", delta: choice.delta.content };
            }
            if (choice?.delta?.reasoning_content)
                reasoningContent += choice.delta.reasoning_content;
            if (choice?.delta?.reasoning)
                thinking += choice.delta.reasoning;
            for (const note of [...(choice?.delta?.annotations ?? []), ...(choice?.message?.annotations ?? [])]) {
                const cited = note.type === "url_citation" ? note.url_citation : undefined;
                if (typeof cited?.url === "string" && !sources.has(cited.url))
                    sources.set(cited.url, typeof cited.title === "string" && cited.title !== "" ? cited.title : cited.url);
            }
            for (const piece of choice?.delta?.tool_calls ?? []) {
                const known = toolCalls.get(piece.index);
                if (!known) {
                    toolCalls.set(piece.index, { id: piece.id ?? null, name: piece.function?.name ?? "", arguments: piece.function?.arguments ?? "" });
                    continue;
                }
                // A second call can't share an index: merged, one call's input would run under the other's name.
                if (piece.id && known.id !== null && piece.id !== known.id) {
                    throw new ModelError({ kind: "malformed_response", provider, message: "Two tool calls arrived under one index" });
                }
                known.id ??= piece.id ?? null;
                if (known.name === "" && piece.function?.name)
                    known.name = piece.function.name;
                known.arguments += piece.function?.arguments ?? "";
            }
            if (choice?.finish_reason)
                finishReason = choice.finish_reason;
        }
        // A stream that just stops, with no reason given, broke off: its calls may be incomplete.
        if (finishReason === null)
            throw new ModelError({ kind: "network", provider, message: "The reply stream ended before the reply did" });
    }
    catch (error) {
        // A billed reply that fails still counts toward the cap, when the service said what it used.
        throw error instanceof ModelError ? error.withUsage(usage) : error;
    }
    if (usage === null) {
        // Every service we support reports usage when asked (stream_options above). Missing counts would let
        // spending go uncounted, so it's an error, never a silent zero.
        throw new ModelError({ kind: "malformed_response", provider, message: "The reply carried no token counts" });
    }
    const stopReason = toStopReason(provider, finishReason, toolCalls.size, usage);
    // Qwen 3.5 on Ollama can leave its whole answer in its thinking, its words empty (ollama#18916: 4 runs in 6 on
    // qwen3.5:9b): the thinking is the reply then, rather than none.
    const answerInThinking = options.answerFromThinking === true && stopReason === "finished" && !wroteText && (thinking || reasoningContent).trim();
    if (answerInThinking)
        yield { type: "text", delta: answerInThinking };
    // The searches OpenRouter ran (counted for the turn), and the pages the reply cites.
    for (let search = 0; search < (usage.webSearches ?? 0); search++)
        yield { type: "web_search" };
    for (const [url, title] of sources)
        yield { type: "source", url, title };
    for (const [index, call] of [...toolCalls.entries()].sort(([a], [b]) => a - b)) {
        // A server that sends no id gets a random one, never `call_0`: two waiting cards from different conversations must
        // never share an id (step 3's review, telegram 2).
        yield settleToolCall({ id: call.id || `call_${crypto.randomUUID()}`, name: call.name, rawInput: call.arguments }, stopReason);
    }
    yield { type: "done", stopReason, usage, ...(reasoningContent !== "" ? { replay: { format: "chat-completions", reasoningContent } } : {}) };
}
function toStopReason(provider, finishReason, toolCallCount, usage) {
    if (finishReason === "length")
        return "max_tokens";
    if (finishReason === "content_filter")
        return "refused";
    // Some local runners report "stop" even when they made tool calls; the calls are what count.
    if (toolCallCount > 0)
        return "tool_calls";
    // Saying it made tool calls but sending none would leave the loop waiting for calls that never come.
    if (finishReason === "tool_calls")
        throw new ModelError({ kind: "malformed_response", provider, message: "The reply said it made tool calls but sent none", usage });
    return "finished";
}
function toUsage(provider, wire) {
    if (typeof wire.prompt_tokens !== "number")
        throw new ModelError({ kind: "malformed_response", provider, message: "The reply's token counts had no input count" });
    const completion = wire.completion_tokens ?? 0;
    return {
        inputTokens: wire.prompt_tokens,
        // Some services (xAI) may count reasoning outside completion_tokens; whatever the total holds beyond the
        // input is billed as output, so the larger of the two is taken.
        outputTokens: typeof wire.total_tokens === "number" ? Math.max(completion, wire.total_tokens - wire.prompt_tokens) : completion,
        cachedInputTokens: wire.prompt_tokens_details?.cached_tokens ?? 0,
        // Undocumented for Chat Completions; read under the Responses API's name if a service sends it.
        cacheWriteInputTokens: typeof wire.prompt_tokens_details?.cache_write_tokens === "number" ? wire.prompt_tokens_details.cache_write_tokens : null,
        reportedCostUsd: typeof wire.cost === "number" ? wire.cost : null,
        ...(wire.server_tool_use_details?.web_search_requests ? { webSearches: wire.server_tool_use_details.web_search_requests } : {}),
    };
}
