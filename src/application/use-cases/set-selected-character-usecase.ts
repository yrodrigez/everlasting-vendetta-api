import type { Member } from "@entities/member";
import { AuthError } from "@errors/auth-error";
import type { IMemberRepository } from "@repositories/i-member-repository";

export function officialCharacter(member: Member | null) {
    if (!member) {
        throw new AuthError("Character not found", "CHARACTER_NOT_FOUND", 404);
    }
    const role = member.character.selectedRole;
    return {
        ...member.character,
        selectedRole: role && member.canPlayRole(role) ? role : null,
    };
}

export async function updateCharacterRole(
    repository: IMemberRepository,
    userId: string,
    characterId: number,
    role: string
) {
    const member = await repository.findByUserIdAndCharacterId(
        userId,
        characterId
    );
    if (!member) {
        throw new AuthError("Character not found", "CHARACTER_NOT_FOUND", 404);
    }
    if (!member.canPlayRole(role)) {
        throw new AuthError(
            "Role unavailable for this character",
            "INVALID_ROLE",
            400
        );
    }
    return officialCharacter(
        await repository.setCharacterRole(userId, characterId, role)
    );
}

export class SetSelectedCharacterUseCase {
    constructor(private readonly memberRepository: IMemberRepository) {}

    async execute(userId: string, characterId: number) {
        const member = await this.memberRepository.setSelectedCharacterForUser({
            userId,
            characterId,
        });
        return officialCharacter(member);
    }
}
