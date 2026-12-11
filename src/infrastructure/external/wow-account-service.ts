import { WowUserProfile } from "../../domain/entities/wow/wow-user-profile";
import { BlizzardApiError } from "../../domain/errors/blizzard-api-error";
import { type IWowAccountService } from "../../domain/repositories/i-wow-account-service";
import { BattleNetHttpClient } from "./battle-net-http-client";
import BlizzardApi from "./blizzard-api";
import { findNamespace } from "@infrastructure/environment";
import { FOREVER_REALM } from "@domain/entities/wow/forever-realm";
import { withForeverIdentity } from "./forever-character";

type BlizzardUserProfile = {
    wow_accounts?: { characters?: Record<string, unknown>[] }[];
};

function withForeverCharacters(profile: BlizzardUserProfile) {
    return {
        ...profile,
        wow_accounts: (profile.wow_accounts ?? []).map((account) => ({
            ...account,
            characters: (account.characters ?? []).map(withForeverIdentity),
        })),
    };
}

export default class WowAccountService
    extends BlizzardApi
    implements IWowAccountService {
    constructor(
        private readonly namespaces: string[],
        private readonly httpClient: BattleNetHttpClient,
    ) {
        super();
    }

    async getWoWAccount(token: string): Promise<WowUserProfile> {
        if (!token) {
            throw new Error("No Battle.net token provided");
        }

        const responses = await Promise.all(
            this.namespaces.map(async (namespace) => ({
                namespace,
                response: await this.httpClient.fetch(
                    this.createUrl("profile/user/wow", { namespace }),
                    {
                        headers: {
                            Authorization: `Bearer ${token}`,
                        },
                    }
                ),
            }))
        );

        // A 404 means the account has no characters in that namespace.
        const found = responses.filter(
            ({ response }) => response.status !== 404
        );
        if (found.length === 0) {
            throw new BlizzardApiError(
                "Failed to fetch profile summary: no WoW profile found in any namespace"
            );
        }

        for (const { response } of found) {
            if (!response.ok) {
                const errorData = await response.text();
                throw new BlizzardApiError(
                    `Failed to fetch profile summary: ${response.status} ${response.statusText} - ${errorData}`
                );
            }
        }

        const foreverNamespace = findNamespace(FOREVER_REALM.slug, "profile");
        const data = await Promise.all(
            found.map(async ({ namespace, response }) => {
                const profile = (await response.json()) as BlizzardUserProfile;
                return namespace === foreverNamespace
                    ? withForeverCharacters(profile)
                    : profile;
            })
        );

        const accounts = data.map((accountData) => {
            return WowUserProfile.fromApiResponse(accountData);
        });

        const mergedAccount = accounts.reduce(
            (acc, val) => {
                return new WowUserProfile(acc.id || val.id, [
                    ...acc.wow_accounts,
                    ...val.wow_accounts,
                ]);
            },
            new WowUserProfile(0, [])
        );

        return mergedAccount;
    }
}
