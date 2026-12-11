import { upperBound } from "@utils/search";
import { RateLimiter } from "./rate-limiter";

export class InMemorySlidingWindowRateLimiter implements RateLimiter {
    private readonly taskQueue: Array<() => Promise<void>> = [];
    private timestamps: number[] = [];
    private head: number = 0;
    private size: number = 0;
    private capacity: number = 0;
    private timer: ReturnType<typeof setTimeout> | null = null;
    private runningCount: number = 0;
    private processing: boolean = false;
    private pausedUntil: number | null = null;

    public pause(time: number): void {
        this.pausedUntil = Math.max(0, (performance.now() + time), (this.pausedUntil || 0));
    }

    constructor(
        private readonly config: {
            limits: {
                limit: number,
                interval: number
            }[]
            maxConcurrent: number
        }) {
        this.capacity = Math.max(...this.config.limits.map(l => l.limit));
    }

    private pushTimestamp(timestamp: number) {
        if (this.size >= this.capacity) {
            this.head = (this.head + 1) % this.capacity;
        } else {
            this.size++;
        }

        this.timestamps[(this.head + this.size - 1) % this.capacity] = timestamp;
    }

    private getTimestamp(index: number): number {
        return this.timestamps[(this.head + index) % this.capacity];
    }

    private tryAcquire(): { valid: boolean, remaining: number, retryAfter: number } {
        const now = performance.now()

        const windows = this.config.limits.map(limit => {
            const windowStart = now - limit.interval;

            const lowestTimeStampIndex = upperBound(this.size, (i) => this.getTimestamp(i), windowStart, (a, b) => a - b);
            const remaining = limit.limit - (this.size - lowestTimeStampIndex);
            const retryAfter = remaining > 0 ? 0 : (this.getTimestamp(lowestTimeStampIndex)) + limit.interval - now;

            return { valid: remaining > 0, remaining, retryAfter };
        })

        const valid = windows.every(s => s.valid);
        const remaining = Math.min(...windows.map(s => s.remaining));
        const retryAfter = Math.max(...windows.map(s => s.retryAfter));

        if (valid) {
            this.pushTimestamp(now);
            return { valid, remaining: remaining - 1, retryAfter };
        }

        return { valid, remaining, retryAfter };
    }

    private resume() {
        this.timer = null;
        this.processQueue();
    }

    private scheduleWakeup(delay: number) {
        this.timer = setTimeout(() => {
            this.resume();
        }, delay);
    }

    private processQueue() {
        if (this.timer) return;
        if (this.processing) return;
        this.processing = true;
        try {

            while (this.taskQueue.length > 0 && this.runningCount < this.config.maxConcurrent) {
                if (this.pausedUntil && performance.now() < this.pausedUntil) {
                    this.scheduleWakeup(this.pausedUntil - performance.now());
                    return;
                }
                const { valid, retryAfter } = this.tryAcquire();
                if (!valid) {
                    this.scheduleWakeup(retryAfter);
                    return;
                }

                const task = this.taskQueue.shift();
                this.runningCount++;
                task?.().finally(() => {
                    this.runningCount--;
                    this.processQueue();
                });
            }
        } finally {
            this.processing = false;
        }
    }

    public async schedule<T>(fn: () => Promise<T>): Promise<T> {
        return new Promise<T>((resolve, reject) => {
            const task = async () => {
                try {
                    const result = await fn();
                    resolve(result);
                } catch (error) {
                    reject(error);
                }
            };

            this.taskQueue.push(task);
            this.processQueue();
        });
    }
}