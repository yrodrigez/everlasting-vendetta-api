import { expect, it, jest } from "@jest/globals";
import { Hono, type MiddlewareHandler } from "hono";
import { MemberRepository } from "@infrastructure/repositories/member-repository";
import { SetSelectedCharacterUseCase } from "@use-cases/set-selected-character-usecase";
import { buildSetSelectedCharacterRoute } from "@http/routes/characters/set-selected-character";
import { buildGetSelectedCharacterRoute } from "@http/routes/characters/get-selected-character";
import { buildCharacterRoleRoute } from "@http/routes/characters/role";
import { buildCharacterUnlinkRoute } from "@http/routes/characters/unlink";

const character = {
    id: 7,
    name: "Rime Fang",
    realm: { id: 1, name: "Forever", slug: "forever" },
    playable_class: { name: "Druid" },
    character_class: { name: "Druid" },
    avatar: "/avatar.png",
    faction: "Horde",
    selectedRole: "tank",
};
const row = {
    id: 7,
    user_id: "owner",
    character,
    selected_role: "tank",
    is_selected: true,
};
const auth: MiddlewareHandler = async (c, next) => {
    c.set("user", { userId: "owner" });
    await next();
};

function routes(selected: typeof row | null) {
    const db = {
        from: () => db,
        select: () => db,
        eq: () => db,
        limit: () => db,
        maybeSingle: async () => ({ data: selected }),
    };
    const client = {
        query: async () => ({ rows: selected ? [selected] : [] }),
    };
    const sql = {
        query: async () => (await client.query()).rows,
        transaction: (work: (tx: typeof client) => Promise<unknown>) =>
            work(client),
    };
    const repo = new MemberRepository(db as any, sql as any);
    const useCase = new SetSelectedCharacterUseCase(repo);
    return new Hono()
        .route("/select", buildSetSelectedCharacterRoute(useCase, auth))
        .route("/selected", buildGetSelectedCharacterRoute(repo, auth))
        .route("/role", buildCharacterRoleRoute(repo, auth));
}

function post(body: object) {
    return {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    };
}

it("returns the same flat official character on selection and read", async () => {
    const app = routes(row);
    const response = await app.request("/select", post({ characterId: 7 }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(character);
    expect(await (await app.request("/selected")).json()).toEqual(character);
});

it("returns JSON null without a selection and rejects an unowned character", async () => {
    const app = routes(null);
    expect(await (await app.request("/selected")).json()).toBeNull();
    expect(
        (await app.request("/select", post({ characterId: 7 }))).status
    ).toBe(404);
});

it("returns a flat character for role updates and rejects unknown roles", async () => {
    const app = routes({ ...row, is_selected: false });
    const update = (selectedRole: string) =>
        app.request("/role", post({ characterId: 7, selectedRole }));
    expect(await (await update("tank")).json()).toEqual(character);
    expect((await update("admin")).status).toBe(400);
});

it("ignores an obsolete role and rejects roles incompatible with the class and realm", async () => {
    const app = routes({
        ...row,
        character: {
            ...character,
            playable_class: { name: "Mage" },
            character_class: { name: "Mage" },
        },
    });
    expect(await (await app.request("/selected")).json()).toMatchObject({
        selectedRole: null,
    });
    const response = await app.request(
        "/role",
        post({ characterId: 7, selectedRole: "healer-rdps" })
    );
    expect(response.status).toBe(400);
});

it("unlinks only the authenticated owner's character and clears selection explicitly", async () => {
    const db = {
        from: () => db,
        update: jest.fn((_values: object) => db),
        eq: jest.fn((_column: string, _value: unknown) => db),
        select: () => db,
        limit: () => db,
        maybeSingle: async () => ({ data: row }),
    };
    const repo = new MemberRepository(db as any, {} as any);
    const app = buildCharacterUnlinkRoute(repo, auth);
    expect((await app.request("/", post({ characterId: 7 }))).status).toBe(200);
    expect(db.update).toHaveBeenCalledWith(
        expect.objectContaining({ user_id: null, is_selected: false })
    );
    expect(db.eq.mock.calls.slice(0, 2)).toEqual(
        expect.arrayContaining([
            ["user_id", "owner"],
            ["id", 7],
        ])
    );
});
