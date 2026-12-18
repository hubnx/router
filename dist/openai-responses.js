// The provider for OpenAI's Responses API, for both ways of paying OpenAI: an API key, and a ChatGPT plan
// through Sign in with ChatGPT, which works only through this API. Stateless: `store: false`, the whole
// conversation sent each turn, so nothing of the person's is kept on OpenAI's side by our request. Facts
// behind it: OpenAI's developer pages.
import { openAIBase } from "./addresses.js";
import { postForStream, readJsonEvents } from "./http.js";
import { settleToolCall } from "./tool-calls.js";
import { ModelError, } from "./types.js";
const replayFormat = "openai-responses";
/** Sign in with ChatGPT takes functions only inside a namespace; ours is one namespace for all of hubnx Agent's tools. */
const planNamespace = "surehand";
export function openAIResponsesProvider(settings) {
    return {
        displayName: settings.displayName,
        // A plan's preview refuses `max_tool_calls`, so its searches can't be capped by the request.
        webSearch: settings.payer === "chatgpt_plan" ? "uncapped" : "capped",
        async *stream(request) {
            const body = await postForStream({
                provider: settings.displayName,
                url: `${settings.baseUrl ?? openAIBase}/responses`,
                headers: {},
                body: requestBody(settings.payer, request),
                signal: request.signal,
                fetch: settings.fetch ?? fetch,
                errorKindFromBody,
            });
            yield* readResponseStream(settings.displayName, body, request.signal);
        },
    };
}
export function requestBody(payer, request) {
    const functions = request.tools.map(toWireFunction);
    const ours = functions.length === 0 ? [] : payer === "chatgpt_plan" ? [{ type: "namespace", name: planNamespace, description: "hubnx Agent's tools", tools: functions }] : functions;
    // OpenAI's hosted search beside our tools; `max_tool_calls` counts only built-in tools, so it caps the searches.
    const tools = request.webSearch ? [...ours, { type: "web_search" }] : ours;
    return {
        model: request.model,
        ...(request.system !== "" ? { instructions: request.system } : {}),
        input: toWireInput(payer, request.messages),
        ...(tools.length === 0 ? {} : { tools }),
        ...(request.webSearch && payer === "api_key" ? { max_tool_calls: request.webSearch.maxUses } : {}),
        // The plan's preview refuses an output limit; its own limits apply instead.
        ...(payer === "api_key" ? { max_output_tokens: request.maxOutputTokens } : {}),
        store: false,
        stream: true,
    };
}
function toWireFunction(tool) {
    // Not strict: strict mode needs every schema closed and fully required, which tools from MCP servers aren't.
    return { type: "function", name: tool.name, description: tool.description, parameters: tool.inputSchema, strict: false };
}
/** Our messages as Responses input items, oldest first. Built the same way every turn, so earlier items never change. */
export function toWireInput(payer, messages) {
    const namespace = payer === "chatgpt_plan" ? { namespace: planNamespace } : {};
    return messages.flatMap((message) => {
        switch (message.role) {
            case "user":
                return [
                    {
                        type: "message",
                        role: "user",
                        content: message.content.map((part) => part.type === "text"
                            ? { type: "input_text", text: part.text }
                            : { type: "input_image", image_url: `data:${part.mediaType};base64,${part.base64}` }),
                    },
                ];
            case "assistant":
                // OpenAI's own record of the turn goes back exactly as it came, encrypted reasoning and all, in order.
                if (message.replay?.format === replayFormat)
                    return [...message.replay.items];
                return [
                    ...(message.text === "" ? [] : [{ type: "message", role: "assistant", content: [{ type: "output_text", text: message.text }] }]),
                    ...message.toolCalls.map((call) => ({ type: "function_call", call_id: call.id, name: call.name, arguments: JSON.stringify(call.input), ...namespace })),
                    // A held-back call goes too, so its error answer has a call to answer.
                    ...(message.heldBackCalls ?? []).map((call) => ({ type: "function_call", call_id: call.id, name: call.name, arguments: call.rawInput, ...namespace })),
                ];
            case "tool":
                // A function result has no failure flag, so a failure says so in words.
                return [
                    {
                        type: "function_call_output",
                        call_id: message.toolCallId,
                        output: message.outcome === "failed" ? `The tool failed: ${message.output}` : message.output,
                        ...namespace,
                    },
                ];
        }
    });
}
/** Turns the streamed events into ModelEvents: text as it arrives, tool calls and the turn's record at the end. */
export async function* readResponseStream(provider, body, signal) {
    const finishedItems = new Map();
    let searches = 0;
    const calls = new Map();
    let final = null;
    let terminal = null;
    for await (const { data } of readJsonEvents(provider, body, signal)) {
        const event = data;
        switch (event.type) {
            case "response.output_text.delta":
            case "response.refusal.delta":
                // A refusal's words are shown too: they say why.
                yield { type: "text", delta: event.delta };
                break;
            case "response.output_item.added":
                if (event.item.type === "function_call") {
                    calls.set(event.output_index, { callId: String(event.item.call_id ?? ""), name: String(event.item.name ?? ""), arguments: "" });
                }
                break;
            case "response.function_call_arguments.delta": {
                const call = calls.get(event.output_index);
                if (call)
                    call.arguments += event.delta;
                break;
            }
            case "response.output_item.done":
                // The finished item is the one to keep: the copy in `.added` may lack its encrypted reasoning.
                finishedItems.set(event.output_index, event.item);
                // Only a search is billed as one; opening a page or finding in it isn't (OpenAI's pricing).
                if (event.item.type === "web_search_call") {
                    if ((event.item.action?.type ?? "search") === "search") {
                        searches++;
                        yield { type: "web_search" };
                    }
                    else
                        yield { type: "web_read" };
                }
                if (event.item.type === "message")
                    for (const source of citationsIn(event.item))
                        yield { type: "source", ...source };
                if (event.item.type === "function_call") {
                    calls.set(event.output_index, { callId: String(event.item.call_id ?? ""), name: String(event.item.name ?? ""), arguments: String(event.item.arguments ?? "") });
                }
                break;
            case "response.completed":
                terminal = "completed";
                final = event.response;
                break;
            case "response.incomplete":
                terminal = "incomplete";
                final = event.response;
                break;
            case "response.failed":
                terminal = "failed";
                final = event.response;
                break;
            case "error":
                throw new ModelError({ kind: errorKindForCode(event.code), provider, message: event.message ?? event.code ?? "The service reported an error mid-reply" });
            default:
                break; // created, in_progress, reasoning summaries, and event types added later
        }
    }
    if (terminal === null || final === null)
        throw new ModelError({ kind: "network", provider, message: "The reply stream ended before the reply did" });
    // A billed reply that fails still counts toward the cap, when it says what it used.
    const used = final.usage ? toUsage(final.usage) : null;
    if (terminal === "failed") {
        throw new ModelError({ kind: errorKindForCode(final.error?.code), provider, message: final.error?.message ?? final.error?.code ?? "The reply failed", usage: used });
    }
    let stopReason;
    try {
        stopReason = toStopReason(provider, terminal, final, [...finishedItems.values()], calls.size);
    }
    catch (error) {
        throw error instanceof ModelError ? error.withUsage(used) : error;
    }
    if (!final.usage)
        throw new ModelError({ kind: "malformed_response", provider, message: "The reply carried no token counts" });
    // A call cut off before its item finished still goes in the record, so the loop's error answer has a call to answer.
    const indexes = [...new Set([...finishedItems.keys(), ...calls.keys()])].sort((a, b) => a - b);
    const items = indexes.map((index) => {
        const call = calls.get(index);
        return finishedItems.get(index) ?? { type: "function_call", call_id: call?.callId, name: call?.name, arguments: call?.arguments };
    });
    for (const index of indexes) {
        const call = calls.get(index);
        if (call)
            yield settleToolCall({ id: call.callId, name: call.name, rawInput: call.arguments }, stopReason);
    }
    yield { type: "done", stopReason, usage: { ...toUsage(final.usage), ...(searches > 0 ? { webSearches: searches } : {}) }, replay: { format: replayFormat, items } };
}
/** The pages a message cites: its `url_citation` annotations (OpenAI's web search guide), each once. */
function citationsIn(item) {
    const seen = new Map();
    for (const part of Array.isArray(item.content) ? item.content : []) {
        for (const note of part.annotations ?? []) {
            if (note.type === "url_citation" && typeof note.url === "string" && !seen.has(note.url))
                seen.set(note.url, typeof note.title === "string" && note.title !== "" ? note.title : note.url);
        }
    }
    return [...seen].map(([url, title]) => ({ url, title }));
}
function toStopReason(provider, terminal, final, items, callCount) {
    if (terminal === "incomplete") {
        const reason = final.incomplete_details?.reason;
        if (reason === "max_output_tokens")
            return "max_tokens";
        if (reason === "content_filter")
            return "refused";
        throw new ModelError({ kind: "malformed_response", provider, message: `The reply stopped for a reason hubnx Agent doesn't handle yet: ${reason ?? "none given"}` });
    }
    const refused = items.some((item) => item.type === "message" && Array.isArray(item.content) && item.content.some((part) => part.type === "refusal"));
    if (refused)
        return "refused";
    return callCount > 0 ? "tool_calls" : "finished";
}
function toUsage(wire) {
    // OpenAI's input_tokens already includes the tokens read from and written to the cache.
    const written = wire.input_tokens_details?.cache_write_tokens;
    return {
        inputTokens: wire.input_tokens ?? 0,
        outputTokens: wire.output_tokens ?? 0,
        cachedInputTokens: wire.input_tokens_details?.cached_tokens ?? 0,
        cacheWriteInputTokens: typeof written === "number" ? written : null,
        reportedCostUsd: null,
    };
}
const billingCodes = new Set(["insufficient_quota", "credit_balance_exhausted", "organization_spend_limit_exceeded", "project_spend_limit_exceeded", "organization_usage_limit_exceeded"]);
function errorKindForCode(code) {
    if (code && billingCodes.has(code))
        return "billing";
    switch (code) {
        case "rate_limit_exceeded":
        case "rate_limit_error":
        case "slow_down":
            return "rate_limited";
        // The plan's allowance for now: it comes back with time (hours, not minutes), or the person raises it in ChatGPT.
        case "subscription_sharing_usage_limit_exceeded":
            return "plan_limit";
        case "server_error":
        case "server_is_overloaded":
        case "service_unavailable_error":
            return "overloaded";
        case "invalid_api_key":
            return "auth";
        default:
            return "bad_request";
    }
}
/**
 * OpenAI sends running out of credit, and a ChatGPT plan's used-up allowance, as a 429, the same status as a rate
 * limit; only the body tells them apart.
 */
function errorKindFromBody(body) {
    try {
        const parsed = JSON.parse(body);
        for (const code of [parsed.error?.code, parsed.error?.type]) {
            if (code && billingCodes.has(code))
                return "billing";
            if (code === "subscription_sharing_usage_limit_exceeded")
                return errorKindForCode(code);
        }
    }
    catch {
        // Not JSON (the plan route can answer `{"detail": …}` or plain text): the status decides.
    }
    return undefined;
}
