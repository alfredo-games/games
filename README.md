# Alfredo Games — GitHub Pages starter

This is a static GitHub Pages frontend with a Supabase backend. GitHub Pages cannot run a database, user authentication, server-side code, or secure role management by itself. Supabase provides those services.

## Included
- Dark, responsive school-arcade interface
- 110 starter game listings, search, category filters and featured/popular/recent views
- Supabase email/password authentication
- Persistent chat, game comments and voting for games stored in Supabase
- Owner/admin staff dashboard, moderator comment hiding, tester/contributor tags
- Database row-level security (RLS) policies

## Important before publishing
The 110 starter listings are a catalogue, not 110 bundled game files. Their playable URL is intentionally blank until you add a game URL you have permission to embed/link. The site displays each title and clearly tells users when a playable URL has not been configured. Only add games that are permitted by the game's licence/terms and your school's rules. Do not use this site to evade school network restrictions.

## 1. Create the Supabase backend
1. Create a project at https://supabase.com/.
2. Open **SQL Editor** and run the complete contents of `supabase-schema.sql`.
3. Open **Project Settings → API**. Copy the Project URL and the `anon` / publishable public key.
4. In `app.js`, replace:
   - `PASTE_YOUR_SUPABASE_PROJECT_URL_HERE`
   - `PASTE_YOUR_SUPABASE_ANON_KEY_HERE`
5. Never put a Supabase `service_role` key in this website. The anon/publishable key is designed for browser use with the included RLS policies.
6. In Supabase **Authentication → URL Configuration**, set the Site URL to `https://alfredo-games.github.io` and add `https://alfredo-games.github.io/games/` as a redirect URL. Adjust if your repository/project path differs.
7. In Authentication settings, enable email/password. For a school deployment, consider requiring email confirmation and using an approved school email domain.

## 2. Create the first owner
1. Deploy the site and create your account using the sign-up button.
2. In Supabase **Authentication → Users**, copy your account UUID.
3. In SQL Editor, run this once, replacing the UUID:

```sql
update public.profiles
set role = 'owner', tag = '🥭 OWNER'
where id = 'PASTE-YOUR-USER-UUID-HERE';
```

The owner role is not self-assignable through the website. Only the owner can promote/demote staff using the RPC used by the dashboard. Keep the owner account secure.

## 3. Publish to GitHub Pages
1. Create a GitHub repository named `games` under the `mango-games` account.
2. Upload `index.html`, `styles.css`, `app.js`, `games.js`, and `supabase-schema.sql` to the repository root.
3. Open repository **Settings → Pages**.
4. Under Build and deployment, select **Deploy from a branch**, choose `main` and `/ (root)`, then Save.
5. Your project site should be `https://alfredo-games.github.io/games/`. If the repository/account name differs, update the Supabase redirect URL and use the actual Pages URL.

## 4. Add playable game links
- The starter `games.js` contains 110 catalogue entries. Each entry has `title`, `category`, `emoji`, `description`, and an empty `url`.
- For a quick static catalogue link, edit an entry's `url` in `games.js` to a legitimate public game URL. Static catalogue entries are read-only and do not support persistent voting/comments.
- For persistent voting/comments, add games through the staff dashboard after Supabase is configured. The URL should be a direct, legitimate game page. The dashboard inserts the game in Supabase.
- The starter UI opens configured URLs in a new tab rather than embedding unknown sites. Many game hosts block iframe embedding, and some URLs may be blocked by school networks.

## Roles
- `owner`: one trusted site owner; can assign staff roles and manage games.
- `admin`: manage game listings and access staff dashboard.
- `moderator`: hide reported comments/chat messages (the starter interface currently exposes comment hiding).
- `tester`, `contributor`, `member`: displayed as community roles/tags.

## Limitations / production hardening
- This is a functional starter, not a finished production moderation platform. Add reporting, rate limits, audit logs, account deletion, stronger spam controls and a privacy/terms page before inviting a large audience.
- Public chat/comments require active moderation. Do not collect student real names, school IDs, addresses, phone numbers, or other sensitive personal data.
- Supabase free-tier quotas and policies can change. Check current plan limits.
- GitHub Pages serves static files only; Supabase is the separate persistent backend.
