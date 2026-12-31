import type { Context } from '@deepseek-ai/cordis';
import { type ProviderSkillIdentity } from './provider-toggles.ts';
export declare const SKILL_TOOL_NAME = "skill";
export interface SkillSummaryLike {
    readonly name: string;
    readonly provider?: string;
    readonly invocation?: {
        readonly modelInvocable?: boolean;
        readonly userInvocable?: boolean;
    };
}
export interface SkillGatePolicyInput {
    readonly selection?: unknown;
    readonly defaultSelection?: unknown;
    readonly skills: readonly SkillSummaryLike[];
    readonly disabledProviders?: readonly ProviderSkillIdentity[];
}
export interface SkillGatePolicy {
    readonly allowedNames: readonly string[];
    readonly removeSkillTool: boolean;
}
export declare function skillsChosenOff(selection: unknown, defaultSelection: unknown): boolean;
export declare function modelEnabledSkillMap(skills: readonly SkillSummaryLike[], disabledProviders?: readonly ProviderSkillIdentity[]): Map<string, string>;
export declare function allModelInvocableProviderMap(skills: readonly SkillSummaryLike[]): Map<string, string>;
export declare function resolveSkillGatePolicy(input: SkillGatePolicyInput): SkillGatePolicy;
export declare function filterSkillCatalogText(text: string, allowed: ReadonlySet<string>, removeSkillTool: boolean): string;
export declare function filterSkillCatalogMessages<T extends {
    readonly content?: unknown;
    readonly source?: unknown;
}>(messages: readonly T[], allowed: ReadonlySet<string>, removeSkillTool: boolean): readonly T[];
interface SkillSnapshotLike {
    readonly skills?: readonly SkillSummaryLike[];
}
interface SkillRegistryLike {
    snapshot(options?: {
        readonly scope?: unknown;
        readonly cwd?: string;
    }): Promise<SkillSnapshotLike>;
}
export interface SkillGateRuntimeOptions {
    readonly dshHome: string;
    readonly registry: SkillRegistryLike;
    readonly defaultSelection?: 'auto' | 'none';
    readonly selectionFor?: (agent: unknown) => unknown;
}
export interface SkillGateHandle {
    refresh(): Promise<void>;
    syncAgent(agent: unknown): Promise<void>;
    dispose(): void;
}
export declare function installSkillGate(ctx: Context, options: SkillGateRuntimeOptions): SkillGateHandle;
export {};
