export interface RateLimiter {
    schedule<T>(fn: () => Promise<T>): Promise<T>
    pause: (delay: number) => void
}