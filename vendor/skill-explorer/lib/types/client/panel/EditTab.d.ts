import { SkillApi, type SkillEntry } from '../api.ts';
export interface EditTabProps {
    api: SkillApi;
    skill: SkillEntry;
    onDone: () => void;
    onCancel: () => void;
}
export declare function EditTab({ api, skill, onDone, onCancel }: EditTabProps): React.JSX.Element;
