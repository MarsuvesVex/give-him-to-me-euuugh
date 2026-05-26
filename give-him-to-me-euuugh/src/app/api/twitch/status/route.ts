import { getOverlayAssetManifest } from "@/lib/server/alert-assets";
import { getTwitchEventSubService } from "@/lib/server/twitch-eventsub";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const [manifest, service] = await Promise.all([
    getOverlayAssetManifest(),
    Promise.resolve(getTwitchEventSubService()),
  ]);

  await service.ensureStarted();

  return Response.json({
    assets: {
      audioFileCount: manifest.audioFiles.length,
      defaultAudioUrl: manifest.defaultAudioUrl,
      defaultVisualUrl: manifest.defaultVisualUrl,
      visualFileCount: manifest.visualFiles.length,
    },
    relay: service.getStatus(),
  });
}
