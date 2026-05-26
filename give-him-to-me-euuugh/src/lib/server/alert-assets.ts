import "server-only";

import { promises as fs } from "node:fs";
import path from "node:path";
import { ALERT_CONFIG } from "@/lib/overlay-config";

const projectRoot = process.cwd();
const publicRoot = path.join(projectRoot, "public");
const alertRoot = path.join(publicRoot, "alerts");
const audioRoot = path.join(alertRoot, "audio");
const visualsRoot = path.join(alertRoot, "visuals");

const audioExtensions = new Set([".mp3", ".wav", ".ogg", ".m4a"]);
const visualExtensions = new Set([".gif", ".mp4", ".webm", ".mov"]);

export type OverlayAssetManifest = {
  audioFiles: string[];
  defaultAudioUrl: string | null;
  defaultVisualUrl: string | null;
  visualFiles: string[];
};

async function listFiles(dirPath: string, allowedExtensions: Set<string>) {
  try {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });

    return entries
      .filter((entry) => entry.isFile())
      .map((entry) => entry.name)
      .filter((name) => allowedExtensions.has(path.extname(name).toLowerCase()))
      .sort((left, right) => left.localeCompare(right));
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "ENOENT"
    ) {
      return [];
    }

    throw error;
  }
}

function asPublicUrl(folder: "audio" | "visuals", fileName: string | null) {
  if (!fileName) {
    return null;
  }

  return `/alerts/${folder}/${fileName}`;
}

export async function getOverlayAssetManifest(): Promise<OverlayAssetManifest> {
  const [audioFiles, visualFiles] = await Promise.all([
    listFiles(audioRoot, audioExtensions),
    listFiles(visualsRoot, visualExtensions),
  ]);

  const defaultAudioFile = audioFiles.includes(ALERT_CONFIG.defaultAudioFile)
    ? ALERT_CONFIG.defaultAudioFile
    : (audioFiles[0] ?? null);

  const defaultVisualFile = visualFiles.includes(ALERT_CONFIG.defaultVisualFile)
    ? ALERT_CONFIG.defaultVisualFile
    : (visualFiles[0] ?? null);

  return {
    audioFiles: audioFiles.map(
      (fileName) => asPublicUrl("audio", fileName) ?? "",
    ),
    defaultAudioUrl: asPublicUrl("audio", defaultAudioFile),
    defaultVisualUrl: asPublicUrl("visuals", defaultVisualFile),
    visualFiles: visualFiles.map(
      (fileName) => asPublicUrl("visuals", fileName) ?? "",
    ),
  };
}
