import { expect, it, jest } from "@jest/globals";
import { SQLDatabaseClientFactory } from "@infrastructure/database/sql/sql-database-client-factory";
import { MemberRepository } from "@infrastructure/repositories/member-repository";

// Run character-selection.sql first in a disposable local PostgreSQL cluster.
jest.mock("@infrastructure/environment", () => ({
    getEnvironment: () => ({
        postgres: {
            host: "127.0.0.1",
            port: Number(process.env.SELECTION_TEST_PORT),
            database: "ev_selection_test",
            user: "postgres",
            password: "local-test",
        },
    }),
}));

const integration = process.env.SELECTION_TEST_PORT ? it : it.skip;
integration(
    "serializes concurrent switches and rolls back a failed switch",
    async () => {
        const sql = SQLDatabaseClientFactory.getInstance();
        const repo = new MemberRepository({} as never, sql);
        const owner = "00000000-0000-0000-0000-000000000001";
        const select = (characterId: number, userId = owner) =>
            repo.setSelectedCharacterForUser({ userId, characterId });
        const selected = () =>
            sql.query(
                "SELECT id::int FROM ev_member WHERE user_id = $1 AND is_selected",
                [owner]
            );
        try {
            const first = await select(1);
            if (!first) throw new Error("Missing test character");
            expect(first.character.selectedRole).toBe("healer-rdps");
            await repo.setCharacterRole(owner, 1, "rdps");
            first.character.selectedRole = "tank";
            const refreshed = await repo.upsert(first);
            expect(refreshed.character.selectedRole).toBe("rdps");
            await repo.setCharacterRole(owner, 1, "healer-rdps");
            expect(refreshed.is_selected).toBe(true);
            first._userId = undefined;
            const [roster] = await repo.upsertMany([first]);
            expect(roster.userId).toBe(owner);
            expect(roster.is_selected).toBe(true);
            first.userId = "00000000-0000-0000-0000-000000000002";
            expect((await repo.update(first)).is_selected).toBe(false);
            first.userId = owner;
            expect((await repo.upsert(first)).is_selected).toBe(false);
            expect((await select(1))?.character.id).toBe(1);
            expect(await select(3)).toBeNull();
            expect(
                await select(2, "00000000-0000-0000-0000-000000000002")
            ).toBeNull();
            await expect(select(5)).rejects.toThrow("simulate_failure");
            expect(await selected()).toEqual([{ id: 1 }]);
            const ids = Array.from({ length: 80 }, (_, i) => 1 + (i % 2));
            const results = await Promise.all(ids.map((id) => select(id)));
            expect(results.map((member) => member?.character.id)).toEqual(ids);
            expect(await selected()).toHaveLength(1);
            await select(2);
            expect(await selected()).toEqual([{ id: 2 }]);
            first.character.realm.slug = "";
            await select(1);
            expect((await repo.upsert(first)).is_selected).toBe(false);
            first.character.realm.slug = "forever";
            await repo.upsert(first);
        } finally {
            await sql.close();
        }
    }
);
