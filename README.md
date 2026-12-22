<p align="center"><img src="store/promo-1400x560.png" alt="Wrapped for Odoo" width="100%"></p>

# Wrapped for Odoo

[![Firefox Add-on](https://img.shields.io/amo/v/wrapped-for-odoo?label=Firefox&logo=firefox-browser&color=FF5FA2)](https://addons.mozilla.org/firefox/addon/wrapped-for-odoo/)
![Odoo 17 to 20](https://img.shields.io/badge/Odoo-17%20to%2020-714B67)
![License](https://img.shields.io/badge/license-all%20rights%20reserved-lightgrey)

Your year in Odoo as a story: hours, streaks, top projects, deals, chats and meetings, an Odoo personality,
and a soundtrack generated from your own numbers.

No API key and no server. It runs in the Odoo tab you are already logged in to, reads your own records with
that session, and never sends them anywhere.

| | | |
|---|---|---|
| ![Start](store/screenshots/1-start.png) | ![Hours](store/screenshots/2-hours.png) | ![Sales](store/screenshots/3-sales.png) |
| ![Hide names](store/screenshots/4-hide-names.png) | ![Soundtrack](store/screenshots/5-sound.png) | ![Share card](store/screenshots/6-card.png) |

## Install

- **Firefox**: [addons.mozilla.org/firefox/addon/wrapped-for-odoo](https://addons.mozilla.org/firefox/addon/wrapped-for-odoo/) (Android support in review)
- **Chrome**: [Chrome Web Store](https://chromewebstore.google.com/detail/lmejllnehcbdihkkgodfdichhdefpmdm) (in review)
- **From source**: Chrome `chrome://extensions` › Developer mode › **Load unpacked**; Firefox
  `about:debugging#/runtime/this-firefox` › **Load Temporary Add-on** › `manifest.json`.

## Use

- On www.odoo.com: click **Wrapped** in Odoo's top bar.
- On any other Odoo 17+ database: click the extension icon or press `Alt+Shift+W`.

Keys: `←` `→` skip, hold or `Space` to pause, `M` mute, `H` hide client names, `Esc` close.
On a phone, tap the left or right side of the screen to move between slides.

## What goes into the story

Each source is counted first and gets slides only above a small threshold; a missing app or missing access
rights skips it. The biggest work source opens the story.

| Source | Model | Slides |
|---|---|---|
| Timesheets | `account.analytic.line`, `project.task` | hours, streak, months, weekday, projects, top task, billable share, tasks closed, longest day, words, task switching |
| Sales | `sale.order` | deals, biggest deal, deals per month |
| Pipeline | `crm.lead` | win rate, days to close |
| Messages | `mail.message`, counts and hours only | messages sent, most active hour |
| Meetings | `calendar.event` | meetings, hours in meetings |

The persona, the soundtrack (tempo, mood and key) and the share card are computed from every source found.

## Privacy

- Read-only: `search_count`, `search_read` and grouping calls, as the logged-in user, on the open database.
- No analytics and no network requests outside that database.
- Message text is never read.
- **Hide names** blurs project and client names before a screenshot.
- The downloadable card holds counts and the persona, no project, client or customer names.

Full policy: [PRIVACY.md](PRIVACY.md).

## Develop

```
src/stats.js     year math, pure and unit tested
src/data.js      Odoo JSON-RPC reads per source
src/slides.js    slide markup per source
src/music.js     Web Audio soundtrack
src/wrapped.js   story player, styles, share card
src/launcher.*   the Wrapped button on odoo.com
background.js    injects the story on click
store/           listing text, screenshots, promo art
```

- `python3 -m http.server 8765`, then open http://127.0.0.1:8765/dev/demo.html to play the story on fake data;
  `?profile=sales` for a salesperson without timesheets, `?profile=empty` for nothing at all.
- `node --test test/stats.test.mjs` runs the unit tests.
- `./build.sh` writes the Chrome and Firefox packages to `dist/`.
- `dev/store-shots.js` re-captures the store screenshots from the demo.

Tested on Odoo 17.0, 18.0, 19.0 and 20.0.

## License

Copyright © 2026 Abdaishere. All rights reserved, see [LICENSE](LICENSE).

Wrapped for Odoo is an independent project, not made or endorsed by Odoo S.A. "Odoo" is a trademark of Odoo S.A.
