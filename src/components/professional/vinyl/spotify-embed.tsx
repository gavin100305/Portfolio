"use client";

import { useEffect, useEffectEvent, useState, type RefObject } from "react";

export type SpotifyPlayback = {
  playingURI: string;
  isPaused: boolean;
  isBuffering: boolean;
  position: number;
  duration: number;
};

export type SpotifyController = {
  play(): void;
  pause(): void;
  restart(): void;
  destroy(): void;
  addListener(event: "ready", listener: () => void): void;
  addListener(event: "playback_update", listener: (event: { data: SpotifyPlayback }) => void): void;
};

type SpotifyIframeApi = {
  createController(element: HTMLElement, options: { uri: string; height: number }, ready: (controller: SpotifyController) => void): void;
};

let loadingApi: Promise<SpotifyIframeApi> | undefined;

function loadApi() {
  if (loadingApi) return loadingApi;
  loadingApi = new Promise<SpotifyIframeApi>((resolve, reject) => {
    const browser = window as Window & { onSpotifyIframeApiReady?: (api: SpotifyIframeApi) => void };
    const script = document.createElement("script");
    const timer = window.setTimeout(fail, 7000);

    function fail() {
      clearTimeout(timer);
      delete browser.onSpotifyIframeApiReady;
      script.remove();
      reject(new Error("Spotify player API unavailable"));
    }

    browser.onSpotifyIframeApiReady = api => {
      clearTimeout(timer);
      delete browser.onSpotifyIframeApiReady;
      resolve(api);
    };
    script.src = "https://open.spotify.com/embed/iframe-api/v1";
    script.async = true;
    script.onerror = fail;
    document.head.append(script);
  }).catch(error => {
    loadingApi = undefined;
    throw error;
  });
  return loadingApi;
}

export function SpotifyEmbed({ id, title, controller, onPlayback, onReady }: {
  id: string;
  title: string;
  controller: RefObject<SpotifyController | null>;
  onPlayback: (state: SpotifyPlayback) => void;
  onReady: () => void;
}) {
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const [fallback, setFallback] = useState(false);
  const reportPlayback = useEffectEvent(onPlayback);
  const reportReady = useEffectEvent(onReady);

  useEffect(() => {
    if (!host) return;
    let disposed = false;
    let instance: SpotifyController | undefined;
    const placeholder = document.createElement("div");
    const uri = `spotify:track:${id}`;
    host.append(placeholder);

    const useFallback = () => {
      if (disposed) return;
      disposed = true;
      if (controller.current === instance) controller.current = null;
      instance?.destroy();
      setFallback(true);
    };
    const timer = window.setTimeout(useFallback, 12000);
    void loadApi().then(api => {
      if (disposed) return;
      api.createController(placeholder, { uri, height: 152 }, embed => {
        if (disposed) {
          embed.destroy();
          return;
        }
        instance = embed;
        embed.addListener("ready", () => {
          if (disposed) return;
          window.clearTimeout(timer);
          host.querySelector("iframe")?.setAttribute("title", `Spotify player for ${title}`);
          controller.current = embed;
          reportReady();
        });
        embed.addListener("playback_update", ({ data }) => {
          if (!disposed && data.playingURI === uri) reportPlayback(data);
        });
      });
    }).catch(useFallback);

    return () => {
      window.clearTimeout(timer);
      if (!disposed) instance?.destroy();
      if (controller.current === instance) controller.current = null;
      disposed = true;
      host.replaceChildren();
    };
  }, [controller, host, id, title]);

  return <>
    <div ref={setHost} hidden={fallback} />
    {fallback && <iframe title={`Spotify player for ${title}`}
      src={`https://open.spotify.com/embed/track/${id}`}
      allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" />}
  </>;
}
