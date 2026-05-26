"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { ALERT_CONFIG, renderThankYouText } from "@/lib/overlay-config";

type OverlayAssetManifest = {
  audioFiles: string[];
  defaultAudioUrl: string | null;
  defaultVisualUrl: string | null;
  visualFiles: string[];
};

type OverlayEvent = {
  followerName: string;
  receivedAt: string;
  type: "follow";
  userId: string;
};

type ActiveAlert = OverlayEvent & {
  audioUrl: string | null;
  visualUrl: string | null;
};

type FollowOverlayPlayerProps = {
  manifest: OverlayAssetManifest;
};

function chooseRandom<T>(items: T[]) {
  if (items.length === 0) {
    return null;
  }

  return items[Math.floor(Math.random() * items.length)] ?? null;
}

function resolveAudioUrl(manifest: OverlayAssetManifest) {
  if (ALERT_CONFIG.audioMode === "random") {
    return chooseRandom(manifest.audioFiles);
  }

  return manifest.defaultAudioUrl;
}

function isVideoAsset(url: string | null) {
  if (!url) {
    return false;
  }

  return [".mp4", ".webm", ".mov"].some((extension) => url.endsWith(extension));
}

export function FollowOverlayPlayer({ manifest }: FollowOverlayPlayerProps) {
  const [queue, setQueue] = useState<OverlayEvent[]>([]);
  const [activeAlert, setActiveAlert] = useState<ActiveAlert | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const hasAssets = useMemo(
    () => Boolean(manifest.defaultVisualUrl || manifest.defaultAudioUrl),
    [manifest.defaultAudioUrl, manifest.defaultVisualUrl],
  );

  useEffect(() => {
    const source = new EventSource("/api/overlay/follows");

    source.addEventListener("follow", (event) => {
      const payload = JSON.parse(
        (event as MessageEvent<string>).data,
      ) as OverlayEvent;
      setQueue((currentQueue) => [...currentQueue, payload]);
    });

    source.onerror = () => {
      source.close();
      setTimeout(() => {
        window.location.reload();
      }, ALERT_CONFIG.reconnectDelayMs);
    };

    return () => {
      source.close();
    };
  }, []);

  useEffect(() => {
    if (activeAlert || queue.length === 0) {
      return;
    }

    const [nextAlert, ...remaining] = queue;
    setQueue(remaining);
    setActiveAlert({
      ...nextAlert,
      audioUrl: resolveAudioUrl(manifest),
      visualUrl: manifest.defaultVisualUrl,
    });
  }, [activeAlert, manifest, queue]);

  useEffect(() => {
    if (!activeAlert) {
      return;
    }

    if (activeAlert.audioUrl) {
      const audio = new Audio(activeAlert.audioUrl);
      audioRef.current = audio;
      void audio.play().catch(() => undefined);
    }

    const timer = window.setTimeout(() => {
      audioRef.current?.pause();
      audioRef.current = null;
      setActiveAlert(null);
    }, ALERT_CONFIG.alertDurationMs);

    return () => {
      window.clearTimeout(timer);
      audioRef.current?.pause();
      audioRef.current = null;
    };
  }, [activeAlert]);

  return (
    <div className="pointer-events-none flex min-h-screen items-center justify-center overflow-hidden bg-transparent">
      <div className="relative flex h-screen w-screen items-center justify-center">
        {activeAlert ? (
          <div className="animate-overlay-enter flex flex-col items-center gap-6 px-8 text-center">
            {activeAlert.visualUrl ? (
              isVideoAsset(activeAlert.visualUrl) ? (
                <video
                  autoPlay
                  className="max-h-[70vh] max-w-[70vw] rounded-3xl object-contain shadow-[0_24px_80px_rgba(0,0,0,0.45)]"
                  loop={false}
                  muted
                  playsInline
                  src={activeAlert.visualUrl}
                />
              ) : (
                <Image
                  alt=""
                  className="max-h-[70vh] max-w-[70vw] rounded-3xl object-contain shadow-[0_24px_80px_rgba(0,0,0,0.45)]"
                  height={1080}
                  src={activeAlert.visualUrl}
                  unoptimized
                  width={1920}
                />
              )
            ) : null}

            <div className="rounded-[2rem] border border-white/35 bg-black/70 px-8 py-5 backdrop-blur-md">
              <p className="font-sans text-4xl font-semibold tracking-tight text-white drop-shadow-[0_4px_20px_rgba(0,0,0,0.6)] sm:text-5xl">
                {renderThankYouText(activeAlert.followerName)}
              </p>
            </div>
          </div>
        ) : hasAssets ? null : (
          <div className="rounded-[1.5rem] border border-amber-200/60 bg-black/65 px-6 py-4 text-center backdrop-blur-md">
            <p className="font-mono text-sm uppercase tracking-[0.25em] text-amber-100">
              Add media to /public/alerts to enable the overlay
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
