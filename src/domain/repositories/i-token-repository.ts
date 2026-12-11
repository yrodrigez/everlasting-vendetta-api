import BlizzardToken from "../entities/blizzard-token";

export default interface ITokenRepository {
    getCurrentToken(): Promise<BlizzardToken>;
    saveToken(token: BlizzardToken): Promise<BlizzardToken>;
    createNewToken(): Promise<BlizzardToken>;
}
