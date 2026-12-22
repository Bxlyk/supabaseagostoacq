# Shadcn Space components

Mirror of the **Components** list in the project tracker (Notion):
<https://app.notion.com/p/41a275066c178170b615f585c0a90679>

The Notion page also holds Work Items and Hours. It was not readable when this file was written (Notion sign-in pending), so only the two known entries are listed. Update this file when the tracker is synced.

## Install

Registry `@shadcn-space` is configured in [`components.json`](../../components.json) and reads `${EMAIL}` and `${LICENSE_KEY}` from the environment (`.env.local`, never committed).

```bash
set -a && source .env.local && set +a
yes n | npx shadcn@latest add @shadcn-space/user-profile-01
```

Answer **n** to any prompt that would overwrite `components/ui/*`. Never print or commit the license. Installed blocks are promoted into `components/space/`.

## Components

| Block | Where it is used | Status |
| --- | --- | --- |
| `user-profile-01` | Seeker Settings: section header, field and footer pieces (`shared.tsx`) | Installed 2026-12-21, in `components/space/user-profile-01/` |
| `user-profile-02` | Seeker Settings: page layout, identity sidebar, chip input | Installed 2026-12-21, in `components/space/user-profile-02/` |

The donor blocks are kept unmodified (except `ChipGroup` is exported) as the fidelity reference. The live screen is `components/space/seeker-settings/`, used by `app/app/settings/page.tsx`: the `user-profile-02` layout with `user-profile-01` sections, bound to `profiles` and `seeker_profiles`. The Experience and Notifications tabs from the donors are left out until they have backing tables.

The license was sourced from the IW Capital secrets file for the install only; it is not stored in this repo or in `.env.local`.
