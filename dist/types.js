// The model layer's one interface. Every provider (OpenAI-compatible, Anthropic, Google, and the
// subscription routes) turns a ModelRequest into the same stream of ModelEvents, so the agent loop never
// knows which company answered. Memory and persona live in plain files, never in a provider, so switching
// model loses nothing (docs/decisions/models-and-imports.md).
/** Every model failure is one of these, so the loop can tell the person what happened and what to do. */
export class ModelError extends Error {
    kind;
    provider;
    status;
    /**
     * What the failed reply had used when it failed, if the provider said: a billed reply that ends in an
     * error still counts toward the spending cap. Null when nothing was reported; the cap then assumes the worst.
     */
    usage;
    /** How long the provider asked us to wait before trying again (its `Retry-After`), when it said. */
    retryAfterMs;
    /**
     * For a `spending_cap` refusal, which limit refused: the person's monthly cap, or one schedule's own limit.
     * Null when the cap couldn't be checked at all (a busy record, a model with no price): a passing problem or
     * a setting, never a reason to pause a schedule for the month (the schedules review, 2026-11-13).
     */
    /** Which limit refused it: the month's cap, a schedule's own, or the extra a task was allowed past the cap. */
    spendingLimit;
    /** For a refusal at a limit: what the refused call could have cost, and what had been spent (step 3's review, core 1). */
    refusedUsd;
    constructor(options) {
        super(`${options.provider}: ${options.message}`, { cause: options.cause });
        this.name = "ModelError";
        this.kind = options.kind;
        this.provider = options.provider;
        this.status = options.status ?? null;
        this.usage = options.usage ?? null;
        this.retryAfterMs = options.retryAfterMs ?? null;
        this.spendingLimit = options.spendingLimit ?? null;
        this.refusedUsd = options.refusedUsd ?? null;
    }
    /** The same failure, carrying the usage seen before it. */
    withUsage(usage) {
        if (usage === null || this.usage !== null)
            return this;
        const copy = new ModelError({ kind: this.kind, provider: this.provider, message: this.message.slice(this.provider.length + 2), usage, retryAfterMs: this.retryAfterMs, ...(this.spendingLimit ? { spendingLimit: this.spendingLimit } : {}), cause: this.cause });
        Object.defineProperty(copy, "status", { value: this.status });
        return copy;
    }
}
