import { getTwitchEventSubService } from "@/lib/server/twitch-eventsub";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production") {
    return new Response("Not found", { status: 404 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    followerName?: string;
  };

  const followerName = body.followerName?.trim() || "DebugFollower";

  getTwitchEventSubService().emitDebugFollow(followerName);

  return Response.json({
    followerName,
    ok: true,
  });
}
