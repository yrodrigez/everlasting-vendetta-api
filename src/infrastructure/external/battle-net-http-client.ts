import { type RateLimiter } from "@infrastructure/rate-limiter/rate-limiter";

export class BattleNetHttpClient {
    constructor(
        private readonly limiter: RateLimiter
    ) { }

    private parseRetryAfter(value: string | null, retry: number) {
        const backoff = 1000 * 2 ** retry;
        const jitter = backoff * 0.2 * Math.random();
        const minWait = backoff + jitter

        if (!value) {
            return minWait
        }

        if (/^\d+s?$/.test(value)) {
            const number = parseInt(value, 10);
            return Math.max(minWait, number * 1000);
        }

        const date = new Date(value);
        if (date && !isNaN(date.getTime())) {
            return Math.max(minWait, date.getTime() - Date.now());
        }

        return minWait;
    }

    private async withRetries(fn: (retry: number) => Promise<Response>): Promise<Response> {
        const maxRetries = 3;
        for (let i = 0; i < maxRetries; i++) {
            const response = await fn(i);
            if (response.status !== 429) return response;
        }

        throw new Error('Rate limit exceeded after multiple retries.')
    }

    public fetch(...args: Parameters<typeof fetch>): Promise<Response> {
        const [url, options = {}] = args;
        const originalSignals = options.signal ? [options.signal] : [];

        return this.withRetries((retry) => this.limiter.schedule(async () => {

            const timeoutSignal = AbortSignal.timeout(10_000);
            const signal = AbortSignal.any([
                timeoutSignal,
                ...originalSignals
            ])

            const response = await fetch(url, { ...options, signal });
            if (response.status === 429) {
                // Handle rate limit exceeded
                const retryAfter = response.headers.get('retry-after');
                this.limiter.pause(this.parseRetryAfter(retryAfter, retry));
                await response.body?.cancel().catch(() => { });
                return response;
            }

            return response;
        }));
    }
}