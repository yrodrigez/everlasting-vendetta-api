import { WoWCharacter } from "./wow/wow-character";

export type MemberCharacter = {
    id: number;
    name: string;
    realm: {
        id: number;
        name: string;
        slug: string;
    };
    level: number;
    playable_class: {
        name?: string;
    };
    character_class: {
        name?: string;
    };
    guild?: {
        id: number;
        name: string;
        rank: number;
    };
    avatar: string;
    last_login_timestamp: number;
    selectedRole?: string;
    faction: string;
};

const classicRoles: Record<string, string[]> = {
    tank: ["warrior", "paladin", "druid"],
    healer: ["priest", "paladin", "shaman", "druid"],
    dps: ["warrior", "paladin", "rogue", "shaman", "druid"],
    rdps: ["druid", "priest", "mage", "warlock", "hunter", "shaman"],
};

const discoveryRoles = {
    tank: [...classicRoles.tank, "rogue", "warlock"],
    healer: [...classicRoles.healer, "mage"],
    dps: [...classicRoles.dps, "hunter"],
    rdps: classicRoles.rdps.filter((name) => name !== "shaman"),
};

export class Member {
    is_selected: boolean;
    constructor(
        public readonly id: number,
        public _userId: string | undefined,
        public readonly wowAccountId: number,
        public readonly character: MemberCharacter,
        public readonly registrationSource?: string,
        public readonly created_at?: Date,
        public readonly updated_at?: Date,
        public readonly isSelected?: boolean
    ) {
        this._userId = _userId;
        this.is_selected = isSelected || false;
    }

    public set userId(userId: string) {
        this._userId = userId;
    }

    public get userId(): string | undefined {
        return this._userId;
    }

    canPlayRole(role: string): boolean {
        const { playable_class, character_class, realm } = this.character;
        const name = (
            playable_class?.name ?? character_class?.name
        )?.toLowerCase();
        if (!name || !realm?.slug) return false;
        const roles: Record<string, string[]> =
            realm.slug === "living-flame" ? discoveryRoles : classicRoles;
        return role.split("-").every((part) => roles[part]?.includes(name));
    }

    static fromWoWCharacter(
        character: WoWCharacter,
        userId: string | undefined,
        wowAccountId: number,
        registrationSource: string | null,
        createdAt: Date | undefined,
        updatedAt: Date | undefined
    ): Member {
        return new Member(
            character.id,
            userId,
            wowAccountId,
            {
                id: character.id,
                name: character.name,
                realm: character.realm,
                level: character.level,
                playable_class: character.playable_class,
                character_class: character.character_class,
                guild: character.guild,
                avatar: character.avatar || "/avatar-anon.png",
                last_login_timestamp: character.last_login_timestamp,
                selectedRole: character.selectedRole,
                faction: character.faction,
            },
            registrationSource || undefined,
            createdAt,
            updatedAt
        );
    }

    /**
     * @deprecated Use Member.fromWoWCharacter instead
     * @param character
     * @param userId
     * @param wowAccountId
     * @param registrationSource
     * @returns
     */
    static fromWowCharacter(
        character: MemberCharacter,
        userId: string | undefined,
        wowAccountId: number,
        registrationSource: string
    ): Member {
        return new Member(
            character.id,
            userId,
            wowAccountId,
            character,
            registrationSource,
            undefined,
            undefined
        );
    }

    static fromDB(row: any): Member {
        return new Member(
            row.id,
            row.user_id,
            row.wow_account_id,
            {
                id: Number(row.id),
                selectedRole: row.selected_role ?? undefined,
                name: row.character.name,
                realm: {
                    id: row.character.realm?.id,
                    name: row.character.realm?.name,
                    slug: row.character.realm?.slug,
                },
                level: row.character.level,
                playable_class: {
                    name:
                        row.character.playable_class?.name ??
                        row.character.character_class?.name,
                },
                character_class: {
                    name: row.character.character_class?.name,
                },
                guild: row.character.guild?.id
                    ? {
                          id: row.character.guild.id,
                          name: row.character.guild.name,
                          rank: row.character.guild.rank,
                      }
                    : undefined,
                avatar: row.character.avatar || "/avatar-anon.png",
                last_login_timestamp: row.character.last_login_timestamp,
                faction: row.character.faction || "",
            },
            row.registration_source || "bnet_oauth",
            new Date(row.created_at),
            row.updated_at ? new Date(row.updated_at) : undefined,
            row.is_selected
        );
    }

    toJSON() {
        return {
            id: this.id,
            user_id: this._userId,
            wow_account_id: this.wowAccountId,
            character: this.character,
            registration_source: this.registrationSource,
            is_selected: this.is_selected,
            ...(this.created_at && {
                created_at: this.created_at.toISOString(),
            }),
            ...(this.updated_at && {
                updated_at: this.updated_at.toISOString(),
            }),
        };
    }
}
