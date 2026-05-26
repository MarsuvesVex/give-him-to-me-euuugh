export type AudioMode = "default" | "random";

export const AUDIO_MODE: AudioMode = "default";

export const ALERT_CONFIG: {
  alertDurationMs: number;
  audioMode: AudioMode;
  defaultAudioFile: string;
  defaultVisualFile: string;
  overlayTitle: string;
  reconnectDelayMs: number;
  thankYouTemplate: string;
} = {
  audioMode: AUDIO_MODE,
  alertDurationMs: 8000,
  reconnectDelayMs: 3000,
  overlayTitle: "Follow Overlay",
  thankYouTemplate: "Thanks for following, {displayName}!",
  defaultVisualFile: "default.gif",
  defaultAudioFile: "default.mp3",
} as const;

export function renderThankYouText(displayName: string) {
  return ALERT_CONFIG.thankYouTemplate.replace("{displayName}", displayName);
}
