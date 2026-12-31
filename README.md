# TicketDesk — Full-Stack Support Ticket Manager

I built **TicketDesk** as a clean, full-stack support ticket management system. It started out as a lightweight Vanilla JavaScript app backed by browser `localStorage`, and I evolved it into a multi-user web application with proper server-side authentication, MongoDB persistence, session management, and per-user data isolation—while keeping the frontend fast, simple, and free of heavy UI frameworks.

Every user gets their own account and private workspace of support tickets stored in MongoDB, secured with Passport.js Local Strategy, bcrypt password hashing, and MongoDB-backed HTTP-only sessions.

---

## Screenshots

### Dashboard

![TicketDesk Dashboard](./screenshots/fs3.png)

### Registration

![TicketDesk Registration](./screenshots/fs1.png)

### Login

![TicketDesk Login](./screenshots/fs2.png)

## Features

### Authentication & Session Management

- **User registration** with full name, email, password, and confirm-password validation on both the client and server.
- **Duplicate email protection** enforced by both a pre-insert lookup and a unique MongoDB index (`409 Conflict`).
- **Secure login** powered by **Passport.js Local Strategy** and **bcryptjs** (12 salt rounds).
- **Session fixation protection** — I regenerate the session ID immediately upon successful login before persisting the authenticated session to MongoDB.
- **Persistent MongoDB sessions** using `express-session` and `connect-mongo` with automatic TTL cleanup.
- **HTTP-only session cookies** (`ticketdesk.sid`) with environment-aware `Secure` and `SameSite` settings.
- **Protected dashboard & APIs** — unauthenticated visitors are redirected to `login.html`, and protected API routes return `401 Unauthorized`.
- **Clean logout** that removes Passport login state, destroys the MongoDB session document, and clears the browser cookie.
- **Zero `localStorage` usage** — neither authentication data nor tickets are stored in browser storage.

### Ticket Management

- **Full CRUD backed by MongoDB** — create, view, edit, update status, and delete tickets persisted in the `tickets` collection.
- **Strict per-user ownership** — every ticket is linked to its owner via `userId` (`ObjectId` reference to `User`). All queries are scoped strictly to the authenticated user's session ID.
- **Inline status updates** (`Open`, `In Progress`, `Resolved`) directly inside the table with rollback if an API request fails.
- **Priority filtering** (`Low`, `Medium`, `High`, `All`).
- **Priority sorting** (prioritize `Low`, `Medium`, or `High` tickets first).
- **Live dashboard stats** (`Total`, `Open`, `In-Progress`, `Resolved`).
- **Time metrics** — dynamic estimate of total resolution time and a count of tickets created within a configurable minute window.
- **Compact ID display** — shows the last 8 characters of each ticket's MongoDB `_id` in the table, with the full ObjectId available on hover.
- **Inline feedback banners & empty states** with loading/disabled button states to prevent duplicate submissions.

### UI & Design

- Built with **Tailwind CSS v4** compiled into `dist/output.css`.
- Consistent visual identity across the dashboard (`index.html`), login page (`login.html`), and signup page (`signup.html`).
- Fully responsive layout across desktop, laptop, tablet, and mobile screens.

---

## Tech Stack

| Layer                | Technology                                       |
| -------------------- | ------------------------------------------------ |
| **Runtime & Server** | Node.js, Express 5                               |
| **Database & ODM**   | MongoDB (Atlas or local), Mongoose 9             |
| **Authentication**   | Passport.js, `passport-local`, `bcryptjs`        |
| **Sessions**         | `express-session`, `connect-mongo`               |
| **Frontend**         | HTML5, Vanilla JavaScript (ES6+), Fetch API      |
| **Styling**          | Tailwind CSS v4 (`@tailwindcss/cli`)             |
| **Config**           | `dotenv`, `cors` (optional cross-origin support) |

---

## How I Structured the Project

I separated configuration, models, middleware, controllers, and routes so each part has a single responsibility and stays easy to maintain:

```text
Ticket_manager/
├── api/
│   └── index.js                # Vercel serverless entry point exporting the Express app
├── backend/
│   ├── config/
│   │   ├── db.js               # Serverless-cached Mongoose connection & status helper
│   │   ├── passport.js         # LocalStrategy + serialize/deserialize config
│   │   └── session.js          # express-session + connect-mongo cookie config
│   ├── controllers/
│   │   ├── authController.js   # register, login, getMe, logout handlers
│   │   ├── ticketController.js # CRUD handlers strictly scoped by req.user._id
│   │   └── healthController.js # server & MongoDB health check (cold-start safe)
│   ├── middleware/
│   │   └── auth.js             # isAuthenticated route guard (401 JSON)
│   ├── models/
│   │   ├── User.js             # users collection schema (hot-reload/serverless safe)
│   │   └── Ticket.js           # tickets collection schema (ref: User via userId)
│   ├── routes/
│   │   ├── authRoutes.js       # /api/auth/*
│   │   ├── ticketRoutes.js     # /api/tickets/* (all protected)
│   │   └── healthRoutes.js     # /api/health
│   └── server.js               # Express entry point, CORS, DB middleware & local static serving
├── frontend/
│   ├── src/
│   │   └── input.css           # Tailwind v4 source
│   ├── dist/
│   │   └── output.css          # Compiled Tailwind stylesheet
│   ├── config.js               # Centralized browser API base URL configuration
│   ├── index.html              # Protected TicketDesk dashboard
│   ├── login.html              # Login page
│   ├── signup.html             # Registration page
│   ├── auth.js                 # Fetch API auth integration & dashboard guard
│   ├── script.js               # Ticket CRUD, filter, sort, stats & metrics UI
│   ├── style.css               # Legacy stylesheet
│   └── vercel.json             # Static hosting config & security headers for frontend project
├── vercel.json                 # Backend Vercel routing config (rewrites all paths to /api/index)
├── .env.example                # Environment variable template (no secrets)
├── .gitignore                  # Excludes .env, node_modules, logs
├── README.md
└── package.json
```

---

## Database Design

I use three MongoDB collections:

1. **`users`**
   - `name` (String, required, 2–80 chars)
   - `email` (String, required, unique, normalized lowercase)
   - `password` (String, bcrypt hash, `select: false` so it is never returned by default)
   - `createdAt`, `updatedAt` (Mongoose timestamps)

2. **`tickets`**
   - `userId` (`ObjectId`, `ref: "User"`, required, indexed) — links each ticket to its owner
   - `title` (String, required, 2–120 chars)
   - `description` (String, required, 4–2000 chars)
   - `category` (`"Technical_Issue"` | `"Billing"` | `"Account"` | `"General_Inquiry"`)
   - `priority` (`"Low"` | `"Medium"` | `"High"`)
   - `status` (`"Open"` | `"In Progress"` | `"Resolved"`, defaults to `"Open"`)
   - `createdAt`, `updatedAt` (Mongoose timestamps)
   - Compound index on `{ userId: 1, createdAt: -1 }` for fast per-user listing sorted newest first.

3. **`sessions`**
   - Managed automatically by `connect-mongo` with a 24-hour TTL index for expired session cleanup.

---

## How Authentication & Request Flow Work

1. **Registration (`POST /api/auth/register`)**: Validates input, checks for an existing account, hashes the password with `bcryptjs`, stores the user in `users`, and returns a safe user object (never the hash).
2. **Login (`POST /api/auth/login`)**: Validates input, runs Passport Local Strategy to verify the email and bcrypt hash, calls `req.session.regenerate()` to prevent session fixation, establishes the Passport session via `req.login()`, saves it to MongoDB, and sets the HTTP-only `ticketdesk.sid` cookie.
3. **Dashboard Boot**: `auth.js` calls `GET /api/auth/me` with `credentials: "include"` while an overlay hides the dashboard. If `401`, it redirects immediately to `login.html`. If `200`, it displays the user's name/initial, stores the safe user object on `window.ticketDeskUser`, and fires a `ticketdesk:authenticated` event so `script.js` fetches `GET /api/tickets` only after authentication succeeds (no race condition and no duplicate `/me` call).
4. **Ticket Operations**: Every request to `/api/tickets` includes the session cookie. The server derives ownership solely from `req.user._id` and filters all queries by `{ _id, userId: req.user._id }`. Any `userId` or initial `status` sent from the client on creation is ignored.
5. **Logout (`POST /api/auth/logout`)**: Calls `req.logout()`, destroys the session in MongoDB, clears `ticketdesk.sid`, and redirects back to `login.html`.

---

## API Reference

### Health Check

| Method | Endpoint      | Auth   | Description                                                               |
| ------ | ------------- | ------ | ------------------------------------------------------------------------- |
| `GET`  | `/api/health` | Public | Returns server uptime and live MongoDB connection status (`200` / `503`). |

### Authentication

| Method | Endpoint             | Auth     | Description                                                                             |
| ------ | -------------------- | -------- | --------------------------------------------------------------------------------------- |
| `POST` | `/api/auth/register` | Public   | Creates a new user account (`201` / `400` / `409`).                                     |
| `POST` | `/api/auth/login`    | Public   | Authenticates via Passport Local Strategy and starts a session (`200` / `400` / `401`). |
| `GET`  | `/api/auth/me`       | Required | Returns the currently authenticated user (`200` / `401`).                               |
| `POST` | `/api/auth/logout`   | Public   | Destroys the server-side session and clears the session cookie (`200`).                 |

### Tickets

All ticket endpoints require a valid authenticated session (`401` if unauthenticated) and only operate on tickets owned by the logged-in user (`404` if missing or owned by someone else, `400` for invalid ObjectIds or validation errors).

| Method   | Endpoint           | Description                                                                                              |
| -------- | ------------------ | -------------------------------------------------------------------------------------------------------- |
| `GET`    | `/api/tickets`     | Lists all tickets for the logged-in user, newest first. Supports optional `?priority=Low\|Medium\|High`. |
| `GET`    | `/api/tickets/:id` | Returns a single ticket belonging to the logged-in user.                                                 |
| `POST`   | `/api/tickets`     | Creates a new ticket owned by the logged-in user (status always starts as `"Open"`).                     |
| `PATCH`  | `/api/tickets/:id` | Updates one or more allowed fields (`title`, `description`, `category`, `priority`, `status`).           |
| `DELETE` | `/api/tickets/:id` | Permanently deletes a ticket belonging to the logged-in user.                                            |

#### Example Payloads

**Register** — `POST /api/auth/register`

```json
{
  "name": "Muhammad Faizan",
  "email": "faizan@example.com",
  "password": "StrongPassword123",
  "confirmPassword": "StrongPassword123"
}
```

**Create Ticket** — `POST /api/tickets`

```json
{
  "title": "Cannot reset account password",
  "description": "The reset link returns a 404 page after clicking from email.",
  "category": "Account",
  "priority": "High"
}
```

**Update Status** — `PATCH /api/tickets/<ticketId>`

```json
{
  "status": "In Progress"
}
```

---

## Security Practices I Implemented

- Password hashing with `bcryptjs` (12 salt rounds); plain-text passwords are never stored or logged.
- `password` field excluded by default via `select: false` and explicitly omitted in `toSafeObject()`.
- Server-side input validation with explicit `typeof` checks to guard against malformed payloads and operator injection.
- Generic login failure message (`"Invalid email or password."`) to avoid user enumeration.
- Session ID regeneration on login to prevent session fixation attacks.
- HTTP-only cookies with `SameSite=Lax` in local HTTP development, and `SameSite=None` + `Secure` automatically when deployed on HTTPS/Vercel cross-origin domains.
- `trust proxy` and `session.proxy` enabled on production/Vercel deployments for HTTPS proxy cookie handling.
- Strict credentialed CORS configured via `CLIENT_ORIGIN` (comma-separated, trailing slashes normalized, wildcard `*` ignored in production/Vercel).
- `X-Powered-By` disabled and JSON request body size limited to `16kb`.
- Strict static file allowlist in `backend/server.js` for local dev — backend source files, `package.json`, and `.env` are never served publicly.
- DOM rendering uses `textContent` instead of `innerHTML` for user-supplied ticket content to prevent XSS.
- All secrets and database credentials live in `.env` (gitignored) or Vercel Environment Variables, with only placeholders in `.env.example`.

---

## Environment Variables

Copy `.env.example` to `.env` for local development:

```env
NODE_ENV=development
PORT=3000
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/ticketdesk?retryWrites=true&w=majority
SESSION_SECRET=replace_with_a_strong_random_secret
CLIENT_ORIGIN=http://localhost:5500
COOKIE_SAME_SITE=
```

| Variable           | Where Needed                        | Purpose                                                                                                                                               |
| ------------------ | ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`         | Backend (local & Vercel)            | `development` locally, `production` on Vercel (controls error verbosity and HTTPS cookie flags).                                                      |
| `PORT`             | Backend (local only)                | Port for local `npm start` (defaults to `3000`). Ignored by Vercel serverless runtime.                                                                |
| `MONGODB_URI`      | Backend (local & Vercel)            | MongoDB Atlas or local MongoDB connection string (used by both Mongoose and `connect-mongo`).                                                         |
| `SESSION_SECRET`   | Backend (local & Vercel)            | Strong random secret used to sign session cookies. Generate with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.          |
| `CLIENT_ORIGIN`    | Backend (Vercel & cross-origin dev) | Comma-separated allowed frontend origins, e.g. `https://ticketdesk-frontend.vercel.app` (no trailing slash). Never use `*` with credentialed cookies. |
| `COOKIE_SAME_SITE` | Backend (optional)                  | Optional override (`none`, `lax`, or `strict`). Automatically defaults to `none` on Vercel/HTTPS cross-origin deployments and `lax` on local HTTP.    |

> **Note on frontend API URL:** Because the frontend is pure HTML/CSS/Vanilla JS with no bundler (no Vite/Next.js), browser scripts cannot read Vercel runtime environment variables directly. Instead, I centralized the backend URL in [`frontend/config.js`](frontend/config.js). Locally it automatically routes to `http://localhost:3000` (or same-origin relative paths when served by `npm start`).

---

## Deploying to Vercel (Two Separate Projects, One Repository)

I configured this repository so both the **frontend** and **backend** deploy as separate Vercel projects connected to the **same GitHub repository** — no repo splitting required.

- **Repository-managed config:** `vercel.json`, `api/index.js`, `frontend/vercel.json`, `frontend/config.js`, serverless DB caching, CORS, and cross-origin cookie settings.
- **Dashboard-managed settings:** Root Directory, Framework Preset, Build/Output overrides, and Environment Variables in each Vercel project.

### Step 1: Prepare MongoDB Atlas

1. Create or open your MongoDB Atlas cluster and database user.
2. Under **Network Access**, allow Vercel serverless egress (`0.0.0.0/0` is standard for Vercel dynamic IPs).
3. Copy your connection string and include the database name (`/ticketdesk`), URL-encoding any special characters in the password.

### Step 2: Deploy the Backend Vercel Project

1. In the Vercel dashboard, click **Add New → Project** and import this GitHub repository.
2. Configure these settings:
   - **Root Directory:** `./` (repository root)
   - **Framework Preset:** `Other`
   - **Build Command:** _(leave empty)_
   - **Output Directory:** _(leave empty)_
   - **Install Command:** _(default `npm install`)_
3. Add **Environment Variables** in the Vercel dashboard (Production & Preview as needed):
   - `NODE_ENV` = `production`
   - `MONGODB_URI` = your MongoDB Atlas connection string
   - `SESSION_SECRET` = a strong random secret (64+ hex chars)
   - `CLIENT_ORIGIN` = temporary placeholder for now; you will update this with your frontend Vercel URL in Step 4
4. Deploy. Once complete, copy your backend URL (for example `https://ticketdesk-backend.vercel.app`).
5. Verify the backend is alive by opening `https://<your-backend>.vercel.app/api/health` — you should see `"status": "ok"` and `"database": "connected"`.

### Step 3: Point the Frontend to the Backend URL

1. Open `frontend/config.js` and replace:
   ```js
   const PRODUCTION_API_URL = "https://YOUR-BACKEND-PROJECT.vercel.app";
   ```
   with your actual deployed backend URL (no trailing slash).
2. Commit and push that change to GitHub.

_(Optional: you can also run a one-time `window.__TICKETDESK_API_URL__` override if you ever need per-environment scripting.)_

### Step 4: Deploy the Frontend Vercel Project

1. In the Vercel dashboard, click **Add New → Project** and import the **same** GitHub repository again.
2. Configure these settings:
   - **Root Directory:** `frontend`
   - **Framework Preset:** `Other`
   - **Build Command:** _(leave empty — `frontend/dist/output.css` is already compiled and committed)_
   - **Output Directory:** _(leave empty / `.`)_
3. No frontend secret environment variables are required. (Never put `MONGODB_URI` or `SESSION_SECRET` in the frontend project.)
4. Deploy and copy your frontend URL (for example `https://ticketdesk-frontend.vercel.app`).

### Step 5: Configure CORS & Redeploy the Backend

1. Go back to the **Backend** Vercel project → **Settings → Environment Variables**.
2. Set `CLIENT_ORIGIN` to your exact frontend Vercel URL (no trailing slash), e.g.:
   ```text
   https://ticketdesk-frontend.vercel.app
   ```
   To allow multiple origins (for example, a preview URL alongside production), separate them with commas:
   ```text
   https://ticketdesk-frontend.vercel.app,https://ticketdesk-frontend-git-dev.vercel.app
   ```
3. **Redeploy** the backend project so the updated `CLIENT_ORIGIN` takes effect.

### Step 6: Verify the Live Deployment

1. Open `https://<your-frontend>.vercel.app`. You should be redirected to `/login.html`.
2. Open DevTools → **Network** and confirm requests go to `https://<your-backend>.vercel.app/api/...` with status `200`/`201`/`401` (no CORS errors).
3. Click **Create an account**, register a user, and verify redirect to `login.html?registered=1`.
4. Sign in and verify the `ticketdesk.sid` cookie is set with `HttpOnly`, `Secure`, and `SameSite=None`.
5. Refresh the dashboard — confirm you stay logged in (session persists across serverless invocations via MongoDB).
6. Create, edit, change status, filter, sort, and delete tickets; refresh again to confirm MongoDB persistence.
7. Log out, verify redirect to `login.html`, and confirm refreshing `/` redirects back to `login.html`.
8. Optionally register a second user to confirm strict per-user ticket isolation.

> **Important browser note:** Modern browsers (especially Safari with strict cross-site tracking prevention or Chrome Incognito with third-party cookies blocked) may restrict cookies across different `.vercel.app` origins (`frontend.vercel.app` → `backend.vercel.app`). If you want first-party cookie behavior for all browsers later, attach custom subdomains under the same apex domain (e.g., `app.yourdomain.com` and `api.yourdomain.com`).

---

## Getting Started Locally

### 1. Prerequisites

- Node.js (v18+ recommended)
- A **MongoDB Atlas** cluster (or a local MongoDB instance)

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure `.env`

Create a `.env` file in the project root from `.env.example`:

```bash
cp .env.example .env
```

Then add your `MONGODB_URI` and a strong `SESSION_SECRET`.

**If using MongoDB Atlas:**

- Include the database name in the URI path (e.g., `/ticketdesk`).
- URL-encode any special characters in your database user password.
- Add your current IP address (or deploy host IP) under **Network Access** in Atlas.

### 4. Build Tailwind CSS

```bash
npm run build:css
```

### 5. Run the Server

```bash
npm start
```

Or with automatic reload during development:

```bash
npm run dev
```

Open **`http://localhost:3000`** in your browser. Unauthenticated requests automatically redirect to `/login.html`, where you can create an account and start managing tickets.

---

## Available Scripts

| Command             | Description                                                                                |
| ------------------- | ------------------------------------------------------------------------------------------ |
| `npm start`         | Starts the Express server and serves both the API and frontend.                            |
| `npm run dev`       | Starts the server with `node --watch` for automatic restarts on edits.                     |
| `npm run build:css` | Compiles `frontend/src/input.css` into `frontend/dist/output.css` via Tailwind CSS v4 CLI. |

---

## Future Improvements

- Add server-side pagination and search for large ticket volumes.
- Add password reset and email verification workflows.
- Add role-based access control (e.g., customer vs. support agent views).
- Add automated integration tests (e.g., Jest/Supertest or Node's built-in test runner).
- Add ticket comments/activity history and file attachments.

---

## Author

Built by **Muhammad Faizan** ([`muhammad-faizan087`](https://github.com/muhammad-faizan087)).
