# KEPLIX garage admin

The staff panel for the KEPLIX garage app. It is separate from the old marketplace admin in the folder above:
its own packages, its own build, and it talks to `garage-os-backend` (routes under `/v1/admin`).

## Run it

1. `npm ci`
2. Copy `.env.example` to `.env.local` and fill it in. Everything in it reaches the browser, so no secret keys.
3. `npm run dev` opens on http://localhost:5180

Checks: `npm run lint`, `npm test`, `npm run build`.

## Who can sign in

An account needs all three:

1. An email and password account in the Keplix-Garage Supabase project.
2. Its user id in `PLATFORM_ADMINS` on the server, as `<user id>:<founder|finance|support>:<name>`, separated by commas.
   Empty means nobody. The panel shows the id to copy when an unlisted account signs in.
3. An authenticator app. The panel sets it up at first sign-in and the server refuses requests without it.

The server decides every permission; hiding a button here is only for convenience.

## Hosting

Add the panel's address to `CORS_ORIGIN` on the server. If the API or Supabase address changes, also change
`connect-src` in `vercel.json`, or the browser will block the calls.

## Not built yet

Subscription payments, support, announcements and platform settings show "Not set up yet": they need new database tables.
