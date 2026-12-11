export type Jwks = {
    keys: Array<{
        x: string;
        y: string;
        alg: string;
        crv: string;
        ext: boolean;
        kid: string;
        kty: string;
        key_ops: string[];
    }>;
}

export class WellKnownJwksUseCase {
    constructor(private readonly jwks: Jwks) { }

    execute(): Jwks {
        return this.jwks;
    }
}