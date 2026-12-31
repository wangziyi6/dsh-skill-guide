/**
 * The /api/dsh-skill-explorer route family: list (grouped by source), read
 * (one skill's editable fields and body), set enabled (rewrites SKILL.md
 * frontmatter), set provider enabled (records a model-invocation switch in the
 * explorer store for a plugin-provided skill, which has no writable path), create, update (rewrites
 * an existing SKILL.md in place), delete (move to .trash), import (batch-create
 * skills from a directory or a .zip archive) and health. Every route carries
 * the shared trust fence (loopback or official Host connection admission) plus
 * browser same-origin markers — the write routes touch real skill files, so
 * remote clients without an admitted connection must not reach them, and
 * read/update only touch paths a fresh scan resolves. Import is the
 * one creation surface that reads a source outside the skill roots (see
 * import.ts): it writes only new files under the chosen root and never
 * mutates an existing one.
 */
import type { Context } from '@deepseek-ai/cordis';
import type { WebRoute } from '@deepseek-ai/dsh-host-webserver';
import { type HostConnectionService } from './access.ts';
import { type CollectOptions } from './collect.ts';
export declare const ROUTES: {
    readonly list: '/api/dsh-skill-explorer/list';
    readonly read: '/api/dsh-skill-explorer/read';
    readonly setEnabled: '/api/dsh-skill-explorer/set-enabled';
    readonly setProviderEnabled: '/api/dsh-skill-explorer/set-provider-enabled';
    readonly create: '/api/dsh-skill-explorer/create';
    readonly update: '/api/dsh-skill-explorer/update';
    readonly delete: '/api/dsh-skill-explorer/delete';
    readonly import: '/api/dsh-skill-explorer/import';
    readonly health: '/api/dsh-skill-explorer/health';
};
export interface SkillRoutesDeps {
    dshHome: string;
    agentsHome: string;
    customSkillDirs: string[] | (() => string[]);
    registry: CollectOptions['registry'];
    activeSessionCwds(): string[];
    logger: {
        warn(error: unknown): void;
    };
    connection?: () => HostConnectionService | undefined;
    afterSkillChange?: () => Promise<void>;
}
export declare const DEFAULT_CWD: () => string;
export declare function makeRoutes(ctx: Context, deps: SkillRoutesDeps): WebRoute[];
