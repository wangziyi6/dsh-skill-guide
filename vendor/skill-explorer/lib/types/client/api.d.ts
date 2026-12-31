/**
 * Skill center API client (browser half). Talks to the host route family over
 * same-origin fetch; the host enforces the trust fence on its side.
 */
/**
 * What backs a skill locally (host-classified).
 *
 * - `editable`: a filesystem scan resolved the SKILL.md; `path` is writable.
 * - `provider-file`: a plugin provider reports a real instruction file the
 *   panel's scan did not resolve. The file exists, but the write routes do not
 *   trust this path, so the row offers no file controls — it does carry the
 *   enable switch, which the host records in the panel's own store (#1854).
 * - `virtual`: no instruction file exists; "no local file" is accurate.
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
    /** True for skills discovered through a symlink entry (deletion not allowed). */
    linked?: boolean;
    modelInvocable: boolean;
    userInvocable: boolean;
    workspaceRoot?: string;
    workspaceName?: string;
    isActiveWorkspace?: boolean;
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
export type ImportSkipReason = 'invalid-frontmatter' | 'invalid-name' | 'too-large' | 'duplicate' | 'exists' | 'shadowed';
export interface ImportOutcome {
    name: string;
    origin: string;
    status: 'imported' | 'skipped';
    reason?: ImportSkipReason;
    path?: string;
}
export interface ImportReport {
    ok: true;
    level: string;
    outcomes: ImportOutcome[];
    imported: number;
    skipped: number;
}
export type ImportSourceRequest = {
    kind: 'directory';
    path: string;
} | {
    kind: 'archive';
    data: string;
};
export declare class ApiError extends Error {
}
export declare class SkillApi {
    list(cwd?: string): Promise<ListPayload>;
    setEnabled(name: string, path: string, enabled: boolean): Promise<{
        name: string;
        enabled: boolean;
        modelInvocable: boolean;
        path?: string;
    }>;
    /**
     * Switch a plugin-provided skill off/on in this panel.
     *
     * There is no path to certify: the row's file belongs to the provider and
     * sits outside the roots this panel scans, so the host records the
     * (provider, name) pair in the panel's own store instead of rewriting a
     * SKILL.md the panel does not own. The host answers with the stored state;
     * the invocable view itself comes from the next list call.
     */
    setProviderEnabled(name: string, provider: string | undefined, enabled: boolean): Promise<{
        ok: true;
        name: string;
        provider: string;
        disabled: boolean;
    }>;
    create(payload: {
        root: 'user' | 'agents' | 'project';
        name: string;
        description: string;
        whenToUse?: string;
        content: string;
        cwd: string;
    }): Promise<{
        ok: true;
        name: string;
        path: string;
    }>;
    read(name: string, path: string): Promise<{
        name: string;
        path: string;
        description: string;
        whenToUse?: string;
        content: string;
    }>;
    update(payload: {
        name: string;
        path: string;
        description: string;
        whenToUse?: string;
        content: string;
    }): Promise<{
        ok: true;
        name: string;
        path: string;
        disabled: boolean;
    }>;
    /**
     * Batch-create skills from a host directory or a .zip archive.
     *
     * The directory form names a path on the host (the route is loopback-only,
     * so the browser and the host are the same machine by construction); the
     * archive form carries the bytes the browser read, base64-encoded, so the
     * user can pick a file through the ordinary file dialog. Both only ever
     * create new files under the chosen root; a name that already resolves at
     * the same or a stronger source comes back skipped with its reason.
     */
    importSkills(payload: {
        root: 'user' | 'agents' | 'project';
        cwd: string;
        source: ImportSourceRequest;
    }): Promise<ImportReport>;
    remove(name: string, path: string): Promise<{
        ok: true;
        name: string;
        moved: string;
    }>;
    private request;
}
