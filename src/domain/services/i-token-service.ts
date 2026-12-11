import { AccessTokenPayload } from "@dto/auth/access-token-payload";
import { GenerateTokenPairInput } from "@dto/auth/generate-token-pair-input";
import { Provider } from "@dto/auth/provider";
import { RefreshTokenPayload } from "@dto/auth/refresh-token-payload";
import { TokenPair } from "@dto/auth/token-pair";
import { webcrypto } from "crypto";

export interface ITokenService {
    generateTokenPair(input: GenerateTokenPairInput): Promise<TokenPair>;

    verifyAccessToken(token: string): Promise<AccessTokenPayload>;

    verifyRefreshToken(token: string): Promise<RefreshTokenPayload>;

    verifyAnonToken(token: string): Promise<AccessTokenPayload>;

    generateAccessToken(payload: Partial<AccessTokenPayload>): Promise<{
        token: string;
        expiry: number;
        jti: string;
    }>;

    generateRefreshToken(payload: Partial<RefreshTokenPayload>): Promise<{
        token: string;
        expiry: number;
        jti: string;
    }>;

    signRefreshFromJti({
        jti,
        userId,
        family_id,
        provider,
        exp,
    }: {
        jti: string;
        userId: string;
        family_id: string;
        provider: Provider;
        exp: number;
    }): Promise<{ token: string; expiry: number; jti: string }>;

    decodeToken(token: string, key: webcrypto.CryptoKey): Promise<AccessTokenPayload | RefreshTokenPayload>;
    getClaims(token: string): Record<string, any>
}
