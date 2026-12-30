# Handoff: Studio CRM (Arkon Interiors)

Read this first when you continue the project in a new chat, another Claude account, or VS Code. It says what exists, what is unfinished, and the rules to keep.

Last updated: 30 Dec 2026

| | |
|---|---|
| Code | https://github.com/adhil-bit/CRM-1 (branch `main`, public) |
| Live site | https://crm-1-nu-rosy.vercel.app |
| Vercel project | `crm-1`. Every push to `main` deploys by itself |
| Database | Cloudflare D1 `studio-crm`, id is in `wrangler.toml` |
| API | Cloudflare Worker `studio-crm`. **Not deployed yet** |
| Design guide and feature ideas | [DESIGN.md](DESIGN.md) |
| How money, logins and maps work | [README.md](README.md) |

## Switching to another Claude account

All finished work is on GitHub, so nothing is lost when credits run out. The live site, Vercel and Cloudflare do not depend on any Claude account and keep running.

1. **Sign in** to the other Claude account and start a new chat.
2. **Connect GitHub** in that account, using the same GitHub login (`adhil-bit`). If Claude says it cannot reach the repo, give the Claude app access to `CRM-1` [here](https://github.com/apps/claude/installations/select_target).
3. **For work in your browser** (Cloudflare or Vercel pages), sign in to the Claude Chrome extension with the new account too. Stay signed in to Cloudflare and Vercel as before.
4. **Attach this file** and paste the message below.

What does not move across: the old chat, the private preview page made in it, and anything that was not pushed to GitHub yet. Look at the last commit on GitHub to see where the work stopped.

To make credits last longer, start a new chat for each feature and ask for one feature at a time.

## Message to paste into the new chat

> Continue my CRM project: https://github.com/adhil-bit/CRM-1. Read HANDOFF.md, README.md and DESIGN.md before changing anything. Follow the rules in HANDOFF.md, run `npm test` before every push, push and update HANDOFF.md after each finished piece, and tell me before you do anything that costs money or deletes data. First job: _write what you want here_.

## What it is

An app for an interior design studio in Kerala, India. It has the features of an earlier app (arkon-interiors.vercel.app) with a new design. Money is in rupees.

**Working now:** dashboard with a floor plan of active projects, clients, projects and project types, task board and list, site visits with a map pin and share link, materials, suppliers, finance, payroll with salary records and advances, 8 reports, team with roles and access, file uploads, CSV and Excel export, print, light and dark mode, phone layout.

## Current state

**The live site is in demo mode.** It shows made-up data, has no login, and saves changes only in each person's own browser. Do not put real client data in it yet.

It is in demo mode because the API is not online. `build.mjs` switches to demo on Vercel while `vercel.json` has no `rewrites`. Adding the rewrite in step 2 below turns on the real login and database.

Checked on 30 Dec 2026: the database `studio-crm` exists but is empty, and Cloudflare has no Worker yet.

The API has passed its tests on a local SQLite database. It has not run on Cloudflare itself yet, so test it there after the first deploy.

## Unfinished: connect the real database

**1. Put the API on Cloudflare.** Choose one way.

From a terminal (simplest in VS Code):

```
npm install
npx wrangler login
npx wrangler deploy
```

Or from the Cloudflare website: Workers & Pages > Create > Connect GitHub > `CRM-1`. Name it `studio-crm`, leave the build command empty, and use `npx wrangler deploy` as the deploy command. This was started: Cloudflare is authorised on GitHub, but the installation on `CRM-1` was waiting for the owner to confirm their identity on GitHub.

Then open `https://studio-crm.adhilashdev.workers.dev/api/all`. It should answer `{"error":"Sign in to continue."}`. That first visit also creates the tables.

**2. Send the site's API calls to it.** Add this to `vercel.json` (use the address Cloudflare shows, if it is different), then commit and push:

```json
"rewrites": [
  { "source": "/api/:path*", "destination": "https://studio-crm.adhilashdev.workers.dev/api/:path*" }
]
```

**3. Create the first admin.** Run:

```
node worker/first-admin.mjs https://crm-1-nu-rosy.vercel.app
```

It prints two SQL lines and a private link. Run the SQL in Cloudflare > D1 > `studio-crm` > Console. The owner opens the link and sets their own password. The link works once, for 7 days. Never commit it or post it anywhere.

**4. Check it.** Sign in, add a client, reload, and see that it is still there. Upload a small file and download it. Add an employee, give them the Site supervisor role, open their login link in a private window, and see that Finance is missing.

## Run it on your computer

Needs Node 22.13 or newer.

```
npm install
npm run dev      # site and real API on a local database. Prints a one-time admin link
npm test         # 13 tests
npm run build    # website in dist/, API in dist-worker/
```

For the sample-data version, set `DEMO=1` before the build (`DEMO=1 npm run build` on Mac and Linux, `$env:DEMO=1; npm run build` in Windows PowerShell).

Stop the dev server and delete `.data/` to start with an empty local database.

## Where things are

| File | What it does |
|---|---|
| `src/lib/schema.js` | **Start here.** Every record type and field. Forms, tables, exports and database tables come from it |
| `src/lib/rules.js` | Who can read and change what. Shared by the site's demo mode and the API |
| `src/lib/calc.js` | All money, payroll, progress and date rules |
| `src/lib/places.js` | Map search, reading map links, share links |
| `src/lib/local.js`, `sample.js` | Demo mode storage and sample data |
| `src/lib/api.js` | Calls from the site to the API |
| `src/lib/export.js` | CSV and Excel files, written without a library |
| `src/store.jsx` | Loads data and gives it to every screen |
| `src/main.jsx` | Menu, page switching, theme |
| `src/pages/` | Dashboard, Reports, Login, and all other pages in `Sections.jsx` |
| `src/ui/` | Reusable parts: form, table, board, charts, map |
| `src/app.css` | All styling. Colours are at the top |
| `worker/index.js` | The API: login, access checks, records, files |
| `worker/schema.js` | Creates the database tables from `schema.js` |
| `test/` | Tests for money rules, map links and the API |

Built with React 19, Leaflet and esbuild, in plain JavaScript. There is no Vite, Next.js, Tailwind or router. Pages use the address after `#`, such as `#tasks-list`.

## Common changes

**Add a field:** add one line to the right `fields` list in `schema.js`. Add its key to `cols` to show it in the table. Once the live database exists, also run this in the D1 console, with `REAL` in place of `TEXT` for numbers:

```sql
ALTER TABLE visits ADD COLUMN new_field TEXT;
```

**Add a map to another form:** add a field of type `place`, as `pin` does in `visits`.

**Add a section:** add the record type to `ENTITIES` and a line to `SECTIONS` in `schema.js`, its readers to `READERS` in `rules.js`, its table to `order` in `worker/schema.js`, a page in `Sections.jsx`, and a menu line in `main.jsx`.

**Change the studio name:** set `STUDIO_NAME` in Vercel, or edit the default in `build.mjs`.

## Rules to keep

1. **Access is checked in the API**, in `worker/index.js`, using `rules.js`. Hiding something on the page is not enough.
2. **Never commit** passwords, login links, API tokens, `.env` or real client data. The repo is public.
3. **Money rules live only in `calc.js`.** Change the test with the rule. One test holds figures from the original app and must keep passing.
4. **Do not count a purchase twice.** Materials with a price already count as a cost, so they must not be added again in Finance.
5. **No open sign-up.** Employees join through a link an admin creates.
6. **Maps need no key.** Keep the OpenStreetMap credit visible and do not search on every keystroke, because the free service does not allow it.
7. **Follow DESIGN.md** for colours, wording and layout. Check light, dark and a 390 px wide phone.
8. **Demo mode must keep working**, because the live site uses it until the database is connected.
9. **Push after each finished piece of work** and update "Current state" and "Work log" in this file, so another account can take over at any time.

## Decisions already made

- Base version first, extra features later, one at a time.
- Website on Vercel, database and logins on Cloudflare.
- Own design. The Aurandus admin was only a style reference, so do not copy it.
- Maps must stay free, with no API key.
- Site visits hold the map pin. Projects and clients do not have one yet.

## Before a business uses it for real

- Connect the database and login (see above).
- Vercel's free Hobby plan is for personal, non-commercial use. Move to Vercel Pro, or host the website on Cloudflare too. `worker/index.js` can already serve the site if `dist` is added to `wrangler.toml` as an assets folder with the binding `ASSETS`. That has not been tried on Cloudflare yet.
- Set up regular database backups, for example `npx wrangler d1 export studio-crm --remote --output backup.sql`. Keep the backup out of the repo.

## Tips for an AI assistant

- `npm test` needs no packages, so it runs even where `npm install` is blocked.
- If the npm registry is blocked in a Claude cloud workspace, look for React, react-icons and esbuild in `/opt/npm-tools/node_modules` and link them into `node_modules`. Leaflet can be cloned from its GitHub tag `v1.9.4` and bundled from `src/Leaflet.js` to `dist/leaflet-src.js`. Do not commit any of this.
- Google Fonts and map pictures may not load in that workspace. Check those on the live site.
- Leave passwords, codes and identity checks on GitHub, Vercel and Cloudflare to the owner.

## Known limits

- Files are stored in the database, 4 MB each. Move them to Cloudflare R2 if there will be many photos.
- Anyone who can open Tasks, Site visits or Materials can also read a project's quoted amount and budget.
- No emails are sent. The admin sends login and password reset links by hand.
- Short `maps.app.goo.gl` links cannot be read. Place search covers India only (`COUNTRY` in `places.js`).
- Data from the original Arkon app has not been imported.
- There is no `package-lock.json` yet. The first `npm install` creates one. Commit it.

## What to build next

The owner asked for the base version first and these later. How each should look is in DESIGN.md.

1. Sales pipeline board and follow-up dates for clients
2. Quotations with GST, printable as PDF
3. One page per project
4. Calendar of visits and deadlines
5. Search across everything
6. Call and WhatsApp buttons

## Work log

| Date | Done |
|---|---|
| 29 Dec 2026 | Base version built and tested. Cloudflare database created. Vercel project created, site live in demo mode |
| 29 Dec 2026 | Site visits: map pin, place search, current location, share link |
| 30 Dec 2026 | No code changes. Status checked and this file updated for switching accounts |
