# Follow Overlay

## Goal

Provide an OBS-friendly overlay page that reacts only to Twitch follow events and plays a visual alert, audio, and thank-you text.

## User-visible behavior

- The overlay idles in a transparent state.
- New follow events are queued and rendered one at a time.
- Each alert shows the follower name in the thank-you copy.
- Audio can be fixed to a default file or randomly selected from the audio folder.

## Implementation notes

- Overlay UI lives at `/overlay/follow`.
- Follow events are streamed from `/api/overlay/follows` using Server-Sent Events.
- Twitch relay state is reported by `/api/twitch/status`.
- Twitch EventSub handling is kept in a server-only singleton so the Next.js Node process owns one relay session.

## Configuration and assets

- `public/alerts/visuals/` contains video or GIF assets.
- `public/alerts/audio/` contains alert audio files.
- Required env vars:
  - `TWITCH_CLIENT_ID`
  - `TWITCH_BROADCASTER_USER_ID`
  - `TWITCH_USER_ACCESS_TOKEN`
- Optional env vars:
  - `TWITCH_CLIENT_SECRET`
  - `TWITCH_MODERATOR_USER_ID`

## Verification

- Confirm `/overlay/follow` stays transparent while idle.
- Confirm `/api/twitch/status` reports a connected or reconnecting relay after the first overlay client attaches.
- Use the local debug follow route in development to verify queueing and media playback without Twitch.

## Known gaps

- Twitch OAuth refresh is not implemented; the relay currently expects a valid user access token in the environment.
- Production deployment must run as a long-lived Node process so the EventSub WebSocket can stay connected.
