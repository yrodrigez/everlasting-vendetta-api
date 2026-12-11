import { Hono } from "hono";
import type { Container } from "@infrastructure/di/container";
import { buildCalculateResetRaidReadinessScoreRoute } from "./calculate-rrs";

export function buildResetRoutes(container: Container): Hono {
    const resetRoutes = new Hono();

    resetRoutes.route("/", buildCalculateResetRaidReadinessScoreRoute(container));

    return resetRoutes;
}
