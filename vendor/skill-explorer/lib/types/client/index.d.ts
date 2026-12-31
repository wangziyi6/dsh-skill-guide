import type { Context as ClientContext } from '@deepseek-ai/cordis';
import { type SkillExplorerKey } from './locales.ts';
declare module '@deepseek-ai/dsh-client-ui-slots/client' {
    interface LocaleNamespaceMap {
        'dsh-skill-explorer': SkillExplorerKey;
    }
}
export declare const inject: string[];
export type { SkillPanelProps } from './panel/SkillPanel.tsx';
export type { SkillExplorerKey } from './locales.ts';
export type { SkillApi } from './api.ts';
export declare function apply(ctx: ClientContext): void;
