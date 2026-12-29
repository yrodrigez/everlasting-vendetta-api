import "dotenv/config";
import { toCharacterSlug, isValidCharacterName } from "@domain/entities/wow/character-name";
import { InvalidCharacterNameError } from "@domain/errors/invalid-character-name-error";
const region = process.env.BLIZZARD_REGION || "eu";
const locale = process.env.BLIZZARD_LOCALE || "en_US";

const classicEraNamespaces = [
    { type: "profile", namespace: `profile-classic1x-${region}` },
    { type: "static", namespace: `static-classic1x-${region}` },
    { type: "dynamic", namespace: `dynamic-classic1x-${region}` },
];
const classicAnniversaryNamespaces = [
    { type: "profile", namespace: `profile-classicann-${region}` },
    { type: "static", namespace: `static-classicann-${region}` },
    { type: "dynamic", namespace: `dynamic-classicann-${region}` },
];
const foreverNamespaces = [
    { type: "profile", namespace: `profile-forever-${region}` },
    { type: "static", namespace: `static-forever-${region}` },
    { type: "dynamic", namespace: `dynamic-forever-${region}` },
];

/* const classicProgressionNamespaces = [
    { type: 'profile', namespace: `profile-classic-${region}` },
    { type: 'static', namespace: `static-classic-${region}` },
    { type: 'dynamic', namespace: `dynamic-classic-${region}` },
]; */
/*
const retailNamespaces = [
    { type: 'profile', namespace: `profile-${region}` },
    { type: 'static', namespace: `static-${region}` },
    { type: 'dynamic', namespace: `dynamic-${region}` },
]
*/
type RealmConfig = {
    slug: string;
    namespaces: { type: string; namespace: string }[];
    /** Blizzard identifies characters and guilds without a realm segment. */
    omitRealmInPath?: boolean;
    /**
     * GearScore colour bracket of the realm's game version, as in TacoTip and the
     * GearScoreTBCClassic addon: Classic Era / SoD and Forever 200, TBC 400.
     */
    gearScoreBracketSize: number;
};

/** Bracket used for realms without one (TBC). */
const DEFAULT_GEAR_SCORE_BRACKET_SIZE = 400;

const currentRealms: RealmConfig[] = [
    {
        slug: "living-flame",
        namespaces: classicEraNamespaces,
        gearScoreBracketSize: 200,
    },
    {
        slug: "spineshatter",
        namespaces: classicAnniversaryNamespaces,
        gearScoreBracketSize: 400,
    },
    {
        slug: "forever",
        namespaces: foreverNamespaces,
        omitRealmInPath: true,
        gearScoreBracketSize: 200,
    },
];

function findRealmConfig(realmSlug: string): RealmConfig | undefined {
    return currentRealms.find((r) => r.slug === realmSlug.toLowerCase());
}

/**
 * Blizzard path of a character profile. Accepts a Character Name or Slug and
 * rejects names that are not valid on the realm before calling Blizzard.
 */
export function buildCharacterPath(
    realmSlug: string,
    characterName: string
): string {
    if (!isValidCharacterName(realmSlug, characterName)) {
        throw new InvalidCharacterNameError(realmSlug, characterName);
    }
    const slug = encodeURIComponent(toCharacterSlug(characterName));
    return findRealmConfig(realmSlug)?.omitRealmInPath
        ? `/profile/wow/character/${slug}`
        : `/profile/wow/character/${realmSlug.toLowerCase()}/${slug}`;
}

export function buildGuildPath(realmSlug: string, guildSlug: string): string {
    return findRealmConfig(realmSlug)?.omitRealmInPath
        ? `/data/wow/guild/${guildSlug}`
        : `/data/wow/guild/${realmSlug.toLowerCase()}/${guildSlug}`;
}

export function findGearScoreBracketSize(realmSlug: string): number {
    return (
        findRealmConfig(realmSlug.trim())?.gearScoreBracketSize ??
        DEFAULT_GEAR_SCORE_BRACKET_SIZE
    );
}

export function findNamespace(
    realmSlug: string,
    type: "profile" | "static" | "dynamic"
): string | null {
    const realm = findRealmConfig(realmSlug);
    if (!realm) return null;
    const namespaceObj = realm.namespaces.find((n) => n.type === type);
    return namespaceObj ? namespaceObj.namespace : null;
}

const getAllNamespacesByType = (type: "profile" | "static" | "dynamic") => {
    return [
        ...new Set(
            currentRealms
                .map((realm) => {
                    const namespaceObj = realm.namespaces.find(
                        (n) => n.type === type
                    );
                    return namespaceObj ? namespaceObj.namespace : null;
                })
                .filter((ns): ns is string => ns !== null)
        ),
    ];
};

const currentProfileNamespaces = getAllNamespacesByType("profile");

const currentStaticNamespaces = getAllNamespacesByType("static");

const currentDynamicNamespaces = getAllNamespacesByType("dynamic");

export type Realms = typeof currentRealms;

export const getEnvironment = () => {
    return Object.freeze({
        supabaseUrl: process.env.SUPABASE_URL!,
        supabaseKey: process.env.SUPABASE_SERVICE_ROLE_KEY!,
        blizzardClientId: process.env.BLIZZARD_CLIENT_ID!,
        blizzardClientSecret: process.env.BLIZZARD_CLIENT_SECRET!,
        blizzardRegion: region,
        blizzardLocale: locale,
        discordClientId: process.env.DISCORD_CLIENT_ID!,
        discordClientSecret: process.env.DISCORD_CLIENT_SECRET!,
        discordGuildId: process.env.DISCORD_GUILD_ID!,
        jwtPrivateKey: process.env.JWT_EV_PRIVATE_KEY!,
        jwtPublicKey: process.env.JWT_EV_PUBLIC_KEY!,
        jwtRefreshSecret: process.env.JWT_EV_REFRESH_PRIVATE_KEY!,
        jwtAnonKey: process.env.JWT_EV_ANON_KEY!,
        jwtExpiration: 60 * 15, // 15 minutes in seconds
        refreshTokenExpiration: 60 * 60 * 24 * 30, // 30 days in seconds
        jwtKid: process.env.JWT_EV_KID!,
        isProd: process.env.ENVIRONMENT === "production",
        currentRealms,
        profileNamespaces: currentProfileNamespaces,
        staticNamespaces: currentStaticNamespaces,
        dynamicNamespaces: currentDynamicNamespaces,
        guildNames: ["everlasting-vendetta"],
        postgres: Object.freeze({
            host: process.env.POSTGRES_HOST!,
            password: process.env.POSTGRES_PASSWORD!,
            port: parseInt(process.env.POSTGRES_PORT || "5432", 10),
            user: process.env.POSTGRES_USER!,
            database: process.env.POSTGRES_DATABASE!,
            ssl: process.env.POSTGRES_SSL === "true",
        }),
    });
};
