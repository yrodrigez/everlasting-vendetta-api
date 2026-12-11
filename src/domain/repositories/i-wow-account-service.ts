import { WowUserProfile } from "../entities/wow/wow-user-profile";

export interface IWowAccountService {
    getWoWAccount(token: string): Promise<WowUserProfile>;
}
