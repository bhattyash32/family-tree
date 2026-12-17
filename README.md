# Family Tree

A self-hosted, private family tree that runs in Docker. Add yourself, your parents,
grandparents, partners, children, siblings, aunts, uncles, cousins and in-laws, with
photos, dates, places, life events and stories.

![The family tree, with grandparents, aunts, cousins and in-laws around the home person](docs/screenshots/tree-light.png)

<details>
<summary><b>More screenshots</b> (all from a made-up demo family)</summary>

| | |
|---|---|
| **Dark mode**<br>![Tree in dark mode](docs/screenshots/tree-dark.png) | **Details and life timeline**<br>![Details panel with life timeline](docs/screenshots/details-timeline.png) |
| **How are we related?**<br>![Relationship finder](docs/screenshots/relationship.png) | **People list**<br>![Sortable people table](docs/screenshots/people.png) |
| **Family map**<br>![Map of births, events and deaths](docs/screenshots/map.png) | **Birthdays and anniversaries**<br>![Upcoming dates](docs/screenshots/dates.png) |
| **Statistics**<br>![Family statistics](docs/screenshots/stats.png) | **On a phone**<br><img src="docs/screenshots/mobile.png" alt="Tree on a phone" width="260"> |

</details>

## Run it

```bash
docker compose up -d --build
```

Then open <http://localhost:8080>. From a phone or tablet on the same Wi-Fi, open
`http://<this computer's IP>:8080`.

Stop it with `docker compose down`.

Your tree is saved in the **`data/` folder** of this project (`data/family.json`), so it
survives restarts and rebuilds and is included in Time Machine backups. Copy that folder to
back it up or move it to another computer. Don't delete it.

> The app has no login. Anyone who can reach port 8080 on your network can view and
> edit the tree. To make it reachable only from this computer, change the port line in
> `docker-compose.yml` to `"127.0.0.1:8080:3000"` (phones will then not be able to connect).

## The tree

- **Click a person** to centre the tree on them and open their details; **double-click** to edit.
- **Hover the selected person** for quick **+** buttons: parent (top), partner (right), child (bottom).
- **Drag** to pan; **scroll** or **pinch** (phones, tablets, trackpads) to zoom.
- Bottom-left sets how many generations of **ancestors** and **descendants** to show.
  **Extended** adds aunts, uncles, cousins and in-laws around the person in focus.
- Every card is labelled with its relation to the home person (★), such as *first cousin once removed*.
- Dashed lines mark adoptive, step and foster parents, and ended relationships (divorced, separated).
- **⋯ → How are we related?** works out the relationship between any two people and shows the path.

Each person can have:

- several partners, each with a type (married, partner, engaged, divorced, separated),
  wedding date and place, and end date
- a parent type per parent: birth, adoptive, step or foster
- **life events** (moves, schooling, jobs, emigration, military service, awards…), which
  appear on their **life timeline** in the details panel and on the map

Dates can be exact, month-and-year or year only; the date picker switches between them.

## Gujarati / English

The **ગુજ / EN** button in the top bar switches the whole app (except the map) to Gujarati,
like the dark-mode button. Each browser remembers its own choice.

- **Names:** each person has optional Gujarati spellings (*In Gujarati* box in the edit form).
  Left empty, the name is spelled automatically from the English one; **Fill from English**
  copies that suggestion into the boxes so you can correct it.
- **Places:** **⋯ → Gujarati place names…** sets how each town is written.
- **Relationships** use Gujarati kinship words chosen by side of the family: કાકા, મામા, ફોઈ,
  માસી, ભત્રીજો, ભાણો, સસરા, જેઠ/દિયર and so on. Distant relatives are described as a chain,
  such as *પિતાના કાકાનો દીકરો*.
- Dates, ages and counts use Gujarati digits and month names. Exports (PNG, SVG, print) follow
  the current language; the CSV and GEDCOM files stay in English.

## Other pages

- **People**: a sortable, searchable table, with filters for living, in memory and
  missing information, and a CSV export.
- **Map**: where everyone was born, lived, married and died, with optional life-journey lines.
- **Dates**: upcoming birthdays, wedding anniversaries and remembrance days. You get a
  reminder when you open the app on the day.
- **Stats**: counts, births by decade, lifespans, common names and places, and how complete the tree is.

## Import, export and print

The **⋯** menu has:

- **PNG / SVG image** of the tree as currently shown, and **Print** (fits it to one page)
- **JSON backup** (everything, including photos) and **GEDCOM** (`.ged`, works with
  Ancestry, MyHeritage, FamilySearch, Gramps and others)
- **Import** of either format. Importing **replaces** the current tree; the server keeps
  a copy of the previous data as `data/family.backup-<time>.json` first.

## Map and privacy

To place people on the map, the server sends **place names only** (for example
"Pune, India", never names or dates) to OpenStreetMap's free Nominatim geocoder, at most
one per second, and remembers the answers in `data/geocache.json`. Map tiles load from
OpenStreetMap. To turn lookups off, change `GEOCODING=on` to `GEOCODING=off` in `docker-compose.yml`
and run `docker compose up -d` again.

## Without Docker

```bash
npm install
node server.js   # Node 18+; data goes to ./data
```

## Files

- `server.js`: small Node server and JSON API (`/api/people`, `/api/export`, `/api/import`,
  `/api/export.ged`, `/api/import-gedcom`, `/api/geocode`)
- `gedcom.js`: GEDCOM 5.5.1 reader and writer
- `public/`: the web app (`app.js` tree and forms, `relate.js` relationship names,
  `views.js` list/map/dates/stats pages, `exporter.js` image export and print)
- `data/`: your tree (`family.json`), cached map lookups (`geocache.json`) and pre-import backups

## License

[MIT](LICENSE): free to use, change and share, including commercially, as long as the
copyright notice is kept. The map uses [Leaflet](https://leafletjs.com) (BSD 2-Clause),
installed from npm, and map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.
