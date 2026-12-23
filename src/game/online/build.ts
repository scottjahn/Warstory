declare const __WARSTORY_RULES__: string | undefined;

/**
 * Says which rules, cards and messages this copy of the game has. The page and the server compare theirs, so a page left
 * open across an update is told to reload. `pwa/rulesPrint.ts` works it out during a build; otherwise it is just `dev`.
 */
export const BUILD: string = typeof __WARSTORY_RULES__ === 'undefined' ? 'dev' : __WARSTORY_RULES__;
