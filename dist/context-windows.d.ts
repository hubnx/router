import type { ModelRoute } from "./routes.ts";
export declare function contextWindowOf(route: ModelRoute, model: string): {
    readonly tokens: number;
    readonly known: boolean;
};
