# Wrapped for Odoo

Your year in Odoo as a Wrapped-style story, with a soundtrack generated from your own numbers.
No API key: it runs inside the Odoo tab you are already logged in to and reads your data with that session.

![Start](store/screenshots/1-start.png)

| | |
|---|---|
| ![Hours](store/screenshots/2-hours.png) | ![Sales](store/screenshots/3-sales.png) |
| ![Hide names](store/screenshots/4-hide-names.png) | ![Soundtrack](store/screenshots/5-sound.png) |

![Share card](store/screenshots/6-card.png)

Firefox: [addons.mozilla.org/firefox/addon/wrapped-for-odoo](https://addons.mozilla.org/firefox/addon/wrapped-for-odoo/) ·
Chrome: [Chrome Web Store](https://chromewebstore.google.com/detail/lmejllnehcbdihkkgodfdichhdefpmdm) (unlisted, in review)

## Install

- Chrome: `chrome://extensions`, turn on Developer mode, **Load unpacked**, pick this folder.
- Firefox: `about:debugging#/runtime/this-firefox`, **Load Temporary Add-on**, pick `manifest.json`.

## Use

- On www.odoo.com: click **Wrapped** in Odoo's top bar.
- On any Odoo 17+ database: click the toolbar icon or press `Alt+Shift+W`.

Keys: `←` `→` skip, hold or `Space` to pause, `M` mute, `H` hide client names, `Esc` close.

## What it reads

The story is built from whatever the person did in Odoo that year. Each source is counted first and gets
slides only above a small threshold; a missing app or missing access rights skips it.

| Source | Model | Slides |
|---|---|---|
| Timesheets | `account.analytic.line`, `project.task` | hours, streak, months, weekday, projects, top task, billable, tasks closed, longest day, words, task switching |
| Sales | `sale.order` | deals, biggest deal, deals per month |
| Pipeline | `crm.lead` | win rate, days to close |
| Messages | `mail.message` (counts and hours only, never text) | messages sent, most active hour |
| Meetings | `calendar.event` | meetings, hours in meetings |

The biggest work source opens the story. Persona, soundtrack and share card use every source found.
All calls are read-only (`search_count`, `search_read`, grouping) as the logged-in user, and nothing is sent anywhere else.
The downloadable card holds the user's name, counts and persona: no project, client or customer names, no billable share.
See [PRIVACY.md](PRIVACY.md).

## Develop

- `python3 -m http.server 8765`, then http://127.0.0.1:8765/dev/demo.html plays the story against a fake Odoo;
  add `?profile=sales` for a salesperson without timesheets, `?profile=empty` for nothing at all.
- `node --test test/stats.test.mjs` checks the stats math.
- `./build.sh` writes the Chrome and Firefox packages to `dist/`.
- Store listing: `store/listing.md` (texts, permission justifications, reviewer notes) and `store/screenshots/`,
  which `dev/store-shots.js` re-captures from the demo.
