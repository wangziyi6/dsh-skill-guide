# 导览数据的口径与来源

本页说明 [data/skills.json](../data/skills.json) 是怎么从本机已安装技能整理出来的，以及哪些内容刻意没有收进来。数据是离线快照，不在运行时访问技能磁盘文件、不调用模型，也不会随技能启停自动增删条目。

## 一、盘点口径

盘点时间：2026-12-31。环境：DeepSeek Harness `0.4.0-rc.2`，`desktop` profile。以该运行实例的插件补丁、技能注册代码、技能文件 frontmatter 与当前可调用技能目录交叉核对，按**实际加载的技能名**去重计数。

- pstack 的 `cordis.patch.yml` 实际插入三个文件系统 provider：`pstack-skills` → `dist/pstack/skills`、`pstack-authored-skills` → `dist/skills/authored`、`pstack-vendored-skills` → `dist/skills/vendored`。三者分别 60、2、5 项，一共 67 项，全部进入导览；并非只收模型目录里可见的那几项。
- Superpowers 的 `superpowers` provider 注入 15 项；brooks-lint 的 `brooks-lint-skills` provider 注入 6 项。
- DSH 自身贡献 5 项已加载技能：`dsh-doc`、`dsh-upgrade-plugin`、`office`、`computer-use`、`diagnose-windows-sandbox-acl`。其中 `computer-use` 是由 `dsh-cua` 运行时注册的规则技能，`office` 由 `dsh-office` provider 提供，其余为随安装包交付的内置技能。
- 本机用户目录贡献 4 项有效技能：`mail-digest`、`make-skill`、`secret-vault`、`server-security-check`。它们来自本机 WorkBuddy 技能目录，而不是 `~/.dsh/skills`。
- `dshmarket` 社区市场插件另外向技能注册表贡献一个模型专用虚拟技能 `dsh-market-install-card`；它的候选元数据来源字段写作 `bundled`，但贡献者是 dshmarket 而非 DSH 核心，因此导览单列为「dshmarket」，不误记为内置。

### 为什么是 98，而不是 60 多

| 类别 | 数量 | 调用方式 |
|---|---:|---|
| pstack 核心 | 60 | `setup-pstack` 可自动也可斜杠；其余 59 项 `disable-model-invocation: true`，仅手动 |
| pstack 自编 | 2 | `docs-drift` 可自动也可斜杠；`setup-project-docs` 仅手动 |
| pstack 移植 | 5 | 全部可自动也可斜杠 |
| Superpowers | 15 | 全部可自动也可斜杠 |
| brooks-lint | 6 | 全部可自动也可斜杠 |
| DSH 内置 / 运行时 | 5 | 全部可自动也可斜杠 |
| 本机 WorkBuddy | 4 | 全部可自动也可斜杠 |
| dshmarket | 1 | `modelInvocable: true, userInvocable: false`，仅模型自动 |
| **合计** | **98** | 仅手动 60、可自动 38（其中可斜杠 37）、仅自动 1 |

说明：`可自动调用 38 = 37 个「自动 + /命令」+ 1 个「仅自动」`。侧栏卡片与统计徽标中的「可自动调用」按模型侧 `modelInvocable` 汇总；「仅斜杠命令」是 `modelInvocable: false` 且 `userInvocable: true` 的 60 个用户专用技能。因此 38 + 60 = 98。

### 没有计入的项目

- 本机 `~/.dsh/skills`、当前工作区 `.dsh/skills` 与 `.agents/skills` 在盘点时均不存在。它们是 DSH 会扫描的位置，但当时没有加载任何技能，所以导览里没有虚构的「项目」条目。
- WorkBuddy 目录中还有一个 `ima-skills`，其 frontmatter 的 `description` 为空，没有出现在可用技能目录，也没有被当作有效加载技能。故不收入 98，避免把无效或未加载目录伪装成已加载技能。
- 这里只描述技能，不展示技能内的私有数据。对邮件、密钥等本机工具只读取了 `SKILL.md` 的说明，没有读取真实凭据、邮箱、服务器或密钥库内容。

## 二、每条记录怎么来的

每个条目的中文四段由导览作者逐项阅读对应原文后整理，不是实时模型输出，也不是把英文原文原封不动搬过来：

1. **原始材料**：pstack 等三类插件的 `SKILL.md`（职责、流程、硬约束、反模式），以及各插件的 README（定位与整体设计取舍）。内置技能读取了它们随安装包发布的 `SKILL.md`、`assets/computer-use.md` 和相关 `src/` 注册代码。`dsh-market-install-card` 读取了 dshmarket 的 `lib/action-cards.js` 中候选元数据、`SKILL_BODY`、校验逻辑与安装约束。
2. **成稿要求**：卡片简介只写一句话用途；详情固定四章，分别回答用途/场景、触发与示例、设计流程/规则、背后取舍。四段互补、每段是完整中文句子，禁止空串、占位、逐字英译或只重复标题。
3. **调用方式**：以真实 frontmatter 与注册元数据为准。对 60 个 `disable-model-invocation: true` 的 pstack 技能，明确写「模型不会自动挑选它，由用户输入 `/技能名 …`」；`dsh-market-install-card` 明确没有用户斜杠命令；其余同时说明自动触发场景与显式 `/技能名` 示例。
4. **搜索字段**：卡片搜索使用技能名、中文短标题、一句话简介、3–5 个关键词与来源系列。不检索四段正文，以保持结果聚焦。

列表字段含义：

| 字段 | 含义 |
|---|---|
| `name` | 技能注册名（kebab-case，唯一） |
| `title` | 便于中文阅读的小标题 |
| `source` | 一级来源：`pstack` / `superpowers` / `brooks-lint` / `builtin` / `local` / `dshmarket` |
| `origin` | 更细的所属系列或插件 |
| `summary` | 卡片上一句话中文简介 |
| `keywords` | 搜索补充词 |
| `mode` | `manual` 仅手动斜杠；`both` 自动或斜杠；`auto` 仅模型自动 |
| `command` | 用户可显式调用时的 `/技能名`；`auto` 为 `null` |
| `sections` | 固定顺序的四个键：`what`、`how`、`design`、`why` |

## 三、如何核对与重新生成

在开发目录执行：

```powershell
npm run validate:data
node scripts/audit-sources.mjs
```

`validate:data` 只检查打包数据：98 个条目、6 个来源、各来源计数、调用方式计数、唯一名称、字段完整性、每段长度与中文、调用示例与模式一致性。

`audit-sources.mjs` 是制作期的只读核对工具：读取当前机器上三类运行插件的 `SKILL.md` 与 WorkBuddy 有效技能，按 frontmatter 推出模型/用户调用策略，与 `data/skills.json` 的名单和模式逐项比对。它不会写 profile，也不会安装或启用任何东西。五个内置/运行时技能和 dshmarket 虚拟技能来自安装包注册代码，不在该文件系统扫描中，由数据校验里的固定计数覆盖。

如果以后新增或移除了技能：

1. 以新的实际加载目录为准，不要直接改旧条目假装已更新。
2. 为新技能补写四段讲解，写入 `data/fragments/` 对应来源片段；移除的技能删除片段条目及 `scripts/assemble-data.mjs` 中的调用策略归属。
3. 运行 `npm run assemble:data`（等价于 `node scripts/assemble-data.mjs`），再执行 `npm run check` 与 `npm pack`。
4. 已安装旧版本的 profile 需要用新的包重新安装/更新；这是静态策展数据的预期维护成本。
