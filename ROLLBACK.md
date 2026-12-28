# TwinCheck rollback

Live: https://twincheck-eight.vercel.app
Repo: https://github.com/fawazfff/TwinCheck (branch `main`, Vercel deploys from it)

## First, check what is actually broken

```bash
curl -s https://twincheck-eight.vercel.app/api/health
curl -s https://twincheck-eight.vercel.app/api/catalogue | head -c 600
```

- `/api/health` 503 with `upstream.ok: false` means Montra's API is down.
  That is not a TwinCheck deploy problem: `/api/catalogue` serves the
  last-good copy or the bundled snapshot with `stale: true` and the page
  shows a banner. Wait, do not roll back.
- `/api/health` 503 with `chain.ok: false` means the Elysium RPC is down.
  Cards show "Could not check" for the factory check; everything else
  still works. Wait, do not roll back.
- Both checks ok but the page is broken, or `/api/catalogue` returns
  `stale: true` while health is green: that is our deploy. Roll back.

## Roll back the deploy (fastest, no code change)

1. Vercel dashboard, project `twincheck-eight`, Deployments tab.
2. Find the last deployment that was known good (before the bad push).
3. Open its menu and choose **Promote to Production** (older UI:
   **Instant Rollback**). This re-points the live domain at that build
   in seconds; no rebuild.
4. Verify: `curl -s https://twincheck-eight.vercel.app/api/health`
   returns `ok: true`, and the homepage loads the catalogue.

Note: promoting an old deployment does not change `main`. The next push
to `main` will deploy the bad code again, so also do the code revert.

## Revert the code

1. GitHub, fawazfff/TwinCheck, find the bad commit on `main`.
2. Revert it (commit page, Revert button) or push a fix on top. Never
   force-push `main`; Vercel and the submission links assume it only
   moves forward.
3. Wait for the Vercel deployment from that revert to go green, then
   re-run the two curl checks above and load the homepage once.

## Snapshot note

`lib/snapshot.json` is the bundled fallback catalogue (with its
`snapshotAt` timestamp). Rolling back to a build with an older snapshot
is safe: it is only served when Montra is unreachable, and the page
labels it with its date. Refresh it by re-running the catalogue fetch
against the live API and committing the new file; do not hand-edit it.

## What not to do

- Do not delete the Vercel project or the domain to "start fresh"; the
  submitted live URL must keep working.
- Do not rotate or remove env vars as a rollback step. TwinCheck needs
  none; it reads Montra's public API and the public Elysium RPC.
