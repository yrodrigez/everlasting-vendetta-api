import { WowUserProfile } from "../../domain/entities/wow/wow-user-profile";
import { BlizzardApiError } from "../../domain/errors/blizzard-api-error";
import { type IWowAccountService } from "../../domain/repositories/i-wow-account-service";
import { BattleNetHttpClient } from "./battle-net-http-client";
import BlizzardApi from "./blizzard-api";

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
            this.namespaces.map(async (ns) => {
                return this.httpClient.fetch(
                    this.createUrl("profile/user/wow", {
                        namespace: ns,
                    }),
                    {
                        headers: {
                            Authorization: `Bearer ${token}`,
                        },
                    }
                );
            })
        );

        // A 404 means the account has no characters in that namespace.
        const found = responses.filter((response) => response.status !== 404);
        if (found.length === 0) {
            throw new BlizzardApiError(
                "Failed to fetch profile summary: no WoW profile found in any namespace"
            );
        }

        for (const response of found) {
            if (!response.ok) {
                const errorData = await response.text();
                throw new BlizzardApiError(
                    `Failed to fetch profile summary: ${response.status} ${response.statusText} - ${errorData}`
                );
            }
        }

        const data = await Promise.all(
            found.map(async (response) => await response.json())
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
