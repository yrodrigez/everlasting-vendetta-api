import { WoWCharacter } from "@entities/wow/wow-character";
import { type IWowAccountService } from "../../domain/repositories/i-wow-account-service";

export class GetRealmCharactersUseCase {
    constructor(private readonly wowProfileApi: IWowAccountService) {}

    async execute({
        accessToken,
        realm,
    }: {
        accessToken: string;
        realm: string;
    }): Promise<WoWCharacter[]> {
        const profileSummary =
            await this.wowProfileApi.getWoWAccount(accessToken);

        return profileSummary.wow_accounts
            .map((wowAccount) => {
                return wowAccount.filterByRealm(realm);
            })
            .reduce(
                (acc, val) => acc.concat(val.characters),
                [] as WoWCharacter[]
            );
    }
}
