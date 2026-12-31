import type { GroupPayload, SkillEntry } from './api.ts';
export type SkillMark = 'linked' | 'provider-file' | 'no-file';
export type SkillStatus = 'all' | 'enabled' | 'disabled';
export interface SkillListFilter {
    workspace: string;
    query: string;
    levels?: readonly string[];
    status?: SkillStatus;
    marks?: readonly SkillMark[];
}
export declare function matchRank(skill: SkillEntry, needle: string): 0 | 1 | undefined;
/**
 * The marks a row carries. "Provided by plugin" and "No local file" are the
 * two halves of one classification (a file the panel cannot write versus no
 * file at all), so at most one of them ever applies; a symlinked skill is a
 * separate fact and can carry either.
 * @param skill - the row's entry.
 * @returns every mark that applies to the row.
 */
export declare function marksOf(skill: SkillEntry): SkillMark[];
export declare function selectGroups(groups: readonly GroupPayload[], filter: SkillListFilter): GroupPayload[];
