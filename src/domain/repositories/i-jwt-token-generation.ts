import { TokenClaims } from "@entities/auth/token-claims";

export interface IJwtTokenGenerator {
    generate(claims: TokenClaims): Promise<string>;
}
