export declare function parseYamlBool(value: unknown): boolean | undefined;
export interface Frontmatter {
    name?: string;
    description?: string;
    whenToUse?: string;
    hint?: string;
    recordInput?: boolean;
    disableModelInvocation?: boolean;
    userInvocable?: boolean;
}
export declare function parseFrontmatter(content: string): Frontmatter;
export declare function stripFrontmatter(content: string): string;
/**
 * Rewrite one boolean frontmatter field (appends when absent), atomically.
 * Preserves every other line and the body verbatim.
 * @param file - absolute SKILL.md path.
 * @param field - frontmatter field name (e.g. disable-model-invocation).
 * @param value - target boolean value.
 * @returns the parsed frontmatter of the rewritten content.
 */
export declare function setFrontmatterField(file: string, field: string, value: boolean): Frontmatter;
