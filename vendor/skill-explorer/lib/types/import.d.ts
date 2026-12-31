/**
 * Skill import: batch-create SKILL.md files from a local directory or a .zip
 * archive.
 *
 * Import is a *creation* surface, not a write-to-a-path one. The existing
 * write routes stay exactly as they were — every one of them still only
 * mutates a path a fresh scan resolved for the name the panel displayed — so
 * the security model they implement is unchanged. This module's own boundary
 * is narrower than it first looks:
 *
 * - the only files it ever reads are `<dir>/<name>/SKILL.md`,
 *   `<dir>/<name>.md` (one level, the same convention the panel's scan uses)
 *   or the archive the browser posted;
 * - the only files it ever writes are `<skill root>/<name>/SKILL.md` under the
 *   documented user/project root, and only when that file does not exist yet;
 * - symbolic links in the source are skipped rather than followed, so an
 *   import cannot be pointed at content through a planted link;
 * - a candidate the official provider would not load (no name/description
 *   frontmatter, a name outside the official grammar) is skipped, so the
 *   panel never creates a skill the model cannot receive.
 *
 * Collisions resolve by the official source rank (the same table the list
 * route uses): importing into a root that is *weaker* than an existing
 * same-name skill would produce a file the model never receives, so that
 * candidate is reported as shadowed instead of written.
 */
import { type SkillEntry } from './collect.ts';
export declare const IMPORT_LIMITS: {
    readonly archiveBytes: number;
    readonly entries: 512;
    readonly skillBytes: number;
    readonly totalBytes: number;
};
export declare class ImportRequestError extends Error {
}
export interface RawCandidate {
    origin: string;
    content: string;
}
export type ImportSkipReason = 'invalid-frontmatter' | 'invalid-name' | 'too-large' | 'duplicate' | 'exists' | 'shadowed';
export interface ImportOutcome {
    name: string;
    origin: string;
    status: 'imported' | 'skipped';
    reason?: ImportSkipReason;
    path?: string;
}
export interface ImportCandidate {
    name: string;
    content: string;
    origin: string;
}
export interface ImportPlanItem {
    candidate: ImportCandidate;
    decision: 'import' | 'skip';
    reason?: ImportSkipReason;
}
export interface ImportReport {
    level: string;
    outcomes: ImportOutcome[];
    imported: number;
    skipped: number;
}
export type ImportSource = {
    kind: 'directory';
    path: string;
} | {
    kind: 'archive';
    data: Buffer;
};
export interface ArchiveEntry {
    path: string;
    data: Buffer;
}
export declare function readZipEntries(archive: Buffer): ArchiveEntry[];
export declare function candidatesFromArchive(entries: readonly ArchiveEntry[]): RawCandidate[];
/**
 * Read the candidates of one host directory, one level deep: a skill
 * directory (`<name>/SKILL.md`) or a flattened `<name>.md`, the same two
 * shapes the panel's own scan accepts. Dot entries and symbolic links are
 * skipped — a link would let an import copy content the user did not point at,
 * and the panel's linked-skill rules have no meaning for a copy.
 * @param dir - absolute source directory.
 * @returns the candidates found, in directory order.
 * @throws when the path is not a readable directory.
 */
export declare function candidatesFromDirectory(dir: string): Promise<RawCandidate[]>;
export declare function parseCandidate(raw: RawCandidate): {
    candidate?: ImportCandidate;
    name: string;
    reason?: ImportSkipReason;
};
export declare function planImport(candidates: readonly ImportCandidate[], existing: readonly SkillEntry[], targetLevel: string): ImportPlanItem[];
export declare function executeImport(plan: readonly ImportPlanItem[], baseDir: string): Promise<ImportOutcome[]>;
export interface ImportRequest {
    baseDir: string;
    targetLevel: string;
    source: ImportSource;
    existing: readonly SkillEntry[];
}
export declare function importSkills(request: ImportRequest): Promise<ImportReport>;
