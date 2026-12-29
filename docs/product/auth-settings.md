# Auth and operations settings (step 13)

Checked 2026-12-28 with `supabase config diff` against project `atqucgseyjmyeudvaxlm`. Local `supabase/config.jsonc` matches the live project for every setting the CLI compares.

Local Auth fixes that were approved are applied. Production URL, custom SMTP, and leaked-password protection are still open. Step 13 stays partial until those are done.

## What live has now

| Setting | Live value | Why it matters |
| --- | --- | --- |
| Site URL | `http://localhost:3100` | Confirmation and password-reset emails link here. This is the local dev port, not a production host. |
| Redirect allow list | `http://localhost:3000/auth/callback`, `http://localhost:3000/auth/callback?next=/reset-password`, `http://localhost:3100/auth/callback`, `http://localhost:3100/auth/callback?next=/reset-password`, `http://localhost:3000/auth/invite`, `http://localhost:3100/auth/invite` | `/auth/callback` on any other host is rejected. |
| Email sender | Supabase default | About 2 emails per hour. Not enough for real sign-ups or resets. |
| Minimum password length | 8 | Sign-up, reset, and settings use the same minimum. A 7-character sign-up is rejected with "Use at least 8 characters for your password." |
| Required characters | none | |
| Leaked-password check | off | Advisor warning `auth_leaked_password_protection`. The CLI config has no key for this setting. |
| Email confirmation | required | Keep this. |
| Secure email change | on | Keep this. |

## Still to change, once the host and sender exist

1. Set Site URL to the production origin, for example `https://<production-host>`.
2. Add redirect URLs:
   - `https://<production-host>/auth/callback`
   - `https://<production-host>/auth/callback?next=/reset-password`
   - `https://<production-host>/auth/invite`
   - keep the localhost 3100 callbacks for local dev
3. Turn on custom SMTP and set the sender name and address Bria wants users to see.
4. Turn on leaked-password protection in the Auth dashboard.
5. Leave email confirmation required.

## Also waiting, not Auth

- Set `CRON_SECRET` and schedule `/api/cron/reminders`.
- Production host is not chosen yet, so the Site URL cannot be filled in.
