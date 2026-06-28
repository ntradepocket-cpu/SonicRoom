// Global audio player context. Streams via expo-audio, exposes imperative API.

import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from "expo-audio";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

import { api, type Station } from "@/src/api/radio";
import { library } from "@/src/storage/library";

type Status = "idle" | "loading" | "playing" | "paused" | "error";

type PlayerContextType = {
  current: Station | null;
  status: Status;
  errorMessage: string | null;
  sleepEndsAt: number | null; // epoch ms or null
  play: (station: Station) => Promise<void>;
  toggle: () => Promise<void>;
  stop: () => Promise<void>;
  setSleepMinutes: (minutes: number | null) => void;
};

const PlayerContext = createContext<PlayerContextType | null>(null);

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const [current, setCurrent] = useState<Station | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [sleepEndsAt, setSleepEndsAt] = useState<number | null>(null);

  const playerRef = useRef<AudioPlayer | null>(null);
  const subRef = useRef<{ remove: () => void } | null>(null);
  const sleepTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Configure audio mode once (allow playback in silent mode / background).
  useEffect(() => {
    setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      interruptionMode: "duckOthers",
    }).catch(() => {});
    return () => {
      sleepTimerRef.current && clearTimeout(sleepTimerRef.current);
      subRef.current?.remove();
      playerRef.current?.release();
    };
  }, []);

  const teardown = useCallback(() => {
    subRef.current?.remove();
    subRef.current = null;
    if (playerRef.current) {
      try {
        playerRef.current.pause();
        playerRef.current.release();
      } catch {}
      playerRef.current = null;
    }
  }, []);

  const play = useCallback(
    async (station: Station) => {
      const streamUrl = station.url_resolved || station.url;
      if (!streamUrl) {
        setStatus("error");
        setErrorMessage("Stream URL missing for this station");
        return;
      }
      try {
        // Tear down any previous player so we don't stack streams.
        teardown();
        setCurrent(station);
        setStatus("loading");
        setErrorMessage(null);

        const p = createAudioPlayer({ uri: streamUrl });
        playerRef.current = p;

        subRef.current = p.addListener("playbackStatusUpdate", (st: any) => {
          if (!playerRef.current) return;
          if (st?.isLoaded === false || st?.didJustFinish === false) {
            // ignore
          }
          if (st?.playing) setStatus("playing");
          else if (st?.isLoaded === true && !st?.playing) {
            // could be buffering or paused
          }
        });

        p.play();
        // expo-audio's status events for live streams can be flaky — flip
        // optimistically; the listener above will correct if buffering.
        setTimeout(() => {
          if (playerRef.current === p && status !== "error") {
            setStatus("playing");
          }
        }, 250);

        library.pushRecent(station).catch(() => {});
        api.registerClick(station.stationuuid);
      } catch (e: any) {
        setStatus("error");
        setErrorMessage(e?.message ?? "Failed to start stream");
      }
    },
    // status intentionally excluded — we want a stable callback
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [teardown],
  );

  const toggle = useCallback(async () => {
    const p = playerRef.current;
    if (!p || !current) return;
    if (status === "playing") {
      p.pause();
      setStatus("paused");
    } else {
      p.play();
      setStatus("playing");
    }
  }, [current, status]);

  const stop = useCallback(async () => {
    teardown();
    setStatus("idle");
    setCurrent(null);
  }, [teardown]);

  const setSleepMinutes = useCallback(
    (minutes: number | null) => {
      if (sleepTimerRef.current) {
        clearTimeout(sleepTimerRef.current);
        sleepTimerRef.current = null;
      }
      if (minutes == null || minutes <= 0) {
        setSleepEndsAt(null);
        return;
      }
      const endsAt = Date.now() + minutes * 60_000;
      setSleepEndsAt(endsAt);
      sleepTimerRef.current = setTimeout(() => {
        stop();
        setSleepEndsAt(null);
      }, minutes * 60_000);
    },
    [stop],
  );

  const value = useMemo<PlayerContextType>(
    () => ({ current, status, errorMessage, sleepEndsAt, play, toggle, stop, setSleepMinutes }),
    [current, status, errorMessage, sleepEndsAt, play, toggle, stop, setSleepMinutes],
  );

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error("usePlayer must be used inside <PlayerProvider>");
  return ctx;
}
