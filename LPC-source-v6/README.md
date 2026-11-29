# LPC Tournament V6

Prediction features removed. Group draws, standings, score entry, brackets, schedules and CSV export retained.

## Local preview
Open index.html in Chrome or Safari. Empty config.js enables local demo mode; data stays in that browser and demo admin access is enabled.

## Deploy
1. New Supabase project: run schema.sql in SQL Editor. For an existing V5 database, run migration-v6.sql instead (back up first; existing tournament data is preserved).
2. Create an email/password user in Authentication > Users. Insert that user's UUID with SQL: `insert into public.admins(user_id) values ('YOUR-AUTH-USER-UUID');` Disable public signups if not needed.
3. Configure config.js with project URL and public anon key, never service-role key.
4. Upload the extracted project to a Git repository, import into Vercel, use Other framework, no build command, output directory `.`.
5. In Vercel project Settings > Domains add your chosen domain/subdomain. At your DNS provider add the exact record Vercel displays. Wait for verification and HTTPS.
6. Test in two browsers: public views, admin login, score saving, draw locks and synchronization. App polls every 2.5 seconds; no live project was tested.

## Tournament rules
Rally to 15 sudden death; semifinals and grand final best of three. Two courts and final routing remain proposed/configurable. Verify with referee. Score validation is client-side. No audit history.
