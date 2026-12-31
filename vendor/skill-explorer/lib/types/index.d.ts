/**
 * skill-explorer — host half. Serves the skill center data source: the
 * /api/dsh-skill-explorer route family (list grouped by source, set enabled,
 * create, delete, health) over the shared trust fence (loopback or an
 * officially admitted Host connection). The browser half
 * (./client) renders the skill center panel.
 *
 * Ported from the local dsh-skill-explorer plugin; everything rides official
 * NPM SDK packages — no dsh source changes.
 */
import type { Context } from '@deepseek-ai/cordis';
import { ROUTES } from './routes.ts';
export declare const name = "skill-explorer";
export declare const inject: string[];
export { ROUTES };
export interface Config {
    enabled?: boolean;
    customSkillDirs?: string[];
    dshHome?: string;
    agentsHome?: string;
    /**
     * Skill selection when a session never explicitly chose skills: 'auto' keeps
     * every enabled skill, 'none' removes the skill tool until skills are enabled.
     */
    defaultSkillSelection?: 'auto' | 'none';
}
/**
 * Mount the skill center routes over the loopback or official connection fence.
 * @param ctx - host plugin context carrying webServer/skills/sessions.
 * @param config - resolved plugin config.
 */
declare function applyImpl(ctx: Context, config?: Config): void;
export declare const apply: typeof applyImpl;
