# DevEvent — Developer Event Hub

A web app for browsing and publishing tech and developer events:
conferences, meetups and hackathons. Visitors can explore upcoming events,
open a full event page (overview, agenda, venue, organizer, tags), see
similar events, and book a spot with just an email address. Organizers can
publish new events with a cover image through the create-event form.

## Features

- **Featured events** on the home page (upcoming only, soonest first)
- **Events listing** with search by title or tag and an
  upcoming / past / all filter
- **Event pages** with agenda, details, tags, similar events and
  per-event SEO / Open Graph metadata
- **Booking** by email — one booking per email per event, real attendee
  count, optional capacity limit per event
- **Create event** form with image upload (Cloudinary), client and
  server validation, unique slugs generated from the title
- **REST API** for listing, creating, updating and deleting events,
  with pagination, rate limiting and an optional admin token guard
- Graceful empty / error states when the database is unreachable

## Tech stack

- [Next.js 16](https://nextjs.org) (App Router, Server Components,
  Server Actions) + React 19 + TypeScript
- [Tailwind CSS 4](https://tailwindcss.com)
- [MongoDB](https://www.mongodb.com) via [Mongoose 9](https://mongoosejs.com)
- [Cloudinary](https://cloudinary.com) for event image uploads
- [Vitest](https://vitest.dev) for unit tests, GitHub Actions for CI

## Getting started

### Prerequisites

- Node.js 22+ and npm
- A MongoDB database (local or Atlas)
- A Cloudinary account (only needed to create events with images)

### Setup

```bash
git clone https://github.com/Mededdahby/event-dev_hub.git
cd event-dev_hub
npm install
cp .env.example .env.local   # then fill in your values
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `MONGODB_URI` | Yes | MongoDB connection string, e.g. `mongodb+srv://<user>:<password>@<cluster>/<db>` |
| `CLOUDINARY_URL` | For image uploads | `cloudinary://<api_key>:<api_secret>@<cloud_name>` |
| `CLOUDINARY_CLOUD_NAME` | Alternative | Use these three instead of `CLOUDINARY_URL` |
| `CLOUDINARY_API_KEY` | Alternative | |
| `CLOUDINARY_API_SECRET` | Alternative | |
| `ADMIN_API_TOKEN` | No | When set, creating/updating/deleting events requires this token in the `x-admin-token` header (the create form has a field for it). When unset, event creation is open — set it before deploying publicly. |

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Production build |
| `npm start` | Start the production server |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run `tsc --noEmit` |
| `npm test` | Run the Vitest unit tests |

## API

| Method | Route | Description |
| --- | --- | --- |
| `GET` | `/api/events` | List events. Query: `limit` (default 50, max 100), `offset`, `upcoming=1` |
| `POST` | `/api/events` | Create an event (`multipart/form-data`, image required, max 5MB). `tags`/`agenda` accept a JSON array or comma/newline separated text |
| `GET` | `/api/events/[slug]` | Fetch one event by slug |
| `PATCH` | `/api/events/[slug]` | Update an event (JSON or form data; a new image file is optional). Renaming regenerates the slug |
| `DELETE` | `/api/events/[slug]` | Delete an event and its bookings |

Write routes (`POST`/`PATCH`/`DELETE`) are rate limited and, when
`ADMIN_API_TOKEN` is set, require the `x-admin-token` header.
Booking is handled by a Server Action from the event page, not the API.

## Project structure

```
app/                  Routes (home, /events, /events/[slug], /events/create, /api)
components/           UI components (NavBar, EventCard, BookEvent, CreateEventForm, LightRays)
database/             Mongoose models (Event, Booking)
lib/                  DB connection, queries, validation, rate limiting, Cloudinary, Server Actions
tests/                Vitest unit tests for the pure helpers in lib/
.github/workflows/    CI: lint, typecheck, test, build
```

## Deployment

Any Node host works; the app is a standard Next.js build
(`npm run build` + `npm start`). On Vercel, import the repo and set the
environment variables above in the project settings. Remember to set
`ADMIN_API_TOKEN` in production so not just anyone can publish events.

## Notes

- Event dates are stored as ISO strings (`YYYY-MM-DD`) and times as
  24h `HH:MM`; `mode` is one of `online`, `offline`, `hybrid`.
- Bookings are unique per (event, email). If an older database already
  contains duplicate bookings, remove them once so MongoDB can build
  the unique index.
