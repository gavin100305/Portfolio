# Ship presence Worker

This Worker provides temporary, anonymous astronaut presence for the portfolio map.

## Local development

1. Install dependencies with `npm install` from this directory.
2. Create `.dev.vars` with a development-only ticket secret of at least 32 characters:

   ```text
   PRESENCE_TICKET_SECRET=replace-with-a-long-local-development-secret
   ```

3. Start the service with `npm run dev`. Wrangler serves it at `http://localhost:8787` and permits only the configured `ALLOWED_ORIGIN` from `wrangler.toml` (`http://localhost:3000` by default).
4. Set `NEXT_PUBLIC_PRESENCE_URL=http://localhost:8787` in the Next.js app's local environment and restart Next.js.

The map remains usable without the Worker URL or the ticket secret.

## Deploy

Production endpoint: `https://gavin-soares-ship-presence.ship-presence-worker.workers.dev`

Portfolio origin: `https://gavin-soares.vercel.app`

Before the first deployment, verify the Cloudflare account email. Cloudflare rejects Workers publication with code `10034` until verification is complete.

Local development uses `wrangler.toml`. Production uses `wrangler.production.toml`, which allows the exact live portfolio origin `https://gavin-soares.vercel.app`. Update the production config if the public website domain changes.

```bash
npx wrangler login --scopes account:read user:read workers:write workers_scripts:write
npx wrangler deploy --config wrangler.production.toml
npx wrangler secret put PRESENCE_TICKET_SECRET --config wrangler.production.toml
```

Use a new random production ticket secret of at least 32 characters, stored only as a Cloudflare secret. Do not reuse `.dev.vars` in production. The configured migration creates both SQLite-backed Durable Object classes when first deployed.

Set `NEXT_PUBLIC_PRESENCE_URL` to the returned Worker HTTPS origin in the portfolio's Vercel **Production** environment, then redeploy the portfolio. The URL is public; the ticket secret belongs only to the Worker. Preview deployments are not allowed by the production origin guard.

Verify real guest admission and movement sharing using two short-lived clients:

```bash
PRESENCE_TEST_URL=https://YOUR-WORKER.workers.dev \
PRESENCE_TEST_ORIGIN=https://gavin-soares.vercel.app \
node test/local-smoke.mjs
```

Run `npx wrangler types` after changing bindings or variables so `worker-configuration.d.ts` stays current.

## Load test

Use a deployed test Worker or local Wrangler instance, then run with `PRESENCE_TICKET_URL`, `PRESENCE_WS_URL`, and `PRESENCE_ORIGIN` set. The script defaults to 1,000 short-lived simulated guests; choose a smaller `PRESENCE_CLIENTS` for local smoke runs and optionally set `PRESENCE_DURATION_MS`. It reports counts and timing only; it does not print guest tickets or positions.

```bash
PRESENCE_TICKET_URL=http://localhost:8787/ticket \
PRESENCE_WS_URL=ws://localhost:8787/connect \
PRESENCE_ORIGIN=http://localhost:3000 \
PRESENCE_CLIENTS=8 npm run loadtest
```
