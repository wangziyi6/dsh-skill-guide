# 技能工作台 · dsh-skill-guide 1.0.0

DeepSeek Harness 的单一本地技能插件：左侧栏一个「技能工作台」，三个页签统一管理本机全部技能。

> 当前状态：1.0.0 已构建并在隔离 profile 完整验收（含真实写生命周期）；**未安装或切换到你的真实 desktop profile**。切换由你确认。

## 三个页签

| 页签 | 能做什么 |
|---|---|
| **技能管理**（默认） | 本机全部已加载技能按来源分组：全局、项目、预设、插件与内置、外部 Agent、自定义目录。卡片行内与详情页顶部均可启用/禁用；点开卡片阅读四段中文讲解（是干嘛的 / 怎么用 / 怎么设计的 / 为什么这么设计），顶部跳转**源仓库**（GitHub/npm），无仓库的显示技能文件路径；可变技能可删除进回收站 |
| **技能库** | 从 **ClawHub** 热门榜单与搜索、**skills.sh** 搜索、**GitHub 仓库订阅**发现并安装技能，安装时选择写入位置；走 Skills Manager 既有管线（策略、变更锁、备份回滚） |
| **回收站** | 所有可写来源的删除统一进入：带删除时间与来源，支持**恢复**与**彻底删除**（双重确认），页签带数量徽标 |

运行时注册的 virtual 技能（`computer-use` 等）宿主不提供启停面，卡片如实标注调用方式；外部 Agent 目录（Codex、Claude 等）只同步启停、不改第三方文件。

## 安装与切换（由你确认执行）

安装包：`dsh-skill-guide-1.0.0.tgz`。**不要与旧版或原两个管理插件并行启用**（Explorer 的 API 路由与 `skill` 工具守卫会冲突）：

1. 在 **插件** 页停用 `@linxin666/dsh-client-ui-skill-explorer`、`@michengai/dsh-skills-manager`、旧版 `dsh-skill-guide`（只停用，数据不动）。
2. **插件 → 添加插件** 选择 `dsh-skill-guide-1.0.0.tgz`，启用后刷新页面。
3. 左侧栏出现唯一的「技能工作台」，三个页签可用；不满意时重新启用旧插件即可回滚，数据都在原位置，无需迁移。

## 数据与能力来源

- 中文导览：`data/skills.json`（2026-12-31 快照，98 项、6 来源）按技能名与管理视图实时数据 join；离线可读。
- 管理/发现/回收站：`vendor/` 内**原样**保留的两个上游 Host（Explorer 0.4.45 BSD-3-Clause、Skills Manager 1.5.30 Apache-2.0）挂载在本 bundle 的 Cordis fiber 上；浏览器界面为本项目自己的实现（`fflate@0.8.3` 唯一运行时依赖，随包内置）。许可汇总见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

## 开发与验证

```powershell
npm ci
npm run check   # 构建 + 98 项数据校验 + 13 项测试（bundle/vendor/路由/DOM 交互）
npm pack
```

隔离实机验收（临时 profile，含真实写生命周期与卸载回滚验证）见 `verification/v3/`（不随生产 tarball 发布）。

## 许可证

本项目 MIT；第三方许可见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
