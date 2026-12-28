# Tronics

A Node.js web application built with Express and EJS (Embedded JavaScript) templates that stores and serves conference-style "sessions" from MongoDB, alongside the Tronics company pages (our story, robotics, media).

## 🚀 Quick Start

```bash
cd WebApps/Node.js/Tronics

cp .env.sample .env    # edit MONGODB_URI — see ⚙️ Build & Configuration
make install
make start             # http://localhost:4000
```

For full prerequisites and env var details, see **📋 Prerequisites & Dependencies** and **⚙️ Build & Configuration** below.

### Usage

```bash
make start PORT=5000       # nodemon on port 5000
make start WATCH=false     # plain node, no auto-reload
make debug                 # DEBUG=* logging
make test                  # run the tests
```

### Output

The app serves pages on `http://localhost:4000` (or the `PORT` you set) and logs requests with `morgan`. A normal start prints:

```
Tronics is running at http://localhost:4000
2026-11-23T00:11:07.920Z Tronics Listening on port 4000 ...
```

| Route              | Description                                |
| ------------------ | ------------------------------------------ |
| `/`, `/index.html` | Dashboard page (`index.ejs`)               |
| `/sessions`        | List all sessions from MongoDB             |
| `/sessions/:id`    | Show a single session by its MongoDB `_id` |
| `/admin`           | Seed the sessions into MongoDB if the collection is empty (safe to call again) |
| `/our-story.html`, `/robotics.html`, `/media.html` | Company pages (`our-story.ejs`, `robotics.ejs`, `media.ejs`) |
| `/auth/signUp`     | Sign-up page (also holds the log-in form); `POST` creates the account and logs you in |
| `/auth/login`      | `GET` shows the Log In tab; `POST` checks the email and password and logs you in |
| `/auth/logout`     | Log out and go to the home page            |
| `/auth/forgot-password` | `GET` shows the "Forgot Password?" page; `POST` emails a reset link if the address has an account (the answer is the same either way) |
| `/auth/reset-password/:token` | The link from the email: `GET` shows the "choose a new password" form, `POST` saves it and goes to the Log In tab |

## ✨ Features

- **Server-rendered pages** — Express 4 with EJS templates
- **Sign up, log in and log out** — accounts are stored in the `users` collection with the password hashed (scrypt); a signed, HttpOnly cookie keeps you logged in for 7 days, and the header shows "Sign out" while you are
- **Forgot password** — "Forgot Password?" sends a one-hour, single-use reset link (only a hash of the token is stored). **No mail server is configured, so the email is printed to the server console** instead of being sent — see Known issues
- **MongoDB sessions** — list and detail views read from the `sessions` collection
- **Automatic first-start seeding** — on start, the sessions in `src/data/sessions.json` are inserted into the `Tronics` database if its `sessions` collection is empty; later starts leave the data alone
- **Seed endpoint** — `/admin` runs the same seeding on demand (it never inserts duplicates)
- **One header and footer** — every page, including our story, robotics and media, is an EJS view that shares the fragments in `src/views/fragments/`
- **Works offline** — the site loads nothing from the internet: Bootstrap, jQuery, Font Awesome and the Open Sans font are all served from `public/`, so every page works without internet access (only MongoDB, which is local, is needed)
- **Env-based configuration** — MongoDB settings come from `.env`, nothing is hard-coded
- **One Makefile** — `install`, `start`, `debug`, `test`, `clean`, `reinstall`

## 📋 Prerequisites & Dependencies

- Node.js `v18.x` or higher (the tests use the built-in `node --test` runner) and npm
- GNU Make
- MongoDB — needed for the `/sessions` and `/admin` routes (for example the `zerocloud-mongo` container)

| Source         | Purpose                                                     |
| -------------- | ----------------------------------------------------------- |
| `package.json` | Runtime and dev packages — installed with `make install`    |
| MongoDB        | Database for sessions — see [docs/MongoDB-Connection.md](docs/MongoDB-Connection.md) |

| Area        | Library                             |
| ----------- | ----------------------------------- |
| Server      | Express 4                           |
| Templating  | EJS                                 |
| Database    | MongoDB (official `mongodb` driver) |
| Config      | `dotenv`                            |
| Logging     | `morgan` (HTTP), `debug` + `chalk`  |
| Dev tooling | `nodemon`                           |
| Front end   | Bootstrap 3.3.5, jQuery 1.12.4, Font Awesome 4.7, Open Sans (all self-hosted in `public/`) |

## ⚙️ Build & Configuration

### Build

```bash
cd WebApps/Node.js/Tronics
cp .env.sample .env
make install
```

Dependencies are installed into `node_modules/`. There is no build step beyond that.

### Environment variables

Settings are read from a `.env` file (git-ignored) by `src/config.js`. Variables already set in the process environment take precedence over the file.

| Variable          | Required | Description               | Default / example                                                  |
| ----------------- | -------- | ------------------------- | ------------------------------------------------------------------ |
| `MONGODB_URI`     | Yes      | MongoDB connection string | `mongodb://zerocloud:zerocloud@localhost:27017/?authSource=admin`  |
| `MONGODB_DB_NAME` | No       | MongoDB database name     | `Tronics`                                                           |
| `PUBLIC_URL`      | No       | The site's address used in the links in emails, without a trailing slash. Set it in production (otherwise the address of the request is used) | `https://tronics.example` |
| `SESSION_SECRET`  | Recommended | Secret that signs the login cookie. Generate one with `openssl rand -hex 32`. If empty, a random secret is used on every start, so everyone is logged out after a restart | random per start |

When the app runs in a container, use the host `zerocloud-mongo` instead of `localhost`:
`mongodb://zerocloud:zerocloud@zerocloud-mongo:27017/?authSource=admin`.

### Settings

Make variables for `make start` and `make debug`:

| Setting        | What it does                                                          | Default           |
| -------------- | --------------------------------------------------------------------- | ----------------- |
| `PORT`         | Listening port                                                        | `4000`            |
| `WATCH`        | `true` = nodemon (auto-reload), `false` = plain node                  | `true`            |
| `DEBUG_FILTER` | Value of `DEBUG` for the `debug` module (`make debug` sets it to `*`) | `Tronics,Tronics:*` |

### Make commands

| Command          | Description                                    |
| ---------------- | ---------------------------------------------- |
| `make install`   | Install npm dependencies                       |
| `make start`     | Run the app (nodemon by default)               |
| `make debug`     | Same as `start`, with `DEBUG=*` logging        |
| `make test`      | Run `npm test` (Node's built-in test runner)   |
| `make clean`     | Remove `node_modules`                          |
| `make reinstall` | Clean, then install                            |

### Security

- `.env` is git-ignored — never commit it. Commit only `.env.sample` with placeholder values.
- Passwords are never stored: only a salted scrypt hash is saved in the `users` collection.
- The login cookie is `HttpOnly` and `SameSite=Lax` (and `Secure` when `NODE_ENV=production`), and it is signed with `SESSION_SECRET`, so it cannot be edited. Keep that secret private and set it in production.
- The MongoDB password was previously hard-coded and is still in the git history. Rotate it.

## 📁 Project Layout

```
Tronics/
├── app.js                      # Entry point: Express setup, routes, listener
├── package.json                # Dependencies and npm scripts
├── Makefile                    # install, start, debug, test, clean, reinstall
├── .env.sample                 # Template for .env (MongoDB settings)
├── docs/                       # MongoDB connection notes, design pages
│   ├── MongoDB-Connection.md
│   └── tronics-web-pages.zip
├── public/                     # Static assets (css, js, images, fonts), nothing is loaded from a CDN
├── src/
│   ├── config.js               # Loads .env and exports MongoDB settings
│   ├── navigation.js           # Header and footer menu links, shared by every page
│   ├── seed.js                 # Seeds MongoDB from data/sessions.json on first start
│   ├── db.js                   # Shared MongoDB connection (used by the auth routes)
│   ├── users.js                # Sign-up validation, password hashing, password reset, the users collection
│   ├── mailer.js               # Sends emails (prints them to the console until a mail server is set up)
│   ├── session.js              # Signed login cookie and the middleware that reads it
│   ├── data/
│   │   └── sessions.json       # Seed data: the conference sessions
│   ├── routers/
│   │   ├── sessionRouter.js    # /sessions and /sessions/:id (reads from MongoDB)
│   │   ├── adminRouter.js      # /admin (runs the seeding on demand)
│   │   ├── authRouter.js       # /auth/signUp, /auth/login, /auth/logout, /auth/forgot-password, /auth/reset-password
│   │   └── pageRouter.js       # /our-story.html, /robotics.html, /media.html, /support, /careers, /privacy-policy, /media-inquiries, /help
│   └── views/                  # EJS templates (index, sessions, session, signup, forgot, reset, page, our-story, robotics, media)
│       └── fragments/          # Shared pieces: head, header, nav-items, footer
├── test/
│   ├── config.test.js          # Tests for src/config.js
│   ├── seed.test.js            # Tests for src/seed.js (fake database, no MongoDB needed)
│   ├── users.test.js           # Tests for src/users.js, including password reset (fake database)
│   ├── mailer.test.js          # Tests for src/mailer.js
│   └── session.test.js         # Tests for src/session.js
└── README.md                   ← you are here
```

## 🏗️ Architecture

```mermaid
flowchart LR
  Browser["Browser"] --> App["app.js (Express)"]
  App --> Static["public/ (css, js, images, fonts)"]
  App --> Routers["src/routers"]
  Routers --> Views["src/views (EJS)"]
  Routers --> DB[("MongoDB: sessions")]
  Config[".env → src/config.js"] --> Routers
```

### Components

| ID | Component       | File                           |
| -- | --------------- | ------------------------------ |
| C1 | App entry point | `app.js`                       |
| C2 | Configuration   | `src/config.js`                |
| C3 | Sessions routes | `src/routers/sessionRouter.js` |
| C4 | Seed route      | `src/routers/adminRouter.js`   |
| C9 | DB seeding      | `src/seed.js`                  |
| C5 | Auth routes     | `src/routers/authRouter.js`    |
| C10 | Users, passwords and password reset | `src/users.js` |
| C13 | Email sending  | `src/mailer.js`                |
| C11 | Login cookie   | `src/session.js`               |
| C12 | MongoDB connection | `src/db.js`                |
| C6 | Page templates  | `src/views/*.ejs`              |
| C7 | Shared fragments | `src/views/fragments/*.ejs`   |
| C8 | Menu links      | `src/navigation.js`            |

### Data flow

Browser → `app.js` → router → MongoDB (`sessions` collection) → EJS template → rendered HTML.

## 🧪 Testing

```bash
make test       # or: npm test
```

The tests live in `test/` and run with Node's built-in test runner (`node --test`). They cover `src/config.js`, the seeding in `src/seed.js`, the sign-up validation, password handling and password reset in `src/users.js`, the emails in `src/mailer.js`, and the login cookie in `src/session.js`. The database tests use a fake database, so MongoDB is not needed.

## 🛠️ Troubleshooting

| Issue                                         | Fix                                                                                          |
| --------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Port already in use                           | Run `make start PORT=<other port>` or stop the process using the port                        |
| `/sessions` fails to connect                  | Check `MONGODB_URI` in `.env` and that MongoDB is running (use `zerocloud-mongo` in a container) |
| "Could not seed MongoDB" at start             | MongoDB is unreachable or `MONGODB_URI` is wrong. The app still starts; fix `.env` and restart |

### Known issues

- Seeding only runs when the `sessions` collection is empty. To reload the data, drop the collection (or the `Tronics` database) and restart the app.
- **Emails are not really sent.** No mail server is configured, so the password reset email is printed to the server console (look for the `EMAIL (not sent ...)` block where you ran `make start`); copy the link from there. To send real email, give `setTransport()` in `src/mailer.js` a function that delivers it (for example through an SMTP library), and set `PUBLIC_URL` so the link in the email has the right address. Until then, anyone who can read the server console can read the reset links.
- Changing a password with a reset link does not log out other devices: a login cookie stays valid for its 7 days.
- Log-in is intentionally simple. There is no limit on wrong-password attempts or on reset requests, no CSRF token on the forms (the cookie's `SameSite=Lax` covers the main risk), and no email verification at sign-up.
- Logging out is a plain link (`GET /auth/logout`), and a login lasts 7 days; there is no server-side way to end it earlier.
- The self-hosted fonts are trimmed for modern browsers: Font Awesome ships WOFF2, WOFF and TTF only (no EOT or SVG, which only very old browsers need), and Open Sans ships the regular (400) weight in the Latin range only, the same as the Google Fonts link it replaced. Bold and italic text is the browser's own styling of that font. The Font Awesome fonts are under the SIL Open Font License and Open Sans is too; the Font Awesome CSS is MIT licensed.

## 📚 References

### In this repository

| README / Link                                         | Description                          |
| ----------------------------------------------------- | ------------------------------------ |
| [WebApps](../../README.md)                            | Parent index of the web applications |
| [BankPortal](../BankPortal/README.md)                 | Sibling Node.js web application      |
| [MongoDB-Connection.md](docs/MongoDB-Connection.md)   | MongoDB connection notes             |

### External Documentation

| Link                                                         | Description                      |
| ------------------------------------------------------------ | -------------------------------- |
| [Express](https://expressjs.com/)                            | Web framework                    |
| [EJS](https://ejs.co/)                                       | Templating engine                |
| [MongoDB Node.js driver](https://www.mongodb.com/docs/drivers/node/current/) | Database driver |
| [nodemon](https://nodemon.io/)                               | Auto-reload during development   |

## 📄 License

Distributed under the ISC license (see `license` in `package.json`).

## 👤 Author

- **Rohtash Lakra** — [@rslakra](https://github.com/rslakra)
