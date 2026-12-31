import type { SkillEntry } from '../api.ts';
export declare const SKILL_EXPLORER_PANEL_ID = "skill-explorer";
export type SkillTab = 'skills' | 'create' | 'import' | 'edit';
export interface SkillDraft {
    from: string;
    name: string;
    description: string;
    whenToUse?: string;
    content: string;
}
export interface PanelControllerSnapshot {
    panelOpen: boolean;
    activeTab: SkillTab;
    editing: SkillEntry | undefined;
    template: SkillDraft | undefined;
}
export interface PanelNavigationFace {
    select(panelId: string | null): void;
}
export interface PanelControllerDeps {
    panel?: PanelNavigationFace;
}
export declare class PanelController {
    private readonly deps;
    private panelOpen;
    private activeTab;
    private editing;
    private template;
    private listeners;
    /** Cached so getSnapshot stays referentially stable between changes. */
    private snapshot;
    constructor(deps?: PanelControllerDeps);
    getSnapshot(): PanelControllerSnapshot;
    subscribe(fn: () => void): () => void;
    open(): void;
    close(): void;
    toggle(): void;
    /**
     * Reflect a selection made outside this controller (the user clicked another
     * sidebar row, or the layout dropped the panel id), keeping `panelOpen`
     * aligned with what the column actually shows.
     * @param panelId - the layout's current panel id, or null for the conversation.
     */
    syncPanelSelection(panelId: string | null): void;
    setActiveTab(tab: SkillTab): void;
    openEditor(skill: SkillEntry): void;
    closeEditor(): void;
    openCreateFromTemplate(draft: SkillDraft): void;
    clearTemplate(): void;
    private commit;
    private selectPanel;
}
