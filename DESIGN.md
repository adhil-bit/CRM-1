# Design guide

How this CRM looks, why, and how the later features should look when we add them.

## The idea

An interior studio thinks in floor plans, so the dashboard opens with one. Each active project is a room:

- **Room size** is the size of the job (quoted amount).
- **Colour level** is how much of the work is done.
- **Colour** is health: green on track, brass due within 7 days, rose when the project or one of its tasks is late.

That is the one bold element. Everything around it stays quiet: white panels, plain tables, clear words.

## Colours

All colours are variables at the top of `src/app.css`. Change them there and the whole app follows.

| Name | Light | Dark | Used for |
|---|---|---|---|
| Peacock | `#0e4a47` | `#0a1d1c` | Side menu, main buttons in light mode |
| Brass | `#e2ae4f` | `#e2ae4f` | Current page, logo, main buttons in dark mode |
| Plaster | `#e6ecea` | `#102624` | Page background |
| Panel | `#ffffff` | `#183432` | Cards, tables, forms |
| Ink | `#12302d` | `#e8f1ee` | Text and the plan's walls |
| Rosewood | `#a12c4b` | `#f59db1` | Late, loss, over budget, delete. Nothing else |

Chart colours: money in `#008a7e` / `#1f9d93`, money out `#c07a10` / `#c98a2b`. Both pairs were checked for colour blindness and contrast.

A status always shows an icon and a word next to its colour, so nobody has to rely on colour alone. The groups are in `TONE` in `src/lib/schema.js`.

## Type

- **Familjen Grotesk** for titles and large figures.
- **Hanken Grotesk** for everything else. Figures line up in columns.
- Page title 28 to 36 px, panel title 18 px, text 15 px (16 px on phones), smallest 13 px.
- Sentence case everywhere. No all-capitals labels.

## Shape and spacing

- Panels 12 px corners, buttons and inputs 8 px, rooms on the plan square.
- 20 px between panels, 16 px on phones.
- No shadows. Panels stand out by colour.
- Touch targets at least 40 px.

## Building blocks

| Block | File | Use it for |
|---|---|---|
| `Records` | `src/ui/Table.jsx` | Any list: search, status filter, CSV, Excel, add |
| `Grid` | `src/ui/Table.jsx` | Any table with sorting and totals. Becomes cards on phones |
| `Board` | `src/ui/Table.jsx` | Drag-and-drop columns, with a "Move to" menu for phones |
| `RecordForm` | `src/ui/RecordForm.jsx` | The side panel to add and edit anything, with files |
| `PlaceField` | `src/ui/PlaceField.jsx` | Map location with search, pin and share link. Add a field of type `place` to use it on another form |
| `Panel`, `PageHead`, `Tabs`, `Status` | `src/ui/kit.jsx` | Page structure |
| `FloorPlan`, `MonthColumns`, `Bars`, `Budgets` | `src/ui/charts.jsx` | Charts |

Forms, tables, exports and database tables all come from the field lists in `src/lib/schema.js`. To add a field, add one line there. If the table already exists in Cloudflare, also run `ALTER TABLE <table> ADD COLUMN <field> TEXT` (or `REAL` for numbers) in the D1 console.

## Wording

- Buttons say what happens: "Add client", "Save changes", "Delete project".
- Errors say what is wrong and what to do.
- Empty pages say how to start.

## Phones

The side menu becomes a bottom bar with Dashboard, Projects, Tasks, Finance and More. Tables turn into cards. Forms fill the screen.

---

# Features to add later

Not built yet. Each one says how it should fit this design.

## Next in line

| Feature | How it should look |
|---|---|
| Sales pipeline board | A Board / List switch on Clients, same as Tasks. Columns are the seven client statuses. Card: name, budget, sales rep, next follow-up |
| Follow-up dates | One date field on clients. Shows on the dashboard in "Overdue and next 7 days" |
| Quotations with GST | New section under Work. Lines for item, quantity, rate; discount and GST below; total in large type. Prints as one clean A4 page. Accepting a quote fills in the project's quoted amount |
| Project page | One page per project: a single enlarged room on top, then money, tasks, materials, visits and files |
| Calendar | Month grid of visits, task deadlines and follow-ups. A day-by-day list on phones |
| Search everything | Search box at the top of the side menu, also opened with Ctrl+K. Results grouped by section |
| Call and WhatsApp buttons | Two icon buttons beside the phone number on clients and suppliers |

## Later

- **Sales:** website enquiry form that creates a lead, lead scoring, lost-reason report
- **Clients:** client portal, online approval of designs and quotes, e-signature
- **Money:** GST invoices, payment reminders, Razorpay or UPI payment links, Tally export
- **Automation:** WhatsApp, email and SMS reminders
- **Site and stock:** daily site report with photos, stock count, purchase orders, supplier price comparison, snag list marked on the floor plan
- **Team:** attendance, leave, timesheets, payslip PDF
- **Management:** Gantt timeline, activity log, custom fields, branches, Malayalam

## Rules for new screens

1. Reuse the blocks above before making a new one.
2. One bold element per page at most.
3. Rosewood only means late, loss, over budget or delete.
4. Check light mode, dark mode and a 390 px wide phone.
5. New sections need a line in `SECTIONS` (`schema.js`) and `READERS` (`rules.js`), so access control covers them.
