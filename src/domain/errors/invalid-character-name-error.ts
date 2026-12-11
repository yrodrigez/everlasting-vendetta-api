import { DomainError } from "./domain-error";

export class InvalidCharacterNameError extends DomainError {
    readonly code = "INVALID_CHARACTER_NAME";
    readonly statusCode = 400;

    constructor(
        public readonly realmSlug: string,
        public readonly characterName: string
    ) {
        super(`Invalid character name '${characterName}' for realm '${realmSlug}'`);
        this.name = "InvalidCharacterNameError";
    }
}
