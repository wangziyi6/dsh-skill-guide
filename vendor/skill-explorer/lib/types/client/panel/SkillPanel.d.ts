import { SkillApi } from '../api.ts';
import type { PanelController } from './controller.ts';
export interface SkillPanelProps {
    controller: PanelController;
    api: SkillApi;
}
export declare function SkillPanel({ controller, api }: SkillPanelProps): import("react").JSX.Element;
