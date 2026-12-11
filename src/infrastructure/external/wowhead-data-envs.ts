/**
 * wowhead tooltip data environments (`dataEnv`) to try, in order.
 * Item ids are shared, so the first environment that knows the item wins:
 * classic (4), then TBC (5), then classic-plus (16), where wowhead keeps the
 * items added by Forever.
 */
export const WOWHEAD_DATA_ENVS = [4, 5, 16] as const;

export function nextWowheadDataEnv(env: number): number | undefined {
    const index = WOWHEAD_DATA_ENVS.indexOf(env as (typeof WOWHEAD_DATA_ENVS)[number]);
    return index === -1 ? undefined : WOWHEAD_DATA_ENVS[index + 1];
}
