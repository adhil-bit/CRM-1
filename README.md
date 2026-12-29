# Studio CRM

Clients, projects, tasks, site visits, materials, suppliers, finance, payroll, team and reports for an interior studio.

- **Website:** React, hosted on Vercel
- **API, database, logins and files:** Cloudflare Worker with a D1 database
- **Design guide and feature ideas:** [DESIGN.md](DESIGN.md)
- **Continuing in another chat or editor:** [HANDOFF.md](HANDOFF.md)

## Run it on your computer

Needs Node 22.13 or newer.

```
npm install
npm run dev
```

The first run prints a one-time link to create the admin login. Data is kept in `.data/`.

```
npm test                  # money rules, API and access rules
DEMO=1 npm run build      # sample-data version with no server
```

## How it is hosted

1. **Cloudflare:** `npm run build` makes `dist-worker/worker.js`. It needs a D1 database bound with the name `DB`. Tables are created on the first request.
2. **Vercel:** builds this repo and sends `/api/*` to the Worker (see `rewrites` in `vercel.json`). Until that rewrite is added, the site runs on sample data.
3. **First admin:** run the two lines from `node worker/first-admin.mjs` in the D1 console. It also prints the one-time setup link.

Change the studio name with the `STUDIO_NAME` environment variable.

## Logins and access

- There is no open sign-up. An admin adds an employee under Team, picks a role, then creates a login link and sends it to them. The same button makes a password reset link.
- Access is checked by the API on every request, not only hidden in the page.
- Some sections need data from others. Anyone who can open Tasks, Site visits or Materials can also read project records, including quoted amount and budget. Finance and Reports can read payroll totals.
- Passwords are stretched in the browser (PBKDF2, 600,000 rounds) and stored only as a salted hash. Ten wrong tries lock an email for 15 minutes.
- Files are private, up to 4 MB each, and stored in D1. Move them to Cloudflare R2 if you expect many photos.

## Maps

No API key or account is needed. The map and place search come from OpenStreetMap, and share links are ordinary Google Maps links. Searched addresses are sent to OpenStreetMap's public search service, which is meant for light use (about one search a second). If the studio grows past that, change the address in `src/lib/places.js` to a paid or self-hosted service.

## How money is counted

- **Received:** finance entries of type "Payment received" marked Paid.
- **Material purchases:** quantity x unit price paid, from Materials, whether or not the bill is paid yet.
- **Other expenses:** every other cost entry in Finance.
- **Salaries:** payroll amounts paid plus advances given, by payment date.
- **Net profit:** received minus all of the above.
- **Pending from clients:** quoted amount minus received, for projects that are not cancelled.
