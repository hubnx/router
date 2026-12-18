export type ServerSentEvent = {
    readonly event: string | null;
    readonly data: string;
};
export declare function readServerSentEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<ServerSentEvent>;
