/**
 * The panel's own "switched off" set for plugin-provided skills.
 *
 * A skill whose instruction file comes from a plugin provider — the registry
 * reports `SkillSummary.path`, but the file sits outside every skill root this
 * panel scans — has no writable path, so the SKILL.md frontmatter switch the
 * other rows use cannot address it (and offering that switch would only produce
 * a 404). This store is the plugin's own answer: one small JSON document under
 * `$DSH_HOME/dsh-skill-explorer/` listing the provider-backed skills the user
 * switched off in the panel, keyed by the stable pair (provider, skill name).
 *
 * It marks the skill off for model invocation without rewriting the provider's
 * files: applyProviderToggles in collect.ts reflects it in this panel's
 * invocable view, and the host skill gate (skill-gate.ts) enforces it on model
 * loads and turn catalogs. Manual user invocations (userInvocable) stay governed
 * by the official skill provider.
 *
 * Writes are atomic (unique temp file, fsync, rename), so an interrupted write
 * can never leave a half-written document behind.
 */
export interface ProviderSkillIdentity {
    name: string;
    provider: string;
}
export interface ProviderToggleDocument {
    version: 1;
    disabled: ProviderSkillIdentity[];
}
export declare function providerToggleFile(dshHome: string): string;
export declare function emptyProviderToggles(): ProviderToggleDocument;
/**
 * Synchronous read with stat-based caching for the tool guard, which runs on
 * the synchronous tool pipeline and cannot await readFile. Same-process writes
 * through setProviderSkillEnabled seed the cache directly so the next guard
 * evaluation never sees pre-write state even within one filesystem mtime tick.
 */
export declare function readProviderTogglesSync(dshHome: string): ProviderToggleDocument;
/**
 * Normalize a submitted identity, or reject it.
 *
 * The name must satisfy the official skill grammar (the same one the scan and
 * the file write routes apply), and the provider must be a short id: both are
 * written into the store verbatim, so an unbounded or ungrammatical value would
 * be a record no row could ever match.
 * @param name - candidate skill name from the panel.
 * @param provider - candidate provider id (optional).
 * @returns the normalized identity, or undefined when it is not storable.
 */
export declare function providerSkillIdentity(name: string, provider?: string): ProviderSkillIdentity | undefined;
export declare function deserializeProviderToggles(raw: string): ProviderToggleDocument;
export declare function serializeProviderToggles(doc: ProviderToggleDocument): string;
/**
 * Read the store for a panel request.
 *
 * An unreadable file degrades to the empty document on purpose: the panel then
 * shows every provider skill as enabled, which is the state before the user
 * ever used the switch, instead of failing the whole list route.
 * @param dshHome - the DSH home root.
 * @returns the records the panel currently honors.
 */
export declare function readProviderToggles(dshHome: string): Promise<ProviderToggleDocument>;
/**
 * Record (or clear) the model-invocation switch for one provider-backed skill.
 *
 * Both directions are idempotent: switching the same skill off twice keeps one
 * record instead of stacking duplicates, and switching on a skill that is not
 * stored leaves the file untouched. A no-op write is skipped so an unchanged
 * panel never rewrites the document.
 * @param dshHome - the DSH home root.
 * @param identity - the normalized provider-backed skill identity.
 * @param enabled - true to enable (drop the record), false to disable.
 * @returns the document as it stands after the call.
 */
export declare function setProviderSkillEnabled(dshHome: string, identity: ProviderSkillIdentity, enabled: boolean): Promise<ProviderToggleDocument>;
