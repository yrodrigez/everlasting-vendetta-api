import { AUTH_TOKENS, registerAuthDependencies } from "./auth/auth.container";
import {
    CHARACTER_TOKENS,
    registerCharacterDependencies,
} from "./characters/characters.container";
import { Container } from "./container";
import { EVX_TOKENS, registerEvxDependencies } from "./evx/evx.container";
import {
    EXTERNAL_TOKENS,
    registerExternalDependencies,
} from "./external/external.container";
import {
    DATABASE_TOKENS,
    registerDatabaseDependencies,
} from "./persistence/database.container";
import { RAID_TOKENS, registerRaidDependencies } from "./raid/raid.container";
import { WOW_TOKENS, registerWowDependencies } from "./wow/wow.container";

export const TOKENS = {
    ...DATABASE_TOKENS,
    ...EXTERNAL_TOKENS,
    ...AUTH_TOKENS,
    ...CHARACTER_TOKENS,
    ...WOW_TOKENS,
    ...RAID_TOKENS,
    ...EVX_TOKENS,
} as const;

const appContainer = new Container();

registerDatabaseDependencies(appContainer);
registerExternalDependencies(appContainer);
registerAuthDependencies(appContainer);
registerCharacterDependencies(appContainer);
registerWowDependencies(appContainer);
registerRaidDependencies(appContainer);
registerEvxDependencies(appContainer);

export { appContainer };
