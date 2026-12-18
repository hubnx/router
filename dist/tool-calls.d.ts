import type { ModelEvent, StopReason } from "./types.ts";
export type StreamedToolCall = {
    readonly id: string;
    readonly name: string;
    readonly rawInput: string;
};
export declare function settleToolCall(call: StreamedToolCall, stopReason: StopReason): ModelEvent & {
    type: "tool_call" | "bad_tool_call";
};
