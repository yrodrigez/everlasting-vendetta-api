export function upperBound<T>(length: number, get: (index: number) => T, target: T, comparator: (a: T, b: T) => number): number {
    let left = 0;
    let right = length - 1;

    while (left <= right) {
        const mid = Math.floor((left + right) / 2);
        const comparison = comparator(get(mid), target);

        if (comparison <= 0) left = mid+1;
        else right = mid-1;
    }

    return left;
}