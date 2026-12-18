# Store listing — Wrapped for Odoo 1.2.0

Copy-paste source for the Chrome Web Store and Firefox Add-ons (AMO) forms.
Files: `store/screenshots/*.png` (1280×800),
`icons/`, `store/promo-*.png`, `PRIVACY.md`, packages from `./build.sh` in `dist/`.

## Shared text

**Name:** Wrapped for Odoo

**Short description** (Chrome summary, max 132; it is the manifest `description`):
Your year in Odoo as a story: hours, deals, chats and meetings, with a soundtrack made from your own data.

**AMO summary** (max 250):
Your year in Odoo as a story: hours, deals, chats and meetings, with a soundtrack made from your own data. Read-only, and nothing leaves your browser.

**Description:**

```
Your year in Odoo, told as a story.

Wrapped for Odoo turns what you did in Odoo this year into a Wrapped-style story, with a soundtrack generated from your own numbers. Open your Odoo, click Wrapped, press play.

WHAT YOU GET
• Hours logged, your longest streak, your busiest month and your favorite weekday
• Your top projects and your most-played task
• Deals closed and your win rate, if you sell
• The hour you are most active, and how many meetings you sat through
• A personality out of 14, from The Juggler to The Night Owl
• A soundtrack made live from your year: its tempo, mood and key come from your data
• A summary card to download and share

MADE FOR EVERYONE
The story is built from whatever you did this year: timesheets, sales, pipeline, messages and meetings. Consultants, developers, salespeople and managers each get their own story.

PRIVATE BY DESIGN
• Runs in your browser tab with the Odoo session you already have. No API key, no password.
• Read-only: it never changes anything in Odoo.
• Nothing is sent anywhere. No analytics, no servers.
• Hide client names in one tap before you take a screenshot.
• The share card holds counts only, no project or client names.

HOW TO START
• On odoo.com: click Wrapped in Odoo's top bar.
• On any other Odoo 17+ database: click the extension icon, or press Alt+Shift+W.

Wrapped for Odoo is an independent project. It is not made or endorsed by Odoo S.A.
```

The last line goes if Odoo publishes it under its own account.

**Screenshot captions** (AMO shows them; Chrome uses the first five files):

| File | Caption |
|---|---|
| 1-start.png | Your year in Odoo, in one click |
| 2-hours.png | Every hour, counted |
| 3-sales.png | Not on timesheets? Deals count too |
| 4-hide-names.png | Hide client names in one tap |
| 5-sound.png | A soundtrack made from your data |
| 6-card.png | A card to share, numbers only |

For Chrome use 1, 2, 3, 5, 6.

## Chrome Web Store (developer dashboard)

**Store listing tab**
- Category: Productivity › Tools
- Language: English
- Store icon: `icons/icon-128.png`
- Screenshots: 1-start, 2-hours, 3-sales, 5-sound, 6-card
- Small promo tile (440×280): `store/promo-440x280.png`
- Marquee promo tile (1400×560, optional): `store/promo-1400x560.png`
- Homepage URL: https://addons.mozilla.org/en-US/firefox/addon/wrapped-for-odoo/

**Privacy tab**
- Single purpose: Shows the signed-in user a year-in-review story of their own activity in Odoo.
- `activeTab`: When the user clicks the toolbar icon, the extension needs temporary access to that tab to show the story for the Odoo database open in it.
- `scripting`: Injects the story into the active Odoo tab, in the page's context, so it can read the user's own records with the session already open in that tab.
- Host permission `https://www.odoo.com/*`: Adds a Wrapped button to Odoo's top bar on odoo.com and opens the story when the user clicks it.
- Remote code: No. All code ships in the package.
- Data usage: tick no category. Data is processed in the tab and never transmitted. Tick the three certifications.
- Privacy policy URL: https://addons.mozilla.org/en-US/firefox/addon/wrapped-for-odoo/privacy/ (live once Mozilla publishes the add-on)

**Distribution tab**
- Visibility: Unlisted (installable by link only)
- Regions: all

## Firefox Add-ons (AMO developer hub)

- Distribution: on this site, listed or unlisted (unlisted = signed file you host and link)
- Categories: Other; Games & Entertainment
- Tags: odoo, wrapped, year in review, timesheets, productivity
- Support site: the repository
- License: decide (MIT if the repository is public, All Rights Reserved otherwise)
- Privacy policy: paste `PRIVACY.md`
- Source code upload: not needed (no minified, bundled or generated code)

## Notes to reviewers (both stores)

```
How to test: the extension needs an Odoo 17+ database with a logged-in user.
1. Open any Odoo database, e.g. a demo build on https://runbot.odoo.com (log in as admin / admin) or a free trial from https://www.odoo.com/trial.
2. Click the extension's toolbar icon (or Alt+Shift+W). A story opens over the page: press "Press play".
On https://www.odoo.com the extension also adds a "Wrapped" button to Odoo's top bar.

Notes:
- All calls are read-only JSON-RPC to the same origin (search_count, search_read, fields_get, formatted_read_group), with the user's own session. Nothing is sent elsewhere.
- Scripts are injected in the MAIN world on click because they must call the page's own Odoo endpoints with its session.
- innerHTML is only fed constants, numbers and values passed through esc() in src/slides.js, which encodes & < > " '.
- The music is synthesized with the Web Audio API; there are no audio files.
- No build step: the package is the source.
```

## Images

| File | Use |
|---|---|
| `icons/icon-{16,32,48,128}.png` | manifest and toolbar; 128 is the store icon on both stores |
| `store/promo-440x280.png` | Chrome small promo tile |
| `store/promo-1400x560.png` | Chrome marquee promo tile |
| `store/art/` | Gemini originals and the 2032 px icon master |

Style for any new artwork: screen-printed indie poster or vinyl sticker, flat colors only (lime `#C9F53B`,
pink `#FF5FA2`, plum `#2A1226`, violet `#7C5CFF`, yellow `#FFD23F`), thick plum outlines, slightly tilted hand-drawn
shapes, risograph grain, no gradients, no gloss, no 3D.
