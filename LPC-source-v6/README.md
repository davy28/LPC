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

## Prediction game
Run `predictions.sql`, `predictions-v2.sql`, `predictions-v3.sql`, then `predictions-v4.sql`, once each in the Supabase SQL Editor. Players rank all 8 teams (1st-8th) until the official group draw (or Sat 12 Dec 10:00 MYT at the latest); the database enforces this and hides picks until then. A tournament reset reopens predictions. Scoring per team: 3 points for the exact place, 1 point for one place off (max 24). One pick per device, editable until the deadline; names are unique. Admins can see and remove picks.

## Tournament rules
- 8 teams, two groups of 4 (one official random draw), round robin. Group games: single game, rally to 15, sudden death at 14-14 (15-14 wins).
- Group ranking: wins, then head-to-head for a two-way tie on wins (can be switched off in Admin), then point difference/points scored (order set in Admin), then the referee's tie order.
- Top 2 of each group go to the upper bracket, bottom 2 to the lower bracket. Final-stage draw modes: Seeded (A1 v B2, B1 v A2, A3 v B4, B3 v A4), cross-group random, or fully random.
- M1-M2 upper R1, M3-M4 lower R1, M5-M6 second chance (upper loser v lower winner), M7 = W1 v W6, M8 = W2 v W5 (no semifinal rematch), M9 grand final. Semis and final best of 3.
- Placement games, single game, on court 2 during the grand final: M10 7th/8th (lower R1 losers, 13:00), M11 5th/6th (second-chance losers, 13:15), M12 3rd place (semifinal losers, 13:30).
- Admins can clear a result, correct group results after the final draw (if rankings change, the final draw reopens and knockout results are cleared), edit match times, and see a change history. Score validation is client-side.

## Rotation series (series.html)
A second page for the rotating-partner format: men's and women's doubles, players in three tiers (T1 strongest, T3 weakest), a new partner every round, ranked by personal points. No SQL needed: it stores its data under `series` in the same `event_state` row and uses the same admin sign-in.
- Admin > Players and tiers: enter each division's players and tiers, save, then Generate schedule. The generator (`series-gen.js`) never pairs T1+T1 or T3+T3, makes both teams in a match equal on tier strength (T1=3, T2=2, T3=1) wherever the tier sizes allow, and avoids repeated partners and opponents. Neither T1 nor T3 can be more than half the players. If the count isn't a multiple of 4, players sit out in turn (mostly T2).
- Defaults: 6 rounds, 2 courts, 12-minute games, men's first game 09:00, women's 11:45 (all editable in Admin).
- Personal points per game: win by 4+ = 3.5, win by 1–3 = 3, loss by 1–3 = 1, loss by 4+ = 0. Tiebreaks: point difference, points won, head-to-head.
