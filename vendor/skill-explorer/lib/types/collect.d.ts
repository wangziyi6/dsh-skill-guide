import type { ProviderSkillIdentity } from './provider-toggles.ts';
export interface SourceGroup {
    key: string;
    title: string;
    hint: string;
}
export declare const SOURCE_GROUPS: SourceGroup[];
export declare const REGISTRY_SOURCE_LEVEL: ReadonlyMap<string, string>;
export declare function isSkillName(name: string): boolean;
export declare const SKILL_SOURCE_RANK: ReadonlyMap<string, number>;
export declare function rankOf(level: string): number;
/**
 * How the panel classifies what backs a skill locally.
 *
 * - `editable`: a filesystem scan resolved the SKILL.md, so the entry carries
 *   the `path` the write routes accept.
 * - `provider-file`: the official registry reports a real instruction file
 *   (`SkillSummary.path`) that this panel's scan did not resolve. The file
 *   exists — saying otherwise is issue #1842 — but it is not a path the write
 *   routes trust, so no row control may be offered for it.
 * - `virtual`: the registry reports no instruction file at all; "no local
 *   file" is the accurate statement.
 */
export type SkillFileState = 'editable' | 'provider-file' | 'virtual';
export interface SkillEntry {
    name: string;
    description: string;
    whenToUse?: string;
    provider?: string;
    level: string;
    path?: string;
    fileState: SkillFileState;
    /** True when the skill was discovered through a symlink entry (deletion is not allowed). */
    linked?: boolean;
    modelInvocable: boolean;
    userInvocable: boolean;
    workspaceRoot?: string;
    workspaceName?: string;
    isActiveWorkspace?: boolean;
}
export interface RegistrySkill {
    name: string;
    description: string;
    whenToUse?: string;
    provider?: string;
    source: string;
    path?: string;
    resourceBase?: {
        kind: string;
        path?: string;
    };
    invocation?: {
        modelInvocable?: boolean;
        userInvocable?: boolean;
    };
}
export interface CollectOptions {
    cwd: string;
    projectRoots?: string[];
    customSkillDirs?: string[];
    dshHome: string;
    agentsHome: string;
    registry: {
        snapshot(options: {
            cwd: string;
        }): Promise<{
            skills: RegistrySkill[];
            complete: boolean;
        }>;
    };
    providerDisabledSkills?: readonly ProviderSkillIdentity[];
}
export interface CollectResult {
    skills: SkillEntry[];
    complete: boolean;
}
export interface GroupPayload {
    key: string;
    title: string;
    hint: string;
    skills: SkillEntry[];
}
export interface WorkspaceItem {
    root: string;
    name: string;
    active: boolean;
}
export interface ListPayload {
    cwd: string;
    projectRoots: string[];
    complete: boolean;
    groups: GroupPayload[];
    workspaces?: WorkspaceItem[];
}
export declare function findProjectRoot(cwd: string): string;
/**
 * Normalize a custom-root list: drop blanks, resolve each entry to an absolute
 * path, and de-duplicate.
 *
 * Two sources can name the same root — the plugin's own `customSkillDirs` and
 * the live `skill-filesystem` row config — and the official provider resolves
 * every configured root with `resolve()` before scanning it. Matching that
 * here keeps the scanned identity equal to the path the write routes later
 * re-resolve, so a toggle or delete addresses the file the panel displayed.
 * @param dirs - configured custom skill roots (possibly empty or duplicated).
 * @returns absolute, de-duplicated, non-empty roots in first-seen order.
 */
export declare function normalizeSkillRoots(dirs: readonly string[]): string[];
export interface LoaderEntryLike {
    options?: {
        id?: unknown;
        name?: unknown;
        config?: unknown;
    };
    fiber?: {
        config?: unknown;
    };
}
/**
 * Collect the custom skill roots every live `skill-filesystem` loader row
 * declares.
 *
 * The official documentation mounts the provider as a profile row and puts
 * `customSkillDirs` on that row, not on this plugin. Without reading those
 * rows the panel shows the row's skills in the "Custom directories" group
 * (the registry reports their `source` as `custom`) while owning no scanned
 * path for them, so every row-level control answers 404. Both the row's raw
 * `options.config` and the resolved `fiber.config` are read: the loader
 * interpolates `!!js` expressions into the latter, and the shipped preset
 * row uses one for its bundled skills directory.
 * @param entries - live loader entries (any iterable).
 * @returns the declared custom roots, unnormalized.
 */
export declare function customSkillDirsFromLoader(entries: Iterable<LoaderEntryLike> | undefined): string[];
export declare function applyProviderToggles(skills: Iterable<SkillEntry>, disabled: readonly ProviderSkillIdentity[]): void;
export declare function buildPayload(skills: SkillEntry[], complete: boolean, cwd: string, projectRoots: string[]): ListPayload;
export declare function collectSkills(options: CollectOptions): Promise<CollectResult>;
export declare function buildSkillContent(name: string, description: string, whenToUse: string | undefined, content: string, disabled: boolean): string;
export declare function writeSkillFile(baseDir: string, name: string, description: string, whenToUse: string | undefined, content: string): Promise<string>;
export declare function overwriteSkillFile(path: string, name: string, description: string, whenToUse: string | undefined, content: string, disabled: boolean): Promise<string>;
export declare function trashSkillFile(path: string): Promise<string>;
export declare function userSkillRoot(dshHome: string): string;
export declare function agentsSkillRoot(agentsHome: string): string;
export declare function projectSkillRoot(projectRoot: string): string;
