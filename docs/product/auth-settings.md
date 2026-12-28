# Auth and operations settings (step 13)

Checked 2026-12-28 with `supabase config diff` against project `atqucgseyjmyeudvaxlm`. Local `supabase/config.jsonc` matches the live project. Nothing was changed.

These are dashboard settings. Do not apply them until Rob approves, and until there is a production site URL and an email sender.

## What live still has

| Setting | Live value | Why it matters |
| --- | --- | --- |
| Site URL | `http://localhost:3000` | Confirmation and password-reset emails link here. Local dev now runs on port 3100. |
| Redirect allow list | `http://localhost:3000/auth/callback` | `/auth/callback` on any other host is rejected. |
| Email sender | Supabase default | About 2 emails per hour. Not enough for real sign-ups or resets. |
| Minimum password length | 6 | Weak. The app also asks for 6. |
| Required characters | none | |
| Leaked-password check | off | Advisor warning `auth_leaked_password_protection`. |
| Email confirmation | required | Keep this. |
| Secure email change | on | Keep this. |

## Proposed changes, once approved

1. Set Site URL to the production origin, for example `https://<production-host>`.
2. Add redirect URLs:
   - `https://<production-host>/auth/callback`
   - `http://localhost:3100/auth/callback` (local dev)
   - keep `http://localhost:3000/auth/callback` only if something still uses port 3000
3. Turn on custom SMTP and set the sender name and address Bria wants users to see.
4. Raise the minimum password length to 8, and raise the same check in sign-up, reset, and settings.
5. Turn on leaked-password protection.
6. Leave email confirmation required.

## Also waiting, not Auth

- Apply the pending migrations listed in [backend-progress.md](backend-progress.md), then `pnpm db:types` and `pnpm seed:demo`.
- Set `CRON_SECRET` and schedule `/api/cron/reminders`.
- Production host is not chosen yet, so the Site URL cannot be filled in.
