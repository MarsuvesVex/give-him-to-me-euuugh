<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

## Delivery Rules

- At the end of every completed task, append a dated summary entry to `progress.md`.
- Keep each `progress.md` entry compact: what changed, what was verified, and any unresolved follow-up.

## Vertical Slice Docs

- Every completed vertical slice must have a corresponding note in `docs/`.
- Each slice note should capture:
  - goal and user-visible behavior
  - key routes, components, and server modules involved
  - required environment variables or asset conventions
  - verification steps and known gaps
- Prefer one file per slice, named for the feature, so future changes have a stable place to extend.
