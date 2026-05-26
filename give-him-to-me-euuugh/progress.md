# Progress

Use one dated entry per completed task.

## 2026-05-26

- Built a Twitch follow overlay for OBS at `/overlay/follow` with queued alerts, thank-you text, and support for default or random audio selection from `public/alerts/audio/`.
- Added a server-side Twitch EventSub relay, an SSE stream at `/api/overlay/follows`, a status endpoint at `/api/twitch/status`, and a development-only debug trigger route for local verification.
- Updated `AGENTS.md`, created `docs/` slice notes, and verified the implementation with `pnpm build` and `pnpm lint`.
