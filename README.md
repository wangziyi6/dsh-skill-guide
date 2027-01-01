# Skill workbench · dsh-skill-guide 1.0.0

One local DeepSeek Harness plugin, one sidebar entry, three tabs managing every local skill.

| Tab | Capability |
|---|---|
| **技能管理** (Manage, default) | All loaded skills grouped by source (global / project / preset / plugins & built-in / external agents / custom dirs). Enable/disable on the card row and in the detail header; open a card for the four-part Chinese guide plus a **source repository link** (or the skill file path); delete mutable skills to trash |
| **技能库** (Discover) | Install skills from **ClawHub** (chart + search), **skills.sh**, and **GitHub repository subscriptions** with destination picking — through the Skills Manager pipeline (policy, mutation locks, backups, rollback) |
| **回收站** (Trash) | Unified trash across all writable sources with delete time and origin, **restore** and **permanent delete** (double confirm), live count badge |

Runtime-registered virtual skills (e.g. `computer-use`) honestly show their invocation mode without a switch (no host surface); external agent directories sync toggles only.

> Status: 1.0.0 is built and fully verified in an isolated profile including real write lifecycles. **Not installed in your real desktop profile**; switching is yours to confirm.

## Install / switch

Artifact: `dsh-skill-guide-1.0.0.tgz`. Do **not** run it alongside the old plugins (route/tool-guard conflicts).

1. In **Plugins**, disable the two original management plugins and any older `dsh-skill-guide` (data untouched).
2. **Plugins → Add plugin** with the 1.0.0 tarball, enable, refresh.
3. Rollback = re-enable the old plugins; all state lives in its original locations, no migration.

## Architecture

See `docs/WORKBENCH.md`. The two upstream Host services are vendored unmodified under `vendor/` and mounted on this bundle's Cordis fiber; the browser UI (one 107 KB factory, `require('react')` only, DSH semantic tokens only) talks to their HTTP APIs directly. `fflate@0.8.3` is the single bundled runtime dependency. Licenses: project MIT; Explorer BSD-3-Clause; Skills Manager Apache-2.0; see `THIRD_PARTY_NOTICES.md`.

## Develop and verify

```powershell
npm ci
npm run check
npm pack
```

`npm run check` runs the build, guide data validation, and 13 tests (bundle/vendor constraints, Host route mount/unmount, real-DOM manage/discover/trash interaction with mocked APIs). Isolated-instance evidence lives in `verification/v3/` (excluded from the tarball).
