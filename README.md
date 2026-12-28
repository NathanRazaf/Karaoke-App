# KaraoKit

The karaoke queue on everyone's phone. One person creates a session, the others join with a 6-digit code, a link or a
QR code and add YouTube videos. The host presses Play and everyone sees who is singing.

React and Vite. The server is in [Karaoke-App-Backend-V2](https://github.com/NathanRazaf/Karaoke-App-Backend-V2).

## Run locally

Needs Node 24 or later. Start the backend first (`flask run`, see its README), then:

    npm install
    npm run dev

Open http://localhost:5173. The site passes `/api` on to `http://127.0.0.1:5000`; set `BACKEND` to use another address.

### On a phone

The phone must be on the same Wi-Fi as this computer.

    npm run dev -- --host

Open the "Network" address it prints, such as `http://192.168.1.20:5173`. If the phone can't connect, let Node.js
through the Windows firewall on private networks. On such an address browsers don't let a page read the clipboard, so
"Paste a YouTube link" only puts the cursor in the field.

## Tests

    npm run lint
    npm test          # texts in both languages, places in the queue
    npm run e2e       # every screen, in Chromium and in WebKit as an iPhone

The browser tests need MongoDB on this computer and the backend in the folder next to this one, with its `.venv`. They
use their own database and a pretend YouTube. The first time: `npx playwright install chromium webkit`. For one test:
`npx playwright test host -g "Undo" --project iphone`.

## Where things are

| File | What it does |
| --- | --- |
| `src/texts.js` | Every text, in English and French. Pages never have their own words: a test checks it |
| `src/styles.css` | Colours, light and dark, and all styles |
| `src/useSession.js` | Keeps the queue of a session up to date, also through a lost connection |
| `src/server.js` | Every request to the server, and when it is safe to repeat one |
| `src/device.js` | What the browser remembers |
| `src/pages/`, `src/components/` | The screens and their parts |

If the server starts to store something else, or for longer, change the Privacy page (at the end of `src/texts.js`) too.

## Host on Netlify

`netlify.toml` has the settings. Add the environment variable `VITE_API_BASE_URL` with the server's address, such as
`https://YOUR-APP.onrender.com/api`, and add the site's address to `ALLOWED_ORIGINS` on the server. The picture shown
when a link is shared uses Netlify's own `URL` variable.

Put the new server online before the new site: the old site works with the new server, not the other way around.
