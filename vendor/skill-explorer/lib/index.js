import { homedir } from "node:os";
import { basename, dirname, join, resolve, sep } from "node:path";
import { existsSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { lstat, mkdir, open, readFile, readdir, rename, stat, unlink, writeFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { inflateRawSync } from "node:zlib";
//#region src/loopback.ts
function isIPv4Loopback(v4) {
	const parts = v4.split(".");
	return parts.length === 4 && parts[0] === "127" && parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) <= 255);
}
function isLoopbackAddress(address) {
	if (address === void 0) return false;
	const normalized = address.toLowerCase();
	if (normalized === "::1") return true;
	if (normalized.startsWith("::ffff:")) return isIPv4Loopback(normalized.slice(7));
	return isIPv4Loopback(normalized);
}
function isLoopbackHostname(hostname) {
	if (hostname === "localhost" || hostname === "[::1]") return true;
	return isIPv4Loopback(hostname);
}
function isProxiedRequest(request) {
	return request.headers["cf-connecting-ip"] !== void 0 || request.headers["x-forwarded-for"] !== void 0 || request.headers["forwarded"] !== void 0 || request.headers["x-real-ip"] !== void 0 || request.headers["true-client-ip"] !== void 0;
}
function parseHostHeader(host) {
	if (typeof host !== "string" || host.length === 0) return void 0;
	if (/[\s@/\\?#]/.test(host)) return void 0;
	try {
		return new URL("http://" + host);
	} catch {
		return;
	}
}
/**
* Refuses forwarded requests because a proxy makes the socket and Host describe the proxy, not the client.
*/
function isLoopbackRequest(request) {
	if (!isLoopbackAddress(request.socket.remoteAddress)) return false;
	if (isProxiedRequest(request)) return false;
	const hostUrl = parseHostHeader(request.headers.host);
	if (hostUrl === void 0) return false;
	if (!isLoopbackHostname(hostUrl.hostname)) return false;
	if (request.headers["sec-fetch-site"] === "cross-site") return false;
	const origin = request.headers.origin;
	if (origin === void 0) return true;
	try {
		return new URL(origin).host === hostUrl.host;
	} catch {
		return false;
	}
}
//#endregion
//#region src/pair-access.ts
function isConnectionOrLoopbackAllowed(ctx, request) {
	if (isLoopbackRequest(request)) return true;
	try {
		const candidate = typeof ctx.get === "function" ? ctx.get("connection", false) : ctx.connection;
		if (candidate === void 0 || candidate === null || typeof candidate.admit !== "function") return false;
		const admission = candidate.admit(request);
		return admission !== void 0 && admission !== null && admission.rejection === void 0 && admission.peer !== void 0;
	} catch {
		return false;
	}
}
//#endregion
//#region src/access.ts
function resolveConnection(ctx) {
	try {
		const lookup = ctx.get;
		const candidate = typeof lookup === "function" ? lookup.call(ctx, "connection", false) ?? lookup.call(ctx, "connection") : ctx.connection;
		if (candidate === void 0 || candidate === null || typeof candidate !== "object") return void 0;
		const service = candidate;
		return typeof service.admit === "function" ? service : void 0;
	} catch {
		return;
	}
}
/**
* Whether the host connection service admits this request.
*
* `admit(request)` reads `connection.authentication` through the CALLING
* context: a context that injected only `connection` throws "cannot get
* property \"connection.authentication\" without inject" out of the request
* handler. A bridge that cannot answer is not an admission — it keeps the
* paired or loopback fence below instead of failing the route.
* @param connection - the resolved host connection service.
* @param request - the incoming HTTP request.
* @returns true when the service admitted the request as a live Peer.
*/
function connectionAdmits(connection, request) {
	if (typeof connection.admit !== "function") return false;
	try {
		const admission = connection.admit(request);
		return admission.rejection === void 0 && "peer" in admission && admission.peer !== void 0;
	} catch {
		return false;
	}
}
/**
* Whether this request may enter any /api/dsh-skill-explorer route.
* @param ctx - host context; may expose the official connection service.
* @param request - the incoming HTTP request.
* @returns true for loopback or an admitted host connection.
*/
function isSkillExplorerAllowed(ctx, request, connection = resolveConnection(ctx)) {
	if (connection !== void 0 && connectionAdmits(connection, request)) return true;
	return isConnectionOrLoopbackAllowed(ctx, request);
}
function captureConnection(ctx) {
	let captured;
	const inject = ctx.inject;
	if (typeof inject === "function") inject.call(ctx, ["connection", "connection.authentication"], (scoped) => {
		scoped.effect(() => {
			captured = resolveConnection(scoped);
			return () => {
				captured = void 0;
			};
		}, "skill-explorer: connection trust");
	});
	return () => captured ?? resolveConnection(ctx);
}
//#endregion
//#region src/frontmatter.ts
function parseYamlBool(value) {
	const text = String(value).toLowerCase();
	if ([
		"true",
		"yes",
		"on",
		"1"
	].includes(text)) return true;
	if ([
		"false",
		"no",
		"off",
		"0"
	].includes(text)) return false;
}
function unquote(value) {
	if (value.length >= 2 && (value.startsWith("\"") && value.endsWith("\"") || value.startsWith("'") && value.endsWith("'"))) return value.slice(1, -1);
	return value;
}
function parseFrontmatter(content) {
	const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(content);
	if (match === null) return {};
	const out = {};
	const lines = match[1].split(/\r?\n/);
	for (let i = 0; i < lines.length; i += 1) {
		const kv = /^([a-zA-Z][\w-]*):\s*(.*)$/.exec(lines[i]);
		if (kv === null) continue;
		const key = kv[1];
		const rest = kv[2].trim();
		if (key === "input" && rest === "") {
			const nested = {};
			for (let j = i + 1; j < lines.length; j += 1) {
				const line = lines[j];
				const sub = /^\s+([a-zA-Z][\w-]*):\s*(.*)$/.exec(line);
				if (sub === null) {
					if (line.trim() === "") continue;
					break;
				}
				const subKey = sub[1];
				const subValue = sub[2].trim();
				if (subKey === "hint") nested.hint = unquote(subValue);
				else if (subKey === "recordInput") nested.recordInput = parseYamlBool(subValue);
			}
			if (nested.hint !== void 0) out.hint = nested.hint;
			if (nested.recordInput !== void 0) out.recordInput = nested.recordInput;
			continue;
		}
		const block = /^[|>][-+]?$/.test(rest);
		if (key === "description" || key === "whenToUse" || key === "name" && block) {
			const collected = block || rest === "" || rest.startsWith("#") ? [] : [rest];
			for (let j = i + 1; j < lines.length; j += 1) {
				const line = lines[j];
				if (line !== "" && !/^\s/.test(line)) break;
				const value = line.trim();
				if (!block) {
					if (value === "" || value.startsWith("#")) continue;
					if (collected.length === 0 && /^(?:-|\S+:)(?:\s|$)/.test(value)) break;
				}
				collected.push(value);
			}
			const text = collected.join(" ").trim();
			if (text !== "") out[key] = block ? text : unquote(text);
			continue;
		}
		if (rest === "" || block) continue;
		if (key === "name") out.name = unquote(rest);
		else if (key === "disable-model-invocation") out.disableModelInvocation = parseYamlBool(rest);
		else if (key === "user-invocable") out.userInvocable = parseYamlBool(rest);
		else if (key === "recordInput") out.recordInput = parseYamlBool(rest);
	}
	return out;
}
function stripFrontmatter(content) {
	const match = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/.exec(content);
	return match === null ? content : content.slice(match[0].length);
}
/**
* Rewrite one boolean frontmatter field (appends when absent), atomically.
* Preserves every other line and the body verbatim.
* @param file - absolute SKILL.md path.
* @param field - frontmatter field name (e.g. disable-model-invocation).
* @param value - target boolean value.
* @returns the parsed frontmatter of the rewritten content.
*/
function setFrontmatterField(file, field, value) {
	const content = readFileSync(file, "utf8");
	const match = /^---\r?\n([\s\S]*?)\r?\n---([\s\S]*)$/.exec(content);
	if (match === null) throw new Error(`setFrontmatterField: ${file} has no frontmatter`);
	const blockLines = match[1].split(/\r?\n/);
	const linePattern = new RegExp(`^${field}:`);
	let replaced = false;
	const next = blockLines.map((line) => {
		if (linePattern.test(line)) {
			replaced = true;
			return `${field}: ${value}`;
		}
		return line;
	});
	if (!replaced) next.push(`${field}: ${value}`);
	const rewritten = `---\n${next.join("\n")}\n---${match[2]}`;
	const tmp = `${file}.${Date.now().toString(36)}.${randomBytes(6).toString("hex")}.tmp`;
	try {
		writeFileSync(tmp, rewritten, {
			encoding: "utf8",
			flag: "wx"
		});
		renameSync(tmp, file);
	} catch (error) {
		try {
			unlinkSync(tmp);
		} catch {}
		throw error;
	}
	return parseFrontmatter(rewritten);
}
//#endregion
//#region src/collect.ts
const SOURCE_GROUPS = [
	{
		key: "bundled",
		title: "System bundled",
		hint: "Global skills shipped with DSH and its plugins"
	},
	{
		key: "project-dsh",
		title: "Project skills (.dsh/skills)",
		hint: "Located in the project directory, scoped to its workspace"
	},
	{
		key: "project-agents",
		title: "Project skills (.agents/skills)",
		hint: "Located in the project directory, scoped to its workspace"
	},
	{
		key: "custom",
		title: "Custom directories",
		hint: "customSkillDirs config"
	},
	{
		key: "user-dsh",
		title: "User skills (~/.dsh/skills)",
		hint: "Global skills shared by all projects on this machine"
	},
	{
		key: "user-agents",
		title: "User skills (~/.agents/skills)",
		hint: "Global skills shared by all projects on this machine"
	},
	{
		key: "runtime",
		title: "Runtime registered",
		hint: "Skills registered at runtime by plugins"
	}
];
const REGISTRY_SOURCE_LEVEL = new Map(SOURCE_GROUPS.map((group) => [group.key, group.key]));
/**
* The official skill-name grammar.
*
* One definition serves both this scan and the write routes, so a name the
* panel accepts is one the official registry loads: lowercase alphanumeric
* segments joined by single hyphens, never a leading, trailing or doubled
* hyphen. Mirrors isSkillName in @deepseek-ai/dsh-skill.
*/
const SKILL_NAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
function isSkillName(name) {
	return SKILL_NAME_PATTERN.test(name);
}
const SKILL_SOURCE_RANK = /* @__PURE__ */ new Map([
	["project-dsh", 100],
	["project-agents", 200],
	["runtime", 250],
	["custom", 300],
	["user-dsh", 400],
	["user-agents", 500],
	["bundled", 600]
]);
const UNKNOWN_SOURCE_RANK = 999;
function rankOf(level) {
	return SKILL_SOURCE_RANK.get(level) ?? UNKNOWN_SOURCE_RANK;
}
function findProjectRoot(cwd) {
	let current = cwd;
	for (;;) {
		if (existsSync(join(current, ".git"))) return current;
		const parent = dirname(current);
		if (parent === current) return cwd;
		current = parent;
	}
}
/**
* Normalize a custom-root list: drop blanks, resolve each entry to an absolute
* path, and de-duplicate.
*
* Two sources can name the same root — the plugin's own `customSkillDirs` and
* the live `skill-filesystem` row config — and the official provider resolves
* every configured root with `resolve()` before scanning it. Matching that
* here keeps the scanned identity equal to the path the write routes later
* re-resolve, so a toggle or delete addresses the file the panel displayed.
* @param dirs - configured custom skill roots (possibly empty or duplicated).
* @returns absolute, de-duplicated, non-empty roots in first-seen order.
*/
function normalizeSkillRoots(dirs) {
	const seen = /* @__PURE__ */ new Set();
	const roots = [];
	for (const dir of dirs) {
		if (typeof dir !== "string" || dir.trim() === "") continue;
		const root = resolve(dir);
		if (seen.has(root)) continue;
		seen.add(root);
		roots.push(root);
	}
	return roots;
}
const SKILL_FILESYSTEM_ROW = "@deepseek-ai/dsh-skill-filesystem";
function isSkillFilesystemRow(entry) {
	const name = entry.options?.name;
	if (typeof name !== "string") return false;
	return name === SKILL_FILESYSTEM_ROW || name.endsWith("/dsh-skill-filesystem");
}
function customSkillDirsOf(config) {
	if (typeof config !== "object" || config === null || Array.isArray(config)) return [];
	const value = config.customSkillDirs;
	if (!Array.isArray(value)) return [];
	return value.filter((dir) => typeof dir === "string");
}
/**
* Collect the custom skill roots every live `skill-filesystem` loader row
* declares.
*
* The official documentation mounts the provider as a profile row and puts
* `customSkillDirs` on that row, not on this plugin. Without reading those
* rows the panel shows the row's skills in the "Custom directories" group
* (the registry reports their `source` as `custom`) while owning no scanned
* path for them, so every row-level control answers 404. Both the row's raw
* `options.config` and the resolved `fiber.config` are read: the loader
* interpolates `!!js` expressions into the latter, and the shipped preset
* row uses one for its bundled skills directory.
* @param entries - live loader entries (any iterable).
* @returns the declared custom roots, unnormalized.
*/
function customSkillDirsFromLoader(entries) {
	if (entries === void 0) return [];
	const dirs = [];
	try {
		for (const entry of entries) {
			if (!isSkillFilesystemRow(entry)) continue;
			dirs.push(...customSkillDirsOf(entry.options?.config));
			dirs.push(...customSkillDirsOf(entry.fiber?.config));
		}
	} catch {
		return dirs;
	}
	return dirs;
}
async function scanSkillRoot(root, level, into, workspaceInfo, skipSystem = false) {
	if (!existsSync(root)) return;
	let entries;
	try {
		entries = await readdir(root, { withFileTypes: true });
	} catch {
		return;
	}
	for (const entry of entries) {
		const name = entry.name;
		if (skipSystem && name === ".system") continue;
		let file;
		let linked = false;
		if (entry.isDirectory()) file = join(root, name, "SKILL.md");
		else if (entry.isFile() && name.endsWith(".md")) file = join(root, name);
		else if (entry.isSymbolicLink()) {
			linked = true;
			let linkedFile;
			try {
				const target = await stat(join(root, name));
				if (target.isDirectory()) linkedFile = join(root, name, "SKILL.md");
				else if (target.isFile() && name.endsWith(".md")) linkedFile = join(root, name);
				else continue;
			} catch {
				continue;
			}
			file = linkedFile;
		} else continue;
		if (!existsSync(file)) continue;
		let content;
		try {
			content = await readFile(file, "utf8");
		} catch {
			continue;
		}
		const parsed = parseFrontmatter(content);
		if (parsed.name === void 0 || parsed.name === "") continue;
		if (parsed.description === void 0 || parsed.description === "") continue;
		if (!isSkillName(parsed.name)) continue;
		const priority = rankOf(level);
		const existing = into.get(parsed.name);
		if (existing !== void 0) {
			const existingPriority = rankOf(existing.level);
			if (existingPriority < priority) continue;
			if (existingPriority === priority && existing.isActiveWorkspace && !workspaceInfo?.active) continue;
		}
		into.set(parsed.name, {
			name: parsed.name,
			description: parsed.description,
			whenToUse: parsed.whenToUse,
			provider: "filesystem",
			level,
			path: file,
			fileState: "editable",
			linked,
			modelInvocable: parsed.disableModelInvocation !== true,
			userInvocable: parsed.userInvocable !== false,
			workspaceRoot: workspaceInfo?.root,
			workspaceName: workspaceInfo?.name,
			isActiveWorkspace: workspaceInfo?.active
		});
	}
}
function serializeRegistry(skill) {
	const providerPath = typeof skill.path === "string" && skill.path.trim() !== "" ? skill.path : void 0;
	return {
		name: skill.name,
		description: skill.description,
		whenToUse: skill.whenToUse,
		provider: skill.provider,
		level: REGISTRY_SOURCE_LEVEL.get(skill.source) ?? `other:${skill.source}`,
		path: void 0,
		fileState: providerPath === void 0 ? "virtual" : "provider-file",
		modelInvocable: skill.invocation?.modelInvocable ?? true,
		userInvocable: skill.invocation?.userInvocable ?? true
	};
}
function applyProviderToggles(skills, disabled) {
	if (disabled.length === 0) return;
	const keys = new Set(disabled.map((identity) => JSON.stringify([identity.provider, identity.name])));
	for (const skill of skills) {
		if (skill.fileState !== "provider-file") continue;
		if (!keys.has(JSON.stringify([skill.provider ?? "", skill.name]))) continue;
		skill.modelInvocable = false;
	}
}
function buildPayload(skills, complete, cwd, projectRoots) {
	const byLevel = /* @__PURE__ */ new Map();
	for (const skill of skills) {
		const list = byLevel.get(skill.level) ?? [];
		list.push(skill);
		byLevel.set(skill.level, list);
	}
	const known = new Set(SOURCE_GROUPS.map((group) => group.key));
	const groups = SOURCE_GROUPS.map((group) => ({
		key: group.key,
		title: group.title,
		hint: group.hint,
		skills: (byLevel.get(group.key) ?? []).sort((a, b) => a.name.localeCompare(b.name))
	})).filter((group) => group.skills.length > 0);
	const leftovers = [...byLevel.entries()].filter(([key]) => !known.has(key)).map(([key, list]) => ({
		key,
		title: key.startsWith("other:") ? `Other (${key.slice(6)})` : `Other (${key})`,
		hint: "",
		skills: list.sort((a, b) => a.name.localeCompare(b.name))
	}));
	const activeRoot = findProjectRoot(cwd);
	const workspaces = [...new Set(projectRoots.length > 0 ? [activeRoot, ...projectRoots] : [activeRoot])].map((root) => ({
		root,
		name: basename(root) || root,
		active: root === activeRoot || root === cwd
	}));
	return {
		cwd,
		projectRoots,
		complete,
		groups: [...groups, ...leftovers],
		workspaces
	};
}
async function collectSkills(options) {
	const { cwd, customSkillDirs, dshHome, agentsHome, registry } = options;
	const byName = /* @__PURE__ */ new Map();
	const activeProjectRoot = findProjectRoot(cwd);
	const roots = new Set(options.projectRoots !== void 0 && options.projectRoots.length > 0 ? [activeProjectRoot, ...options.projectRoots] : [activeProjectRoot]);
	const scanTasks = [];
	for (const root of roots) {
		const isActive = root === activeProjectRoot || root === cwd;
		const wsInfo = {
			root,
			name: basename(root) || root,
			active: isActive
		};
		scanTasks.push(scanSkillRoot(join(root, ".dsh", "skills"), "project-dsh", byName, wsInfo));
		scanTasks.push(scanSkillRoot(join(root, ".agents", "skills"), "project-agents", byName, wsInfo));
	}
	for (const dir of normalizeSkillRoots(customSkillDirs ?? [])) scanTasks.push(scanSkillRoot(dir, "custom", byName));
	scanTasks.push(scanSkillRoot(join(dshHome, "skills"), "user-dsh", byName, void 0, true));
	scanTasks.push(scanSkillRoot(join(agentsHome, "skills"), "user-agents", byName));
	await Promise.all(scanTasks);
	const snapshotCwds = /* @__PURE__ */ new Set([cwd, ...roots]);
	let complete = true;
	for (const snapshotCwd of snapshotCwds) try {
		const snapshot = await registry.snapshot({ cwd: snapshotCwd });
		if (snapshot.complete !== true) complete = false;
		for (const skill of snapshot.skills) {
			const existing = byName.get(skill.name);
			const serialized = serializeRegistry(skill);
			if (existing === void 0) {
				byName.set(skill.name, serialized);
				continue;
			}
			if (rankOf(serialized.level) < rankOf(existing.level)) {
				byName.set(skill.name, serialized);
				continue;
			}
			if (rankOf(serialized.level) > rankOf(existing.level)) continue;
			if (serialized.whenToUse !== void 0) existing.whenToUse = serialized.whenToUse;
			if (serialized.provider !== void 0) existing.provider = serialized.provider;
			if (skill.invocation?.modelInvocable !== void 0) existing.modelInvocable = skill.invocation.modelInvocable;
			if (skill.invocation?.userInvocable !== void 0) existing.userInvocable = skill.invocation.userInvocable;
		}
	} catch {
		complete = false;
	}
	applyProviderToggles(byName.values(), options.providerDisabledSkills ?? []);
	return {
		skills: [...byName.values()],
		complete
	};
}
function yamlQuote(value) {
	return `'${value.replace(/'/g, "''")}'`;
}
function buildSkillContent(name, description, whenToUse, content, disabled) {
	const lines = [
		"---",
		`name: ${name}`,
		`description: ${yamlQuote(description.replace(/[\r\n]/gu, " "))}`
	];
	if (typeof whenToUse === "string" && whenToUse.trim() !== "") lines.push(`whenToUse: ${yamlQuote(whenToUse.replace(/[\r\n]/gu, " "))}`);
	if (disabled === true) lines.push("disable-model-invocation: true");
	lines.push("---", "", content.trim(), "");
	return lines.join("\n");
}
async function writeSkillFile(baseDir, name, description, whenToUse, content) {
	const targetDir = join(baseDir, name);
	const target = join(targetDir, "SKILL.md");
	if (existsSync(target)) throw new Error(`skill ${name} already exists at ${target}`);
	await mkdir(targetDir, { recursive: true });
	await writeFile(target, buildSkillContent(name, description.trim(), whenToUse, content, false), "utf8");
	return target;
}
async function overwriteSkillFile(path, name, description, whenToUse, content, disabled) {
	await writeFile(path, buildSkillContent(name, description.trim(), whenToUse, content, disabled), "utf8");
	return path;
}
async function trashSkillFile(path) {
	const trashDir = join(dirname(path), ".trash");
	await mkdir(trashDir, { recursive: true });
	const trashTarget = join(trashDir, `${Date.now()}-SKILL.md`);
	await rename(path, trashTarget);
	return trashTarget;
}
function userSkillRoot(dshHome) {
	return join(dshHome, "skills");
}
function agentsSkillRoot(agentsHome) {
	return join(agentsHome, "skills");
}
function projectSkillRoot(projectRoot) {
	return `${projectRoot}${sep}.dsh${sep}skills`;
}
//#endregion
//#region src/http.ts
const DEFAULT_JSON_BODY_MAX_BYTES = 64 * 1024;
const JSON_HEADERS = {
	"content-type": "application/json; charset=utf-8",
	"referrer-policy": "no-referrer"
};
/**
* Returns null for empty, invalid, oversized, or (with objectOnly) non-object bodies.
* Overflow abandons the request without draining it; callers must not read it again.
*/
async function readJsonBody(req, opts = {}) {
	const maxBytes = opts.maxBytes ?? DEFAULT_JSON_BODY_MAX_BYTES;
	const chunks = [];
	let size = 0;
	for await (const chunk of req) {
		const buffer = chunk;
		size += buffer.length;
		if (size > maxBytes) {
			req.destroy();
			return null;
		}
		chunks.push(buffer);
	}
	const text = Buffer.concat(chunks).toString("utf8");
	if (text === "") return null;
	try {
		const parsed = JSON.parse(text);
		if (opts.objectOnly && !isJsonObject(parsed)) return null;
		return parsed;
	} catch {
		return null;
	}
}
function isJsonObject(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
/** Writes JSON with the shared headers; caller headers may append or override them. */
function writeJson(res, status, body, headers = {}) {
	const payload = JSON.stringify(body);
	res.writeHead(status, {
		...JSON_HEADERS,
		...headers
	});
	res.end(payload);
}
//#endregion
//#region src/import.ts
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
const IMPORT_LIMITS = {
	archiveBytes: 4 * 1024 * 1024,
	entries: 512,
	skillBytes: 64 * 1024,
	totalBytes: 4 * 1024 * 1024
};
var ImportRequestError = class extends Error {};
const EOCD_SIGNATURE = 101010256;
const CENTRAL_SIGNATURE = 33639248;
const LOCAL_SIGNATURE = 67324752;
/** The zip64 escape value in a 32-bit size/offset field. */
const ZIP64_MARKER = 4294967295;
const EOCD_SIZE = 22;
const MAX_COMMENT = 65535;
const SKILL_FILE = "skill.md";
function findEndOfCentralDirectory(archive) {
	const last = archive.length - EOCD_SIZE;
	if (last < 0) return -1;
	const first = Math.max(0, last - MAX_COMMENT);
	for (let offset = last; offset >= first; offset -= 1) if (archive.readUInt32LE(offset) === EOCD_SIGNATURE) return offset;
	return -1;
}
/**
* Normalize one archive entry path and reject anything that could escape a
* directory: absolute paths, drive letters and `..` segments. The import never
* joins an entry path onto a filesystem path, but a reported origin must not
* read like a path outside the archive either.
*/
function safeEntryPath(name) {
	const normalized = name.replace(/\\/gu, "/");
	if (normalized === "" || normalized.startsWith("/")) return void 0;
	if (/^[A-Za-z]:/u.test(normalized)) return void 0;
	if (normalized.split("/").some((segment) => segment === "..")) return void 0;
	return normalized;
}
function readZipEntries(archive) {
	if (archive.length < EOCD_SIZE) throw new ImportRequestError("not a zip archive: too short");
	const eocd = findEndOfCentralDirectory(archive);
	if (eocd < 0) throw new ImportRequestError("not a zip archive: no end-of-central-directory record");
	const total = archive.readUInt16LE(eocd + 10);
	const directorySize = archive.readUInt32LE(eocd + 12);
	const directoryOffset = archive.readUInt32LE(eocd + 16);
	if (total === 65535 || directoryOffset === ZIP64_MARKER || directorySize === ZIP64_MARKER) throw new ImportRequestError("unsupported zip archive: zip64 is not supported");
	if (total > IMPORT_LIMITS.entries) throw new ImportRequestError(`archive has more than ${IMPORT_LIMITS.entries} entries`);
	const directoryEnd = directoryOffset + directorySize;
	if (directoryOffset > archive.length || directoryEnd > archive.length) throw new ImportRequestError("corrupt zip archive: central directory is out of range");
	const entries = [];
	let totalBytes = 0;
	let cursor = directoryOffset;
	for (let index = 0; index < total; index += 1) {
		if (cursor + 46 > directoryEnd || archive.readUInt32LE(cursor) !== CENTRAL_SIGNATURE) throw new ImportRequestError("corrupt zip archive: bad central directory entry");
		const flags = archive.readUInt16LE(cursor + 8);
		const method = archive.readUInt16LE(cursor + 10);
		const compressedSize = archive.readUInt32LE(cursor + 20);
		const uncompressedSize = archive.readUInt32LE(cursor + 24);
		const nameLength = archive.readUInt16LE(cursor + 28);
		const extraLength = archive.readUInt16LE(cursor + 30);
		const commentLength = archive.readUInt16LE(cursor + 32);
		const localOffset = archive.readUInt32LE(cursor + 42);
		const nameStart = cursor + 46;
		const nameEnd = nameStart + nameLength;
		if (nameEnd > directoryEnd) throw new ImportRequestError("corrupt zip archive: truncated entry name");
		const rawName = archive.toString("utf8", nameStart, nameEnd);
		cursor = nameEnd + extraLength + commentLength;
		if (compressedSize === ZIP64_MARKER || uncompressedSize === ZIP64_MARKER || localOffset === ZIP64_MARKER) throw new ImportRequestError("unsupported zip archive: zip64 is not supported");
		if (rawName.endsWith("/")) continue;
		if ((flags & 1) !== 0) throw new ImportRequestError(`unsupported zip entry (encrypted): ${rawName}`);
		if (method !== 0 && method !== 8) throw new ImportRequestError(`unsupported zip entry (compression method ${method}): ${rawName}`);
		if (localOffset + 30 > archive.length || archive.readUInt32LE(localOffset) !== LOCAL_SIGNATURE) throw new ImportRequestError(`corrupt zip archive: bad local header for ${rawName}`);
		const localNameLength = archive.readUInt16LE(localOffset + 26);
		const localExtraLength = archive.readUInt16LE(localOffset + 28);
		const dataStart = localOffset + 30 + localNameLength + localExtraLength;
		const dataEnd = dataStart + compressedSize;
		if (dataEnd > archive.length) throw new ImportRequestError(`corrupt zip archive: truncated data for ${rawName}`);
		const remainingBudget = IMPORT_LIMITS.totalBytes - totalBytes;
		if (uncompressedSize > remainingBudget) throw new ImportRequestError(`archive expands past the ${IMPORT_LIMITS.totalBytes} byte import limit`);
		const compressed = archive.subarray(dataStart, dataEnd);
		let data;
		if (method === 0) {
			if (compressed.length > remainingBudget) throw new ImportRequestError(`archive expands past the ${IMPORT_LIMITS.totalBytes} byte import limit`);
			data = Buffer.from(compressed);
		} else {
			const cap = Math.min(uncompressedSize, remainingBudget);
			try {
				data = inflateRawSync(compressed, { maxOutputLength: Math.max(1, cap) });
			} catch (err) {
				if (err?.code === "ERR_BUFFER_TOO_LARGE") throw new ImportRequestError(uncompressedSize < remainingBudget ? `corrupt zip archive: ${rawName} inflates past its declared size` : `archive expands past the ${IMPORT_LIMITS.totalBytes} byte import limit`);
				throw new ImportRequestError(`corrupt zip archive: cannot inflate ${rawName}`);
			}
		}
		if (data.length > uncompressedSize) throw new ImportRequestError(`corrupt zip archive: ${rawName} inflates past its declared size`);
		totalBytes += data.length;
		if (totalBytes > IMPORT_LIMITS.totalBytes) throw new ImportRequestError(`archive expands past the ${IMPORT_LIMITS.totalBytes} byte import limit`);
		const safe = safeEntryPath(rawName);
		if (safe === void 0) continue;
		entries.push({
			path: safe,
			data
		});
	}
	return entries;
}
function candidatesFromArchive(entries) {
	const candidates = [];
	for (const entry of entries) {
		if (basename(entry.path).toLowerCase() !== SKILL_FILE) continue;
		candidates.push({
			origin: entry.path,
			content: entry.data.toString("utf8")
		});
	}
	return candidates;
}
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
async function candidatesFromDirectory(dir) {
	let info;
	try {
		info = await lstat(dir);
	} catch {
		throw new ImportRequestError(`import source is not a readable directory: ${dir}`);
	}
	if (!info.isDirectory()) throw new ImportRequestError(`import source is not a directory: ${dir}`);
	const entries = await readdir(dir, { withFileTypes: true });
	const candidates = [];
	for (const entry of entries) {
		if (entry.name.startsWith(".")) continue;
		if (entry.isSymbolicLink()) continue;
		if (entry.isDirectory()) {
			const file = join(dir, entry.name, "SKILL.md");
			let fileInfo;
			try {
				fileInfo = await lstat(file);
			} catch {
				continue;
			}
			if (!fileInfo.isFile() || fileInfo.isSymbolicLink()) continue;
			candidates.push({
				origin: file,
				content: await readFile(file, "utf8")
			});
			continue;
		}
		if (!entry.isFile() || !entry.name.toLowerCase().endsWith(".md")) continue;
		const file = join(dir, entry.name);
		candidates.push({
			origin: file,
			content: await readFile(file, "utf8")
		});
	}
	return candidates;
}
function parseCandidate(raw) {
	if (Buffer.byteLength(raw.content, "utf8") > IMPORT_LIMITS.skillBytes) return {
		name: basename(dirname(raw.origin)),
		reason: "too-large"
	};
	const frontmatter = parseFrontmatter(raw.content);
	const declared = frontmatter.name ?? "";
	const name = declared === "" ? basename(dirname(raw.origin)) : declared;
	if (declared === "" || frontmatter.description === void 0 || frontmatter.description === "") return {
		name,
		reason: "invalid-frontmatter"
	};
	if (!isSkillName(declared)) return {
		name,
		reason: "invalid-name"
	};
	return {
		name: declared,
		candidate: {
			name: declared,
			content: raw.content,
			origin: raw.origin
		}
	};
}
function planImport(candidates, existing, targetLevel) {
	const targetRank = rankOf(targetLevel);
	const byName = new Map(existing.map((skill) => [skill.name, skill]));
	const seen = /* @__PURE__ */ new Set();
	const plan = [];
	for (const candidate of candidates) {
		if (seen.has(candidate.name)) {
			plan.push({
				candidate,
				decision: "skip",
				reason: "duplicate"
			});
			continue;
		}
		seen.add(candidate.name);
		const current = byName.get(candidate.name);
		if (current !== void 0) {
			const currentRank = rankOf(current.level);
			if (currentRank < targetRank) {
				plan.push({
					candidate,
					decision: "skip",
					reason: "shadowed"
				});
				continue;
			}
			if (currentRank === targetRank) {
				plan.push({
					candidate,
					decision: "skip",
					reason: "exists"
				});
				continue;
			}
		}
		plan.push({
			candidate,
			decision: "import"
		});
	}
	return plan;
}
async function executeImport(plan, baseDir) {
	const outcomes = [];
	for (const item of plan) {
		const { candidate } = item;
		if (item.decision === "skip") {
			outcomes.push({
				name: candidate.name,
				origin: candidate.origin,
				status: "skipped",
				reason: item.reason
			});
			continue;
		}
		const targetDir = join(baseDir, candidate.name);
		const target = join(targetDir, "SKILL.md");
		if (existsSync(target)) {
			outcomes.push({
				name: candidate.name,
				origin: candidate.origin,
				status: "skipped",
				reason: "exists"
			});
			continue;
		}
		await mkdir(targetDir, { recursive: true });
		await writeFile(target, candidate.content, {
			encoding: "utf8",
			flag: "wx"
		});
		outcomes.push({
			name: candidate.name,
			origin: candidate.origin,
			status: "imported",
			path: target
		});
	}
	return outcomes;
}
async function importSkills(request) {
	const parsed = (request.source.kind === "archive" ? candidatesFromArchive(readZipEntries(request.source.data)) : await candidatesFromDirectory(request.source.path)).map((item) => ({
		item,
		result: parseCandidate(item)
	}));
	const executed = await executeImport(planImport(parsed.flatMap((entry) => entry.result.candidate === void 0 ? [] : [entry.result.candidate]), request.existing, request.targetLevel), request.baseDir);
	const outcomes = [];
	let cursor = 0;
	for (const entry of parsed) {
		if (entry.result.candidate === void 0) {
			outcomes.push({
				name: entry.result.name,
				origin: entry.item.origin,
				status: "skipped",
				reason: entry.result.reason
			});
			continue;
		}
		const outcome = executed[cursor];
		cursor += 1;
		if (outcome !== void 0) outcomes.push(outcome);
	}
	return {
		level: request.targetLevel,
		outcomes,
		imported: outcomes.filter((outcome) => outcome.status === "imported").length,
		skipped: outcomes.filter((outcome) => outcome.status === "skipped").length
	};
}
//#endregion
//#region src/provider-toggles.ts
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
const MAX_DISABLED = 512;
const MAX_PROVIDER_LENGTH = 200;
const toggleCache = /* @__PURE__ */ new Map();
function fileStamp(file) {
	try {
		const stat = statSync(file);
		return `${stat.mtimeMs}:${stat.size}:${stat.ino}`;
	} catch {
		return;
	}
}
/** Per-process counter so two concurrent writes never share a temp file name. */
let tempSeq = 0;
function providerToggleFile(dshHome) {
	return join(dshHome, "dsh-skill-explorer", "provider-toggles.json");
}
function emptyProviderToggles() {
	return {
		version: 1,
		disabled: []
	};
}
/**
* Synchronous read with stat-based caching for the tool guard, which runs on
* the synchronous tool pipeline and cannot await readFile. Same-process writes
* through setProviderSkillEnabled seed the cache directly so the next guard
* evaluation never sees pre-write state even within one filesystem mtime tick.
*/
function readProviderTogglesSync(dshHome) {
	const file = providerToggleFile(dshHome);
	const stamp = fileStamp(file) ?? "missing";
	const cached = toggleCache.get(dshHome);
	if (cached !== void 0 && cached.stamp === stamp) return cached.doc;
	if (stamp === "missing") {
		const doc = emptyProviderToggles();
		toggleCache.set(dshHome, {
			stamp,
			doc
		});
		return doc;
	}
	try {
		const doc = deserializeProviderToggles(readFileSync(file, "utf8"));
		toggleCache.set(dshHome, {
			stamp,
			doc
		});
		return doc;
	} catch {
		return cached?.doc ?? emptyProviderToggles();
	}
}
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
function providerSkillIdentity(name, provider) {
	if (!isSkillName(name)) return void 0;
	const id = typeof provider === "string" ? provider.trim() : "";
	if (id.length > MAX_PROVIDER_LENGTH) return void 0;
	return {
		name,
		provider: id
	};
}
function keyOf(identity) {
	return JSON.stringify([identity.provider, identity.name]);
}
function compareIdentities(left, right) {
	if (left.name !== right.name) return left.name < right.name ? -1 : 1;
	if (left.provider !== right.provider) return left.provider < right.provider ? -1 : 1;
	return 0;
}
function deserializeProviderToggles(raw) {
	let parsed;
	try {
		parsed = JSON.parse(raw);
	} catch {
		return emptyProviderToggles();
	}
	if (typeof parsed !== "object" || parsed === null) return emptyProviderToggles();
	const doc = parsed;
	if (doc.version !== 1 || !Array.isArray(doc.disabled)) return emptyProviderToggles();
	const seen = /* @__PURE__ */ new Set();
	const disabled = [];
	for (const value of doc.disabled) {
		if (typeof value !== "object" || value === null) continue;
		const entry = value;
		if (typeof entry.name !== "string" || typeof entry.provider !== "string") continue;
		const identity = providerSkillIdentity(entry.name, entry.provider);
		if (identity === void 0) continue;
		const key = keyOf(identity);
		if (seen.has(key)) continue;
		seen.add(key);
		disabled.push(identity);
		if (disabled.length >= MAX_DISABLED) break;
	}
	return {
		version: 1,
		disabled: disabled.sort(compareIdentities)
	};
}
function serializeProviderToggles(doc) {
	return JSON.stringify({
		version: 1,
		disabled: doc.disabled
	}, null, 1);
}
/**
* Read the store for a panel request.
*
* An unreadable file degrades to the empty document on purpose: the panel then
* shows every provider skill as enabled, which is the state before the user
* ever used the switch, instead of failing the whole list route.
* @param dshHome - the DSH home root.
* @returns the records the panel currently honors.
*/
async function readProviderToggles(dshHome) {
	try {
		const doc = deserializeProviderToggles(await readFile(providerToggleFile(dshHome), "utf8"));
		const file = providerToggleFile(dshHome);
		toggleCache.set(dshHome, {
			stamp: fileStamp(file) ?? "missing",
			doc
		});
		return doc;
	} catch {
		const doc = emptyProviderToggles();
		toggleCache.set(dshHome, {
			stamp: fileStamp(providerToggleFile(dshHome)) ?? "missing",
			doc
		});
		return doc;
	}
}
/** Atomic JSON write: unique temp file, fsync, rename. */
async function writeJsonAtomic(path, value) {
	await mkdir(dirname(path), { recursive: true });
	tempSeq += 1;
	const temp = `${path}.${process.pid}.${tempSeq}.tmp`;
	try {
		const handle = await open(temp, "w");
		try {
			await handle.writeFile(value, "utf8");
			await handle.sync();
		} finally {
			await handle.close();
		}
		await rename(temp, path);
	} catch (error) {
		await unlink(temp).catch(() => {});
		throw error;
	}
}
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
async function setProviderSkillEnabled(dshHome, identity, enabled) {
	const doc = await readProviderToggles(dshHome);
	if (doc.disabled.some((entry) => keyOf(entry) === keyOf(identity)) === !enabled) return doc;
	const next = {
		version: 1,
		disabled: (enabled ? doc.disabled.filter((entry) => keyOf(entry) !== keyOf(identity)) : [...doc.disabled, identity]).sort(compareIdentities)
	};
	await writeJsonAtomic(providerToggleFile(dshHome), serializeProviderToggles(next));
	toggleCache.set(dshHome, {
		stamp: fileStamp(providerToggleFile(dshHome)) ?? "missing",
		doc: next
	});
	return next;
}
//#endregion
//#region src/routes.ts
/**
* The /api/dsh-skill-explorer route family: list (grouped by source), read
* (one skill's editable fields and body), set enabled (rewrites SKILL.md
* frontmatter), set provider enabled (records a model-invocation switch in the
* explorer store for a plugin-provided skill, which has no writable path), create, update (rewrites
* an existing SKILL.md in place), delete (move to .trash), import (batch-create
* skills from a directory or a .zip archive) and health. Every route carries
* the shared trust fence (loopback or official Host connection admission) plus
* browser same-origin markers — the write routes touch real skill files, so
* remote clients without an admitted connection must not reach them, and
* read/update only touch paths a fresh scan resolves. Import is the
* one creation surface that reads a source outside the skill roots (see
* import.ts): it writes only new files under the chosen root and never
* mutates an existing one.
*/
const ROUTES = {
	list: "/api/dsh-skill-explorer/list",
	read: "/api/dsh-skill-explorer/read",
	setEnabled: "/api/dsh-skill-explorer/set-enabled",
	setProviderEnabled: "/api/dsh-skill-explorer/set-provider-enabled",
	create: "/api/dsh-skill-explorer/create",
	update: "/api/dsh-skill-explorer/update",
	delete: "/api/dsh-skill-explorer/delete",
	import: "/api/dsh-skill-explorer/import",
	health: "/api/dsh-skill-explorer/health"
};
const IMPORT_BODY_MAX_BYTES = Math.ceil(IMPORT_LIMITS.archiveBytes / 3) * 4 + 64 * 1024;
const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/u;
function queryParam(url, name) {
	const value = url.searchParams.get(name);
	return value === null ? void 0 : value;
}
const DEFAULT_CWD = () => process.cwd();
function resolveImportSource(source) {
	if (typeof source !== "object" || source === null || Array.isArray(source)) return "source must be { kind: \"directory\", path } or { kind: \"archive\", data }";
	const record = source;
	if (record.kind === "directory") {
		const path = record.path;
		if (typeof path !== "string" || path.trim() === "") return "source.path is required for a directory import";
		return {
			kind: "directory",
			path: path.trim()
		};
	}
	if (record.kind === "archive") {
		const data = record.data;
		if (typeof data !== "string" || data === "") return "source.data is required for an archive import";
		if (!BASE64_PATTERN.test(data)) return "source.data must be a base64 string";
		const decoded = Buffer.from(data, "base64");
		if (decoded.length === 0) return "source.data decoded to an empty archive";
		if (decoded.length > IMPORT_LIMITS.archiveBytes) return `archive exceeds the ${IMPORT_LIMITS.archiveBytes} byte import limit`;
		return {
			kind: "archive",
			data: decoded
		};
	}
	return "source.kind must be \"directory\" or \"archive\"";
}
function makeRoutes(ctx, deps) {
	const { dshHome, agentsHome, registry, activeSessionCwds, logger } = deps;
	const connection = () => deps.connection?.();
	const resolveCustomSkillDirs = () => {
		try {
			const dirs = typeof deps.customSkillDirs === "function" ? deps.customSkillDirs() : deps.customSkillDirs;
			return Array.isArray(dirs) ? dirs : [];
		} catch {
			return [];
		}
	};
	const guard = (req, res, method) => {
		if (!isSkillExplorerAllowed(ctx, req, connection())) {
			writeJson(res, 403, { error: "forbidden: loopback-only" });
			return false;
		}
		if (req.method !== method) {
			writeJson(res, 405, { error: `method not allowed: ${req.method}` });
			return false;
		}
		return true;
	};
	const safeSessionCwds = () => {
		try {
			return activeSessionCwds();
		} catch {
			return [];
		}
	};
	const sessionProjectRoots = () => {
		try {
			return safeSessionCwds().map((sessionCwd) => findProjectRoot(sessionCwd));
		} catch {
			return [];
		}
	};
	/**
	* Collect options shared by list/set-enabled/set-provider-enabled/delete/
	* health handlers.
	*
	* The panel's provider-skill switches are read per request (not captured at
	* mount) so a toggle the user just made is honored by the very next list,
	* and a restart picks the stored set back up.
	*/
	const collectOptions = async (cwd) => ({
		cwd,
		projectRoots: sessionProjectRoots(),
		customSkillDirs: resolveCustomSkillDirs(),
		dshHome,
		agentsHome,
		registry,
		providerDisabledSkills: (await readProviderToggles(dshHome)).disabled
	});
	/**
	* The workspace the panel is showing, resolved exactly like the list route:
	* an explicit override, then the active session workspace, then the process
	* cwd. The write routes used the process cwd alone, so on a host whose cwd
	* is the DSH install directory they scanned a different project root than
	* the list route had just served and reported 409 for a skill the panel was
	* displaying.
	*/
	const panelCwd = (override) => (override !== void 0 && override.trim() !== "" ? override : void 0) ?? safeSessionCwds()[0] ?? DEFAULT_CWD();
	/** Find a skill by name from a fresh collection pass (trusts scanned paths only). */
	const findSkill = async (name, cwd) => {
		const { skills } = await collectSkills(await collectOptions(cwd));
		return skills.find((candidate) => candidate.name === name);
	};
	/**
	* Drop host and preset-scoped skill registry caches and signal the client
	* slash-menu cache after any disk write commits (#2041). Never emits session
	* events or touches session history.
	*/
	const notifySkillCatalogChanged = () => {
		const skillTargets = /* @__PURE__ */ new Set();
		try {
			const liveSkills = ctx.get?.("skills", false) ?? ctx.skills ?? registry;
			if (liveSkills !== void 0 && liveSkills !== null) skillTargets.add(liveSkills);
		} catch {}
		try {
			const store = ctx.reflect?.store;
			if (store !== void 0 && store !== null) for (const sym of Object.getOwnPropertySymbols(store)) {
				const entry = store[sym];
				if (entry?.name === "skills" && entry.value !== void 0 && entry.value !== null) skillTargets.add(entry.value);
			}
		} catch {}
		for (const target of skillTargets) try {
			target.invalidateCache?.();
		} catch {}
		try {
			ctx.emit?.("plugin-manager/changed", { reason: "plugin" });
		} catch {}
	};
	const notifySkillStateChanged = async () => {
		notifySkillCatalogChanged();
		if (deps.afterSkillChange === void 0) return;
		try {
			await deps.afterSkillChange();
		} catch (error) {
			logger.warn(error);
		}
	};
	/**
	* Find a currently listed plugin-provided skill by its stable identity.
	*
	* The write route for the explorer provider switch has no path to certify, so it
	* uses the identity the panel displayed: a fresh collection must resolve the
	* same (provider, name) pair to a `provider-file` row. Anything else — an
	* editable row (its own switch rewrites the file), a virtual row (no file),
	* or a skill the panel never listed — is not a target.
	*/
	const findProviderSkill = async (identity, cwd) => {
		const { skills } = await collectSkills(await collectOptions(cwd));
		return skills.find((candidate) => candidate.fileState === "provider-file" && candidate.name === identity.name && (candidate.provider ?? "") === identity.provider);
	};
	/** Resolve the exact file the panel showed, rejecting stale same-name fallbacks. */
	const resolveScannedSkill = async (name, expectedPath, cwd, res) => {
		const skill = await findSkill(name, cwd);
		if (skill?.path === void 0) {
			writeJson(res, 404, { error: `skill ${name} has no editable file` });
			return;
		}
		if (skill.path !== expectedPath) {
			writeJson(res, 409, { error: `skill ${name} changed since the panel loaded; refresh and retry` });
			return;
		}
		return skill;
	};
	return [
		{
			kind: "exact",
			path: ROUTES.list,
			handler: async (req, res) => {
				if (!guard(req, res, "GET")) return;
				try {
					const url = new URL(req.url ?? "/", "http://x");
					const cwd = panelCwd(queryParam(url, "cwd"));
					const projectRoots = sessionProjectRoots();
					const { skills, complete } = await collectSkills(await collectOptions(cwd));
					writeJson(res, 200, buildPayload(skills, complete, cwd, [...new Set(projectRoots)]));
				} catch (error) {
					logger.warn(error);
					writeJson(res, 500, { error: error instanceof Error ? error.message : String(error) });
				}
			}
		},
		{
			kind: "exact",
			path: ROUTES.read,
			handler: async (req, res) => {
				if (!guard(req, res, "GET")) return;
				try {
					const url = new URL(req.url ?? "/", "http://x");
					const name = queryParam(url, "name");
					const path = queryParam(url, "path");
					if (name === void 0 || !isSkillName(name) || path === void 0 || path.trim() === "") {
						writeJson(res, 400, { error: "expected ?name=<kebab-case>&path=<absolute SKILL.md>" });
						return;
					}
					const skill = await resolveScannedSkill(name, path, panelCwd(), res);
					if (skill === void 0) return;
					const raw = readFileSync(skill.path, "utf8");
					const frontmatter = parseFrontmatter(raw);
					writeJson(res, 200, {
						name,
						path: skill.path,
						description: frontmatter.description ?? skill.description,
						...frontmatter.whenToUse === void 0 ? {} : { whenToUse: frontmatter.whenToUse },
						content: stripFrontmatter(raw).trim()
					});
				} catch (error) {
					logger.warn(error);
					writeJson(res, 500, { error: error instanceof Error ? error.message : String(error) });
				}
			}
		},
		{
			kind: "exact",
			path: ROUTES.setEnabled,
			handler: async (req, res) => {
				if (!guard(req, res, "POST")) return;
				try {
					const body = await readJsonBody(req, {
						maxBytes: 128 * 1024,
						objectOnly: true
					});
					if (body === null) {
						writeJson(res, 400, { error: "invalid JSON body" });
						return;
					}
					const { name, path, enabled } = body;
					if (typeof name !== "string" || !isSkillName(name) || typeof path !== "string" || path.trim() === "" || typeof enabled !== "boolean") {
						writeJson(res, 400, { error: "expected { name, path, enabled }" });
						return;
					}
					const skill = await resolveScannedSkill(name, path, panelCwd(), res);
					if (skill === void 0) return;
					const frontmatter = setFrontmatterField(skill.path, "disable-model-invocation", !enabled);
					await notifySkillStateChanged();
					writeJson(res, 200, {
						name,
						enabled: frontmatter.disableModelInvocation !== true,
						modelInvocable: frontmatter.disableModelInvocation !== true,
						path: skill.path
					});
				} catch (error) {
					logger.warn(error);
					writeJson(res, 500, { error: error instanceof Error ? error.message : String(error) });
				}
			}
		},
		{
			kind: "exact",
			path: ROUTES.setProviderEnabled,
			handler: async (req, res) => {
				if (!guard(req, res, "POST")) return;
				try {
					const body = await readJsonBody(req, {
						maxBytes: 8 * 1024,
						objectOnly: true
					});
					if (body === null) {
						writeJson(res, 400, { error: "invalid JSON body" });
						return;
					}
					const { name, provider, enabled } = body;
					if (typeof name !== "string" || typeof enabled !== "boolean" || provider !== void 0 && typeof provider !== "string") {
						writeJson(res, 400, { error: "expected { name, provider, enabled }" });
						return;
					}
					const identity = providerSkillIdentity(name, provider);
					if (identity === void 0) {
						writeJson(res, 400, { error: "name must be kebab-case (lowercase letters/digits first) and provider a short provider id" });
						return;
					}
					if (enabled) {
						await setProviderSkillEnabled(dshHome, identity, true);
						await notifySkillStateChanged();
						writeJson(res, 200, {
							ok: true,
							name: identity.name,
							provider: identity.provider,
							disabled: false
						});
						return;
					}
					if (await findProviderSkill(identity, panelCwd()) === void 0) {
						writeJson(res, 404, { error: `skill ${identity.name} is not a plugin-provided skill with a local file` });
						return;
					}
					await setProviderSkillEnabled(dshHome, identity, false);
					await notifySkillStateChanged();
					writeJson(res, 200, {
						ok: true,
						name: identity.name,
						provider: identity.provider,
						disabled: true
					});
				} catch (error) {
					logger.warn(error);
					writeJson(res, 500, { error: error instanceof Error ? error.message : String(error) });
				}
			}
		},
		{
			kind: "exact",
			path: ROUTES.create,
			handler: async (req, res) => {
				if (!guard(req, res, "POST")) return;
				try {
					const body = await readJsonBody(req, {
						maxBytes: 128 * 1024,
						objectOnly: true
					});
					if (body === null) {
						writeJson(res, 400, { error: "invalid JSON body" });
						return;
					}
					const { root, name, description, whenToUse, content, cwd } = body;
					if (root !== "user" && root !== "project" && root !== "agents") {
						writeJson(res, 400, { error: "root must be user (~/.dsh/skills), agents (~/.agents/skills) or project (project .dsh/skills)" });
						return;
					}
					if (typeof cwd !== "string" || cwd.trim() === "") {
						writeJson(res, 400, { error: "cwd is required (the workspace shown by the panel)" });
						return;
					}
					if (typeof name !== "string" || !isSkillName(name)) {
						writeJson(res, 400, { error: "name must be kebab-case (lowercase letters/digits first)" });
						return;
					}
					if (typeof description !== "string" || description.trim() === "") {
						writeJson(res, 400, { error: "description is required" });
						return;
					}
					if (typeof content !== "string" || content.trim() === "") {
						writeJson(res, 400, { error: "content is required" });
						return;
					}
					if (Buffer.byteLength(content, "utf8") > 64 * 1024) {
						writeJson(res, 400, { error: "content exceeds 64KB limit" });
						return;
					}
					const target = await writeSkillFile(root === "user" ? userSkillRoot(dshHome) : root === "agents" ? agentsSkillRoot(agentsHome) : projectSkillRoot(findProjectRoot(cwd)), name, description, typeof whenToUse === "string" ? whenToUse : void 0, content);
					await notifySkillStateChanged();
					writeJson(res, 200, {
						ok: true,
						name,
						path: target
					});
				} catch (error) {
					if (error instanceof Error && /already exists/.test(error.message)) {
						writeJson(res, 409, { error: error.message });
						return;
					}
					logger.warn(error);
					writeJson(res, 500, { error: error instanceof Error ? error.message : String(error) });
				}
			}
		},
		{
			kind: "exact",
			path: ROUTES.import,
			handler: async (req, res) => {
				if (!guard(req, res, "POST")) return;
				try {
					const body = await readJsonBody(req, {
						maxBytes: IMPORT_BODY_MAX_BYTES,
						objectOnly: true
					});
					if (body === null) {
						writeJson(res, 400, { error: `invalid JSON body (or larger than ${IMPORT_BODY_MAX_BYTES} bytes)` });
						return;
					}
					const { root, cwd, source } = body;
					if (root !== "user" && root !== "project" && root !== "agents") {
						writeJson(res, 400, { error: "root must be user (~/.dsh/skills), agents (~/.agents/skills) or project (project .dsh/skills)" });
						return;
					}
					if (typeof cwd !== "string" || cwd.trim() === "") {
						writeJson(res, 400, { error: "cwd is required (the workspace shown by the panel)" });
						return;
					}
					const resolved = resolveImportSource(source);
					if (typeof resolved === "string") {
						writeJson(res, 400, { error: resolved });
						return;
					}
					const workspace = panelCwd(cwd);
					const targetLevel = root === "user" ? "user-dsh" : root === "agents" ? "user-agents" : "project-dsh";
					const baseDir = root === "user" ? userSkillRoot(dshHome) : root === "agents" ? agentsSkillRoot(agentsHome) : projectSkillRoot(findProjectRoot(cwd));
					const { skills } = await collectSkills(await collectOptions(workspace));
					const report = await importSkills({
						baseDir,
						targetLevel,
						source: resolved,
						existing: skills
					});
					await notifySkillStateChanged();
					writeJson(res, 200, {
						ok: true,
						...report
					});
				} catch (error) {
					if (error instanceof ImportRequestError) {
						writeJson(res, 400, { error: error.message });
						return;
					}
					logger.warn(error);
					writeJson(res, 500, { error: error instanceof Error ? error.message : String(error) });
				}
			}
		},
		{
			kind: "exact",
			path: ROUTES.update,
			handler: async (req, res) => {
				if (!guard(req, res, "POST")) return;
				try {
					const body = await readJsonBody(req, {
						maxBytes: 128 * 1024,
						objectOnly: true
					});
					if (body === null) {
						writeJson(res, 400, { error: "invalid JSON body" });
						return;
					}
					const { name, path, description, whenToUse, content } = body;
					if (typeof name !== "string" || !isSkillName(name) || typeof path !== "string" || path.trim() === "") {
						writeJson(res, 400, { error: "expected { name, path, description, content }" });
						return;
					}
					if (typeof description !== "string" || description.trim() === "") {
						writeJson(res, 400, { error: "description is required" });
						return;
					}
					if (typeof content !== "string" || content.trim() === "") {
						writeJson(res, 400, { error: "content is required" });
						return;
					}
					if (Buffer.byteLength(content, "utf8") > 64 * 1024) {
						writeJson(res, 400, { error: "content exceeds 64KB limit" });
						return;
					}
					const skill = await resolveScannedSkill(name, path, panelCwd(), res);
					if (skill === void 0) return;
					if (skill.linked === true) {
						writeJson(res, 400, { error: `skill ${name} is a linked skill and cannot be edited` });
						return;
					}
					const disabled = parseFrontmatter(readFileSync(skill.path, "utf8")).disableModelInvocation === true;
					const target = await overwriteSkillFile(skill.path, name, description.trim(), typeof whenToUse === "string" ? whenToUse : void 0, content, disabled);
					await notifySkillStateChanged();
					writeJson(res, 200, {
						ok: true,
						name,
						path: target,
						disabled
					});
				} catch (error) {
					logger.warn(error);
					writeJson(res, 500, { error: error instanceof Error ? error.message : String(error) });
				}
			}
		},
		{
			kind: "exact",
			path: ROUTES.delete,
			handler: async (req, res) => {
				if (!guard(req, res, "POST")) return;
				try {
					const body = await readJsonBody(req, {
						maxBytes: 128 * 1024,
						objectOnly: true
					});
					if (body === null) {
						writeJson(res, 400, { error: "invalid JSON body" });
						return;
					}
					const { name, path } = body;
					if (typeof name !== "string" || !isSkillName(name) || typeof path !== "string" || path.trim() === "") {
						writeJson(res, 400, { error: "expected { name, path }" });
						return;
					}
					const skill = await resolveScannedSkill(name, path, panelCwd(), res);
					if (skill === void 0) return;
					if (skill.linked === true) {
						writeJson(res, 400, { error: `skill ${name} is a linked skill and cannot be deleted` });
						return;
					}
					const moved = await trashSkillFile(skill.path);
					await notifySkillStateChanged();
					writeJson(res, 200, {
						ok: true,
						name,
						moved
					});
				} catch (error) {
					logger.warn(error);
					writeJson(res, 500, { error: error instanceof Error ? error.message : String(error) });
				}
			}
		},
		{
			kind: "exact",
			path: ROUTES.health,
			handler: async (req, res) => {
				if (!guard(req, res, "GET")) return;
				try {
					const { skills } = await collectSkills(await collectOptions(panelCwd()));
					writeJson(res, 200, {
						ok: true,
						plugin: "skill-explorer",
						skills: skills.length
					});
				} catch (error) {
					logger.warn(error);
					writeJson(res, 500, { error: error instanceof Error ? error.message : String(error) });
				}
			}
		}
	].map((route) => ({
		...route,
		auth: "anonymous"
	}));
}
//#endregion
//#region src/mount-once.ts
/**
* Keeps one live mount per package while preserving a mount refused during an overlapping reload.
* A refused live fiber waits for the holder and replays unless its own fiber disposes first.
* MOUNTED is a cross-repository Set contract; WAITERS is additive and tolerates foreign MOUNTED values.
* Global symbols let npm and linked copies share one verdict.
*/
/** Cross-repository contract: package names currently mounted; the value must remain a Set. */
const MOUNTED = Symbol.for("dsh-web.mounted-plugins");
/** Additive key for mounts waiting on a live holder. */
const WAITERS = Symbol.for("dsh-web.mounted-plugins.waiters");
/**
* Repairs a foreign MOUNTED value to a Set so an incompatible build cannot break every family mount.
*/
function mountedSet() {
	const registry = globalThis;
	const existing = registry[MOUNTED];
	if (existing instanceof Set) return existing;
	const created = /* @__PURE__ */ new Set();
	registry[MOUNTED] = created;
	return created;
}
function mountWaiters() {
	const registry = globalThis;
	return registry[WAITERS] ??= /* @__PURE__ */ new Map();
}
/** Wraps apply so one package name is live at a time; refused mounts wait for release unless their fiber disposes first. */
function mountOnce(packageName, fn) {
	const mount = (...args) => {
		const mounted = mountedSet();
		const ctx = args[0];
		if (mounted.has(packageName)) {
			const waiters = mountWaiters();
			const queue = waiters.get(packageName) ?? [];
			let alive = true;
			const pending = { run: () => {
				if (alive) mount(...args);
			} };
			queue.push(pending);
			waiters.set(packageName, queue);
			ctx?.effect?.(() => () => {
				alive = false;
				const index = queue.indexOf(pending);
				if (index >= 0) queue.splice(index, 1);
			});
			if (!alive) {
				const index = queue.indexOf(pending);
				if (index >= 0) queue.splice(index, 1);
			}
			return;
		}
		mounted.add(packageName);
		let released = false;
		const release = () => {
			if (released) return;
			released = true;
			mounted.delete(packageName);
			const waiters = mountWaiters();
			const queue = waiters.get(packageName);
			if (queue === void 0) return;
			waiters.delete(packageName);
			for (const waiter of queue.splice(0)) queueMicrotask(() => {
				try {
					waiter.run();
				} catch {}
			});
		};
		try {
			ctx?.effect?.(() => release);
			return fn(...args);
		} catch (error) {
			release();
			throw error;
		}
	};
	return mount;
}
//#endregion
//#region src/skill-gate.ts
const SKILL_TOOL_NAME = "skill";
function skillsChosenOff(selection, defaultSelection) {
	if (Array.isArray(selection)) return selection.length === 0;
	return (selection === void 0 || selection === null) && defaultSelection === "none";
}
function identityKey(provider, name) {
	return JSON.stringify([provider, name]);
}
function disabledIdentityKeys(disabled) {
	return new Set(disabled.map((entry) => identityKey(entry.provider, entry.name)));
}
function modelEnabledSkillMap(skills, disabledProviders = []) {
	const off = disabledIdentityKeys(disabledProviders);
	const out = /* @__PURE__ */ new Map();
	for (const skill of skills) {
		if (typeof skill?.name !== "string" || skill.name === "") continue;
		if (skill.invocation?.modelInvocable !== true) continue;
		const provider = skill.provider ?? "";
		if (off.has(identityKey(provider, skill.name))) continue;
		out.set(skill.name, provider);
	}
	return out;
}
function allModelInvocableProviderMap(skills) {
	const out = /* @__PURE__ */ new Map();
	for (const skill of skills) {
		if (typeof skill?.name !== "string" || skill.name === "") continue;
		if (skill.invocation?.modelInvocable !== true) continue;
		out.set(skill.name, skill.provider ?? "");
	}
	return out;
}
function resolveSkillGatePolicy(input) {
	const enabled = modelEnabledSkillMap(input.skills, input.disabledProviders ?? []);
	let allowed;
	if (Array.isArray(input.selection)) allowed = [...new Set(input.selection.filter((name) => typeof name === "string" && enabled.has(name)))].sort();
	else if (skillsChosenOff(input.selection, input.defaultSelection)) allowed = [];
	else allowed = [...enabled.keys()].sort();
	return {
		allowedNames: allowed,
		removeSkillTool: allowed.length === 0
	};
}
const SKILL_BULLET_RE = /^- `([^`]+)`: /u;
function filterSkillCatalogText(text, allowed, removeSkillTool) {
	if (removeSkillTool) return [
		"<system-reminder>",
		"No skills are enabled for this session; the skill tool is unavailable.",
		"",
		"<available_skills>",
		"</available_skills>",
		"</system-reminder>"
	].join("\n");
	const out = [];
	for (const line of text.split("\n")) {
		const match = SKILL_BULLET_RE.exec(line);
		if (match !== null && !allowed.has(match[1] ?? "")) continue;
		out.push(line);
	}
	return out.join("\n");
}
function filterSkillCatalogMessages(messages, allowed, removeSkillTool) {
	let changed = false;
	const next = messages.map((message) => {
		if (message.source?.kind !== "skill-catalog" || !Array.isArray(message.content)) return message;
		let contentChanged = false;
		const content = message.content.map((block) => {
			const part = block;
			if (part?.type !== "text" || typeof part.text !== "string") return block;
			const text = filterSkillCatalogText(part.text, allowed, removeSkillTool);
			if (text === part.text) return block;
			contentChanged = true;
			return {
				...part,
				text
			};
		});
		if (!contentChanged) return message;
		changed = true;
		return {
			...message,
			content
		};
	});
	return changed ? next : messages;
}
function scopedToolsOf(agent) {
	const agentCtx = agent?.ctx;
	if (agentCtx === void 0 || agentCtx === null) return void 0;
	if (typeof agentCtx.get === "function") try {
		const bound = agentCtx.get("tools", false);
		if (bound !== void 0 && bound !== null) return bound;
	} catch {}
	return agentCtx.tools;
}
function createState() {
	return {
		allowed: /* @__PURE__ */ new Set(),
		modelProviders: /* @__PURE__ */ new Map(),
		removeSkillTool: false,
		ready: false,
		seq: 0
	};
}
function installSkillGate(ctx, options) {
	const host = ctx;
	const dshHome = options.dshHome;
	const registry = options.registry;
	const states = /* @__PURE__ */ new Map();
	const globalState = createState();
	const disposers = [];
	let tail = Promise.resolve();
	let disposed = false;
	const warn = (message) => {
		try {
			host.logger?.warn?.(`dsh-skill-explorer skill gate: ${message}`);
		} catch {}
	};
	const toolsService = () => {
		try {
			const viaGet = host.get?.("tools", false);
			if (viaGet !== void 0 && viaGet !== null) return viaGet;
		} catch {}
		return host.tools;
	};
	const applyMask = (agent, st, removeSkillTool) => {
		if (!removeSkillTool) {
			const lift = st.mask;
			st.mask = void 0;
			if (lift !== void 0) try {
				lift();
			} catch (error) {
				warn(`lifting the skill tool restriction failed: ${error instanceof Error ? error.message : String(error)}`);
			}
			return;
		}
		if (st.mask !== void 0) return;
		const scoped = scopedToolsOf(agent);
		if (typeof scoped?.restrict !== "function") return;
		try {
			const dispose = scoped.restrict({ deny: [SKILL_TOOL_NAME] });
			if (typeof dispose === "function") st.mask = dispose;
		} catch (error) {
			warn(`restricting the skill tool failed: ${error instanceof Error ? error.message : String(error)}`);
		}
	};
	const computeState = (st, skills, selection) => {
		const disabled = readProviderTogglesSync(dshHome).disabled;
		const policy = resolveSkillGatePolicy({
			selection,
			defaultSelection: options.defaultSelection,
			skills,
			disabledProviders: disabled
		});
		st.allowed = new Set(policy.allowedNames);
		st.modelProviders = allModelInvocableProviderMap(skills);
		st.removeSkillTool = policy.removeSkillTool;
		st.ready = true;
		st.lastSkills = skills;
		return policy;
	};
	const syncAgentInner = async (agent) => {
		if (disposed || typeof agent !== "object" || agent === null) return;
		const key = agent;
		let st = states.get(key);
		if (st === void 0) {
			st = createState();
			states.set(key, st);
		}
		const seq = ++st.seq;
		const cwd = agent.session?.header?.cwd;
		const lookup = {
			scope: agent,
			...typeof cwd === "string" && cwd !== "" ? { cwd } : {}
		};
		let skills;
		try {
			const snapshot = await registry.snapshot(lookup);
			skills = Array.isArray(snapshot?.skills) ? snapshot.skills : [];
		} catch (error) {
			warn(`skill discovery failed; using last known catalog: ${error instanceof Error ? error.message : String(error)}`);
			skills = st.lastSkills ?? [];
		}
		if (disposed || st.seq !== seq || states.get(key) !== st) return;
		const policy = computeState(st, skills, options.selectionFor?.(agent));
		applyMask(agent, st, policy.removeSkillTool);
	};
	const syncGlobalInner = async () => {
		if (disposed) return;
		try {
			const snapshot = await registry.snapshot({});
			if (disposed) return;
			computeState(globalState, Array.isArray(snapshot?.skills) ? snapshot.skills : [], void 0);
		} catch (error) {
			warn(`global skill discovery failed: ${error instanceof Error ? error.message : String(error)}`);
			if (!globalState.ready) {
				globalState.allowed = /* @__PURE__ */ new Set();
				globalState.removeSkillTool = true;
				globalState.ready = true;
			}
		}
	};
	const refreshOnce = async () => {
		const agents = liveAgents();
		await Promise.all([...agents.map((agent) => syncAgentInner(agent)), syncGlobalInner()]);
	};
	const liveAgents = () => {
		try {
			const listed = (host.get?.("agents", false))?.list?.();
			return Array.isArray(listed) ? listed : [];
		} catch {
			return [];
		}
	};
	const enqueue = (task) => {
		if (disposed) return Promise.resolve();
		const run = tail.then(async () => {
			if (!disposed) await task();
		});
		tail = run.catch((error) => {
			warn(`refresh failed: ${error instanceof Error ? error.message : String(error)}`);
		});
		return run.catch((error) => {
			warn(`refresh failed: ${error instanceof Error ? error.message : String(error)}`);
		});
	};
	const guard = (exec) => {
		if (exec?.name !== "skill") return void 0;
		const args = typeof exec.arguments === "object" && exec.arguments !== null ? exec.arguments : void 0;
		const name = typeof args?.name === "string" ? args.name : "";
		if (name === "") return void 0;
		const agent = exec.agent;
		const knownAgent = typeof agent === "object" && agent !== null ? agent : void 0;
		if (knownAgent !== void 0 && !states.has(knownAgent) && !disposed) enqueue(() => syncAgentInner(agent));
		const effective = (knownAgent !== void 0 ? states.get(knownAgent) : void 0) ?? globalState;
		if (!effective.ready) return "SKILL_WHITELIST_UNAVAILABLE: session skill whitelist is not ready; skill loading is refused";
		const provider = effective.modelProviders.get(name);
		if (provider !== void 0) {
			const key = identityKey(provider, name);
			const disabled = readProviderTogglesSync(dshHome).disabled;
			if (disabledIdentityKeys(disabled).has(key)) return `SKILL_DISABLED: skill "${name}" is disabled for model invocation in the skill center`;
		}
		if (effective.allowed.has(name)) return void 0;
		return `SKILL_NOT_IN_WHITELIST: skill "${name}" is not in this session's enabled skill whitelist and cannot be loaded`;
	};
	const disposeAll = () => {
		if (disposed) return;
		disposed = true;
		for (const st of states.values()) {
			const lift = st.mask;
			st.mask = void 0;
			if (lift !== void 0) try {
				lift();
			} catch {}
		}
		states.clear();
		for (const dispose of disposers.splice(0)) try {
			dispose();
		} catch {}
	};
	const tools = toolsService();
	if (typeof tools?.guard === "function") try {
		const disposeGuard = tools.guard(guard);
		if (typeof disposeGuard === "function") disposers.push(disposeGuard);
	} catch (error) {
		warn(`registering the skill guard failed: ${error instanceof Error ? error.message : String(error)}`);
	}
	if (typeof host.on === "function") {
		const addListener = (event, listener, opts) => {
			try {
				const dispose = opts === void 0 ? host.on?.(event, listener) : host.on?.(event, listener, opts);
				if (typeof dispose === "function") disposers.push(dispose);
			} catch (error) {
				warn(`subscribing to ${event} failed: ${error instanceof Error ? error.message : String(error)}`);
			}
		};
		addListener("agent/created", (async (payload) => {
			const agent = payload?.agent;
			await enqueue(() => syncAgentInner(agent));
		}), { global: true });
		addListener("agent/disposed", ((payload) => {
			const agent = payload?.agent;
			if (typeof agent !== "object" || agent === null) return;
			const st = states.get(agent);
			states.delete(agent);
			if (st !== void 0) st.seq += 1;
			const lift = st?.mask;
			if (st !== void 0) st.mask = void 0;
			if (lift !== void 0) try {
				lift();
			} catch {}
		}));
		addListener("skills/change", async () => {
			await enqueue(refreshOnce);
		}, { global: true });
		addListener("agent/pre-step", (async (payload, next) => {
			const decision = await next();
			if (decision === void 0 || decision.kind === "reject" || !Array.isArray(decision.messages) || disposed) return decision;
			const agent = payload?.agent;
			const st = typeof agent === "object" && agent !== null ? states.get(agent) : void 0;
			const source = st?.ready === true ? st : globalState;
			if (!source.ready) return decision;
			const messages = filterSkillCatalogMessages(decision.messages, source.allowed, source.removeSkillTool);
			return messages === decision.messages ? decision : {
				...decision,
				messages
			};
		}), { prepend: true });
	}
	if (typeof host.effect === "function") try {
		host.effect(() => disposeAll, "skill-explorer: skill gate");
	} catch {}
	enqueue(refreshOnce);
	return {
		refresh: () => enqueue(refreshOnce),
		syncAgent: (agent) => enqueue(() => syncAgentInner(agent)),
		dispose: disposeAll
	};
}
//#endregion
//#region src/index.ts
/**
* skill-explorer — host half. Serves the skill center data source: the
* /api/dsh-skill-explorer route family (list grouped by source, set enabled,
* create, delete, health) over the shared trust fence (loopback or an
* officially admitted Host connection). The browser half
* (./client) renders the skill center panel.
*
* Ported from the local dsh-skill-explorer plugin; everything rides official
* NPM SDK packages — no dsh source changes.
*/
const name = "skill-explorer";
const inject = [
	"webServer",
	"skills",
	"sessions"
];
/**
* Mount the skill center routes over the loopback or official connection fence.
* @param ctx - host plugin context carrying webServer/skills/sessions.
* @param config - resolved plugin config.
*/
function applyImpl(ctx, config) {
	if (config?.enabled === false) return;
	const skillCtx = ctx;
	const dshHome = config?.dshHome ?? process.env.DSH_HOME ?? homedir() + sep + ".dsh";
	const envAgentsHome = process.env.DSH_AGENTS_HOME?.trim();
	const expandedEnvAgentsHome = envAgentsHome !== void 0 && envAgentsHome !== "" ? envAgentsHome === "~" ? homedir() : envAgentsHome.startsWith("~/") || envAgentsHome.startsWith("~\\") ? homedir() + sep + envAgentsHome.slice(2) : envAgentsHome : void 0;
	const agentsHome = config?.agentsHome ?? expandedEnvAgentsHome ?? homedir() + sep + ".agents";
	/**
	* Every custom skill root the panel should scan: this plugin's own config
	* plus whatever the live `skill-filesystem` rows declare. The official
	* documented placement is the provider row (a profile patch), not this
	* plugin, so reading only `config.customSkillDirs` left those skills
	* listed with no editable path — the "Custom directories" group rendered
	* without controls and every write route answered 404.
	*/
	const customSkillDirs = () => {
		const own = Array.isArray(config?.customSkillDirs) ? config.customSkillDirs : [];
		let fromRows = [];
		try {
			const loader = ctx.get("loader", false);
			if (typeof loader?.entries === "function") fromRows = customSkillDirsFromLoader(loader.entries());
		} catch {
			fromRows = [];
		}
		return normalizeSkillRoots([...own, ...fromRows]);
	};
	const activeSessionCwds = () => {
		try {
			const sessions = skillCtx.sessions;
			if (typeof sessions?.list !== "function") return [];
			return sessions.list().map((session) => session.header?.cwd).filter((cwd) => typeof cwd === "string" && cwd !== "");
		} catch {
			return [];
		}
	};
	const connection = captureConnection(ctx);
	const gate = installSkillGate(ctx, {
		dshHome,
		registry: skillCtx.skills,
		defaultSelection: config?.defaultSkillSelection === "none" ? "none" : "auto"
	});
	const routes = makeRoutes(ctx, {
		dshHome,
		agentsHome,
		customSkillDirs,
		registry: skillCtx.skills,
		activeSessionCwds,
		logger: { warn: (error) => ctx.logger.warn(error) },
		connection,
		afterSkillChange: () => gate.refresh()
	});
	ctx.effect(() => {
		const disposers = routes.map((route) => ctx.webServer.register(route));
		return () => {
			for (const dispose of disposers) dispose();
		};
	}, "skill-explorer: routes");
}
const apply = mountOnce("@linxin666/dsh-client-ui-skill-explorer", applyImpl);
//#endregion
export { ROUTES, apply, inject, name };
