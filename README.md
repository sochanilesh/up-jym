# BodyFitness Gym

Admin web app for BodyFitness Gym: members, attendance, fees and coach availability.
Built with Next.js 16 (App Router), React 19, TypeScript and Tailwind CSS 4, using the Volt Fitness dark theme.
Data lives in Google Sheets; member photos and ID documents live in a private Google Drive folder.

## Status

| Step | Status |
|---|---|
| 1. Project setup and responsive dashboard | ✅ Done |
| 2. Admin authentication | ✅ Done |
| 3. Member management | ✅ Done |
| 4. Google Sheets integration | ✅ Done |
| 5. Google Drive uploads and image compression | ✅ Done |
| 6. Attendance check-in/check-out | ✅ Done |
| 7. Fee management and reminders | ✅ Done |
| 8. Coach availability | Next |
| 9. Testing, security checks, deployment | Planned |

Figures that can't be loaded show "—" and empty states. The app never shows sample numbers.

## Run it locally

Requires Node.js 20.9 or newer.

```bash
npm install
cp .env.example .env.local
npm run hash-password        # type a password and copy the printed ADMIN_PASSWORD_HASH line
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"   # use as SESSION_SECRET
```

Paste both values into `.env.local`, connect Google (below), then:

```bash
npm run dev
```

Open http://localhost:3000 and sign in with `ADMIN_USERNAME` and the password you chose.

### Connect Google

1. **Sheets:** create a service account in Google Cloud with the Sheets API enabled, download its JSON key and run
   `npm run set-google-key -- <key.json>`. Share the spreadsheet with the service account's email as an Editor and put its ID in `GOOGLE_SHEETS_SPREADSHEET_ID`. The app creates the Members, Attendance, Payments, Coaches and Settings tabs and their header rows itself.
2. **Drive:** create an OAuth client (Desktop app) with the Drive API enabled and run
   `npm run connect-drive -- <client_secret.json>`, signing in as the gym's Google account. It creates the private folder and saves the settings to `.env.local`. While the OAuth app is in Testing mode the connection expires every 7 days; the Settings page says when to reconnect.

Restart `npm run dev` after changing `.env.local`.

## Environment variables

| Name | Required | Purpose |
|---|---|---|
| `ADMIN_USERNAME` | Yes | Admin login name |
| `ADMIN_PASSWORD_HASH` | Yes | scrypt hash from `npm run hash-password` (the plain password is never stored) |
| `SESSION_SECRET` | Yes | 32+ random characters, used to sign the session cookie |
| `GYM_TIMEZONE` | No | Defaults to `Asia/Kolkata`; used for "today" and check-in times |
| `GOOGLE_SHEETS_SPREADSHEET_ID` | Yes | The spreadsheet that stores all records |
| `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` | Yes | Service account for Sheets (set by `npm run set-google-key`) |
| `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `GOOGLE_OAUTH_REFRESH_TOKEN`, `GOOGLE_DRIVE_FOLDER_ID` | For uploads | Drive uploads as the gym's account (set by `npm run connect-drive`) |

## What each module does

- **Members:** add, edit, search, filter and delete members. IDs like `BFG-0001`; expiry is calculated from the plan; status is active / expiring soon (7 days) / expired / inactive.
- **Photos & ID documents:** compressed in the browser, stored in a private Drive folder, streamed only to signed-in staff.
- **Attendance:** search a member and check them in; check out from the Attendance page, the dashboard or the member's profile. A member who is already inside can't be checked in twice. Times use the gym's time zone. Past days can be viewed with the date picker; a visit recorded by mistake can be removed.
- **Fees:** record a fee for a membership period (paid, partly paid or pending). A fee for a later period renews the membership. Collect remaining balances later. Reminders list unpaid balances and renewals that are overdue, due today or due within 7 days.
- **Dashboard:** member counts, today's check-ins and check-outs, who is inside now, fees due today and fee reminders.

## How authentication works

- The login checks the username and password on the server. Failed attempts are throttled (5 per 15 minutes per IP).
- A successful login sets a signed, `httpOnly`, `SameSite=Lax` cookie that is valid for 7 days.
- `src/proxy.ts` redirects signed-out visitors to `/login` (API routes get a 401 instead). Every protected page, Server Action and API route also checks the session on the server.
- Changing `SESSION_SECRET` or `ADMIN_USERNAME` signs everyone out.

## Project structure

```
src/
  app/
    login/              Sign-in page, form and server actions (login/logout)
    (app)/              Protected area: layout checks the session
      dashboard/        Dashboard
      members/          Member list, profile, add/edit, actions
      attendance/       Check-in/out, today's visits, history
      fees/             Fee list, record payment, payment detail, actions
      coaches/          Placeholder (step 8)
      settings/         Connection status
    api/members/[id]/files/   Upload / view / delete member files
  components/
    ui/                 Button, Input/Field, Card, Badge, StatCard, Alert, EmptyState, PageHeader, Icon
    layout/             App shell, sidebar nav, mobile drawer, brand, account menu
    members/ attendance/ fees/   Module components
  lib/
    auth/               Session tokens, password hashing, rate limit
    google/             Sheets and Drive clients (no googleapis dependency)
    data/               Sheet schema and data access per module, form validation
    membership.ts fees.ts time.ts   Shared rules and formatting
  proxy.ts              Route protection
scripts/                hash-password, set-google-key, connect-drive
```

## Known limits

- Google Sheets is read in full on each page load. That's fine for a single gym for a long time, but the Attendance tab grows every day; archive old rows to another sheet once a year if pages get slow.
- Writes are serialised within one server process. On serverless hosting two simultaneous saves on different instances could, rarely, pick the same new ID.
