"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CharacterId } from "@/lib/characters";
import { getStaticVoiceUrl } from "@/lib/static-audio";
import type { SpeechLanguage } from "@/lib/types";

interface SpeakOptions {
  characterId: CharacterId;
  text: string;
  languageCode: SpeechLanguage;
  force?: boolean; // ignore mute (used for explicit "Hear" / "Replay" buttons)
}

export function useCharacterVoice(initialMuted = false) {
  const [muted, setMuted] = useState(initialMuted);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [mouthOpen, setMouthOpen] = useState(0);
  const [speakingCharacterId, setSpeakingCharacterId] = useState<CharacterId | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const cacheRef = useRef<Map<string, string>>(new Map());
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const requestIdRef = useRef(0);
  const mutedRef = useRef(muted);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  const stop = useCallback(() => {
    requestIdRef.current += 1;
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    setIsSpeaking(false);
    setIsLoading(false);
    setMouthOpen(0);
    setSpeakingCharacterId(null);
  }, []);

  useEffect(() => {
    return () => {
      stop();
      if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, [stop]);

  const startMouthSync = useCallback((audio: HTMLAudioElement) => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);

    let useFallback = false;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!audioCtxRef.current || audioCtxRef.current.state === "closed") {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      const source = ctx.createMediaElementSource(audio);
      source.connect(analyser);
      analyser.connect(ctx.destination);
      analyserRef.current = analyser;
    } catch {
      useFallback = true;
    }

    const data = analyserRef.current
      ? new Uint8Array(analyserRef.current.frequencyBinCount)
      : null;

    const tick = (now: number) => {
      if (!audioRef.current || audioRef.current.paused || audioRef.current.ended) {
        setMouthOpen(0);
        return;
      }

      if (!useFallback && analyserRef.current && data) {
        analyserRef.current.getByteTimeDomainData(data);
        let sumSq = 0;
        for (let i = 0; i < data.length; i++) {
          const v = (data[i] - 128) / 128;
          sumSq += v * v;
        }
        const rms = Math.sqrt(sumSq / data.length);
        const mapped = Math.min(1, Math.max(0, (rms - 0.015) * 7.2));
        setMouthOpen((prev) => prev * 0.35 + mapped * 0.65);
      } else {
        // Smooth organic fallback if Web Audio node unavailable
        const wave =
          Math.abs(Math.sin(now * 0.016)) * 0.55 +
          Math.abs(Math.sin(now * 0.031)) * 0.3;
        setMouthOpen(wave);
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  }, []);

  const speak = useCallback(
    async ({ characterId, text, languageCode, force = false }: SpeakOptions) => {
      const cleaned = text.trim();
      if (!cleaned) return;
      if (mutedRef.current && !force) return;

      stop();
      const myReqId = requestIdRef.current;
      setVoiceError(null);
      setSpeakingCharacterId(characterId);

      const staticUrl = getStaticVoiceUrl(characterId, languageCode, cleaned);
      let audioSrc: string;

      if (staticUrl) {
        audioSrc = staticUrl;
      } else {
        const cacheKey = `${characterId}::${languageCode}::${cleaned}`;
        let base64 = cacheRef.current.get(cacheKey);

        if (!base64) {
          setIsLoading(true);
          try {
            const res = await fetch("/api/coach-audio", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ text: cleaned, characterId, languageCode }),
            });
            const data = await res.json();
            if (myReqId !== requestIdRef.current) return;
            if (!res.ok || !data.audioBase64) {
              throw new Error(data.error || "Voice unavailable");
            }
            base64 = data.audioBase64 as string;
            cacheRef.current.set(cacheKey, base64);
          } catch (err) {
            if (myReqId !== requestIdRef.current) return;
            setIsLoading(false);
            setSpeakingCharacterId(null);
            setVoiceError(
              err instanceof Error ? err.message : "Could not load voice."
            );
            return;
          }
          setIsLoading(false);
        }

        audioSrc = `data:audio/wav;base64,${base64}`;
      }

      if (myReqId !== requestIdRef.current) return;

      const audio = new Audio(audioSrc);
      audioRef.current = audio;

      audio.onplay = () => {
        if (myReqId !== requestIdRef.current) return;
        setIsSpeaking(true);
        startMouthSync(audio);
      };
      audio.onended = () => {
        if (myReqId !== requestIdRef.current) return;
        setIsSpeaking(false);
        setMouthOpen(0);
        setSpeakingCharacterId(null);
      };
      audio.onerror = () => {
        if (myReqId !== requestIdRef.current) return;
        setIsSpeaking(false);
        setMouthOpen(0);
        setSpeakingCharacterId(null);
      };

      try {
        await audio.play();
      } catch {
        // Browser autoplay blocked — keep ready for user replay click
        if (myReqId === requestIdRef.current) {
          setIsSpeaking(false);
          setMouthOpen(0);
        }
      }
    },
    [startMouthSync, stop]
  );

  const toggleMuted = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      if (next) stop();
      return next;
    });
  }, [stop]);

  return {
    speak,
    stop,
    muted,
    setMuted,
    toggleMuted,
    isSpeaking,
    isLoading,
    mouthOpen,
    speakingCharacterId,
    voiceError,
  };
}
