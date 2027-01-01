# Third-party notices

`dsh-skill-guide` 1.0.0 is a local integration bundle. Its workbench UI (three tabs), shell, build scripts, tests, and the Chinese guide data are MIT-licensed. The Host services of the following upstream works are vendored **without modification** and mounted on this bundle's Cordis context; their browser UIs are not shipped by this package:

## @linxin666/dsh-client-ui-skill-explorer 0.4.45

- **Project:** dsh-skill-explorer / dsh-web
- **License:** BSD-3-Clause
- **Copyright:** Copyright (c) 2026, zhu1090093659. All rights reserved.
- **Vendored here:** `vendor/skill-explorer/` (Host `lib/index.js`, locale, README, license).
- **Role in this bundle:** the `api/dsh-skill-explorer/*` routes used for the loaded-skill registry listing, the provider-skill enable/disable store, and the model-side `skill` tool gate.
- **Full license text:** [`vendor/skill-explorer/LICENSE`](vendor/skill-explorer/LICENSE), retained verbatim.

The BSD-3-Clause terms permit redistribution and use in source and binary forms, with or without modification, provided that the copyright notice, list of conditions, and disclaimer are retained in source and binary redistributions, and that the copyright holder's name is not used to endorse derived products without permission. This bundle is an independent local integration and is not endorsed by the upstream author.

## @michengai/dsh-skills-manager 1.5.30

- **Project:** DSH Skills Manager, https://github.com/MichengAI/dsh-skills-manager
- **License:** Apache-2.0
- **Vendored here:** `vendor/skills-manager/` (Host libraries, assets, locales, README, license).
- **Role in this bundle:** the `api/michengai/dsh-skills-manager/*` routes behind all three tabs — multi-source state, enable/disable with policy interception, create/import/upload, delete-to-trash with restore and permanent delete, ClawHub / skills.sh / GitHub catalogs, and repository install/update/rollback.
- **Full license text:** [`vendor/skills-manager/LICENSE`](vendor/skills-manager/LICENSE), retained verbatim.

## fflate 0.8.3

- **License:** MIT
- **Copyright:** Copyright (c) 2026 Arjun Barrett.
- **Role:** runtime dependency of the vendored Skills Manager Host, bundled into the tarball via `bundledDependencies`.
- **License text:** included by npm at `node_modules/fflate/LICENSE`.

## Integration changes

Only the packaging is new:

- Both upstream Host halves are imported from the local `vendor/` trees and mounted on this bundle's Cordis context, so uninstalling this bundle unregisters their routes, providers, and guards together.
- The browser UI is this project's own implementation. It calls the upstream Host APIs directly (same routes and payloads the upstream browser halves use) and adds no server-side behavior beyond the read-only guide data route.
- The original plugin packages in the profile are not edited. Guide-only `dsh-skill-guide-1.0.0.tgz` and the v2 `2.0.0.tgz` remain available for rollback.
