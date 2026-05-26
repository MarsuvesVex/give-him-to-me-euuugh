import { FollowOverlayPlayer } from "@/components/follow-overlay-player";
import { getOverlayAssetManifest } from "@/lib/server/alert-assets";

export const dynamic = "force-dynamic";

export default async function FollowOverlayPage() {
  const manifest = await getOverlayAssetManifest();

  return <FollowOverlayPlayer manifest={manifest} />;
}
