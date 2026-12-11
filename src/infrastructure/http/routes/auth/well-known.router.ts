import { TOKENS } from "@infrastructure/di/app.container";
import { Container } from "@infrastructure/di/container";
import { Hono } from "hono";

export function buildWellKnownRouter(container: Container) {
    const hono = new Hono();

    const wellKnownJwksUseCase = container.resolve(TOKENS.WellKnownJwksUseCase);
    hono.get("/jwks.json", (c) => {
        return c.json(wellKnownJwksUseCase.execute());
    });

    return hono;
}