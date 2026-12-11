
import { InMemorySlidingWindowRateLimiter } from "@infrastructure/rate-limiter/in-memory-sliding-window-rate-limiter";
import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
describe('InMemorySlidingWindowRateLimiter', () => {
    beforeEach(() => {
        jest.useFakeTimers({
            now: new Date('2026-01-01T00:00:00Z')
        })
    })

    afterEach(() => {
        jest.clearAllTimers()
        jest.useRealTimers()
    })

    const createLimiter = (
        limits = [{ limit: 100, interval: 1000 }],
        maxConcurrent = 100
    ) => new InMemorySlidingWindowRateLimiter({
        limits,
        maxConcurrent
    })

    describe('Task execution', () => {
        it('should execute a task and return its result', async () => {
            const limiter = createLimiter()
            const task = jest.fn(async () => 'success')

            const result = await limiter.schedule(task)

            expect(result).toBe('success')
            expect(task).toHaveBeenCalledTimes(1)
        })

        it('should support tasks with different return types', async () => {
            const limiter = createLimiter()

            const results = await Promise.all([
                limiter.schedule(async () => 123),
                limiter.schedule(async () => 'hello'),
                limiter.schedule(async () => ({ id: 1 })),
                limiter.schedule(async () => true)
            ])

            expect(results).toEqual([
                123,
                'hello',
                { id: 1 },
                true
            ])
        })

        it('should propagate asynchronous errors', async () => {
            const limiter = createLimiter()

            await expect(
                limiter.schedule(async () => {
                    throw new Error('Request failed')
                })
            ).rejects.toThrow('Request failed')
        })

        it('should propagate synchronous errors', async () => {
            const limiter = createLimiter()

            await expect(
                limiter.schedule(() => {
                    throw new Error('Synchronous failure')
                })
            ).rejects.toThrow('Synchronous failure')
        })

        it('should execute tasks in FIFO order', async () => {
            const limiter = createLimiter(
                [{ limit: 100, interval: 1000 }],
                1
            )

            const executionOrder: number[] = []

            await Promise.all(
                Array.from({ length: 10 }, (_, i) =>
                    limiter.schedule(async () => {
                        executionOrder.push(i)
                    })
                )
            )

            expect(executionOrder).toEqual([
                0, 1, 2, 3, 4, 5, 6, 7, 8, 9
            ])
        })
    })

    describe('Sliding window', () => {
        it('should allow a burst of tasks within the limit', async () => {
            const limiter = createLimiter([
                { limit: 3, interval: 1000 }
            ])

            const task = jest.fn(async () => undefined)

            await Promise.all([
                limiter.schedule(task),
                limiter.schedule(task),
                limiter.schedule(task)
            ])

            expect(task).toHaveBeenCalledTimes(3)
            expect(jest.getTimerCount()).toBe(0)
        })

        it('should delay tasks when the rate limit is reached', async () => {
            const limiter = createLimiter([
                { limit: 3, interval: 1000 }
            ])

            const task = jest.fn(async () => undefined)

            const promises = Array.from({ length: 5 }, () =>
                limiter.schedule(task)
            )

            expect(task).toHaveBeenCalledTimes(3)

            await jest.advanceTimersByTimeAsync(999)

            expect(task).toHaveBeenCalledTimes(3)

            await jest.advanceTimersByTimeAsync(1)

            expect(task).toHaveBeenCalledTimes(5)

            await Promise.all(promises)
        })

        it('should expire each timestamp independently', async () => {
            const limiter = createLimiter([
                { limit: 2, interval: 1000 }
            ])

            const task = jest.fn(async () => undefined)

            // First request at 0ms
            await limiter.schedule(task)

            await jest.advanceTimersByTimeAsync(500)

            // Second request at 500ms
            await limiter.schedule(task)

            const third = limiter.schedule(task)
            const fourth = limiter.schedule(task)

            expect(task).toHaveBeenCalledTimes(2)

            // Only the first timestamp expires at 1000ms
            await jest.advanceTimersByTimeAsync(500)

            expect(task).toHaveBeenCalledTimes(3)

            await jest.advanceTimersByTimeAsync(499)

            expect(task).toHaveBeenCalledTimes(3)

            // Second timestamp expires at 1500ms
            await jest.advanceTimersByTimeAsync(1)

            expect(task).toHaveBeenCalledTimes(4)

            await Promise.all([third, fourth])
        })

        it('should not release rate limit permits when tasks finish', async () => {
            const limiter = createLimiter([
                { limit: 2, interval: 1000 }
            ])

            const task = jest.fn(async () => undefined)

            await limiter.schedule(task)
            await limiter.schedule(task)

            // Both previous tasks have finished,
            // but their timestamps still consume quota
            const pending = limiter.schedule(task)

            expect(task).toHaveBeenCalledTimes(2)

            await jest.advanceTimersByTimeAsync(999)

            expect(task).toHaveBeenCalledTimes(2)

            await jest.advanceTimersByTimeAsync(1)

            expect(task).toHaveBeenCalledTimes(3)

            await pending
        })
    })

    describe('Multiple windows', () => {
        it('should respect multiple rate limits simultaneously', async () => {
            const limiter = createLimiter([
                { limit: 2, interval: 1000 },
                { limit: 4, interval: 5000 }
            ])

            const task = jest.fn(async () => undefined)

            const promises = Array.from({ length: 7 }, () =>
                limiter.schedule(task)
            )

            // 0ms
            expect(task).toHaveBeenCalledTimes(2)

            // 1000ms
            await jest.advanceTimersByTimeAsync(1000)

            expect(task).toHaveBeenCalledTimes(4)

            // The short window has capacity again,
            // but the long window is still exhausted
            await jest.advanceTimersByTimeAsync(3999)

            expect(task).toHaveBeenCalledTimes(4)

            // 5000ms
            await jest.advanceTimersByTimeAsync(1)

            expect(task).toHaveBeenCalledTimes(6)

            // 6000ms
            await jest.advanceTimersByTimeAsync(1000)

            expect(task).toHaveBeenCalledTimes(7)

            await Promise.all(promises)
        })

        it('should support hourly limits', async () => {
            const limiter = createLimiter([
                { limit: 2, interval: 1000 },
                { limit: 3, interval: 3_600_000 }
            ])

            const task = jest.fn(async () => undefined)

            const promises = Array.from({ length: 4 }, () =>
                limiter.schedule(task)
            )

            expect(task).toHaveBeenCalledTimes(2)

            await jest.advanceTimersByTimeAsync(1000)

            expect(task).toHaveBeenCalledTimes(3)

            await jest.advanceTimersByTimeAsync(3_599_999 - 1000)

            expect(task).toHaveBeenCalledTimes(3)

            await jest.advanceTimersByTimeAsync(1)

            expect(task).toHaveBeenCalledTimes(4)

            await Promise.all(promises)
        })
    })

    describe('Concurrency', () => {
        it('should never exceed maxConcurrent', async () => {
            const limiter = createLimiter(
                [{ limit: 100, interval: 1000 }],
                2
            )

            let running = 0
            let peak = 0

            const task = jest.fn(async () => {
                running++
                peak = Math.max(peak, running)

                await new Promise<void>(resolve => {
                    setTimeout(resolve, 100)
                })

                running--
            })

            const promises = Array.from({ length: 10 }, () =>
                limiter.schedule(task)
            )

            expect(running).toBe(2)
            expect(task).toHaveBeenCalledTimes(2)

            await jest.advanceTimersByTimeAsync(500)

            await Promise.all(promises)

            expect(peak).toBe(2)
            expect(running).toBe(0)
            expect(task).toHaveBeenCalledTimes(10)
        })

        it('should release concurrency when a task fails', async () => {
            const limiter = createLimiter(
                [{ limit: 100, interval: 1000 }],
                1
            )

            const failingTask = limiter.schedule(async () => {
                throw new Error('Task failed')
            })

            const assertion = expect(failingTask)
                .rejects.toThrow('Task failed')

            const nextTask = jest.fn(async () => 'success')
            const pending = limiter.schedule(nextTask)

            await assertion

            await expect(pending).resolves.toBe('success')

            expect(nextTask).toHaveBeenCalledTimes(1)
        })

        it('should not consume rate limit permits while waiting for concurrency', async () => {
            const limiter = createLimiter(
                [{ limit: 2, interval: 1000 }],
                1
            )

            const task = jest.fn(async () => {
                await new Promise<void>(resolve => {
                    setTimeout(resolve, 100)
                })
            })

            const promises = [
                limiter.schedule(task),
                limiter.schedule(task),
                limiter.schedule(task)
            ]

            expect(task).toHaveBeenCalledTimes(1)

            await jest.advanceTimersByTimeAsync(100)

            expect(task).toHaveBeenCalledTimes(2)

            await jest.advanceTimersByTimeAsync(899)

            expect(task).toHaveBeenCalledTimes(2)

            await jest.advanceTimersByTimeAsync(1)

            expect(task).toHaveBeenCalledTimes(3)

            await jest.advanceTimersByTimeAsync(100)

            await Promise.all(promises)
        })
    })

    describe('Circular buffer', () => {
        it('should respect rate limits after multiple buffer rotations', async () => {
            const limiter = createLimiter([
                { limit: 2, interval: 1000 },
                { limit: 3, interval: 3000 }
            ])

            const start = Date.now()
            const executionTimes: number[] = []

            const promises = Array.from({ length: 8 }, () =>
                limiter.schedule(async () => {
                    executionTimes.push(Date.now() - start)
                })
            )

            await jest.advanceTimersByTimeAsync(6000)

            await Promise.all(promises)

            expect(executionTimes).toEqual([
                0,
                0,
                1000,
                3000,
                3000,
                4000,
                6000,
                6000
            ])
        })

        it('should correctly handle identical timestamps', async () => {
            const limiter = createLimiter([
                { limit: 3, interval: 1000 }
            ])

            const start = Date.now()
            const executionTimes: number[] = []

            const promises = Array.from({ length: 9 }, () =>
                limiter.schedule(async () => {
                    executionTimes.push(Date.now() - start)
                })
            )

            await jest.advanceTimersByTimeAsync(2000)

            await Promise.all(promises)

            expect(executionTimes).toEqual([
                0, 0, 0,
                1000, 1000, 1000,
                2000, 2000, 2000
            ])
        })
    })

    describe('Queue processing', () => {
        it('should not create multiple timers when the quota is exhausted', async () => {
            const limiter = createLimiter([
                { limit: 1, interval: 1000 }
            ])

            const task = jest.fn(async () => undefined)

            const promises = Array.from({ length: 5 }, () =>
                limiter.schedule(task)
            )

            expect(task).toHaveBeenCalledTimes(1)
            expect(jest.getTimerCount()).toBe(1)

            await jest.advanceTimersByTimeAsync(4000)

            await Promise.all(promises)

            expect(task).toHaveBeenCalledTimes(5)
            expect(jest.getTimerCount()).toBe(0)
        })

        it('should handle synchronous reentrancy without creating duplicate timers', async () => {
            const limiter = createLimiter([
                { limit: 1, interval: 1000 }
            ])

            const executionOrder: string[] = []
            const nested: Promise<void>[] = []

            const outer = limiter.schedule(async () => {
                executionOrder.push('A')

                nested.push(
                    limiter.schedule(async () => {
                        executionOrder.push('B')
                    })
                )

                nested.push(
                    limiter.schedule(async () => {
                        executionOrder.push('C')
                    })
                )
            })

            expect(executionOrder).toEqual(['A'])
            expect(jest.getTimerCount()).toBe(1)

            await jest.advanceTimersByTimeAsync(2000)

            await Promise.all([outer, ...nested])

            expect(executionOrder).toEqual([
                'A', 'B', 'C'
            ])

            expect(jest.getTimerCount()).toBe(0)
        })

        it('should accept new tasks after the queue has been drained', async () => {
            const limiter = createLimiter([
                { limit: 1, interval: 1000 }
            ])

            await limiter.schedule(async () => 'first')

            const second = limiter.schedule(async () => 'second')

            await jest.advanceTimersByTimeAsync(1000)

            await expect(second).resolves.toBe('second')

            await jest.advanceTimersByTimeAsync(1000)

            await expect(
                limiter.schedule(async () => 'third')
            ).resolves.toBe('third')
        })
    })

    describe('Configuration validation', () => {
        it.todo('should reject an empty limits array')
        it.todo('should reject non-positive limits')
        it.todo('should reject non-integer limits')
        it.todo('should reject non-positive intervals')
        it.todo('should reject non-finite intervals')
        it.todo('should reject non-positive maxConcurrent')
        it.todo('should reject non-integer maxConcurrent')
    })
})