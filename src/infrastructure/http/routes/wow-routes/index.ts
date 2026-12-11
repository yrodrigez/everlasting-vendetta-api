import { Hono } from "hono";
import { createAuthMiddleware } from "@http/middleware/auth.middleware";
import { AUTH_TOKENS } from "@infrastructure/di/auth/auth.container";
import type { Container } from "@infrastructure/di/container";
import { buildCharacterAvatarRoute } from "./character-avatar-route";
import { buildUserCharactersRoute } from "./characters-route";
import { buildWowItemRoute } from "./item-route";
import { buildRosterRoute } from "./roster-route";
import { buildWowCharacterRoute } from "./wow-character-route";
import { buildProfileCharactersRoute } from "./wow-profile-characters-route";

export function buildWowRoutes(container: Container): Hono {
    const hono = new Hono();
    hono.use(
        "*",
        createAuthMiddleware(container.resolve(AUTH_TOKENS.JwtTokenGenerator))
    );
    hono.route("/profile/characters", buildProfileCharactersRoute(container));
    hono.route("/user/characters", buildUserCharactersRoute(container));
    hono.route("/item", buildWowItemRoute(container));
    hono.route("/character/avatar", buildCharacterAvatarRoute(container));
    hono.route("/character", buildWowCharacterRoute(container));
    hono.route("/roster", buildRosterRoute(container));

    return hono;
}
