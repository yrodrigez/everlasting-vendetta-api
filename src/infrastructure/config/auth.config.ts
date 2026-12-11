import zod from "zod";

const privateKeyConfigSchema = zod.object({
    kty: zod.string().min(1, "Key type must be provided"),
    kid: zod.string().min(1, "Key ID must be provided"),
    use: zod.string().min(1, "Key use must be provided"),
    key_ops: zod.tuple([zod.literal("sign")], "Key operations must be provided"),
    alg: zod.string().min(1, "Key algorithm must be provided"),
    ext: zod.boolean(),
    d: zod.string().min(1, "Key private exponent must be provided"),
    crv: zod.string().min(1, "Key curve must be provided"),
    x: zod.string().min(1, "Key x coordinate must be provided"),
    y: zod.string().min(1, "Key y coordinate must be provided"),
});

const publicKeyConfigSchema = zod.object({
    kty: zod.string().min(1, "Key type must be provided"),
    kid: zod.string().min(1, "Key ID must be provided"),
    use: zod.string().optional(),
    key_ops: zod.tuple([zod.literal("verify")], "Key operations must be provided"),
    alg: zod.string().min(1, "Key algorithm must be provided"),
    ext: zod.boolean(),
    crv: zod.string().min(1, "Key curve must be provided"),
    x: zod.string().min(1, "Key x coordinate must be provided"),
    y: zod.string().min(1, "Key y coordinate must be provided"),
});

const authConfigSchema = zod.object({
    privateKey: privateKeyConfigSchema,
    publicKey: publicKeyConfigSchema,
    refreshKey: zod.string().min(1, "Anonymous key must be provided"),
    anonKey: zod.string().min(1, "Anonymous key must be provided"),
});

export type PrivateKey = zod.infer<typeof privateKeyConfigSchema>;
export type PublicKey = zod.infer<typeof publicKeyConfigSchema>;

class AuthConfig {
    private readonly config: zod.infer<typeof authConfigSchema>;
    constructor(config: {
        privateKey: string | zod.infer<typeof privateKeyConfigSchema>;
        publicKey: string | zod.infer<typeof publicKeyConfigSchema>;
        refreshKey: string;
        anonKey: string;
    }) {
        this.config = authConfigSchema.parse(config);
    }

    get privateKey(): zod.infer<typeof privateKeyConfigSchema> {
        return this.config.privateKey;
    }

    get publicKey(): zod.infer<typeof publicKeyConfigSchema> {
        return this.config.publicKey;
    }

    get refreshKey(): string {
        return this.config.refreshKey;
    }

    get anonKey(): string {
        return this.config.anonKey;
    }
}

export default AuthConfig;