import { describe, expect, it, jest } from "@jest/globals";
import type { IWowAccountService } from "@repositories/i-wow-account-service";
import { GetRealmCharactersUseCase } from "@use-cases/get-realm-characters-usecase";

describe("GetRealmCharactersUseCase", () => {
    it("filters account characters by the realm given to execute", async () => {
        const filterByRealm = jest.fn((realm: string) => ({
            characters: [{ name: `char-on-${realm}` }],
        }));
        const wowAccountService = {
            getWoWAccount: jest.fn(async () => ({
                wow_accounts: [{ filterByRealm }],
            })),
        } as unknown as IWowAccountService;
        const useCase = new GetRealmCharactersUseCase(wowAccountService);

        const characters = await useCase.execute({
            accessToken: "token",
            realm: "spineshatter",
        });

        expect(wowAccountService.getWoWAccount).toHaveBeenCalledWith("token");
        expect(filterByRealm).toHaveBeenCalledWith("spineshatter");
        expect(characters).toEqual([{ name: "char-on-spineshatter" }]);
    });
});
