import type { Context as ClientContext } from '@deepseek-ai/cordis';
import type { SkillApi } from './api.ts';
import { SKILL_EXPLORER_PANEL_ID, type PanelController } from './panel/controller.ts';
export { SKILL_EXPLORER_PANEL_ID };
export declare function SkillExplorerPanelIcon({ size }: {
    size: number;
    active: boolean;
}): React.ReactElement;
export declare function SkillExplorerPanelPage({ controller, api }: {
    controller: PanelController;
    api: SkillApi;
}): React.ReactElement;
export declare function registerSkillExplorerPanel(ctx: ClientContext, controller: PanelController, api: SkillApi): () => void;
