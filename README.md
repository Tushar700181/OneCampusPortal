<div align="center">

<img src="client/public/favicon.svg" width="64" alt="" />

# OneCampus

**A real-time campus super-app: food ordering, complaints, hostel leave, faculty availability and placements, in one place.**

[![CI](https://github.com/Tushar700181/final_fsd/actions/workflows/ci.yml/badge.svg)](https://github.com/Tushar700181/final_fsd/actions/workflows/ci.yml)
![React](https://img.shields.io/badge/React_19-20232a?logo=react&logoColor=61dafb)
![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?logo=typescript&logoColor=white)
![Node](https://img.shields.io/badge/Node.js_+_Express_5-339933?logo=nodedotjs&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47a248?logo=mongodb&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-010101?logo=socketdotio)
![Docker](https://img.shields.io/badge/Docker-2496ed?logo=docker&logoColor=white)

<!-- LIVE-DEMO: add the deployed URL here -->

<img src="docs/screenshots/landing.webp" alt="OneCampus landing page" width="100%" />

</div>

## What it does

OneCampus gives every person on campus one sign-in and the tools for their role. Each role sees its own navigation, and the server enforces the same rules on every request.

| Role | What they can do |
|---|---|
| **Student** | Order food and track it live, rate dishes, raise complaints, apply for hostel leave, see which faculty are free right now, book appointments, apply to placement drives with a PDF resume |
| **Faculty** | Live status that students see (auto from timetable, or manual override), accept or decline appointment requests, add personal busy blocks |
| **Cafe vendor** | Live orders table where new orders pop in over WebSockets, move orders through Accepted → Preparing → Ready → Delivered, manage the menu and sold-out items, see today's revenue and best sellers |
| **Hostel / Mess / Academic admin** | Complaint queue for their own office only, hostel leave approvals, campus overview, timetable editor with room-clash detection, semester promotion and graduation |
| **Placement officer** | Post drives, review applicants and download resumes, bulk import drives, alumni and past offers from CSV, statistics computed live |

**Try it without signing up:** the login page has one-click demo buttons for every role. All demo people and data are fictional.

## Screenshots

| | |
|---|---|
| <img src="docs/screenshots/menu.webp" alt="Cafe menu" /> **Cafe menu** with categories, veg filter, ratings and favourites | <img src="docs/screenshots/vendor-board.webp" alt="Vendor kitchen board" /> **Vendor dashboard** with live orders, updated over WebSockets |
| <img src="docs/screenshots/orders.webp" alt="Order tracking" /> **Order tracking** where each step arrives in real time | <img src="docs/screenshots/faculty.webp" alt="Faculty availability" /> **Who's free now**, worked out from timetables and status |
| <img src="docs/screenshots/faculty-timetable.webp" alt="Faculty timetable" /> **Timetable** where students tap a free slot to request a meeting | <img src="docs/screenshots/placement-stats.webp" alt="Placement statistics" /> **Placement statistics** aggregated in MongoDB |
| <img src="docs/screenshots/leave-approvals.webp" alt="Leave approvals" /> **Hostel leave approvals** for the warden | <img src="docs/screenshots/timetable-editor.webp" alt="Timetable editor" /> **Timetable editor** that rejects room clashes |
| <img src="docs/screenshots/profile.webp" alt="Faculty schedule in the profile" /> **Faculty schedule**: status override, appointment requests, personal blocks | <img src="docs/screenshots/login.webp" alt="Login with demo roles" /> **One-click demo** sign-in for every role |

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[React 19 + TypeScript<br/>TanStack Query · React Router<br/>original v1 page designs]
  end
  subgraph Server[Node.js server]
    API[Express 5 REST API<br/>Zod validation · JWT auth<br/>role + department guards]
    RT[Socket.IO<br/>rooms per user, cafe, office]
  end
  DB[(MongoDB<br/>collections + GridFS files)]
  UI -- "HTTPS + httpOnly cookie" --> API
  UI <-- "WebSocket events" --> RT
  API --> DB
  API -- "emit order / complaint / leave events" --> RT
```

- **One deployable.** In production the Express server also serves the built React app, so the API, WebSockets and the site share one origin and one secure cookie.
- **Real-time.** When a student places an order, the vendor's board updates instantly. When the vendor moves it along, the student's tracker updates. The same pattern drives complaints, leave decisions and appointment requests.
- **Files in the database.** Avatars and resumes are stored in MongoDB GridFS, so they survive redeploys on hosts with temporary disks. Resumes can only be opened by their owner and the placement officer.

### Security

| v1 problem | What v2 does |
|---|---|
| The server trusted an `x-user-id` header, so anyone could act as any user | Signed JWT in an **httpOnly, SameSite** cookie. The user comes from the token, never from the request body or URL |
| Many routes took `userId` from the body or URL | Every "my data" route reads the user from the session. Ownership is checked on every update |
| Order totals came from the browser | Prices are read from the menu in the database. The client sends only item IDs and quantities |
| No input validation and a 50 MB JSON limit | **Zod** schemas on every body, query and param. 2 MB JSON limit, typed and trimmed values |
| Anything could set any order status | Orders follow a state machine (Pending → Accepted → Preparing → Ready → Delivered). Only the owning cafe can move them, and a student can cancel only while the order is pending |
| Semester-8 promotion deleted student accounts | Graduates are archived (login disabled) and a CSV record is returned. Nothing is lost |
| No security headers or rate limits | **helmet** (CSP and more), rate-limited login and sign-up, bcrypt password hashing |

## Tech stack

- **Frontend:** React 19, TypeScript, Vite, TanStack Query, React Router, Socket.IO client, Sonner toasts, code-split routes. Each module keeps its original v1 design (scoped CSS per page, Font Awesome, self-hosted fonts); the placement and leave modules use Tailwind CSS v4 as they did in v1. Charts are hand-built SVG
- **Backend:** Node.js 22, Express 5, TypeScript, MongoDB native driver (aggregation pipelines, indexes, GridFS), Zod, JSON Web Tokens, bcrypt, Socket.IO, helmet, express-rate-limit, pino logging
- **Quality:** Vitest + Supertest integration tests against a real MongoDB, strict TypeScript on both sides
- **DevOps:** multi-stage Dockerfile, docker-compose, GitHub Actions CI (type-check, tests with a MongoDB service, build, Docker build), Render blueprint

## Run it

### With Docker (easiest)

```bash
docker compose up --build
# open http://localhost:4000 — the demo campus is seeded on first start
```

### Locally

You need Node 20+ and MongoDB (local, or a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster).

```bash
npm run install:all
cp server/.env.example server/.env      # set MONGO_URI and JWT_SECRET
npm run seed                            # optional: demo data (also auto-seeds when DEMO_MODE=1)
npm run dev                             # API on :4000, web app on :5173
```

Every demo account uses the password `onecampus123`, for example `student@onecampus.demo`, `faculty@onecampus.demo`, `canteen@onecampus.demo`, `hostel@onecampus.demo`, `academic@onecampus.demo` and `tpo@onecampus.demo`.

### Tests

```bash
cd server
npm test                                                   # unit tests
RUN_DB_TESTS=1 MONGO_URI=mongodb://localhost:27017/onecampus_test npm test   # + API integration tests
```

The integration suite covers login and cookies, the removed impersonation hole, validation, server-side pricing, vendor isolation, the order state machine, complaint routing between offices, the leave workflow, appointment rules, resume access control, CSV import and timetable clash detection. CI runs it on every push.

## Deploy for free

1. Create a free MongoDB Atlas cluster and copy its connection string.
2. On [Render](https://render.com), choose **New → Blueprint**, pick this repo, and paste the connection string as `MONGO_URI`. `render.yaml` builds the Docker image, generates `JWT_SECRET` and seeds the demo.

## Project structure

```
client/                 React app (Vite)
  src/pages/            one folder per module: cafe, vendor, faculty, complaints, leaves, placements, profile, admin
  src/v1/               the original v1 stylesheets, scoped to each page so they never clash
  src/lib/              API client, auth context, cart, realtime hook
  public/maps/          interactive campus map (carried over from v1)
server/                 Express API (TypeScript)
  src/modules/          route modules: auth, cafe, complaints, leaves, faculty, placements, admin, files
  src/middleware/       auth guards, Zod validation, error handler
  src/scripts/seed.ts   demo campus generator
  test/                 unit + integration tests
  data/                 sample CSVs for the placement importer
.github/workflows/      CI
Dockerfile, docker-compose.yml, render.yaml
```

## History

Version 1 was built as a course project with plain HTML, CSS and JavaScript pages over an Express + MongoDB API (no frameworks were allowed). It is preserved in the git history at commit `dcefdee`. Version 2 is a full rewrite of the frontend in React + TypeScript and a hardened, typed and tested API, keeping the same modules and the original campus map.
