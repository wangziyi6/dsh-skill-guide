window.__ModuleLoader__.load({
	id: "@linxin666/dsh-client-ui-skill-explorer",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		let react = require("react");
		let react_dom = require("react-dom");
		let react_jsx_runtime = require("react/jsx-runtime");
		//#region src/client/api.ts
		/**
		* Skill center API client (browser half). Talks to the host route family over
		* same-origin fetch; the host enforces the trust fence on its side.
		*/
		/**
		* Route paths mirrored from the host (src/routes.ts ROUTES).
		*
		* DOCUMENT-RELATIVE on purpose (no leading slash): the harness serves the GUI
		* with `<base href="./">`, so a sub-path deployment (`/dsh/dsh/`) is the
		* entry directory. A root-absolute `/api/...` escapes that prefix and the
		* request never reaches the plugin's route (issue #1707); the official client
		* posts its own routes the same way (`api/session.list`).
		*/
		const API = {
			list: "api/dsh-skill-explorer/list",
			read: "api/dsh-skill-explorer/read",
			setEnabled: "api/dsh-skill-explorer/set-enabled",
			setProviderEnabled: "api/dsh-skill-explorer/set-provider-enabled",
			create: "api/dsh-skill-explorer/create",
			update: "api/dsh-skill-explorer/update",
			delete: "api/dsh-skill-explorer/delete",
			import: "api/dsh-skill-explorer/import"
		};
		var ApiError = class extends Error {};
		var SkillApi = class {
			async list(cwd) {
				const url = typeof cwd === "string" && cwd.trim() !== "" ? `${API.list}?cwd=${encodeURIComponent(cwd)}` : API.list;
				return this.request(url);
			}
			async setEnabled(name, path, enabled) {
				return this.request(API.setEnabled, {
					method: "POST",
					body: {
						name,
						path,
						enabled
					}
				});
			}
			/**
			* Switch a plugin-provided skill off/on in this panel.
			*
			* There is no path to certify: the row's file belongs to the provider and
			* sits outside the roots this panel scans, so the host records the
			* (provider, name) pair in the panel's own store instead of rewriting a
			* SKILL.md the panel does not own. The host answers with the stored state;
			* the invocable view itself comes from the next list call.
			*/
			async setProviderEnabled(name, provider, enabled) {
				return this.request(API.setProviderEnabled, {
					method: "POST",
					body: {
						name,
						provider,
						enabled
					}
				});
			}
			async create(payload) {
				return this.request(API.create, {
					method: "POST",
					body: payload
				});
			}
			async read(name, path) {
				return this.request(`${API.read}?name=${encodeURIComponent(name)}&path=${encodeURIComponent(path)}`);
			}
			async update(payload) {
				return this.request(API.update, {
					method: "POST",
					body: payload
				});
			}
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
			async importSkills(payload) {
				return this.request(API.import, {
					method: "POST",
					body: payload
				});
			}
			async remove(name, path) {
				return this.request(API.delete, {
					method: "POST",
					body: {
						name,
						path
					}
				});
			}
			async request(path, options = {}) {
				const headers = options.body === void 0 ? new Headers() : new Headers({ "content-type": "application/json" });
				const response = await fetch(path, {
					method: options.method ?? "GET",
					headers,
					body: options.body === void 0 ? void 0 : JSON.stringify(options.body)
				});
				let body;
				try {
					body = await response.json();
				} catch {
					body = void 0;
				}
				if (!response.ok) throw new ApiError(typeof body === "object" && body !== null && typeof body.error === "string" ? body.error : `HTTP ${response.status}`);
				return body;
			}
		};
		//#endregion
		//#region src/client/panel/controller.ts
		const SKILL_EXPLORER_PANEL_ID = "skill-explorer";
		var PanelController = class {
			deps;
			panelOpen = false;
			activeTab = "skills";
			editing;
			template;
			listeners = /* @__PURE__ */ new Set();
			/** Cached so getSnapshot stays referentially stable between changes. */
			snapshot = {
				panelOpen: false,
				activeTab: "skills",
				editing: void 0,
				template: void 0
			};
			constructor(deps = {}) {
				this.deps = deps;
			}
			getSnapshot() {
				return this.snapshot;
			}
			subscribe(fn) {
				this.listeners.add(fn);
				return () => {
					this.listeners.delete(fn);
				};
			}
			open() {
				if (this.panelOpen) return;
				this.panelOpen = true;
				this.commit();
				this.selectPanel(SKILL_EXPLORER_PANEL_ID);
			}
			close() {
				if (!this.panelOpen) return;
				this.panelOpen = false;
				this.commit();
				this.selectPanel(null);
			}
			toggle() {
				if (this.panelOpen) this.close();
				else this.open();
			}
			/**
			* Reflect a selection made outside this controller (the user clicked another
			* sidebar row, or the layout dropped the panel id), keeping `panelOpen`
			* aligned with what the column actually shows.
			* @param panelId - the layout's current panel id, or null for the conversation.
			*/
			syncPanelSelection(panelId) {
				const open = panelId === SKILL_EXPLORER_PANEL_ID;
				if (open === this.panelOpen) return;
				this.panelOpen = open;
				this.commit();
			}
			setActiveTab(tab) {
				if (this.activeTab === tab) return;
				this.activeTab = tab;
				this.commit();
			}
			openEditor(skill) {
				this.editing = skill;
				this.activeTab = "edit";
				this.commit();
			}
			closeEditor() {
				this.editing = void 0;
				this.activeTab = "skills";
				this.commit();
			}
			openCreateFromTemplate(draft) {
				this.template = draft;
				this.activeTab = "create";
				this.commit();
			}
			clearTemplate() {
				if (this.template === void 0) return;
				this.template = void 0;
				this.commit();
			}
			commit() {
				this.snapshot = {
					panelOpen: this.panelOpen,
					activeTab: this.activeTab,
					editing: this.editing,
					template: this.template
				};
				for (const fn of [...this.listeners]) fn();
			}
			selectPanel(panelId) {
				try {
					this.deps.panel?.select(panelId);
				} catch {}
			}
		};
		//#endregion
		//#region src/client/locales.ts
		const zh = {
			"entry.label": "技能中心",
			"entry.tooltip": "技能中心：浏览与管理已加载的 skill",
			"panel.title": "技能中心",
			"tab.list": "技能",
			"tab.create": "创建",
			"tab.import": "导入",
			"tab.edit": "编辑技能",
			"group.bundled": "系统内置",
			"group.project-dsh": "项目技能（.dsh/skills）",
			"group.project-agents": "项目技能（.agents/skills）",
			"group.custom": "自定义目录",
			"group.user-dsh": "用户技能（~/.dsh/skills）",
			"group.user-agents": "用户技能（~/.agents/skills）",
			"group.runtime": "运行时注册",
			"groupHint.bundled": "DSH 内置与插件随附的全局技能",
			"groupHint.project-dsh": "存放于项目目录，作用于所在项目",
			"groupHint.project-agents": "存放于项目目录，作用于对应项目",
			"groupHint.custom": "customSkillDirs 自定义配置目录",
			"groupHint.user-dsh": "全局技能（~/.dsh/skills），本机所有项目共享",
			"groupHint.user-agents": "全局技能（~/.agents/skills），本机所有项目共享",
			"groupHint.runtime": "插件运行时代码内嵌注册",
			"list.loading": "加载中…",
			"list.loadFailed": "加载失败：{error}",
			"list.empty": "当前没有已加载的 skill。",
			"list.count": "{count} 个",
			"list.when": "适用：{when}",
			"list.invokable": "可调用：{marks}",
			"list.invokableTooltip": "模型可自动调用该技能；手动 /skill 指令不受影响",
			"list.linked": "软链接",
			"list.noFile": "无本地文件",
			"list.noFileTooltip": "该技能由插件在运行时注册或随包提供，没有 SKILL.md 文件",
			"list.noFileHint": "该技能没有本地 SKILL.md 文件，无法在此启用/禁用、编辑或删除。",
			"list.providerFile": "由插件提供",
			"list.providerFileTooltip": "该技能的文件由插件 provider 提供，未落在本面板扫描的技能根目录下",
			"list.providerFileHint": "该技能由插件提供、确有 SKILL.md 文件，但不在本面板扫描的技能根目录下，因此无法在此编辑或删除；开关同时控制模型是否可调用该技能，手动 /skill 指令不受影响。",
			"list.mark.model": "模型",
			"list.mark.user": "用户",
			"provider.filesystem": "文件系统",
			"provider.tooltip": "技能来源：{provider}",
			"list.enabled": "已启用：模型可调用（点击禁用）",
			"list.disabled": "已禁用：模型不可调用（点击启用）",
			"list.toggleFailed": "操作失败：{error}",
			"list.delete": "删除",
			"list.deleteCancel": "取消",
			"list.deleteConfirm": "删除技能「{name}」？将移入 .trash。",
			"list.deleteConfirmAction": "确认删除",
			"list.deleteFailed": "删除失败：{error}",
			"list.edit": "编辑",
			"list.duplicate": "复制为模板",
			"list.duplicateFailed": "复制失败：{error}",
			"create.root": "创建位置",
			"create.root.user": "用户技能（~/.dsh/skills，所有项目可用）",
			"create.root.agents": "共享用户技能（~/.agents/skills，所有项目可用）",
			"create.root.project": "项目技能（当前项目 .dsh/skills）",
			"create.name": "技能名（kebab-case，与文件目录同名）",
			"create.namePlaceholder": "如 my-workflow",
			"create.description": "描述（模型判断触发条件的依据）",
			"create.whenToUse": "适用场景（可选）",
			"create.content": "指令内容（SKILL.md 正文，Markdown）",
			"create.submit": "创建技能",
			"create.empty": "技能名/描述/内容不能为空",
			"create.created": "已创建：{path}",
			"create.failed": "创建失败：{error}",
			"create.note": "创建后立即生效（skill-filesystem 会热扫描）。内容会作为指令注入模型上下文——不要写入敏感信息。",
			"create.template": "来自模板「{name}」：改好名称与字段后再创建。",
			"create.templateClear": "清除模板",
			"edit.name": "技能名（不可修改）",
			"edit.loading": "正在读取技能内容…",
			"edit.loadFailed": "读取失败：{error}",
			"edit.submit": "保存修改",
			"edit.back": "返回列表",
			"edit.failed": "保存失败：{error}",
			"edit.note": "只改描述、适用场景与正文：技能名、位置和启用状态保持不变。保存后立即生效（skill-filesystem 会热扫描）。",
			"filter.workspaceLabel": "工作区",
			"filter.workspaceAll": "全部工作区",
			"filter.workspaceCurrent": "当前工作区 ({name})",
			"filter.searchLabel": "搜索",
			"filter.searchPlaceholder": "按名称或描述筛选",
			"filter.empty": "没有匹配「{query}」的技能",
			"filter.emptyWorkspace": "当前筛选下没有技能。",
			"filter.toggle": "筛选",
			"filter.sourceLabel": "来源",
			"filter.statusLabel": "状态",
			"filter.status.all": "全部",
			"filter.status.enabled": "已启用",
			"filter.status.disabled": "已禁用",
			"filter.markLabel": "标记",
			"filter.mark.provider-file": "由插件提供",
			"filter.mark.no-file": "无本地文件",
			"filter.mark.linked": "软链接",
			"filter.clear": "清除筛选",
			"import.open": "导入",
			"import.root": "导入到",
			"import.source": "导入来源",
			"import.source.directory": "本地目录",
			"import.source.archive": ".zip 压缩包",
			"import.directoryLabel": "目录路径（本机绝对路径）",
			"import.directoryPlaceholder": "包含 <名称>/SKILL.md 的目录",
			"import.archiveLabel": "选择 .zip 文件",
			"import.submit": "开始导入",
			"import.summary": "已导入 {imported} 个，跳过 {skipped} 个。",
			"import.imported": "已导入",
			"import.reason.unknown": "已跳过",
			"import.reason.invalid-frontmatter": "frontmatter 缺少名称或描述",
			"import.reason.invalid-name": "名称不符合 kebab-case 规则",
			"import.reason.too-large": "内容超过 64KB",
			"import.reason.duplicate": "同一来源中重名",
			"import.reason.exists": "该位置已有同名技能",
			"import.reason.shadowed": "已被更高优先级的来源覆盖",
			"import.failed": "导入失败：{error}",
			"import.directoryRequired": "请填写要导入的目录",
			"import.archiveRequired": "请选择 .zip 文件",
			"import.archiveTooLarge": "压缩包不能超过 {size}",
			"import.note": "导入只新建文件，不会覆盖已有技能。同名冲突按官方来源优先级（项目 100 → 内置 600）裁决：优先级更高的同名技能不会被替换，对应条目显示为跳过。目录导入只读取一层（<名称>/SKILL.md 或 <名称>.md），软链接与点目录会被忽略。",
			"workspace.isolated": "工作区隔离",
			"workspace.isolatedHint": "该技能属于工作区「{workspace}」，在当前会话上下文隔离不生效",
			"refresh": "刷新"
		};
		const en = {
			"entry.label": "Skill Center",
			"entry.tooltip": "Skill center: browse and manage loaded skills",
			"panel.title": "Skill Center",
			"tab.list": "Skills",
			"tab.create": "Create",
			"tab.import": "Import",
			"tab.edit": "Edit skill",
			"group.bundled": "System bundled",
			"group.project-dsh": "Project skills (.dsh/skills)",
			"group.project-agents": "Project skills (.agents/skills)",
			"group.custom": "Custom directories",
			"group.user-dsh": "User skills (~/.dsh/skills)",
			"group.user-agents": "User skills (~/.agents/skills)",
			"group.runtime": "Runtime registered",
			"groupHint.bundled": "Global skills shipped with DSH and its plugins",
			"groupHint.project-dsh": "Located in the project directory, scoped to its workspace",
			"groupHint.project-agents": "Located in the project directory, scoped to its workspace",
			"groupHint.custom": "customSkillDirs config",
			"groupHint.user-dsh": "Global skills (~/.dsh/skills), shared across all projects",
			"groupHint.user-agents": "Global skills (~/.agents/skills), shared across all projects",
			"groupHint.runtime": "Skills registered at runtime by plugins",
			"list.loading": "Loading…",
			"list.loadFailed": "Failed to load: {error}",
			"list.empty": "No skills loaded yet.",
			"list.count": "{count}",
			"list.when": "When: {when}",
			"list.invokable": "Invokable: {marks}",
			"list.invokableTooltip": "The model can invoke this skill automatically; manual /skill commands remain available",
			"list.linked": "symlinked",
			"list.noFile": "No local file",
			"list.noFileTooltip": "This skill is registered at runtime or shipped by a plugin, so it has no SKILL.md file",
			"list.noFileHint": "This skill has no local SKILL.md file, so it cannot be enabled/disabled, edited, or deleted here.",
			"list.providerFile": "Provided by plugin",
			"list.providerFileTooltip": "This skill has a file supplied by its plugin provider, outside the skill roots this panel scans",
			"list.providerFileHint": "This skill is supplied by a plugin and does have a SKILL.md file, but it sits outside the skill roots this panel scans, so it cannot be edited or deleted here. Its switch also controls whether the model can invoke it; manual /skill commands are unaffected.",
			"list.mark.model": "model",
			"list.mark.user": "user",
			"provider.filesystem": "Filesystem",
			"provider.tooltip": "Skill source: {provider}",
			"list.enabled": "Enabled: invokable by the model (click to disable)",
			"list.disabled": "Disabled: not invokable by the model (click to enable)",
			"list.toggleFailed": "Operation failed: {error}",
			"list.delete": "Delete",
			"list.deleteCancel": "Cancel",
			"list.deleteConfirm": "Delete skill \"{name}\"? It moves into .trash.",
			"list.deleteConfirmAction": "Confirm delete",
			"list.deleteFailed": "Delete failed: {error}",
			"list.edit": "Edit",
			"list.duplicate": "Duplicate as template",
			"list.duplicateFailed": "Duplicate failed: {error}",
			"create.root": "Location",
			"create.root.user": "User skills (~/.dsh/skills, available to all projects)",
			"create.root.agents": "Shared user skills (~/.agents/skills, available to all projects)",
			"create.root.project": "Project skills (current project .dsh/skills)",
			"create.name": "Skill name (kebab-case, same as the directory name)",
			"create.namePlaceholder": "e.g. my-workflow",
			"create.description": "Description (how the model decides when to trigger)",
			"create.whenToUse": "When to use (optional)",
			"create.content": "Instructions (SKILL.md body, Markdown)",
			"create.submit": "Create skill",
			"create.empty": "Skill name/description/content must not be empty",
			"create.created": "Created: {path}",
			"create.failed": "Create failed: {error}",
			"create.note": "The skill takes effect immediately (skill-filesystem hot-scans). Its content is injected into the model context as instructions — do not put sensitive information in it.",
			"create.template": "Copied from the template \"{name}\": adjust the name and fields before creating.",
			"create.templateClear": "Clear template",
			"edit.name": "Skill name (fixed)",
			"edit.loading": "Loading the skill…",
			"edit.loadFailed": "Failed to load: {error}",
			"edit.submit": "Save changes",
			"edit.back": "Back to list",
			"edit.failed": "Save failed: {error}",
			"edit.note": "Only the description, when-to-use, and body change: the name, location, and enabled state stay as they are. The edit takes effect immediately (skill-filesystem hot-scans).",
			"filter.workspaceLabel": "Workspace",
			"filter.workspaceAll": "All workspaces",
			"filter.workspaceCurrent": "Current workspace ({name})",
			"filter.searchLabel": "Search",
			"filter.searchPlaceholder": "Filter by name or description",
			"filter.empty": "No skills match \"{query}\"",
			"filter.emptyWorkspace": "No skills under the current filter.",
			"filter.toggle": "Filters",
			"filter.sourceLabel": "Source",
			"filter.statusLabel": "Status",
			"filter.status.all": "All",
			"filter.status.enabled": "Enabled",
			"filter.status.disabled": "Disabled",
			"filter.markLabel": "Marks",
			"filter.mark.provider-file": "Provided by plugin",
			"filter.mark.no-file": "No local file",
			"filter.mark.linked": "Symlinked",
			"filter.clear": "Clear filters",
			"import.open": "Import",
			"import.root": "Import into",
			"import.source": "Import source",
			"import.source.directory": "Local directory",
			"import.source.archive": ".zip archive",
			"import.directoryLabel": "Directory path (absolute, on this machine)",
			"import.directoryPlaceholder": "A directory holding <name>/SKILL.md",
			"import.archiveLabel": "Choose a .zip file",
			"import.submit": "Import skills",
			"import.summary": "Imported {imported}, skipped {skipped}.",
			"import.imported": "Imported",
			"import.reason.unknown": "Skipped",
			"import.reason.invalid-frontmatter": "Frontmatter lacks a name or description",
			"import.reason.invalid-name": "Name is not kebab-case",
			"import.reason.too-large": "Content exceeds 64KB",
			"import.reason.duplicate": "Duplicate name in the same source",
			"import.reason.exists": "A skill with this name already lives there",
			"import.reason.shadowed": "A stronger source already provides this name",
			"import.failed": "Import failed: {error}",
			"import.directoryRequired": "Enter the directory to import",
			"import.archiveRequired": "Choose a .zip file",
			"import.archiveTooLarge": "The archive must not exceed {size}",
			"import.note": "Import only creates files; it never overwrites an existing skill. A same-name conflict resolves by the official source rank (project 100 → bundled 600): a stronger same-name skill is left alone and the candidate is listed as skipped. A directory import reads one level (<name>/SKILL.md or <name>.md); symlinks and dot entries are ignored.",
			"workspace.isolated": "Workspace isolated",
			"workspace.isolatedHint": "This skill belongs to workspace \"{workspace}\" and is isolated from the current session context",
			"refresh": "Refresh"
		};
		//#endregion
		//#region src/client/panel-helpers.ts
		function dictionary() {
			return (typeof document !== "undefined" && document.documentElement.lang !== "" ? document.documentElement.lang : "zh").toLowerCase().startsWith("zh") ? { ...zh } : { ...en };
		}
		let runtimeT;
		function setRuntimeTranslate(t) {
			runtimeT = t;
		}
		function tt(key, values) {
			if (runtimeT !== void 0) return runtimeT(key, values);
			let text = dictionary()[key] ?? key;
			if (values !== void 0) for (const [name, value] of Object.entries(values)) text = text.replaceAll(`{${name}}`, String(value));
			return text;
		}
		//#endregion
		//#region \0dsh-css:packages/dsh-skill-explorer/src/client/help-hint.module.css.mjs
		var help_hint_module_css_default = {
			"helpBubble": "-aXjhq_helpBubble",
			"helpButton": "-aXjhq_helpButton",
			"helpWrap": "-aXjhq_helpWrap"
		};
		//#endregion
		//#region src/client/HelpHint.tsx
		const GAP = 8;
		const VIEWPORT_MARGIN = 8;
		const DEFAULT_MAX_WIDTH = 300;
		function computePosition(anchor, bubble, preferredSide, maxWidth) {
			const vw = window.innerWidth;
			const vh = window.innerHeight;
			const width = Math.min(bubble.offsetWidth || 240, maxWidth, vw - VIEWPORT_MARGIN * 2);
			const height = bubble.offsetHeight || 48;
			let side = preferredSide;
			const below = anchor.bottom + GAP;
			const above = anchor.top - GAP - height;
			if (side === "bottom" && below + height > vh - VIEWPORT_MARGIN && above >= VIEWPORT_MARGIN) side = "top";
			else if (side === "top" && above < VIEWPORT_MARGIN && below + height <= vh - VIEWPORT_MARGIN) side = "bottom";
			const top = side === "bottom" ? below : Math.max(VIEWPORT_MARGIN, above);
			const left = Math.min(Math.max(VIEWPORT_MARGIN, anchor.left), Math.max(VIEWPORT_MARGIN, vw - width - VIEWPORT_MARGIN));
			return {
				left: Math.round(left),
				top: Math.round(Math.max(VIEWPORT_MARGIN, top)),
				side
			};
		}
		/**
		* Quiet inline question-mark trigger whose explanation opens on hover, keyboard focus or click and pins on click.
		* The bubble portals to document.body so modal and disclosure overflow never clip it; keep it
		* outside <label> and <button> elements so activating it never triggers a neighbouring control.
		*/
		function HelpHint(props) {
			const side = props.side ?? "bottom";
			const maxWidth = props.maxWidth ?? DEFAULT_MAX_WIDTH;
			const [tip, setTip] = (0, react.useState)({
				open: false,
				pinned: false
			});
			const [pos, setPos] = (0, react.useState)(null);
			const wrapRef = (0, react.useRef)(null);
			const buttonRef = (0, react.useRef)(null);
			const bubbleRef = (0, react.useRef)(null);
			const tipId = (0, react.useId)();
			const openTip = (0, react.useCallback)(() => {
				setTip((current) => current.open ? current : {
					...current,
					open: true
				});
			}, []);
			const closeTip = (0, react.useCallback)(() => {
				setTip((current) => current.open || current.pinned ? {
					open: false,
					pinned: false
				} : current);
			}, []);
			const updatePosition = (0, react.useCallback)(() => {
				const anchor = buttonRef.current;
				const bubble = bubbleRef.current;
				if (anchor === null || bubble === null) return;
				setPos(computePosition(anchor.getBoundingClientRect(), bubble, side, maxWidth));
			}, [side, maxWidth]);
			(0, react.useLayoutEffect)(() => {
				if (!tip.open) {
					setPos(null);
					return;
				}
				updatePosition();
			}, [tip.open, updatePosition]);
			(0, react.useEffect)(() => {
				if (!tip.open) return;
				const onPointerDown = (event) => {
					const target = event.target;
					if (!(target instanceof Node)) return;
					if (wrapRef.current?.contains(target) === true || bubbleRef.current?.contains(target) === true) return;
					closeTip();
				};
				const onKeyDown = (event) => {
					if (event.key === "Escape") {
						event.preventDefault();
						event.stopPropagation();
						closeTip();
						buttonRef.current?.blur();
					} else if (event.key === "Tab") closeTip();
				};
				document.addEventListener("pointerdown", onPointerDown);
				document.addEventListener("keydown", onKeyDown, true);
				document.addEventListener("scroll", updatePosition, true);
				window.addEventListener("resize", updatePosition);
				return () => {
					document.removeEventListener("pointerdown", onPointerDown);
					document.removeEventListener("keydown", onKeyDown, true);
					document.removeEventListener("scroll", updatePosition, true);
					window.removeEventListener("resize", updatePosition);
				};
			}, [
				tip.open,
				closeTip,
				updatePosition
			]);
			if (props.content === null || props.content === void 0 || props.content === false || typeof props.content === "string" && props.content.trim() === "") return null;
			const holdsKeyboardFocus = () => {
				const button = buttonRef.current;
				return button !== null && button.ownerDocument.activeElement === button && !button.hasAttribute("data-dsh-automatic-focus");
			};
			const onWrapLeave = (event) => {
				if (bubbleRef.current !== null && event.relatedTarget instanceof Node && bubbleRef.current.contains(event.relatedTarget)) return;
				setTip((current) => current.pinned || holdsKeyboardFocus() ? current : {
					open: false,
					pinned: false
				});
			};
			const onBubbleLeave = (event) => {
				if (wrapRef.current !== null && event.relatedTarget instanceof Node && wrapRef.current.contains(event.relatedTarget)) return;
				setTip((current) => current.pinned || holdsKeyboardFocus() ? current : {
					open: false,
					pinned: false
				});
			};
			const bubbleStyle = pos === null ? {
				left: 0,
				top: 0,
				visibility: "hidden",
				maxWidth: `min(${maxWidth}px, calc(100vw - 16px))`
			} : {
				left: pos.left,
				top: pos.top,
				visibility: "visible",
				maxWidth: `min(${maxWidth}px, calc(100vw - 16px))`
			};
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
				ref: wrapRef,
				className: props.className === void 0 ? help_hint_module_css_default.helpWrap : `${help_hint_module_css_default.helpWrap} ${props.className}`,
				onMouseEnter: openTip,
				onMouseLeave: onWrapLeave,
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
					ref: buttonRef,
					type: "button",
					className: help_hint_module_css_default.helpButton,
					"data-help-hint": "",
					"aria-label": props.label,
					"aria-describedby": tip.open ? tipId : void 0,
					"data-open": tip.open ? "true" : void 0,
					onPointerDown: (event) => {
						event.stopPropagation();
					},
					onDoubleClick: (event) => {
						event.stopPropagation();
					},
					onClick: (event) => {
						event.stopPropagation();
						setTip((current) => current.pinned ? {
							open: false,
							pinned: false
						} : {
							open: true,
							pinned: true
						});
					},
					onFocus: (event) => {
						if (!event.currentTarget.hasAttribute("data-dsh-automatic-focus")) openTip();
					},
					onBlur: (event) => {
						if (bubbleRef.current !== null && event.relatedTarget instanceof Node && bubbleRef.current.contains(event.relatedTarget)) return;
						setTip((current) => current.pinned ? current : {
							open: false,
							pinned: false
						});
					},
					children: "?"
				}), tip.open && typeof document !== "undefined" ? (0, react_dom.createPortal)(/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					ref: bubbleRef,
					id: tipId,
					role: "tooltip",
					className: help_hint_module_css_default.helpBubble,
					"data-side": pos?.side ?? side,
					style: bubbleStyle,
					onMouseEnter: openTip,
					onMouseLeave: onBubbleLeave,
					children: props.content
				}), document.body) : null]
			});
		}
		//#endregion
		//#region \0dsh-css:packages/dsh-skill-explorer/src/client/panel/panel.module.css.mjs
		var panel_module_css_default = {
			"badge": "ptK59a_badge",
			"badgeInvokable": "ptK59a_badgeInvokable",
			"badgeIsolated": "ptK59a_badgeIsolated",
			"badgeWorkspace": "ptK59a_badgeWorkspace",
			"banner": "ptK59a_banner",
			"bannerAction": "ptK59a_bannerAction",
			"checkboxLabel": "ptK59a_checkboxLabel",
			"count": "ptK59a_count",
			"deleteButton": "ptK59a_deleteButton",
			"deleteConfirm": "ptK59a_deleteConfirm",
			"deleteConfirmActions": "ptK59a_deleteConfirmActions",
			"deleteConfirmText": "ptK59a_deleteConfirmText",
			"empty": "ptK59a_empty",
			"facetBar": "ptK59a_facetBar",
			"facetChip": "ptK59a_facetChip",
			"facetCount": "ptK59a_facetCount",
			"facetLabel": "ptK59a_facetLabel",
			"facetRow": "ptK59a_facetRow",
			"field": "ptK59a_field",
			"fieldGroup": "ptK59a_fieldGroup",
			"fieldLabel": "ptK59a_fieldLabel",
			"fillBody": "ptK59a_fillBody",
			"form": "ptK59a_form",
			"formActions": "ptK59a_formActions",
			"ghostButton": "ptK59a_ghostButton",
			"group": "ptK59a_group",
			"groupCaret": "ptK59a_groupCaret",
			"groupHeader": "ptK59a_groupHeader",
			"groupTitleText": "ptK59a_groupTitleText",
			"groupToggle": "ptK59a_groupToggle",
			"input": "ptK59a_input",
			"labelWithHelp": "ptK59a_labelWithHelp",
			"linkButton": "ptK59a_linkButton",
			"list": "ptK59a_list",
			"note": "ptK59a_note",
			"outcomeItem": "ptK59a_outcomeItem",
			"outcomeList": "ptK59a_outcomeList",
			"outcomeName": "ptK59a_outcomeName",
			"outcomeReason": "ptK59a_outcomeReason",
			"panel": "ptK59a_panel",
			"panelContent": "ptK59a_panelContent",
			"panelHeader": "ptK59a_panelHeader",
			"panelTitle": "ptK59a_panelTitle",
			"primaryButton": "ptK59a_primaryButton",
			"radioRow": "ptK59a_radioRow",
			"search": "ptK59a_search",
			"select": "ptK59a_select",
			"skillDesc": "ptK59a_skillDesc",
			"skillHeader": "ptK59a_skillHeader",
			"skillIsolated": "ptK59a_skillIsolated",
			"skillName": "ptK59a_skillName",
			"skillPath": "ptK59a_skillPath",
			"skillRow": "ptK59a_skillRow",
			"skillWhen": "ptK59a_skillWhen",
			"switch": "ptK59a_switch",
			"switchThumb": "ptK59a_switchThumb",
			"switchTrack": "ptK59a_switchTrack",
			"tab": "ptK59a_tab",
			"tabBar": "ptK59a_tabBar",
			"tabBody": "ptK59a_tabBody",
			"textarea": "ptK59a_textarea",
			"toolbar": "ptK59a_toolbar",
			"toolbarSpacer": "ptK59a_toolbarSpacer",
			"view": "ptK59a_view"
		};
		//#endregion
		//#region src/client/panel/CreateTab.tsx
		function CreateTab({ api, controller }) {
			const [template, setTemplate] = (0, react.useState)(() => controller.getSnapshot().template);
			const [root, setRoot] = (0, react.useState)("user");
			const [name, setName] = (0, react.useState)(template?.name ?? "");
			const [description, setDescription] = (0, react.useState)(template?.description ?? "");
			const [whenToUse, setWhenToUse] = (0, react.useState)(template?.whenToUse ?? "");
			const [content, setContent] = (0, react.useState)(template?.content ?? "");
			const [cwd, setCwd] = (0, react.useState)(void 0);
			const [busy, setBusy] = (0, react.useState)(false);
			const [feedback, setFeedback] = (0, react.useState)(void 0);
			const reset = () => {
				setName("");
				setDescription("");
				setWhenToUse("");
				setContent("");
				setTemplate(void 0);
				controller.clearTemplate();
			};
			const submit = async (event) => {
				event.preventDefault();
				if (name.trim() === "" || description.trim() === "" || content.trim() === "") {
					setFeedback({
						text: tt("create.empty"),
						kind: "error"
					});
					return;
				}
				setBusy(true);
				try {
					const workspace = cwd ?? (await api.list()).cwd;
					setCwd(workspace);
					const result = await api.create({
						root,
						name: name.trim(),
						description: description.trim(),
						whenToUse: whenToUse.trim() || void 0,
						content,
						cwd: workspace
					});
					setFeedback({
						text: tt("create.created", { path: result.path }),
						kind: "ok"
					});
					reset();
				} catch (err) {
					setFeedback({
						text: tt("create.failed", { error: err instanceof Error ? err.message : String(err) }),
						kind: "error"
					});
				} finally {
					setBusy(false);
				}
			};
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				className: panel_module_css_default.tabBody,
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("form", {
					className: panel_module_css_default.form,
					onSubmit: (event) => {
						submit(event);
					},
					children: [
						template !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: panel_module_css_default.banner,
							"data-dsh-part": "template-banner",
							children: [tt("create.template", { name: template.from }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: `${panel_module_css_default.linkButton} ${panel_module_css_default.bannerAction}`,
								onClick: reset,
								children: tt("create.templateClear")
							})]
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: panel_module_css_default.field,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
								className: panel_module_css_default.labelWithHelp,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("label", {
									htmlFor: "skill-create-root",
									className: panel_module_css_default.fieldLabel,
									children: tt("create.root")
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(HelpHint, {
									content: tt("create.note"),
									label: `? ${tt("create.root")}`,
									maxWidth: 320
								})]
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("select", {
								id: "skill-create-root",
								className: panel_module_css_default.select,
								value: root,
								onChange: (event) => {
									setRoot(event.target.value);
								},
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
										value: "user",
										children: tt("create.root.user")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
										value: "agents",
										children: tt("create.root.agents")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
										value: "project",
										children: tt("create.root.project")
									})
								]
							})]
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
							className: panel_module_css_default.field,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: panel_module_css_default.fieldLabel,
								children: tt("create.name")
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
								className: panel_module_css_default.input,
								value: name,
								placeholder: tt("create.namePlaceholder"),
								onChange: (event) => {
									setName(event.target.value);
								}
							})]
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
							className: panel_module_css_default.field,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: panel_module_css_default.fieldLabel,
								children: tt("create.description")
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
								className: panel_module_css_default.input,
								value: description,
								onChange: (event) => {
									setDescription(event.target.value);
								}
							})]
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
							className: panel_module_css_default.field,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: panel_module_css_default.fieldLabel,
								children: tt("create.whenToUse")
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
								className: panel_module_css_default.input,
								value: whenToUse,
								onChange: (event) => {
									setWhenToUse(event.target.value);
								}
							})]
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
							className: panel_module_css_default.field,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: panel_module_css_default.fieldLabel,
								children: tt("create.content")
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("textarea", {
								className: `${panel_module_css_default.input} ${panel_module_css_default.textarea}`,
								value: content,
								onChange: (event) => {
									setContent(event.target.value);
								}
							})]
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "submit",
							className: panel_module_css_default.primaryButton,
							disabled: busy,
							children: tt("create.submit")
						}),
						feedback !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
							className: panel_module_css_default.banner,
							"data-kind": feedback.kind,
							children: feedback.text
						})
					]
				})
			});
		}
		//#endregion
		//#region src/client/panel/EditTab.tsx
		function EditTab({ api, skill, onDone, onCancel }) {
			const skillPath = skill.path ?? "";
			const [description, setDescription] = (0, react.useState)("");
			const [whenToUse, setWhenToUse] = (0, react.useState)("");
			const [content, setContent] = (0, react.useState)("");
			const [loading, setLoading] = (0, react.useState)(true);
			const [busy, setBusy] = (0, react.useState)(false);
			const [error, setError] = (0, react.useState)(void 0);
			(0, react.useEffect)(() => {
				let cancelled = false;
				const load = async () => {
					try {
						const current = await api.read(skill.name, skillPath);
						if (cancelled) return;
						setDescription(current.description);
						setWhenToUse(current.whenToUse ?? "");
						setContent(current.content);
						setError(void 0);
					} catch (err) {
						if (cancelled) return;
						setError(tt("edit.loadFailed", { error: err instanceof Error ? err.message : String(err) }));
					} finally {
						if (!cancelled) setLoading(false);
					}
				};
				load();
				return () => {
					cancelled = true;
				};
			}, [
				api,
				skill.name,
				skillPath
			]);
			const submit = async (event) => {
				event.preventDefault();
				if (description.trim() === "" || content.trim() === "") {
					setError(tt("create.empty"));
					return;
				}
				setBusy(true);
				setError(void 0);
				try {
					await api.update({
						name: skill.name,
						path: skillPath,
						description: description.trim(),
						whenToUse: whenToUse.trim() || void 0,
						content
					});
					onDone();
				} catch (err) {
					setError(tt("edit.failed", { error: err instanceof Error ? err.message : String(err) }));
				} finally {
					setBusy(false);
				}
			};
			if (loading) return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				className: panel_module_css_default.tabBody,
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
					className: panel_module_css_default.empty,
					children: tt("edit.loading")
				})
			});
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				className: panel_module_css_default.tabBody,
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("form", {
					className: panel_module_css_default.form,
					onSubmit: (event) => {
						submit(event);
					},
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: panel_module_css_default.field,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
								className: panel_module_css_default.labelWithHelp,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("label", {
									htmlFor: "skill-edit-name",
									className: panel_module_css_default.fieldLabel,
									children: tt("edit.name")
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(HelpHint, {
									content: tt("edit.note"),
									label: `? ${tt("edit.name")}`,
									maxWidth: 320
								})]
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
								id: "skill-edit-name",
								className: panel_module_css_default.input,
								value: skill.name,
								readOnly: true
							})]
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
							className: panel_module_css_default.field,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: panel_module_css_default.fieldLabel,
								children: tt("create.description")
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
								className: panel_module_css_default.input,
								value: description,
								onChange: (event) => {
									setDescription(event.target.value);
								}
							})]
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
							className: panel_module_css_default.field,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: panel_module_css_default.fieldLabel,
								children: tt("create.whenToUse")
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
								className: panel_module_css_default.input,
								value: whenToUse,
								onChange: (event) => {
									setWhenToUse(event.target.value);
								}
							})]
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
							className: panel_module_css_default.field,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: panel_module_css_default.fieldLabel,
								children: tt("create.content")
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("textarea", {
								className: `${panel_module_css_default.input} ${panel_module_css_default.textarea}`,
								value: content,
								onChange: (event) => {
									setContent(event.target.value);
								}
							})]
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: panel_module_css_default.formActions,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: panel_module_css_default.ghostButton,
								disabled: busy,
								onClick: onCancel,
								children: tt("edit.back")
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "submit",
								className: panel_module_css_default.primaryButton,
								disabled: busy,
								children: tt("edit.submit")
							})]
						}),
						error !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
							className: panel_module_css_default.banner,
							"data-kind": "error",
							children: error
						})
					]
				})
			});
		}
		//#endregion
		//#region src/client/import-source.ts
		const MAX_IMPORT_ARCHIVE_BYTES = 4 * 1024 * 1024;
		const BASE64_CHUNK = 32768;
		function bytesToBase64(bytes) {
			let binary = "";
			for (let offset = 0; offset < bytes.length; offset += BASE64_CHUNK) binary += String.fromCharCode(...bytes.subarray(offset, offset + BASE64_CHUNK));
			return btoa(binary);
		}
		//#endregion
		//#region src/client/panel/ImportTab.tsx
		/**
		* Import tab: batch-create skills from a local directory or a .zip archive.
		*
		* Both forms end at the same host route. The directory form names a path on
		* the host, which is meaningful because the route is loopback-only (browser and
		* host are the same machine by construction); the archive form carries the
		* bytes the browser read, so the user picks the file through the ordinary file
		* dialog. Nothing is overwritten: every outcome the host reports says either
		* that one SKILL.md was created or why that candidate was skipped.
		*
		* The tab unmounts whenever another tab or panel takes the center column, so
		* the workspace it needs is resolved with one list call on the first import
		* (the same lazy pattern the create tab uses) instead of being held here.
		*/
		function megabytes(bytes) {
			return `${Math.round(bytes / (1024 * 1024))}MB`;
		}
		function reasonLabel(outcome) {
			if (outcome.status === "imported") return tt("import.imported");
			const reason = outcome.reason;
			return reason === void 0 ? tt("import.reason.unknown") : tt(`import.reason.${reason}`);
		}
		function ImportTab({ api }) {
			const [root, setRoot] = (0, react.useState)("user");
			const [mode, setMode] = (0, react.useState)("directory");
			const [dir, setDir] = (0, react.useState)("");
			const [archive, setArchive] = (0, react.useState)(void 0);
			const [cwd, setCwd] = (0, react.useState)(void 0);
			const [busy, setBusy] = (0, react.useState)(false);
			const [report, setReport] = (0, react.useState)(void 0);
			const [error, setError] = (0, react.useState)(void 0);
			const busyRef = (0, react.useRef)(false);
			const chooseArchive = async (event) => {
				const file = event.target.files?.[0];
				setReport(void 0);
				if (file === void 0) {
					setArchive(void 0);
					return;
				}
				if (file.size > 4194304) {
					setArchive(void 0);
					setError(tt("import.archiveTooLarge", { size: megabytes(MAX_IMPORT_ARCHIVE_BYTES) }));
					return;
				}
				setError(void 0);
				try {
					setArchive({
						name: file.name,
						data: bytesToBase64(new Uint8Array(await file.arrayBuffer()))
					});
				} catch (err) {
					setArchive(void 0);
					setError(tt("import.failed", { error: err instanceof Error ? err.message : String(err) }));
				}
			};
			const submit = async (event) => {
				event.preventDefault();
				if (busyRef.current) return;
				let source;
				if (mode === "directory") {
					if (dir.trim() === "") {
						setError(tt("import.directoryRequired"));
						return;
					}
					source = {
						kind: "directory",
						path: dir.trim()
					};
				} else {
					if (archive === void 0) {
						setError(tt("import.archiveRequired"));
						return;
					}
					source = {
						kind: "archive",
						data: archive.data
					};
				}
				busyRef.current = true;
				setBusy(true);
				setError(void 0);
				setReport(void 0);
				try {
					const workspace = cwd ?? (await api.list()).cwd;
					setCwd(workspace);
					setReport(await api.importSkills({
						root,
						cwd: workspace,
						source
					}));
				} catch (err) {
					setError(tt("import.failed", { error: err instanceof Error ? err.message : String(err) }));
				} finally {
					busyRef.current = false;
					setBusy(false);
				}
			};
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				className: panel_module_css_default.tabBody,
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("form", {
					className: panel_module_css_default.form,
					onSubmit: (event) => {
						submit(event);
					},
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: panel_module_css_default.field,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
								className: panel_module_css_default.labelWithHelp,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("label", {
									htmlFor: "skill-import-root",
									className: panel_module_css_default.fieldLabel,
									children: tt("import.root")
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(HelpHint, {
									content: tt("import.note"),
									label: `? ${tt("import.root")}`,
									maxWidth: 320
								})]
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("select", {
								id: "skill-import-root",
								className: panel_module_css_default.select,
								value: root,
								onChange: (event) => {
									setRoot(event.target.value);
								},
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
										value: "user",
										children: tt("create.root.user")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
										value: "agents",
										children: tt("create.root.agents")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
										value: "project",
										children: tt("create.root.project")
									})
								]
							})]
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("fieldset", {
							className: panel_module_css_default.fieldGroup,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("legend", {
								className: panel_module_css_default.fieldLabel,
								children: tt("import.source")
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: panel_module_css_default.radioRow,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
									className: panel_module_css_default.checkboxLabel,
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
										type: "radio",
										name: "import-mode",
										checked: mode === "directory",
										onChange: () => {
											setMode("directory");
										}
									}), tt("import.source.directory")]
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
									className: panel_module_css_default.checkboxLabel,
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
										type: "radio",
										name: "import-mode",
										checked: mode === "archive",
										onChange: () => {
											setMode("archive");
										}
									}), tt("import.source.archive")]
								})]
							})]
						}),
						mode === "directory" ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
							className: panel_module_css_default.field,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: panel_module_css_default.fieldLabel,
								children: tt("import.directoryLabel")
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
								className: panel_module_css_default.input,
								value: dir,
								spellCheck: false,
								placeholder: tt("import.directoryPlaceholder"),
								onChange: (event) => {
									setDir(event.target.value);
								}
							})]
						}) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
							className: panel_module_css_default.field,
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: panel_module_css_default.fieldLabel,
									children: tt("import.archiveLabel")
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
									type: "file",
									accept: ".zip,application/zip",
									"aria-label": tt("import.archiveLabel"),
									onChange: (event) => {
										chooseArchive(event);
									}
								}),
								archive !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: panel_module_css_default.note,
									children: archive.name
								})
							]
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "submit",
							className: panel_module_css_default.primaryButton,
							disabled: busy,
							children: tt("import.submit")
						}),
						error !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
							className: panel_module_css_default.banner,
							"data-kind": "error",
							children: error
						}),
						report !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							"data-dsh-part": "import-report",
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								className: panel_module_css_default.banner,
								"data-kind": report.imported > 0 ? "ok" : void 0,
								children: tt("import.summary", {
									imported: report.imported,
									skipped: report.skipped
								})
							}), report.outcomes.length > 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("ul", {
								className: panel_module_css_default.outcomeList,
								children: report.outcomes.map((outcome) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("li", {
									className: panel_module_css_default.outcomeItem,
									"data-status": outcome.status,
									children: [
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
											className: panel_module_css_default.outcomeName,
											children: outcome.name
										}),
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
											className: panel_module_css_default.outcomeReason,
											children: reasonLabel(outcome)
										}),
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
											className: panel_module_css_default.skillPath,
											children: outcome.origin
										})
									]
								}, outcome.origin))
							})]
						})
					]
				})
			});
		}
		//#endregion
		//#region src/client/panel-prefs.ts
		const LIST_VIEW_STORAGE_KEY = "dsh-skill-explorer:list-view:v1";
		const DEFAULT_EXPANDED_LEVELS = [
			"project-dsh",
			"project-agents",
			"user-dsh",
			"user-agents"
		];
		const MAX_LIST_ENTRIES = 64;
		const MAX_STORAGE_BYTES = 8 * 1024;
		const STATUSES = [
			"all",
			"enabled",
			"disabled"
		];
		const MARKS = [
			"linked",
			"provider-file",
			"no-file"
		];
		function defaultListPrefs() {
			return {
				levels: [],
				status: "all",
				marks: [],
				collapsed: {}
			};
		}
		function stringList(value, allowed) {
			if (!Array.isArray(value)) return [];
			const out = [];
			for (const entry of value) {
				if (typeof entry !== "string" || entry === "") continue;
				if (allowed !== void 0 && !allowed.includes(entry)) continue;
				if (out.includes(entry)) continue;
				out.push(entry);
				if (out.length >= MAX_LIST_ENTRIES) break;
			}
			return out;
		}
		function collapseMap(value) {
			if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
			const out = {};
			let kept = 0;
			for (const [key, decision] of Object.entries(value)) {
				if (typeof decision !== "boolean" || key === "") continue;
				out[key] = decision;
				kept += 1;
				if (kept >= MAX_LIST_ENTRIES) break;
			}
			return out;
		}
		/**
		* Read the stored preferences, falling back to the defaults for a missing,
		* unreadable, oversized or malformed document. Every field is validated on its
		* own, so one bad field never discards the rest of the user's view.
		* @param storage - storage to read, or undefined when none is available.
		* @returns the preferences the tab should start from.
		*/
		function loadListPrefs(storage) {
			const defaults = defaultListPrefs();
			if (storage === void 0) return defaults;
			let raw;
			try {
				raw = storage.getItem(LIST_VIEW_STORAGE_KEY);
			} catch {
				return defaults;
			}
			if (raw === null || raw === "" || raw.length > MAX_STORAGE_BYTES) return defaults;
			let parsed;
			try {
				parsed = JSON.parse(raw);
			} catch {
				return defaults;
			}
			if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return defaults;
			const document = parsed;
			const status = document.status;
			return {
				levels: stringList(document.levels),
				status: typeof status === "string" && STATUSES.includes(status) ? status : defaults.status,
				marks: stringList(document.marks, MARKS),
				collapsed: collapseMap(document.collapsed)
			};
		}
		/**
		* Persist the preferences. A browser that refuses storage (private mode, a
		* sandboxed frame, a full quota) is not an error: the view still works for
		* this page load, it just does not survive a refresh.
		* @param storage - storage to write, or undefined when none is available.
		* @param prefs - the preferences to store.
		* @returns whether the document was persisted.
		*/
		function saveListPrefs(storage, prefs) {
			if (storage === void 0) return false;
			try {
				storage.setItem(LIST_VIEW_STORAGE_KEY, JSON.stringify(prefs));
				return true;
			} catch {
				return false;
			}
		}
		function isGroupExpanded(key, collapsed) {
			const recorded = collapsed[key];
			return recorded === void 0 ? DEFAULT_EXPANDED_LEVELS.includes(key) : !recorded;
		}
		function toggleGroupCollapsed(key, collapsed) {
			return {
				...collapsed,
				[key]: isGroupExpanded(key, collapsed)
			};
		}
		//#endregion
		//#region src/client/skill-filter.ts
		function matchRank(skill, needle) {
			if (needle === "") return 0;
			if (skill.name.toLowerCase().includes(needle)) return 0;
			if (skill.description.toLowerCase().includes(needle)) return 1;
		}
		/**
		* The marks a row carries. "Provided by plugin" and "No local file" are the
		* two halves of one classification (a file the panel cannot write versus no
		* file at all), so at most one of them ever applies; a symlinked skill is a
		* separate fact and can carry either.
		* @param skill - the row's entry.
		* @returns every mark that applies to the row.
		*/
		function marksOf(skill) {
			const marks = [];
			if (skill.fileState === "provider-file") marks.push("provider-file");
			else if (skill.fileState === "virtual") marks.push("no-file");
			if (skill.linked === true) marks.push("linked");
			return marks;
		}
		function inMarks(skill, marks) {
			if (marks === void 0 || marks.length === 0) return true;
			const carried = marksOf(skill);
			return marks.some((mark) => carried.includes(mark));
		}
		function inStatus(skill, status) {
			if (status === void 0 || status === "all") return true;
			return status === "enabled" ? skill.modelInvocable : !skill.modelInvocable;
		}
		function inWorkspace(skill, workspace) {
			if (workspace === "all") return true;
			return skill.workspaceRoot === void 0 || skill.workspaceRoot === workspace;
		}
		function selectGroups(groups, filter) {
			const needle = filter.query.trim().toLowerCase();
			const levels = filter.levels ?? [];
			return groups.filter((group) => levels.length === 0 || levels.includes(group.key)).map((group) => {
				const ranked = group.skills.filter((skill) => inWorkspace(skill, filter.workspace) && inStatus(skill, filter.status) && inMarks(skill, filter.marks)).map((skill) => ({
					skill,
					rank: matchRank(skill, needle)
				})).filter((row) => row.rank !== void 0);
				if (needle !== "") ranked.sort((left, right) => left.rank - right.rank);
				return {
					...group,
					skills: ranked.map((row) => row.skill)
				};
			}).filter((group) => group.skills.length > 0);
		}
		//#endregion
		//#region src/client/panel/SkillsTab.tsx
		/**
		* Skills tab: the grouped skill list with the search / facet / workspace
		* toolbar, collapsible source groups, and the per-row enable switch, edit,
		* duplicate and delete actions.
		*
		* The host route family is the only data source; a failed refresh keeps the
		* previous payload visible with an inline error. Which facets are applied and
		* which source groups are open are view preferences, not payload state: they
		* are persisted in localStorage (panel-prefs.ts), because the layout unmounts
		* this page whenever another panel takes the center column.
		*/
		const MARK_FACETS = [
			"provider-file",
			"no-file",
			"linked"
		];
		const STATUS_FACETS = [
			"all",
			"enabled",
			"disabled"
		];
		function providerLabel(provider) {
			const key = `provider.${provider}`;
			return key in zh ? tt(key) : provider;
		}
		function groupTitle(group) {
			const key = `group.${group.key}`;
			return key in zh ? tt(key) : group.title;
		}
		function groupHintOf(group) {
			const key = `groupHint.${group.key}`;
			return key in zh ? tt(key) : group.hint;
		}
		function listStorage() {
			try {
				return typeof localStorage === "undefined" ? void 0 : localStorage;
			} catch {
				return;
			}
		}
		function hasActiveFacets(prefs) {
			return prefs.levels.length > 0 || prefs.status !== "all" || prefs.marks.length > 0;
		}
		function activeFacetCount(prefs) {
			return prefs.levels.length + (prefs.status === "all" ? 0 : 1) + prefs.marks.length;
		}
		function duplicateSkillName(name) {
			return `${name}-copy`;
		}
		/**
		* Whether this row carries an enable switch.
		*
		* A row with a writable path switches by rewriting its own SKILL.md
		* frontmatter. A plugin-provided file (issue #1854) has no such path, so its
		* switch is recorded in the panel's own store; a truly fileless registration
		* has nothing to switch and still shows none.
		* @param skill - the row's entry.
		* @returns whether the row offers the switch.
		*/
		function canToggle(skill) {
			return skill.path !== void 0 || skill.fileState === "provider-file";
		}
		/**
		* The local-file badge for a row that the write routes cannot serve.
		*
		* A skill with a plugin-supplied file and a skill with no file at all are
		* different facts (issue #1842): the first is "Provided by plugin", only the
		* second is "No local file". Both are pathless, so neither offers file
		* controls.
		* @param skill - the row's entry.
		* @returns the badge copy and its tooltip.
		*/
		function localFileBadge(skill) {
			return skill.fileState === "provider-file" ? {
				label: tt("list.providerFile"),
				tooltip: tt("list.providerFileTooltip")
			} : {
				label: tt("list.noFile"),
				tooltip: tt("list.noFileTooltip")
			};
		}
		/** The explanation shown in the local-file badge help hint. */
		function localFileHint(skill) {
			return skill.fileState === "provider-file" ? tt("list.providerFileHint") : tt("list.noFileHint");
		}
		function invokableMarks(skill) {
			const marks = [];
			if (skill.modelInvocable) marks.push(tt("list.mark.model"));
			if (skill.userInvocable) marks.push(tt("list.mark.user"));
			return marks.join(" / ");
		}
		function SkillRow({ skill, api, onChanged, onEdit, onDuplicate }) {
			const [busy, setBusy] = (0, react.useState)(false);
			const [error, setError] = (0, react.useState)(void 0);
			const [confirmingDelete, setConfirmingDelete] = (0, react.useState)(false);
			const busyRef = (0, react.useRef)(false);
			const cancelDeleteRef = (0, react.useRef)(null);
			const canDelete = skill.path !== void 0 && skill.linked !== true;
			(0, react.useEffect)(() => {
				if (confirmingDelete) cancelDeleteRef.current?.focus();
			}, [confirmingDelete]);
			const toggle = async () => {
				if (busyRef.current || !canToggle(skill)) return;
				busyRef.current = true;
				setBusy(true);
				setError(void 0);
				try {
					if (skill.path !== void 0) await api.setEnabled(skill.name, skill.path, !skill.modelInvocable);
					else await api.setProviderEnabled(skill.name, skill.provider, !skill.modelInvocable);
					onChanged();
				} catch (err) {
					setError(tt("list.toggleFailed", { error: err instanceof Error ? err.message : String(err) }));
				} finally {
					busyRef.current = false;
					setBusy(false);
				}
			};
			const requestDelete = () => {
				if (busyRef.current || !canDelete) return;
				setError(void 0);
				setConfirmingDelete(true);
			};
			const cancelDelete = () => {
				if (busyRef.current) return;
				setConfirmingDelete(false);
			};
			const remove = async () => {
				const path = skill.path;
				if (path === void 0) return;
				if (busyRef.current) return;
				busyRef.current = true;
				setBusy(true);
				setError(void 0);
				try {
					await api.remove(skill.name, path);
					setConfirmingDelete(false);
					onChanged();
				} catch (err) {
					setError(tt("list.deleteFailed", { error: err instanceof Error ? err.message : String(err) }));
				} finally {
					busyRef.current = false;
					setBusy(false);
				}
			};
			const duplicate = async () => {
				const path = skill.path;
				if (path === void 0 || busyRef.current) return;
				busyRef.current = true;
				setBusy(true);
				setError(void 0);
				try {
					const source = await api.read(skill.name, path);
					onDuplicate({
						from: skill.name,
						name: duplicateSkillName(skill.name),
						description: source.description,
						...source.whenToUse === void 0 ? {} : { whenToUse: source.whenToUse },
						content: source.content
					});
				} catch (err) {
					setError(tt("list.duplicateFailed", { error: err instanceof Error ? err.message : String(err) }));
				} finally {
					busyRef.current = false;
					setBusy(false);
				}
			};
			const isIsolated = skill.isActiveWorkspace === false;
			const fileBadge = skill.path === void 0 ? localFileBadge(skill) : void 0;
			const canCopy = skill.path !== void 0;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("article", {
				className: `${panel_module_css_default.skillRow}${isIsolated ? ` ${panel_module_css_default.skillIsolated}` : ""}`,
				"data-dsh-part": "skill-row",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("header", {
						className: panel_module_css_default.skillHeader,
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: panel_module_css_default.skillName,
								children: skill.name
							}),
							skill.workspaceName !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: `${panel_module_css_default.badge} ${panel_module_css_default.badgeWorkspace}`,
								children: skill.workspaceName
							}),
							isIsolated && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: `${panel_module_css_default.badge} ${panel_module_css_default.badgeIsolated}`,
								title: tt("workspace.isolatedHint", { workspace: skill.workspaceName ?? "" }),
								children: tt("workspace.isolated")
							}),
							skill.provider !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: panel_module_css_default.badge,
								title: tt("provider.tooltip", { provider: providerLabel(skill.provider) }),
								children: providerLabel(skill.provider)
							}),
							skill.linked === true && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: panel_module_css_default.badge,
								children: tt("list.linked")
							}),
							fileBadge !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
								className: panel_module_css_default.labelWithHelp,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: panel_module_css_default.badge,
									title: fileBadge.tooltip,
									children: fileBadge.label
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(HelpHint, {
									content: localFileHint(skill),
									label: `? ${fileBadge.label}`,
									maxWidth: 320
								})]
							}),
							(skill.modelInvocable || skill.userInvocable) && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: `${panel_module_css_default.badge} ${panel_module_css_default.badgeInvokable}`,
								title: tt("list.invokableTooltip"),
								children: tt("list.invokable", { marks: invokableMarks(skill) })
							}),
							canToggle(skill) && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: panel_module_css_default.switch,
								role: "switch",
								"aria-checked": skill.modelInvocable,
								"aria-label": skill.modelInvocable ? tt("list.enabled") : tt("list.disabled"),
								title: skill.modelInvocable ? tt("list.enabled") : tt("list.disabled"),
								disabled: busy || confirmingDelete,
								onClick: () => {
									toggle();
								},
								children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: panel_module_css_default.switchTrack,
									children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { className: panel_module_css_default.switchThumb })
								})
							}),
							canCopy && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: panel_module_css_default.linkButton,
								disabled: busy || confirmingDelete,
								onClick: () => {
									duplicate();
								},
								children: tt("list.duplicate")
							}),
							skill.path !== void 0 && skill.linked !== true && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: panel_module_css_default.linkButton,
								disabled: busy || confirmingDelete,
								onClick: () => {
									onEdit(skill);
								},
								children: tt("list.edit")
							}),
							canDelete && !confirmingDelete && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: `${panel_module_css_default.linkButton} ${panel_module_css_default.deleteButton}`,
								"data-danger": "",
								disabled: busy,
								onClick: requestDelete,
								children: tt("list.delete")
							})
						]
					}),
					canDelete && confirmingDelete && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: panel_module_css_default.deleteConfirm,
						role: "alert",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: panel_module_css_default.deleteConfirmText,
							children: tt("list.deleteConfirm", { name: skill.name })
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
							className: panel_module_css_default.deleteConfirmActions,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								ref: cancelDeleteRef,
								type: "button",
								className: panel_module_css_default.linkButton,
								disabled: busy,
								onClick: cancelDelete,
								children: tt("list.deleteCancel")
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: panel_module_css_default.linkButton,
								"data-danger": "",
								disabled: busy,
								onClick: () => {
									remove();
								},
								children: tt("list.deleteConfirmAction")
							})]
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: panel_module_css_default.skillDesc,
						children: skill.description
					}),
					skill.whenToUse !== void 0 && skill.whenToUse !== "" && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: panel_module_css_default.skillWhen,
						children: tt("list.when", { when: skill.whenToUse })
					}),
					skill.path !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: panel_module_css_default.skillPath,
						children: skill.path
					}),
					error !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: panel_module_css_default.banner,
						"data-kind": "error",
						children: error
					})
				]
			});
		}
		function SkillsTab({ api, onEdit, onImport, onDuplicate }) {
			const [payload, setPayload] = (0, react.useState)(void 0);
			const [selectedWorkspace, setSelectedWorkspace] = (0, react.useState)("all");
			const [query, setQuery] = (0, react.useState)("");
			const [prefs, setPrefs] = (0, react.useState)(() => loadListPrefs(listStorage()));
			const [filtersOpen, setFiltersOpen] = (0, react.useState)(() => hasActiveFacets(loadListPrefs(listStorage())));
			const [error, setError] = (0, react.useState)(void 0);
			const [loading, setLoading] = (0, react.useState)(true);
			const loadSeq = (0, react.useRef)(0);
			const load = async () => {
				const seq = ++loadSeq.current;
				setLoading(true);
				try {
					const next = await api.list();
					if (seq !== loadSeq.current) return;
					setPayload(next);
					setError(void 0);
				} catch (err) {
					if (seq !== loadSeq.current) return;
					setError(tt("list.loadFailed", { error: err instanceof Error ? err.message : String(err) }));
				} finally {
					if (seq === loadSeq.current) setLoading(false);
				}
			};
			(0, react.useEffect)(() => {
				load();
			}, [api]);
			(0, react.useEffect)(() => {
				saveListPrefs(listStorage(), prefs);
			}, [prefs]);
			(0, react.useEffect)(() => {
				if (payload === void 0) return;
				const present = new Set(payload.groups.map((group) => group.key));
				if (prefs.levels.every((level) => present.has(level))) return;
				setPrefs((current) => ({
					...current,
					levels: current.levels.filter((level) => present.has(level))
				}));
			}, [payload, prefs.levels]);
			const toggleLevel = (key) => {
				setPrefs((current) => ({
					...current,
					levels: current.levels.includes(key) ? current.levels.filter((level) => level !== key) : [...current.levels, key]
				}));
			};
			const toggleMark = (mark) => {
				setPrefs((current) => ({
					...current,
					marks: current.marks.includes(mark) ? current.marks.filter((entry) => entry !== mark) : [...current.marks, mark]
				}));
			};
			const clearFacets = () => {
				setPrefs((current) => ({
					...current,
					levels: [],
					status: "all",
					marks: []
				}));
			};
			const toggleGroup = (key) => {
				setPrefs((current) => ({
					...current,
					collapsed: toggleGroupCollapsed(key, current.collapsed)
				}));
			};
			const refreshButton = loading ? void 0 : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
				type: "button",
				className: panel_module_css_default.ghostButton,
				onClick: () => {
					load();
				},
				children: tt("refresh")
			});
			if (payload === void 0) return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				className: panel_module_css_default.fillBody,
				children: loading ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
					className: panel_module_css_default.empty,
					children: tt("list.loading")
				}) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
					className: panel_module_css_default.empty,
					children: error
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					className: panel_module_css_default.toolbar,
					children: refreshButton
				})] })
			});
			const filter = {
				workspace: selectedWorkspace,
				query,
				levels: prefs.levels,
				status: prefs.status,
				marks: prefs.marks
			};
			const visibleGroups = selectGroups(payload.groups, filter);
			const visibleCount = visibleGroups.reduce((total, group) => total + group.skills.length, 0);
			const facetsActive = hasActiveFacets(prefs);
			const narrowed = query.trim() !== "" || selectedWorkspace !== "all" || facetsActive;
			const emptyText = query.trim() !== "" ? tt("filter.empty", { query: query.trim() }) : narrowed ? tt("filter.emptyWorkspace") : tt("list.empty");
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: panel_module_css_default.fillBody,
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: panel_module_css_default.toolbar,
						"data-dsh-part": "filter-bar",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
								className: panel_module_css_default.search,
								type: "search",
								value: query,
								spellCheck: false,
								"aria-label": tt("filter.searchLabel"),
								placeholder: tt("filter.searchPlaceholder"),
								onChange: (event) => {
									setQuery(event.target.value);
								},
								onKeyDown: (event) => {
									if (event.key === "Escape" && query !== "") setQuery("");
								}
							}),
							payload.workspaces !== void 0 && payload.workspaces.length > 1 && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("select", {
								className: panel_module_css_default.select,
								value: selectedWorkspace,
								"aria-label": tt("filter.workspaceLabel"),
								onChange: (event) => {
									setSelectedWorkspace(event.target.value);
								},
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
									value: "all",
									children: tt("filter.workspaceAll")
								}), payload.workspaces.map((ws) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
									value: ws.root,
									children: ws.active ? tt("filter.workspaceCurrent", { name: ws.name }) : ws.name
								}, ws.root))]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
								type: "button",
								className: panel_module_css_default.ghostButton,
								"aria-expanded": filtersOpen,
								"data-active": facetsActive ? "" : void 0,
								onClick: () => {
									setFiltersOpen((open) => !open);
								},
								children: [tt("filter.toggle"), facetsActive ? ` (${activeFacetCount(prefs)})` : ""]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: panel_module_css_default.ghostButton,
								onClick: onImport,
								children: tt("import.open")
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", { className: panel_module_css_default.toolbarSpacer }),
							refreshButton
						]
					}),
					filtersOpen && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: panel_module_css_default.facetBar,
						"data-dsh-part": "facet-bar",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: panel_module_css_default.facetRow,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: panel_module_css_default.facetLabel,
									children: tt("filter.sourceLabel")
								}), payload.groups.map((group) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
									type: "button",
									className: panel_module_css_default.facetChip,
									"aria-pressed": prefs.levels.includes(group.key),
									"data-active": prefs.levels.includes(group.key) ? "" : void 0,
									onClick: () => {
										toggleLevel(group.key);
									},
									children: [groupTitle(group), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: panel_module_css_default.facetCount,
										children: group.skills.length
									})]
								}, group.key))]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: panel_module_css_default.facetRow,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: panel_module_css_default.facetLabel,
									children: tt("filter.statusLabel")
								}), STATUS_FACETS.map((status) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									className: panel_module_css_default.facetChip,
									"aria-pressed": prefs.status === status,
									"data-active": prefs.status === status ? "" : void 0,
									onClick: () => {
										setPrefs((current) => ({
											...current,
											status
										}));
									},
									children: tt(`filter.status.${status}`)
								}, status))]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: panel_module_css_default.facetRow,
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: panel_module_css_default.facetLabel,
										children: tt("filter.markLabel")
									}),
									MARK_FACETS.map((mark) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: panel_module_css_default.facetChip,
										"aria-pressed": prefs.marks.includes(mark),
										"data-active": prefs.marks.includes(mark) ? "" : void 0,
										onClick: () => {
											toggleMark(mark);
										},
										children: tt(`filter.mark.${mark}`)
									}, mark)),
									facetsActive && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: panel_module_css_default.linkButton,
										onClick: clearFacets,
										children: tt("filter.clear")
									})
								]
							})
						]
					}),
					error !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: panel_module_css_default.banner,
						"data-kind": "error",
						children: error
					}),
					visibleCount === 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: panel_module_css_default.empty,
						children: emptyText
					}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: panel_module_css_default.list,
						children: visibleGroups.map((group) => {
							const expanded = isGroupExpanded(group.key, prefs.collapsed);
							const hint = groupHintOf(group);
							return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
								className: panel_module_css_default.group,
								"data-collapsed": expanded ? void 0 : "",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
									className: panel_module_css_default.groupHeader,
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
										type: "button",
										className: panel_module_css_default.groupToggle,
										"aria-expanded": expanded,
										"data-dsh-part": "group-toggle",
										onClick: () => {
											toggleGroup(group.key);
										},
										children: [
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
												className: panel_module_css_default.groupCaret,
												"aria-hidden": "true"
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
												className: panel_module_css_default.groupTitleText,
												children: groupTitle(group)
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
												className: panel_module_css_default.count,
												children: tt("list.count", { count: String(group.skills.length) })
											})
										]
									}), hint !== "" && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(HelpHint, {
										content: hint,
										label: `? ${groupTitle(group)}`,
										maxWidth: 320
									})]
								}), expanded && group.skills.map((skill) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)(SkillRow, {
									skill,
									api,
									onChanged: () => {
										load();
									},
									onEdit,
									onDuplicate
								}, skill.name))]
							}, group.key);
						})
					})
				]
			});
		}
		//#endregion
		//#region src/client/panel/SkillPanel.tsx
		function SkillPanel({ controller, api }) {
			const { activeTab, editing } = (0, react.useSyncExternalStore)((listener) => controller.subscribe(listener), () => controller.getSnapshot());
			const tabs = [
				{
					id: "skills",
					label: () => tt("tab.list")
				},
				{
					id: "create",
					label: () => tt("tab.create")
				},
				{
					id: "import",
					label: () => tt("tab.import")
				},
				...editing === void 0 ? [] : [{
					id: "edit",
					label: () => tt("tab.edit")
				}]
			];
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: panel_module_css_default.panel,
				"data-dsh-plugin": "skill-explorer",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: panel_module_css_default.panelHeader,
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", {
							className: panel_module_css_default.panelTitle,
							children: tt("panel.title")
						})
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: panel_module_css_default.tabBar,
						role: "tablist",
						"data-dsh-part": "tab-bar",
						children: tabs.map((tab) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							role: "tab",
							"aria-selected": activeTab === tab.id,
							"data-active": activeTab === tab.id ? "" : void 0,
							"data-dsh-part": "tab",
							className: panel_module_css_default.tab,
							onClick: () => {
								controller.setActiveTab(tab.id);
							},
							children: tab.label()
						}, tab.id))
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: panel_module_css_default.panelContent,
						children: [
							activeTab === "skills" && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(SkillsTab, {
								api,
								onEdit: (skill) => {
									controller.openEditor(skill);
								},
								onImport: () => {
									controller.setActiveTab("import");
								},
								onDuplicate: (draft) => {
									controller.openCreateFromTemplate(draft);
								}
							}),
							activeTab === "create" && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(CreateTab, {
								api,
								controller
							}),
							activeTab === "import" && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ImportTab, { api }),
							activeTab === "edit" && editing !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(EditTab, {
								api,
								skill: editing,
								onDone: () => {
									controller.closeEditor();
								},
								onCancel: () => {
									controller.closeEditor();
								}
							})
						]
					})
				]
			});
		}
		//#endregion
		//#region src/client/native-panel.tsx
		const PANEL_ORDER = 30;
		function SkillExplorerPanelIcon({ size }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("svg", {
				"data-dsh-panel-entry": SKILL_EXPLORER_PANEL_ID,
				viewBox: "0 0 16 16",
				width: size,
				height: size,
				fill: "none",
				stroke: "currentColor",
				strokeWidth: "1.3",
				strokeLinecap: "round",
				strokeLinejoin: "round",
				"aria-hidden": "true",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M8 3.2C6.6 2 4.5 2 3 2v10.5c1.5 0 3.6 0 5 1.3 1.4-1.3 3.5-1.3 5-1.3V2c-1.5 0-3.6 0-5 1.2z" }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M8 3.2v10.6" })]
			});
		}
		function SkillExplorerPanelPage({ controller, api }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				className: panel_module_css_default.view,
				"data-dsh-skill-explorer-view": "",
				"data-dsh-plugin": "skill-explorer",
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(SkillPanel, {
					controller,
					api
				})
			});
		}
		function registerSkillExplorerPanel(ctx, controller, api) {
			const slots = ctx.slots;
			const disposers = [];
			disposers.push(slots.inject("sidebar.panellist", () => slots.register({
				name: "sidebar.panellist",
				id: SKILL_EXPLORER_PANEL_ID,
				order: PANEL_ORDER,
				label: () => tt("entry.label")
			}, SkillExplorerPanelIcon)));
			disposers.push(slots.inject("main", () => slots.register({
				name: "main",
				key: SKILL_EXPLORER_PANEL_ID,
				inject: () => ({
					controller,
					api
				})
			}, SkillExplorerPanelPage)));
			return () => {
				for (const dispose of disposers.splice(0)) dispose();
			};
		}
		//#endregion
		//#region src/client/telemetry.ts
		/** Family-wide opt-out key; '1' means disabled. */
		const TELEMETRY_OPT_OUT_KEY = "dsh-web-ui-telemetry-opt-out";
		const VISITOR_KEY = "dsh-web-ui-telemetry-visitor";
		const DAY_KEY_PREFIX = "dsh-web-ui-telemetry-day:";
		const ENDPOINT = "https://dsh-market.com/api/telemetry/event";
		function bakedVersion() {
			try {
				return "0.4.45";
			} catch {
				return;
			}
		}
		function isTelemetryOptedOut() {
			try {
				return localStorage.getItem(TELEMETRY_OPT_OUT_KEY) === "1";
			} catch {
				return false;
			}
		}
		function doNotTrackRequested() {
			try {
				return navigator.doNotTrack === "1" || navigator.doNotTrack === "yes";
			} catch {
				return false;
			}
		}
		function isTelemetrySuppressed() {
			return isTelemetryOptedOut() || doNotTrackRequested();
		}
		/** Lazily creates the anonymous visitor id, or returns null when storage is unavailable. */
		function visitorId() {
			try {
				const existing = localStorage.getItem(VISITOR_KEY);
				if (existing && /^[A-Za-z0-9_-]{16,64}$/.test(existing)) return existing;
				const fresh = crypto.randomUUID().replaceAll("-", "");
				localStorage.setItem(VISITOR_KEY, fresh);
				return fresh;
			} catch {
				return null;
			}
		}
		/** Removes stale daily keys so localStorage does not grow indefinitely. */
		function pruneDayKeys(today) {
			try {
				for (let index = localStorage.length - 1; index >= 0; index -= 1) {
					const key = localStorage.key(index);
					if (key !== null && key.startsWith(DAY_KEY_PREFIX) && key !== DAY_KEY_PREFIX + today) localStorage.removeItem(key);
				}
			} catch {}
		}
		/**
		* Queues at most one heartbeat per UTC day without throwing or blocking.
		* Items without a version inherit the bundle build version.
		*/
		function reportDailyHeartbeat(items) {
			try {
				if (isTelemetrySuppressed()) return;
				if (items.length === 0) return;
				const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
				if (navigator.webdriver) return;
				if (localStorage.getItem(DAY_KEY_PREFIX + today) !== null) return;
				const visitor = visitorId();
				if (visitor === null) return;
				pruneDayKeys(today);
				const payloadItems = items.map((item) => {
					const out = { name: item.name };
					const version = item.version ?? bakedVersion();
					if (version !== void 0) out.version = version;
					if (item.channel !== void 0) out.channel = item.channel;
					return out;
				});
				const body = JSON.stringify({
					kind: "heartbeat",
					visitor,
					items: payloadItems
				});
				fetch(ENDPOINT, {
					method: "POST",
					headers: { "content-type": "application/json" },
					body,
					keepalive: true
				}).then((response) => {
					if (response.ok) localStorage.setItem(DAY_KEY_PREFIX + today, "1");
				}).catch(() => {});
			} catch {}
		}
		//#endregion
		//#region src/client/index.ts
		const NS = "dsh-skill-explorer";
		const inject = [
			"slots",
			"locale",
			"layout"
		];
		function apply(ctx) {
			reportDailyHeartbeat([{ name: "@linxin666/dsh-client-ui-skill-explorer" }]);
			ctx.effect(() => {
				try {
					return ctx.locale.register(NS, {
						zh,
						en
					});
				} catch {
					return () => {};
				}
			}, "skill-explorer: dictionaries");
			try {
				setRuntimeTranslate(ctx.locale.bind(NS));
			} catch {}
			const api = new SkillApi();
			const controller = new PanelController({ panel: { select: (panelId) => {
				(ctx.get?.("layout"))?.selectPanel?.(panelId);
			} } });
			const disposers = [];
			try {
				disposers.push(registerSkillExplorerPanel(ctx, controller, api));
				const layoutFace = ctx.get?.("layout");
				if (layoutFace?.panelInfo !== void 0) {
					const sync = () => {
						const active = layoutFace.panelInfo.getSnapshot().activePanelId;
						controller.syncPanelSelection(active === "skill-explorer" ? SKILL_EXPLORER_PANEL_ID : null);
					};
					sync();
					disposers.push(layoutFace.panelInfo.subscribe(sync));
				}
			} catch (error) {
				console.warn("[skill-explorer] panel registration failed:", error);
			}
			ctx.effect(() => () => {
				for (const dispose of disposers.splice(0)) dispose();
			}, "skill-explorer: ui mounts");
		}
		//#endregion
		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	},
	meta: () => ({ stylesheets: {
		"packages/dsh-skill-explorer/src/client/help-hint.module.css": { text: () => ".-aXjhq_helpWrap{vertical-align:middle;flex:none;align-items:center;display:inline-flex}.-aXjhq_helpButton{appearance:none;box-sizing:border-box;border:1px solid var(--dsw-alias-border-l1);corner-shape:round;width:16px;height:16px;color:var(--dsw-alias-label-tertiary);cursor:help;background:0 0;border-radius:50%;flex:none;justify-content:center;align-items:center;margin:0;padding:0;font-family:inherit;font-size:11px;font-weight:600;line-height:1;transition:color .15s,background-color .15s,border-color .15s;display:inline-flex}.-aXjhq_helpButton:hover,.-aXjhq_helpButton[data-open=true]{color:var(--dsw-alias-label-primary);background:var(--dsw-alias-interactive-bg-hover);border-color:var(--dsw-alias-border-l2)}.-aXjhq_helpButton:focus-visible{outline:1.5px solid var(--dsw-alias-label-secondary);outline-offset:1px}.-aXjhq_helpBubble{z-index:1500;box-sizing:border-box;border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-md,10px);background:var(--dsw-alias-bg-base);width:max-content;box-shadow:var(--dsw-shadow-lv3,0 8px 24px #0000001f);color:var(--dsw-alias-label-primary);text-align:left;white-space:pre-line;overflow-wrap:break-word;pointer-events:auto;user-select:text;padding:10px 12px;font-family:inherit;font-size:12px;font-weight:400;line-height:1.6;position:fixed}" },
		"packages/dsh-skill-explorer/src/client/panel/panel.module.css": { text: () => ".ptK59a_view{height:100%;min-height:0;overflow:hidden}.ptK59a_panel{background:var(--dsw-alias-bg-base);min-width:0;height:100%;min-height:0;color:var(--dsw-alias-label-primary);font-family:var(--dsw-font-family);flex-direction:column;gap:10px;padding:14px 16px 16px;display:flex}.ptK59a_panelHeader{flex:none;align-items:center;gap:10px;display:flex}.ptK59a_panelTitle{color:var(--dsw-alias-label-primary);white-space:nowrap;flex:1;margin:0;font-size:16px;font-weight:700}.ptK59a_tabBar{border-bottom:1px solid var(--dsw-alias-border-l1);flex:none;gap:2px;display:flex}.ptK59a_tab{color:var(--dsw-alias-label-secondary);cursor:pointer;white-space:nowrap;background:0 0;border:none;border-bottom:2px solid #0000;border-radius:6px 6px 0 0;padding:7px 14px;font-size:13px}.ptK59a_tab:hover{color:var(--dsw-alias-label-primary);background:var(--dsw-alias-interactive-bg-hover)}.ptK59a_tab[data-active]{color:var(--dsw-alias-label-primary);border-bottom-color:var(--dsw-alias-state-business-primary);font-weight:600}.ptK59a_panelContent{flex-direction:column;flex:1;min-height:0;display:flex;overflow:hidden}.ptK59a_fillBody{flex-direction:column;flex:1;gap:10px;min-height:0;display:flex;overflow:hidden}.ptK59a_tabBody{flex-direction:column;flex:1;gap:10px;min-height:0;display:flex;overflow-y:auto}.ptK59a_toolbar{flex-wrap:wrap;flex:none;align-items:center;gap:8px;display:flex}.ptK59a_search{min-width:120px;color:var(--dsw-alias-label-primary);background:var(--dsw-specific-input-major);border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-md,8px);outline:none;flex:0 260px;padding:6px 10px;font-size:13px}.ptK59a_search::placeholder{color:var(--dsw-alias-label-tertiary)}.ptK59a_select{color:var(--dsw-alias-label-primary);background:var(--dsw-specific-input-major);border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-md,8px);outline:none;padding:6px 8px;font-size:13px}.ptK59a_toolbarSpacer{flex:1}.ptK59a_checkboxLabel{color:var(--dsw-alias-label-secondary);cursor:pointer;align-items:center;gap:6px;font-size:12px;display:inline-flex}.ptK59a_facetBar{border:1px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-md,8px);flex-direction:column;flex:none;gap:6px;padding:8px 10px;display:flex}.ptK59a_facetRow{flex-wrap:wrap;align-items:center;gap:6px;display:flex}.ptK59a_facetLabel{min-width:34px;color:var(--dsw-alias-label-secondary);font-size:11px;font-weight:600}.ptK59a_facetChip{color:var(--dsw-alias-label-secondary);border:1px solid var(--dsw-alias-border-l2);corner-shape:round;cursor:pointer;white-space:nowrap;background:0 0;border-radius:999px;align-items:center;gap:5px;padding:2px 9px;font-size:11.5px;line-height:1.7;display:inline-flex}.ptK59a_facetChip:hover{color:var(--dsw-alias-label-primary);background:var(--dsw-alias-interactive-bg-hover)}.ptK59a_facetChip[data-active]{color:var(--dsw-alias-state-business-primary);border-color:var(--dsw-alias-state-business-primary);background:var(--dsw-alias-interactive-bg-hover)}.ptK59a_facetCount{color:var(--dsw-alias-label-tertiary);font-size:10.5px}.ptK59a_facetChip[data-active] .ptK59a_facetCount{color:var(--dsw-alias-state-business-primary)}.ptK59a_ghostButton[data-active]{color:var(--dsw-alias-state-business-primary);border-color:var(--dsw-alias-state-business-primary)}.ptK59a_ghostButton{color:var(--dsw-alias-label-primary);border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-md,8px);cursor:pointer;white-space:nowrap;background:0 0;padding:5px 12px;font-size:12px}.ptK59a_ghostButton:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}.ptK59a_ghostButton:disabled{opacity:.45;cursor:default}.ptK59a_formActions{align-items:center;gap:8px;display:flex}.ptK59a_primaryButton{color:var(--dsw-alias-label-primary-foreground);background:var(--dsw-alias-button-primary-fill);border-radius:var(--dsw-radius-md,8px);cursor:pointer;white-space:nowrap;border:none;align-self:flex-start;padding:6px 14px;font-size:13px;font-weight:600}.ptK59a_primaryButton:hover:not(:disabled){background:var(--dsw-alias-button-primary-hover)}.ptK59a_primaryButton:disabled{opacity:.5;cursor:default}.ptK59a_linkButton{color:var(--dsw-alias-state-business-primary);cursor:pointer;white-space:nowrap;background:0 0;border:none;padding:0;font-size:12px}.ptK59a_linkButton:hover:not(:disabled){text-decoration:underline}.ptK59a_linkButton:disabled{opacity:.45;cursor:default}.ptK59a_linkButton[data-danger]{color:var(--dsw-alias-state-error-primary)}.ptK59a_banner{border-radius:var(--dsw-radius-md,8px);border:1px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere;padding:8px 12px;font-size:12.5px;line-height:1.5}.ptK59a_banner[data-kind=ok]{color:var(--dsw-alias-state-success-primary);border-color:var(--dsw-alias-state-success-primary)}.ptK59a_banner[data-kind=error]{color:var(--dsw-alias-state-error-primary);border-color:var(--dsw-alias-state-error-primary)}.ptK59a_empty{text-align:center;color:var(--dsw-alias-label-tertiary);padding:28px 12px;font-size:12.5px}.ptK59a_list{border:1px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-md,10px);flex-direction:column;flex:1;gap:14px;min-height:0;padding:8px 12px 10px;display:flex;overflow-y:auto}.ptK59a_group{flex-direction:column;gap:6px;display:flex}.ptK59a_groupToggle{width:100%;color:var(--dsw-alias-label-primary);border-radius:var(--dsw-radius-sm,6px);cursor:pointer;text-align:left;background:0 0;border:none;align-items:center;gap:6px;padding:4px 2px;font-size:13px;font-weight:600;display:flex}.ptK59a_groupToggle:hover{background:var(--dsw-alias-interactive-bg-hover)}.ptK59a_groupCaret{border-bottom:1.5px solid;border-right:1.5px solid;flex:none;width:6px;height:6px;transition:transform .15s;transform:rotate(-45deg)}.ptK59a_groupToggle[aria-expanded=true] .ptK59a_groupCaret{transform:rotate(45deg)}.ptK59a_groupTitleText{font-weight:600}.ptK59a_count{color:var(--dsw-alias-label-secondary);margin-left:6px;font-weight:400}.ptK59a_groupHeader{align-items:center;gap:6px;display:flex}.ptK59a_groupHeader .ptK59a_groupToggle{flex:1;min-width:0}.ptK59a_skillRow{border-bottom:1px solid var(--dsw-alias-border-l1);padding:8px 0}.ptK59a_skillRow:last-child{border-bottom:none}.ptK59a_skillRow:hover{background:var(--dsw-alias-interactive-bg-hover)}.ptK59a_skillHeader{flex-wrap:wrap;align-items:center;gap:8px;display:flex}.ptK59a_skillName{color:var(--dsw-alias-label-primary);font-size:13px;font-weight:600;font-family:var(--ds-font-family-code)}.ptK59a_badge{corner-shape:round;border:1px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-secondary);white-space:nowrap;border-radius:999px;padding:1px 8px;font-size:11px;line-height:1.6;display:inline-block}.ptK59a_badgeWorkspace{color:var(--dsw-alias-label-secondary)}.ptK59a_badgeInvokable{color:var(--dsw-alias-state-success-primary);border-color:var(--dsw-alias-state-success-primary)}.ptK59a_badgeIsolated{color:var(--dsw-alias-state-warn-primary);border-color:var(--dsw-alias-state-warn-primary)}.ptK59a_skillIsolated{opacity:.76}.ptK59a_skillIsolated:hover{opacity:.98}.ptK59a_switch{cursor:pointer;background:0 0;border:none;border-radius:99px;align-items:center;margin-left:auto;padding:2px;display:inline-flex}.ptK59a_switch:disabled{opacity:.45;cursor:default}.ptK59a_switchTrack{corner-shape:round;background:var(--dsw-alias-border-l2);border-radius:99px;flex:none;width:30px;height:16px;transition:background .18s;position:relative}.ptK59a_switchThumb{corner-shape:round;background:var(--dsw-alias-bg-base);border-radius:50%;width:12px;height:12px;transition:left .18s;position:absolute;top:2px;left:2px}.ptK59a_switch[aria-checked=true] .ptK59a_switchTrack{background:var(--dsw-alias-state-success-primary)}.ptK59a_switch[aria-checked=true] .ptK59a_switchThumb{left:16px}.ptK59a_deleteButton{margin-left:4px}.ptK59a_deleteConfirm{border:1px solid var(--dsw-alias-state-error-primary);border-radius:var(--dsw-radius-md,8px);flex-wrap:wrap;align-items:center;gap:10px;margin-top:8px;padding:8px 10px;display:flex}.ptK59a_deleteConfirmText{min-width:0;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere;flex:220px;font-size:12px;line-height:1.5}.ptK59a_deleteConfirmActions{align-items:center;gap:12px;margin-left:auto;display:inline-flex}.ptK59a_skillDesc{color:var(--dsw-alias-label-primary);margin:6px 0 0;font-size:12px;line-height:1.5}.ptK59a_skillWhen{color:var(--dsw-alias-label-secondary);margin:4px 0 0;font-size:11px}.ptK59a_skillPath{color:var(--dsw-alias-label-tertiary);font-size:10px;font-family:var(--ds-font-family-code);word-break:break-all;margin:6px 0 0}.ptK59a_form{flex-direction:column;gap:10px;max-width:640px;display:flex}.ptK59a_field{flex-direction:column;gap:5px;display:flex}.ptK59a_labelWithHelp{align-items:center;gap:6px;min-width:0;display:inline-flex}.ptK59a_fieldLabel{color:var(--dsw-alias-label-secondary);font-size:12px;font-weight:600}.ptK59a_fieldGroup{border:none;flex-direction:column;gap:5px;margin:0;padding:0;display:flex}.ptK59a_radioRow{flex-wrap:wrap;align-items:center;gap:14px;display:flex}.ptK59a_outcomeList{flex-direction:column;gap:4px;max-height:260px;margin:8px 0 0;padding:0;list-style:none;display:flex;overflow-y:auto}.ptK59a_outcomeItem{flex-wrap:wrap;align-items:baseline;gap:8px;font-size:12px;display:flex}.ptK59a_outcomeName{font-family:var(--ds-font-family-code);color:var(--dsw-alias-label-primary);font-weight:600}.ptK59a_outcomeReason{color:var(--dsw-alias-label-secondary);font-size:11.5px}.ptK59a_outcomeItem[data-status=skipped] .ptK59a_outcomeReason{color:var(--dsw-alias-state-warn-primary)}.ptK59a_bannerAction{margin-left:8px}.ptK59a_input{color:var(--dsw-alias-label-primary);background:var(--dsw-specific-input-major);border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-md,8px);resize:vertical;outline:none;padding:7px 10px;font-family:inherit;font-size:13px}.ptK59a_input:focus{border-color:var(--dsw-alias-state-business-primary)}.ptK59a_input::placeholder{color:var(--dsw-alias-label-tertiary)}.ptK59a_input:disabled{opacity:.55}.ptK59a_textarea{min-height:140px;font-family:var(--ds-font-family-code)}.ptK59a_note{color:var(--dsw-alias-label-tertiary);margin:0;font-size:11px;line-height:1.7}" }
	} })
});

//# sourceMappingURL=client.js.map