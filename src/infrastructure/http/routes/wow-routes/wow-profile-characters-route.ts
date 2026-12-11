import { Hono } from "hono";
import { createRoute } from "@http/hono-adapter";
import {
    wowProfileCharactersSchema,
    WowProfileCharactersInput,
} from "@http/validators/schemas/wow-routes-schemas";
import type { Container } from "@infrastructure/di/container";
import { WOW_TOKENS } from "@infrastructure/di/wow/wow.container";

export function buildProfileCharactersRoute(container: Container): Hono {
    const wowRoutes = new Hono();

    wowRoutes.post(
        createRoute<WowProfileCharactersInput>(
            {
                functionName: "profile-characters",
                inputSchema: wowProfileCharactersSchema,
            },
            async ({ input: { access_token, realmSlug } }) => {
                const getUserToken = container.resolve(
                    WOW_TOKENS.GetUserOauthToken
                );
                const saveWowAccountUseCase = container.resolve(
                    WOW_TOKENS.SaveWowAccountUseCase
                );
                const getRealmCharactersUseCase = container.resolve(
                    WOW_TOKENS.GetRealmCharactersUseCase
                );
                const getFullCharactersUseCase = container.resolve(
                    WOW_TOKENS.GetFullCharactersUseCase
                );
                const syncWowAccountCharactersUseCase = container.resolve(
                    WOW_TOKENS.SyncWowAccountCharactersUseCase
                );

                const bnetToken = await getUserToken.execute(access_token);
                if (!bnetToken) {
                    throw new Error("Invalid or expired access token");
                }

                const accountId =
                    await saveWowAccountUseCase.execute(bnetToken);

                const accountCharacters =
                    await getRealmCharactersUseCase.execute({
                        accessToken: bnetToken,
                        realm: realmSlug,
                    });

                const eligibleCharacters = accountCharacters
                    .filter((char) => char.level >= 10)
                    .map((char) => ({
                        name: char.name,
                        realmSlug: char.realm.slug,
                        level: char.level,
                    }));

                const characters = await getFullCharactersUseCase.execute(
                    eligibleCharacters,
                    bnetToken
                );

                await syncWowAccountCharactersUseCase.execute(
                    characters,
                    accountId,
                    "bnet_oauth"
                );

                return {
                    success: true,
                    data: characters,
                };
            }
        )
    );

    return wowRoutes;
}
