# Wedding Travel Desk

A small Next.js site where wedding guests type their name (or PNR) and see their
**going and return train**: train number, date, coach, berth, status and PNR.
An organiser-only **admin page** lets you add, edit and delete trains, tickets and passengers.

- Guest page: `/` (search by name, tolerant of ticket spellings like *Sachine / Sachin*; or exact PNR)
- Admin page: `/admin` (single password)
- Data: MongoDB Atlas (collections `journeys`, `bookings`, `settings`)

## Run locally

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev                  # http://localhost:3000
```

## Load initial data

`scripts/seed.mjs` loads `data/seed.json` into MongoDB (only if the database is empty;
add `-- --force` to wipe and reload). The seed file holds real guest details, so it is
git-ignored and not part of this repository.

```bash
npm run seed
```

## Deploy on Vercel

1. Import this repository in Vercel (framework: Next.js, no extra settings).
2. Add the environment variables from `.env.example` (Settings → Environment Variables).
3. In MongoDB Atlas → **Network Access**, allow `0.0.0.0/0` (Vercel has no fixed IPs).
4. Deploy, then open `/admin` to log in and fill in missing names.

## Data model

| Collection | One document is… | Key fields |
| --- | --- | --- |
| `journeys` | a train leg | `direction` (going/return), `trainNo`, `trainName`, `from`/`to` + codes, `date` |
| `bookings` | one ticket / PNR | `journeyId`, `pnr`, `ticketType`, `quota`, `boardingName`, `passengers[]` |
| `settings` | site text (`_id: "site"`) | `title`, `subtitle`, `message`, `contacts[]` |

Each passenger has `name`, `age`, `sex`, `status` (CNF/RAC/RLWL/…), `coach`, `seat`, `berth`, `waitNo`.
