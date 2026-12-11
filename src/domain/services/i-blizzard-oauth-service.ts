import BlizzardToken from "@entities/blizzard-token";

export interface IBlizzardOAuthService {
    fetchToken(): Promise<BlizzardToken>;
    getUserInfo(
        accessToken: string
    ): Promise<{ id: number; battletag: string }>;
    checkTokenValidity(accessToken: string): Promise<boolean>;
}
