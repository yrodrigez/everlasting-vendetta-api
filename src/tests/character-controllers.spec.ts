import { WowCharacterController } from "@http/controllers/wow/wow-character-controller";
import { CharacterAvatarController } from "@http/controllers/wow/character-avatar-controller";
import type { GetWowCharacterUseCase } from "@use-cases/get-wow-character-usecase";
import type { GetCharacterAvatarUseCase } from "@use-cases/get-character-avatar-usecase";
import type { RouteContext } from "@http/hono-adapter";
import { describe, expect, it } from "@jest/globals";

/** Use case double that records the input it receives. */
const recordingUseCase = <T>() => {
    const inputs: unknown[] = [];
    const useCase = {
        execute: async (input: unknown) => {
            inputs.push(input);
            return {};
        },
    } as unknown as T;
    return { useCase, inputs };
};

const routeContext = (realm: string, name: string) =>
    ({ params: { realm, name }, query: {} }) as unknown as RouteContext<
        unknown,
        { force?: string },
        { realm: string; name: string }
    >;

describe("character controllers receive a Character Slug and pass on a Character Name", () => {
    it.each([
        ["forever", "aldo-ferro", "aldo ferro"],
        ["spineshatter", "Alveric", "Alveric"],
    ])("character: %p/%p -> %p", async (realm, slug, name) => {
        const { useCase, inputs } = recordingUseCase<GetWowCharacterUseCase>();

        await new WowCharacterController(useCase).handle(
            routeContext(realm, slug)
        );

        expect(inputs[0]).toMatchObject({ realmSlug: realm, characterName: name });
    });

    it.each([
        ["forever", "aldo-ferro", "aldo ferro"],
        ["living-flame", "alveric", "alveric"],
    ])("avatar: %p/%p -> %p", async (realm, slug, name) => {
        const { useCase, inputs } =
            recordingUseCase<GetCharacterAvatarUseCase>();

        await new CharacterAvatarController(useCase).handle(
            routeContext(realm, slug)
        );

        expect(inputs[0]).toMatchObject({ realmSlug: realm, characterName: name });
    });
});
