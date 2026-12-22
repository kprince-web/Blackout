# Blackout

Kevin's generator log: hour meter, outage checklist, service, fuel and operating guide. Plain static files, no build step.

- `public/index.html` is the whole app. `public/sw.js` keeps it on the phone for offline opening.
- Hosting: Cloudflare Workers static assets, deployed from GitHub on every push (`wrangler.jsonc`).
- Sign-in and storage: Firebase, shared with Lamp, Steady and Topset (`lamp-c9897`). Data lives at
  `users/{uid}/blackout_runs/{runId}` and `users/{uid}/blackout_meta/state`.
- `firestore.rules`: full rules for the shared project. Compare with what is live in the Firebase console before
  publishing, so another app's rules are never dropped.
- The site's address must be in Firebase console > Authentication > Settings > Authorized domains.
- Never commit log or backup files: everything in `public/` is on the open web.

When files in `public/vendor/` or `public/fonts/` change, bump `CACHE` in `public/sw.js`.
