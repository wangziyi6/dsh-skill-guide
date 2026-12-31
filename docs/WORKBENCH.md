# 技能工作台：v3 统一架构

版本 `3.0.0` 按需求完全重做了界面：**一个本地 bundle、一个侧栏入口、三个页签**。上游两个插件（skill-explorer 与 skills-manager）只作为 **Host 服务**原样 vendor——所有业务能力通过它们的 HTTP API 调用，浏览器界面全部为本项目自己的实现（约 107 KB，不再内嵌任何上游前端）。

> 真实 desktop profile 目前仍保留旧版与原两个插件；切换由用户确认。验收在一次性隔离 profile 完成，包括对临时技能的完整写生命周期。

## 三个页签

### Tab 1 技能管理（默认）

数据 = 三路合并去重：Manager 的多来源 roots（全局/项目/预设/外部 Agent/自定义目录）+ Explorer 的注册表与 provider 目录（插件与内置）+ 本包的 98 条中文导览快照（按技能名 join）。

- **分组展示**：全局技能、项目技能、预设技能、插件与内置、外部 Agent、自定义目录，每组带说明与实时计数，顶部来源筛选 + 即时搜索。
- **启停**：卡片行内与详情页顶部都有开关。路由规则——Manager 管辖的文件技能走 `/enable` `/disable`（含策略拦截）；Explorer 的 provider 目录技能走 `/set-provider-enabled`（`skill` 工具守卫同步拦截）；运行时注册的 virtual 技能（如 `computer-use`）无开关（宿主不提供其启停面），如实标注调用方式。
- **详情**：固定四章「是干嘛的 → 怎么用 → 怎么设计的 → 为什么这么设计」（来自导览快照）；无导览的技能回退到实时 `description` + 原始 `SKILL.md` 正文（折叠区）。顶部含启用开关、删除（可变技能）、**源仓库链接**（有仓库的跳 GitHub/npm），无仓库的显示技能文件所在路径。
- **删除**：卡片与详情均可触发，确认后移入回收站（下一节）。

### Tab 2 技能库（发现安装）

两个子来源：

- **ClawHub**：热门榜单（默认加载）与关键词搜索，卡片带版本/下载量，安装时选择写入位置（用户 DSH / 公共 Agent / 可变预设）。SkillHub（skillhub.cn）的数据也来自 ClawHub，因此此处已覆盖。
- **GitHub**：粘贴 `owner/repo` 或完整 Git URL（可选分支、子目录）订阅仓库；扫描出的技能逐个安装；支持刷新与退订。

安装与更新/回滚/备份全部走 Skills Manager 的既有管线（含 allow/deny 策略、变更锁、兼容性门槛），本包不另造实现。

### Tab 3 回收站

统一覆盖**所有可写来源**（全局、项目、预设、自定义目录）的删除：列表带删除时间与来源，支持**恢复**与**彻底删除**（双重确认）。回收站数据随 Manager 状态实时刷新，侧栏页签带数量徽标。

## 数据流与生命周期

浏览器（本项目唯一 UI）调用：

- `GET /skill-guide/data.json` — 本包只读导览数据（auth: required）。
- `GET /api/dsh-skill-explorer/list`、`POST .../set-provider-enabled` — 注册表与 provider 启停（Explorer Host）。
- `GET|POST /api/michengai/dsh-skills-manager/state|enable|disable|delete|trash-restore|trash-delete|create|catalog/install|repositories/*` — 多来源管理、回收站与发现安装（Manager Host）。
- 两个上游 Host 原样挂载在本 bundle 的 Cordis fiber 上；bundle 卸载时所有路由、provider、`skill` 工具守卫随 fiber 一起注销。

上游持久化沿用原位置（`~/.dsh/skills-manager` 状态、各技能根目录、`.trash`），无重复存储、无迁移。`fflate@0.8.3` 是唯一运行时依赖（`bundledDependencies` 内置）。浏览器端单一 `window.__ModuleLoader__.load` 工厂，只 `require('react')`；颜色全部来自 `--dsw-alias-*` 语义 token（六个来源色），无字面量颜色；不含 localStorage 写入与 DOM 越界操作。

## 能力边界（如实说明）

- **运行时注册的 virtual 技能**（`computer-use`、`dsh-market-install-card` 等）没有文件也没有宿主启停面：卡片如实标注调用方式，不显示开关，也不可删除。
- **外部 Agent 目录**（Codex、Claude、Cursor、WorkBuddy 等）`mutable: false`：只同步启停（策略拦截），不改动第三方文件；这些技能的删除不适用。
- **ClawHub 榜单**每页最多 10 项（上游接口上限），搜索上限 100。
- 隔离验收时发现并修复的缺陷：卡片删除按钮曾被标题链接的覆盖层拦截（z-index 层叠），已修复并回归验证。

## 验收摘要（隔离实机，临时技能）

- 79–80 张卡片按来源分组渲染，四段讲解 + 仓库链接/文件路径正确。
- 启停双路由实测：Manager 文件技能 `/disable` 后 `enabled:false`；Explorer provider 技能开关经切换存储与守卫生效；virtual 技能无开关。
- 写生命周期实测：创建 → 禁用 → 删除（进回收站，徽标 +1）→ 恢复（技能回到原根）→ 再删除 → 彻底删除（技能消失）。
- 发现：ClawHub 榜单 10 张卡 + 安装对话框；GitHub 订阅 `l246804/dsh-pstack` → 扫描出 75 个可安装技能（含逐技能安装按钮）。
- 卸载 bundle 后：侧栏入口 0、三类路由全部 404、DSH 其余界面完好。
- 全程零控制台错误、零失败请求。报告与截图在 `verification/v3/`。
