# UniFind

**Lost it? Found it? Need it? Got a spare?**
UniFind is a campus board where students can post lost and found items, ask to borrow things, offer spares, and share study material, all in one searchable place.

Built as a Web Development mini-project using **HTML5, CSS3 and vanilla JavaScript** (no frameworks, no build step).

## Features

| Area | What it does |
| --- | --- |
| Hero | The four headline lines pop in one by one, followed by a search box and quick search chips |
| Campus feed | A Twitter-style feed of the newest notes. An older note slides in at the top every few seconds and the 🔔 counts new arrivals. Notes you post show up here too |
| Browse by type | Coloured cards (Lost, Found, Borrow, Offer, Study) with live counts. Click one to filter the board |
| Board | Note cards with photo or emoji, type tag, place and date |
| Search and filters | Live search, type tabs with counts, category, newest/oldest sort, show resolved, saved only |
| Post a note | Validated form, university-email check, optional photo (shrunk in the browser) |
| Note details | Photo, place, date, and one-click Email / Call / WhatsApp with a pre-filled message |
| Save | Star notes and view them under "Saved" |
| Owner controls | Mark as resolved / reopen, or delete, on notes posted from your own browser |
| Report | "Report this note" opens a pre-filled email to the admin |
| Animations | Pop-in hero, sliding button fill on hover, sections that slide in as you scroll, scrolling ribbon |
| Responsive | Works from 360px phones to wide desktops, with a mobile menu |
| Accessible | Skip link, labelled fields, visible keyboard focus, and animations switch off for people who ask their device for reduced motion |

## Design

- **Background:** notebook graph paper (CSS gradients) with a red margin line on wide screens.
- **Colours:** one bright colour per type: Lost (coral), Found (sky blue), Borrow (yellow), Offer (mint), Study (violet). Ink navy `#1b1b3a` for text and borders.
- **Font:** Outfit (Google Fonts).
- **Buttons:** a colour slides across from the left on hover (a `::before` layer moved with `transform: translateX`).

## Run it

No install needed. Download or clone the repo and open `index.html` in a browser.

```bash
git clone https://github.com/<your-username>/unifind.git
cd unifind
# then double-click index.html, or use any static server, e.g.
python3 -m http.server 8000
```

## Publish it free with GitHub Pages

1. Push this folder to a GitHub repository.
2. Go to **Settings, then Pages**.
3. Under *Build and deployment*, choose **Deploy from a branch**, pick `main` and `/ (root)`, and save.
4. After a minute your site is live at `https://<your-username>.github.io/<repo-name>/`.

## Project structure

```
unifind/
├── index.html          Page structure (header, hero, feed, board, how it works, help, pop-ups)
├── css/
│   └── style.css       All styling, animations and responsive rules (numbered sections)
├── js/
│   ├── config.js       Settings you can edit (email domain, admin contact)
│   ├── data.js         Sample notes shown on first visit
│   └── app.js          Filtering, drawing the board, live feed, form, storage, pop-ups
├── assets/
│   └── favicon.svg
└── README.md
```

## Settings to change before presenting

Open `js/config.js`:

- `allowedEmailDomain`: only emails ending in this domain can post. Use `""` to allow any email.
- `adminEmail`, `adminName`, `office`, `supportHours`: shown in the Help section and used by "Report this note".

## How the code works (for the viva)

- **State and drawing:** one `state` object holds the current filters. `render()` filters and sorts the notes, then redraws the board and the counts. Every control just updates `state` and calls `render()`.
- **Live feed:** `startFeed()` shows the 4 newest open notes. `setInterval` calls `nextFeedItem()` every 6 seconds, which moves an older note to the top with `pushToFeed()`. The CSS `slide-down` animation makes it drop in.
- **Hero pop-in:** each headline line has `animation: pop` with a different `animation-delay` (set with the `--i` variable in the HTML).
- **Slide in on scroll:** elements with the class `reveal` start hidden. An `IntersectionObserver` in `app.js` adds the class `in` when they scroll into view, and the CSS animation plays.
- **Storage:** notes, saved ids and a random owner id live in `localStorage`. The owner id is how the site knows which notes were posted from this browser.
- **Safety:** all user text goes through `esc()` before it is placed in the page, so typed HTML or scripts show as plain text. Photo sources are checked to be real image data URLs.
- **Photos:** the picked image is drawn onto a `<canvas>` at a maximum of 720px and saved as a compressed JPEG so `localStorage` doesn't fill up.
- **Pop-ups:** built on the native `<dialog>` element, which gives focus trapping and Escape-to-close for free.

## Known limits (honest scope)

- It is a front-end demo. Notes and photos are saved **only in the visitor's own browser**, so other students can't see them.
- The "live" feed replays the notes already on the board. It is not real-time data from other users.
- The email check only validates the address ending, not mailbox ownership.
- The "owner" id is not real authentication.

## Future work

- A shared backend and database (for example Firebase, Supabase or Node + MongoDB) so everyone sees the same board and the feed becomes truly live
- Real email verification with a one-time code
- Admin moderation page for reports
- Notifications when a note matches something you lost

## Team

| Name | Enrollment no. | Role |
| --- | --- | --- |
| _Member 1 (Team Leader)_ | | |
| _Member 2_ | | |
| _Member 3_ | | |
| _Member 4_ | | |

Section: _add here_

## License

Created for coursework. Add a license (for example MIT) if you want others to reuse it.
