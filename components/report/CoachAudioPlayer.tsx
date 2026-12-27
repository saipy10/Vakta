"use client";

import React, { useEffect, useState, useRef } from "react";
import { Volume2, Play, Square, Loader2 } from "lucide-react";
import { getCharacter, type CharacterId } from "@/lib/characters";
import { VaktaMascot } from "@/components/character/VaktaMascot";
import { SPEECH_LANGUAGE_LABEL } from "@/lib/languages";
import { getStaticVoiceUrl } from "@/lib/static-audio";
import { loadPrefs } from "@/lib/storage";
import { SpeechLanguage } from "@/lib/types";

interface CoachAudioPlayerProps {
  summaryText: string;
  languageCode?: SpeechLanguage;
  characterId?: CharacterId;
  initialAudioBase64?: string;
  onAudioLoaded?: (base64: string) => void;
}

export function CoachAudioPlayer({
  summaryText,
  languageCode = "en-IN",
  characterId,
  initialAudioBase64,
  onAudioLoaded,
}: CoachAudioPlayerProps) {
  const coach = characterId ? getCharacter(characterId) : null;
  const [audioBase64, setAudioBase64] = useState<string | undefined>(
    initialAudioBase64
  );
  const [loading, setLoading] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setPlaying(false);
    setError(null);
    setAudioBase64(initialAudioBase64);
  }, [summaryText, languageCode, initialAudioBase64]);

  const handlePlay = async () => {
    setError(null);
    if (playing && audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setPlaying(false);
      return;
    }

    const staticUrl = characterId
      ? getStaticVoiceUrl(characterId, languageCode, summaryText)
      : null;

    let audioSrc: string;
    if (staticUrl) {
      audioSrc = staticUrl;
    } else {
      let b64 = audioBase64;
      if (!b64) {
        setLoading(true);
        try {
          const prefs = loadPrefs();
          const res = await fetch("/api/coach-audio", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              text: summaryText,
              languageCode,
              characterId,
              ...(prefs.activeDictId ? { dictId: prefs.activeDictId } : {}),
            }),
          });
          const data = await res.json();
          if (!res.ok || !data.audioBase64) {
            throw new Error(data.error || "Could not synthesize coach audio.");
          }
          b64 = data.audioBase64 as string;
          setAudioBase64(b64);
          onAudioLoaded?.(b64);
        } catch (err) {
          setError(err instanceof Error ? err.message : "Audio generation failed");
          setLoading(false);
          return;
        }
        setLoading(false);
      }
      audioSrc = `data:audio/wav;base64,${b64}`;
    }

    const audio = new Audio(audioSrc);
    audioRef.current = audio;
    audio.onended = () => setPlaying(false);
    audio.onerror = () => {
      setPlaying(false);
      setError("Failed to play coach audio.");
    };
    setPlaying(true);
    await audio.play().catch(() => {
      setPlaying(false);
      setError("Browser blocked audio playback.");
    });
  };

  return (
    <div className="paper-card-kraft p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-start gap-3.5 min-w-0">
        {!coach && (
          <VaktaMascot
            size="md"
            variant="stage"
            mood={playing ? "speaking" : loading ? "thinking" : "idle"}
            className="hidden sm:inline-flex"
          />
        )}
        <div className="space-y-1 min-w-0">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#3D5A80] dark:text-[#93B4DC]">
            <Volume2 className="h-4 w-4 shrink-0" />
            <span>{coach ? `${coach.name} · Bulbul Voice` : "Bulbul TTS Coach Tip (15s)"}</span>
            <span className="rounded border border-[#3D5A80]/40 dark:border-[#93B4DC]/40 bg-[var(--paper-card)] px-1.5 py-0.5 text-[10px] font-mono-num text-[#3D5A80] dark:text-[#93B4DC]">
              {SPEECH_LANGUAGE_LABEL[languageCode]}
            </span>
          </div>
          <p className="text-sm text-[var(--ink-primary)] leading-relaxed break-words">
            {summaryText}
          </p>
          {error && <p className="text-xs text-[#D95D39] dark:text-[#F29479] font-medium">{error}</p>}
        </div>
      </div>

      <button
        type="button"
        onClick={handlePlay}
        disabled={loading}
        className="paper-btn w-full sm:w-auto shrink-0 inline-flex items-center justify-center gap-2 rounded-xl bg-[#3D5A80] px-4 py-2.5 text-sm font-semibold text-white cursor-pointer"
      >
        {loading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Synthesizing...</span>
          </>
        ) : playing ? (
          <>
            <Square className="h-4 w-4 fill-current" />
            <span>Stop Tip</span>
          </>
        ) : (
          <>
            <Play className="h-4 w-4 fill-current" />
            <span>Play Coach Tip</span>
          </>
        )}
      </button>
    </div>
  );
}
