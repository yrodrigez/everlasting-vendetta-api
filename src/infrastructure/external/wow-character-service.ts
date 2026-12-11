import BlizzardApi from "./blizzard-api";
import { WoWCharacter } from "../../domain/entities/wow/wow-character";
import { BlizzardApiError } from "../../domain/errors/blizzard-api-error";
import {
    type CharacterProfileResource,
    IWowCharacterService,
} from "../../domain/repositories/i-wow-character-service";
import { buildCharacterPath, findNamespace } from "@infrastructure/environment";
import { isForeverRealm } from "@domain/entities/wow/forever-realm";
import { withForeverIdentity } from "./forever-character";
import { BattleNetHttpClient } from "./battle-net-http-client";

export class WowCharacterService extends BlizzardApi implements IWowCharacterService {
    constructor(
        private readonly httpClient: BattleNetHttpClient,
    ) {
        super();
    }
    async getCharacter(
        realmSlug: string,
        characterName: string,
        token: string
    ): Promise<WoWCharacter> {
        const path = buildCharacterPath(realmSlug, characterName);
        const namespace = findNamespace(realmSlug, "profile");
        if (!namespace) {
            throw new Error(`Namespace not found for realm: ${realmSlug}`);
        }
        const response = await this.httpClient.fetch(
            this.createUrl(path, { namespace }),
            {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            }
        );

        if (!response.ok) {
            const text = await response.text();
            console.error(
                `Error fetching character data: ${characterName} on ${realmSlug}`,
                response.status,
                text
            );
            throw new BlizzardApiError(
                `Error fetching character data: ${response.status} - ${text}`,
                response.status
            );
        }

        const data = (await response.json()) as Record<string, unknown>;

        return WoWCharacter.fromApiResponse(
            isForeverRealm(realmSlug) ? withForeverIdentity(data) : data
        );
    }

    async getCharacterAvatar(
        realmSlug: string,
        characterName: string,
        token: string
    ): Promise<string> {
        const path = buildCharacterPath(realmSlug, characterName);
        const namespace = findNamespace(realmSlug, "profile");
        if (!namespace) {
            throw new Error(`Namespace not found for realm: ${realmSlug}`);
        }
        const response = await this.httpClient.fetch(
            this.createUrl(`${path}/character-media`, { namespace }),
            {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            }
        );

        if (!response.ok) {
            return "/avatar-anon.png";
        }

        const data = (await response.json()) as {
            assets?: { key: string; value: string }[];
        };
        const avatarObject = (data?.assets ?? []).find(
            (asset: { key: string; value: string }) => asset?.key === "avatar"
        ) ?? { value: "/avatar-anon.png" };

        return avatarObject.value;
    }

    async getCharacterProfileResource(
        realmSlug: string,
        characterName: string,
        resource: CharacterProfileResource,
        token: string
    ): Promise<Record<string, unknown>> {
        const path = buildCharacterPath(realmSlug, characterName);
        const namespace = findNamespace(realmSlug, "profile");
        if (!namespace) {
            throw new Error(`Namespace not found for realm: ${realmSlug}`);
        }
        const response = await this.httpClient.fetch(
            this.createUrl(`${path}/${resource}`, { namespace }),
            {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            }
        );

        if (!response.ok) {
            const text = await response.text();
            throw new BlizzardApiError(
                `Error fetching character ${resource}: ${characterName} on ${realmSlug}`,
                response.status,
                text
            );
        }

        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { _links, ...body } = (await response.json()) as Record<
            string,
            unknown
        >;
        return body;
    }

    async getCharacterWithAvatar(
        realmSlug: string,
        characterName: string,
        token: string
    ): Promise<WoWCharacter> {
        // Fetch both character data and avatar in parallel for better performance
        const [character, avatar] = await Promise.all([
            this.getCharacter(realmSlug, characterName, token),
            this.getCharacterAvatar(realmSlug, characterName, token),
        ]);

        return character.withAvatar(avatar);
    }
}
