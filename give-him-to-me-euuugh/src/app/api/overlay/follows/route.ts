import { getTwitchEventSubService } from "@/lib/server/twitch-eventsub";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function encodeSse(event: string, data: unknown) {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

export async function GET() {
  const service = getTwitchEventSubService();
  await service.ensureStarted();

  let unsubscribe: (() => void) | null = null;
  let heartbeat: ReturnType<typeof setInterval> | null = null;

  const stream = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();
      unsubscribe = service.subscribe((event) => {
        controller.enqueue(encoder.encode(encodeSse("follow", event)));
      });

      controller.enqueue(
        encoder.encode(
          encodeSse("status", {
            ok: true,
          }),
        ),
      );

      heartbeat = setInterval(() => {
        controller.enqueue(encoder.encode(": keepalive\n\n"));
      }, 15000);
    },
    cancel() {
      if (heartbeat) {
        clearInterval(heartbeat);
      }

      unsubscribe?.();
    },
  });

  return new Response(stream, {
    headers: {
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "Content-Type": "text/event-stream; charset=utf-8",
    },
  });
}
