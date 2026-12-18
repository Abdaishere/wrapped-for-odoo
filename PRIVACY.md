# Privacy Policy — Wrapped for Odoo

Last updated: 18 December 2026

## Short version

The extension collects nothing and sends nothing anywhere. Its author receives no data of any kind.
Everything it reads stays in the browser tab where you opened it.

## What it reads

When you open it, the extension reads your own records from the Odoo database open in that tab, using the session you are
already logged in with:

- your timesheets of the year, and the total hours of the year before
- tasks assigned to you that reached a Done stage during the year
- sales orders and opportunities where you are the salesperson
- the number of messages you posted and the hour they were posted, never their content
- the start time and length of meetings you were invited to

These requests go only to that same Odoo database, are read-only, and are subject to the access rights Odoo already applies
to your account. The extension never creates, changes or deletes anything in Odoo.

## What it keeps

Nothing leaves the tab. The figures are computed in memory and discarded when you close the tab.
The extension stores two settings in the browser's local storage for that website: whether sound is muted, and whether names
are hidden.

## Sharing

The downloadable summary card is a picture generated in your browser. It contains your name, your yearly counts and your
persona; it contains no project, client or customer names. It is saved to your computer only when you click
**Download card**, and shared only if you choose to share it.

## Permissions

- `activeTab` and `scripting`: run the story in the tab where you click the toolbar icon.
- `https://www.odoo.com/*`: show the **Wrapped** button in Odoo's top bar on odoo.com.

## Contact

Questions: open an issue on the project's repository.
