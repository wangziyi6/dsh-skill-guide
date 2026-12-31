import { type SkillExplorerKey } from './locales.ts';
export type TranslateValues = Record<string, string | number>;
export declare function dictionary(): Record<string, string>;
export declare function setRuntimeTranslate(t: ((key: SkillExplorerKey, values?: TranslateValues) => string) | undefined): void;
export declare function tt(key: SkillExplorerKey, values?: TranslateValues): string;
