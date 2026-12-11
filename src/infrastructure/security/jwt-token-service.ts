import { AccessTokenPayload } from "@dto/auth/access-token-payload";
import { GenerateTokenPairInput } from "@dto/auth/generate-token-pair-input";
import { Provider } from "@dto/auth/provider";
import { RefreshTokenPayload } from "@dto/auth/refresh-token-payload";
import { TokenPair } from "@dto/auth/token-pair";
import type { PrivateKey, PublicKey } from "@infrastructure/config/auth.config";
import type { webcrypto } from "crypto";
import {
    base64url,
    importJWK,
    jwtVerify,
    SignJWT,
} from "jose";
import { ITokenService } from "src/domain/services/i-token-service";

export type Key = Awaited<ReturnType<typeof importJWK>>

export class JWTTokenService implements ITokenService {
    private privateKey: Key = null as unknown as Key;
    private publicKey: Key = null as unknown as Key;
    private refreshKey: Key = null as unknown as Key;
    private anonKey: Key = null as unknown as Key;
    private isInitialized: boolean = false;
    private readonly ready: Promise<void>;

    constructor(private readonly deps: {
        privateKey: PrivateKey
        publicKey: PublicKey
        refreshKey: string
        anonKey: string
    }) {
        this.ready = this.initialize();
    }

    private async initialize(): Promise<void> {
        if (this.isInitialized) {
            return;
        }

        this.privateKey = await importJWK(this.deps.privateKey);
        this.publicKey = await importJWK(this.deps.publicKey);
        this.refreshKey = await importJWK({
            kty: 'oct',
            k: base64url.encode(new TextEncoder().encode(this.deps.refreshKey)),
            alg: "HS256",
        });

        this.anonKey = await importJWK({
            kty: 'oct',
            k: base64url.encode(new TextEncoder().encode(this.deps.anonKey)),
            alg: "HS256",
        });

        this.isInitialized = true;
    }

    async decodeToken(token: string, key: webcrypto.CryptoKey): Promise<AccessTokenPayload | RefreshTokenPayload> {
        await this.ready;

        const { payload } = await jwtVerify(token, key);

        return payload as unknown as AccessTokenPayload | RefreshTokenPayload;
    }

    async signRefreshFromJti({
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
    }): Promise<{ token: string; expiry: number; jti: string }> {
        await this.ready;
        const now = Math.floor(Date.now() / 1000);
        const refreshTokenPayload: RefreshTokenPayload = {
            jti,
            sub: userId,
            iat: now,
            exp: exp || now + 30 * 24 * 60 * 60, // 30 days
            nbf: now,
            type: "refresh",
            provider,
            family_id, // Link to family
        };

        const refreshToken = await new SignJWT({
            ...refreshTokenPayload
        })
            .setProtectedHeader({ alg: 'HS256' })
            .sign(this.refreshKey);

        return {
            token: refreshToken,
            expiry: refreshTokenPayload.exp,
            jti: refreshTokenPayload.jti,
        };
    }

    async generateAccessToken(input: Partial<GenerateTokenPairInput>): Promise<{
        token: string;
        expiry: number;
        jti: string;
    }> {
        await this.ready;
        const now = Math.floor(Date.now() / 1000);

        if (
            !input.userId ||
            !input.roles ||
            !input.permissions ||
            !input.provider
        ) {
            throw new Error("Missing required fields to generate access token");
        }

        const accessTokenJti = crypto.randomUUID();
        const accessTokenPayload: AccessTokenPayload = {
            iss: "https://everlastingvendetta.com/api/auth/", //"https://ijzwizzfjawlixolcuia.supabase.co/auth/v1",
            jti: accessTokenJti,
            sub: input.userId,
            iat: now,
            exp: now + 2 * 60, // 2 minutes
            type: "access",
            aal: "aal1",
            aud: "authenticated",
            role: "authenticated",
            nbf: now,

            // Rich user data
            isBanned: input.isBanned || false,
            custom_roles: input.roles,
            permissions: input.permissions,
            provider: input.provider,
            isTemporal: input.isTemporal || false,
            isAdmin: input.isAdmin || false,
            isGuildMember: input.isGuildMember || false,
            email: "",
        };

        const accessToken = await new SignJWT({
            ...accessTokenPayload
        })
            .setProtectedHeader({ alg: 'ES256', typ: 'JWT', kid: this.deps.privateKey.kid })
            .sign(this.privateKey)

        return {
            token: accessToken,
            expiry: accessTokenPayload.exp,
            jti: accessTokenJti,
        };
    }

    async generateRefreshToken(input: Partial<GenerateTokenPairInput>): Promise<{
        token: string;
        expiry: number;
        jti: string;
    }> {
        await this.ready;
        const now = Math.floor(Date.now() / 1000);

        if (!input.userId || !input.provider || !input.familyId) {
            throw new Error(
                "Missing required fields to generate refresh token"
            );
        }

        const refreshTokenJti = crypto.randomUUID();
        const refreshTokenPayload: RefreshTokenPayload = {
            jti: refreshTokenJti,
            sub: input.userId,
            iat: now,
            exp: now + 30 * 24 * 60 * 60, // 30 days
            nbf: now,
            type: "refresh",
            provider: input.provider,
            family_id: input.familyId, // Link to family
        };

        const refreshToken = await new SignJWT({
            ...refreshTokenPayload
        })
            .setProtectedHeader({ alg: 'HS256' })
            .sign(this.refreshKey);

        return {
            token: refreshToken,
            expiry: refreshTokenPayload.exp,
            jti: refreshTokenJti,
        };
    }

    async generateTokenPair(input: GenerateTokenPairInput): Promise<TokenPair> {
        await this.ready;
        const {
            token: accessToken,
            expiry: accessTokenExpiry,
            jti: accessTokenJti,
        } = await this.generateAccessToken(input);
        const {
            token: refreshToken,
            expiry: refreshTokenExpiry,
            jti: refreshTokenJti,
        } = await this.generateRefreshToken(input);
        return {
            accessToken,
            refreshToken,
            accessTokenExpiry,
            refreshTokenExpiry,
            accessTokenJti,
            refreshTokenJti,
        };
    }

    async verifyAccessToken(token: string): Promise<AccessTokenPayload> {
        await this.ready;
        return jwtVerify<AccessTokenPayload>(token, this.publicKey, {
            algorithms: ['ES256'],
        }).then((result) => result.payload);
    }

    async verifyRefreshToken(token: string): Promise<RefreshTokenPayload> {
        await this.ready;
        return jwtVerify<RefreshTokenPayload>(token, this.refreshKey, {
            algorithms: ['HS256'],
        }).then((result) => result.payload);
    }

    async verifyAnonToken(token: string): Promise<AccessTokenPayload> {
        await this.ready;
        return jwtVerify<AccessTokenPayload>(token, this.anonKey, {
            algorithms: ["HS256"],
        }).then((result) => result.payload);
    }

    getClaims(token: string): Record<string, any> {
        const [_, body] = token.split('.');

        try {
            return JSON.parse(atob(body))
        } catch (e) {
            console.error(e);
            throw new Error('Failed to get claims');
        }
    }
}
