import type { IMemberRepository } from "@domain/repositories/i-member-repository";
import { Member } from "@domain/entities/member";
import type { DatabaseClient } from "@infrastructure/database/database-client-factory";
import { MemberRepositoryError } from "@domain/errors/member-repository-error";
import type { SQLDatabaseClientFactory } from "@infrastructure/database/sql/sql-database-client-factory";

const MEMBER_TABLE = "ev_member";

export class MemberRepository implements IMemberRepository {
    constructor(
        private readonly database: DatabaseClient,
        private readonly postgresClient: SQLDatabaseClientFactory
    ) {}

    async setSelectedCharacterForUser({
        userId,
        characterId,
    }: {
        userId: string;
        characterId: number;
    }): Promise<Member | null> {
        try {
            return await this.postgresClient.transaction(async (client) => {
                // Serialize switches even if the user has no previous selection.
                await client.query(
                    "SELECT pg_advisory_xact_lock(hashtextextended($1::uuid::text, 0))",
                    [userId]
                );
                const params = [userId, characterId];
                const target = await client.query(
                    `SELECT id FROM public.ev_member
                     WHERE user_id = $1 AND id = $2
                       AND character #>> '{realm,slug}' ~ '[^[:space:]]'
                     FOR UPDATE`,
                    params
                );
                if (!target.rows.length) return null;

                await client.query(
                    `UPDATE public.ev_member SET is_selected = false
                     WHERE user_id = $1 AND is_selected AND id <> $2`,
                    params
                );
                const { rows } = await client.query(
                    `UPDATE public.ev_member SET is_selected = true
                     WHERE user_id = $1 AND id = $2 RETURNING *`,
                    params
                );
                if (!rows[0]?.is_selected) {
                    throw new Error("Character selection was not confirmed");
                }
                return Member.fromDB(rows[0]);
            });
        } catch (error: any) {
            throw new MemberRepositoryError(
                `Error setting selected character for user: ${error.message || "Unknown error"}`
            );
        }
    }

    async setCharacterRole(
        userId: string,
        characterId: number,
        selectedRole: string
    ): Promise<Member | null> {
        try {
            const [row] = await this.postgresClient.query(
                `UPDATE public.ev_member SET selected_role = $3,
                    character = jsonb_set(character::jsonb, '{selectedRole}', to_jsonb($3::text))
                 WHERE user_id = $1 AND id = $2 RETURNING *`,
                [userId, characterId, selectedRole]
            );
            return row ? Member.fromDB(row) : null;
        } catch (error: any) {
            throw new MemberRepositoryError(
                `Error updating character role: ${error.message}`
            );
        }
    }

    async isUserGuildMember(
        userId: string,
        realmSlugs: string[]
    ): Promise<boolean> {
        const { data, error } = await this.database
            .from(MEMBER_TABLE)
            .select("id", { count: "exact", head: true })
            .eq("user_id", userId)
            .eq("character->guild->>name", "Everlasting Vendetta")
            .in("character->realm->>slug", realmSlugs)
            .limit(1);

        if (error) {
            throw new MemberRepositoryError(
                `Error checking if user is guild member: ${error.message || "Unknown error"}`
            );
        }

        return (data?.length ?? 0) > 0;
    }

    async unlinkCharacter(
        userId: string,
        characterId: number
    ): Promise<boolean> {
        const { data, error } = await this.database
            .from(MEMBER_TABLE)
            .update({
                user_id: null,
                is_selected: false,
                updated_at: new Date().toISOString(),
            })
            .eq("user_id", userId)
            .eq("id", characterId)
            .select("id")
            .maybeSingle();
        if (error) {
            throw new MemberRepositoryError(
                `Error unlinking character: ${error.message}`
            );
        }
        return Boolean(data);
    }

    async unlinkAllFromUserId(userId: string): Promise<Member[]> {
        const { data, error } = await this.database
            .from(MEMBER_TABLE)
            .update({ user_id: null, wow_account_id: 0, is_selected: false })
            .eq("user_id", userId)
            .select("*");

        if (error) {
            throw new MemberRepositoryError(
                `Error unlinking members from user ID: ${error.message || "Unknown error"}`
            );
        }

        if (!data) {
            return [];
        }

        return data.map((row: any) => Member.fromDB(row));
    }

    async findAllByRealmSlugAndNames(
        realmSlug: string,
        characterNames: string[]
    ): Promise<Member[]> {
        const normalizedRealm = realmSlug.trim().toLowerCase();
        const normalizedNames = characterNames.map((name) => name.trim());
        const { data, error } = await this.database
            .from(MEMBER_TABLE)
            .select("*")
            .eq("character->realm->>slug", normalizedRealm)
            .in("character->>name", normalizedNames);

        if (error) {
            throw new MemberRepositoryError(
                `Error fetching members by realm and names: ${error.message || "Unknown error"}`
            );
        }

        if (!data) {
            return [];
        }

        return data.map((row: object) => Member.fromDB(row));
    }

    async findById(id: number): Promise<Member | null> {
        const { data, error } = await this.database
            .from(MEMBER_TABLE)
            .select("*")
            .eq("id", id)
            .limit(1)
            .maybeSingle();

        if (error) {
            throw new MemberRepositoryError(
                `Error fetching member by ID: ${
                    error.message || "Unknown error"
                }`
            );
        }

        if (!data) {
            return null;
        }

        return Member.fromDB(data);
    }

    async findAll(): Promise<Member[]> {
        const { data, error } = await this.database
            .from(MEMBER_TABLE)
            .select("*");

        if (error) {
            throw new MemberRepositoryError(
                `Error fetching all members: ${
                    error.message || "Unknown error"
                }`
            );
        }
        if (!data) {
            return [];
        }

        return data.map((row: object) => Member.fromDB(row));
    }

    async findByRealmSlugAndName(
        realmSlug: string,
        characterName: string
    ): Promise<Member | null> {
        const normalizedRealm = realmSlug.trim().toLowerCase();
        const normalizedName = characterName.trim();

        const { data, error } = await this.database
            .from(MEMBER_TABLE)
            .select("*")
            .eq("character->realm->>slug", normalizedRealm)
            .ilike("character->>name", normalizedName)
            .limit(1)
            .maybeSingle();

        if (error) {
            throw new MemberRepositoryError(
                `Error fetching member by realm and name: ${error.message || "Unknown error"}`
            );
        }

        if (!data) {
            return null;
        }

        return Member.fromDB(data);
    }

    async save(member: Member): Promise<Member> {
        const memberData = {
            character: member.character,
            user_id: member.userId,
            wow_account_id: member.wowAccountId,
            registration_source: member.registrationSource,
        };

        const { data, error } = await this.database
            .from(MEMBER_TABLE)
            .insert(memberData)
            .select()
            .maybeSingle();

        if (error) {
            if (error.code === "23505") {
                // Unique violation
                throw new MemberRepositoryError(
                    "Member with this user ID or WoW account ID already exists."
                );
            }
            throw new MemberRepositoryError(
                `Error saving member: ${error.message || "Unknown error"}`
            );
        }

        if (!data) {
            throw new MemberRepositoryError(
                "Failed to save member, no data returned from database"
            );
        }

        return Member.fromDB(data);
    }

    async update(member: Member): Promise<Member> {
        const [saved] = await this.saveProfiles([member], "update");
        return saved;
    }

    async upsert(member: Member): Promise<Member> {
        const [saved] = await this.saveProfiles([member], "upsert");
        return saved;
    }

    async upsertMany(
        members: Member[],
        dangerouslyAllowEmptyValues: (keyof Member)[] = []
    ): Promise<Member[]> {
        if (members.length === 0) {
            return [];
        }

        return this.saveProfiles(members, "batch", dangerouslyAllowEmptyValues);
    }

    private async saveProfiles(
        members: Member[],
        mode: "update" | "upsert" | "batch",
        allowEmpty: (keyof Member)[] = []
    ): Promise<Member[]> {
        // A roster refresh has no owner. Merge with the locked row, never
        // with a previously fetched snapshot of its selection or role.
        const input = members.map((member) => {
            const {
                id,
                user_id,
                wow_account_id,
                registration_source,
                character,
            } = member.toJSON();
            return {
                id,
                user_id,
                wow_account_id:
                    mode === "batch" && !allowEmpty.includes("wowAccountId")
                        ? wow_account_id || undefined
                        : wow_account_id,
                registration_source,
                character: { ...character, selectedRole: undefined },
            };
        });
        const source = mode === "update" ? "incoming" : "excluded";
        const owner = `coalesce(${source}.user_id, m.user_id)`;
        const assignments = `
            user_id = ${owner},
            wow_account_id = coalesce(${source}.wow_account_id, m.wow_account_id),
            registration_source = coalesce(${source}.registration_source, m.registration_source),
            updated_at = now(),
            character = CASE WHEN m.selected_role IS NULL THEN ${source}.character::jsonb
                ELSE jsonb_set(${source}.character::jsonb, '{selectedRole}', to_jsonb(m.selected_role)) END,
            is_selected = m.is_selected AND m.user_id IS NOT NULL AND m.user_id = ${owner}
                AND coalesce(${source}.character #>> '{realm,slug}', '') ~ '[^[:space:]]'`;
        const records =
            "jsonb_populate_recordset(NULL::public.ev_member, $1::jsonb)";
        const statement =
            mode === "update"
                ? `UPDATE public.ev_member m SET ${assignments}
               FROM ${records} incoming WHERE m.id = incoming.id RETURNING m.*`
                : `INSERT INTO public.ev_member AS m
                   (id, user_id, wow_account_id, registration_source, character, updated_at, is_selected)
               SELECT id, user_id, wow_account_id, registration_source, character, now(), false
               FROM ${records} ORDER BY id
               ON CONFLICT (id) DO UPDATE SET ${assignments} RETURNING m.*`;
        try {
            const rows = await this.postgresClient.query(statement, [
                JSON.stringify(input),
            ]);
            if (!rows.length) throw new Error("Member not found");
            return rows.map(Member.fromDB);
        } catch (error: any) {
            throw new MemberRepositoryError(
                `Error saving member profiles: ${error.message}`
            );
        }
    }

    async findByUserIdAndCharacterId(
        userId: string,
        characterId: number
    ): Promise<Member | null> {
        const { data, error } = await this.database
            .from(MEMBER_TABLE)
            .select("*")
            .eq("user_id", userId)
            .eq("id", characterId)
            .limit(1)
            .maybeSingle();

        if (error) {
            throw new MemberRepositoryError(
                `Error fetching member by user ID and character ID: ${error.message || "Unknown error"}`
            );
        }

        if (!data) {
            return null;
        }

        return Member.fromDB(data);
    }

    async findSelectedByUserId(userId: string): Promise<Member | null> {
        const { data, error } = await this.database
            .from(MEMBER_TABLE)
            .select("*")
            .eq("user_id", userId)
            .eq("is_selected", true)
            .limit(1)
            .maybeSingle();

        if (error) {
            throw new MemberRepositoryError(
                `Error fetching selected member by user ID: ${error.message || "Unknown error"}`
            );
        }

        if (!data) {
            return null;
        }

        return Member.fromDB(data);
    }

    async findAllByUserId(
        userId: string,
        realmSlugs?: string[]
    ): Promise<Member[]> {
        const { data, error } = await (() => {
            if (realmSlugs && realmSlugs.length > 0) {
                const normalizedSlugs = realmSlugs.map((slug) =>
                    slug.trim().toLowerCase()
                );
                return this.database
                    .from(MEMBER_TABLE)
                    .select("*")
                    .eq("user_id", userId)
                    .in("character->realm->>slug", normalizedSlugs);
            }

            return this.database
                .from(MEMBER_TABLE)
                .select("*")
                .eq("user_id", userId);
        })();

        if (error) {
            throw new MemberRepositoryError(
                `Error fetching members by user ID: ${error.message || "Unknown error"}`
            );
        }

        if (!data) {
            return [];
        }

        return data.map((row: any) => Member.fromDB(row));
    }
}
