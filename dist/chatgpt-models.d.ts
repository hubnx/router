export type PlanModel = {
    readonly model: string;
    readonly name: string;
};
/** Null when the catalog can't be read; the plan's own models otherwise, the first its default. */
export declare function chatGPTPlanModels(options?: {
    readonly fetch?: typeof fetch;
    readonly baseUrl?: string;
}): Promise<readonly PlanModel[] | null>;
