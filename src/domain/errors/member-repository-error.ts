import { DomainError } from "./domain-error";

export class MemberRepositoryError extends DomainError {
    public readonly statusCode: number;
    public readonly code: string;
    constructor(message: string) {
        super(`MemberRepositoryError: ${message}`);
        this.statusCode = 500;
        this.code = "MEMBER_REPOSITORY_ERROR";
    }
}
