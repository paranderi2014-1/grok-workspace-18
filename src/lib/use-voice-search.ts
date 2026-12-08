import { useCallback, useEffect, useRef, useState } from "react";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const commaIdx = result.indexOf(",");
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error("No se pudo leer el audio grabado."));
    reader.readAsDataURL(blob);
  });
}

function mapMicError(err: unknown): string {
  const name = err instanceof DOMException ? err.name : "";
  const msg = err instanceof Error ? err.message : String(err);
  if (name === "NotAllowedError" || name === "PermissionDeniedError" || msg === "not-allowed") {
    return "Permiso de micrófono denegado. Habilitá el micrófono en tu navegador para dictar consultas.";
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError" || msg === "audio-capture") {
    return "No se detectó ningún micrófono disponible en este dispositivo.";
  }
  if (name === "NotReadableError") {
    return "El micrófono está siendo utilizado por otra aplicación.";
  }
  if (msg === "no-speech") {
    return "No se detectó voz. Intentá hablar más cerca del micrófono.";
  }
  return msg || "No se pudo iniciar el dictado por voz.";
}

export interface UseVoiceSearchOptions {
  onTranscriptUpdate: (text: string, isFinal: boolean) => void;
  onAutoSubmit?: (finalText: string) => void;
}

export function useVoiceSearch({
  onTranscriptUpdate,
  onAutoSubmit,
}: UseVoiceSearchOptions) {
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [interimText, setInterimText] = useState("");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [modeLabel, setModeLabel] = useState<"speech-api" | "audio-upload" | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<number | null>(null);
  const autoSubmitFlagRef = useRef(false);
  const latestFinalRef = useRef("");
  const latestCombinedRef = useRef("");

  const cleanupMedia = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        /* ignore */
      }
      recognitionRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      cleanupMedia();
    };
  }, [cleanupMedia]);

  const stopListening = useCallback(
    (autoSubmit = false) => {
      autoSubmitFlagRef.current = autoSubmit;
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        recorderRef.current.stop();
        setIsListening(false);
        return;
      }
      const captured = (latestCombinedRef.current || latestFinalRef.current).trim();
      if (captured) {
        latestFinalRef.current = captured;
        onTranscriptUpdate(captured, true);
      }
      cleanupMedia();
      setIsListening(false);
      setInterimText("");
      if (autoSubmit && captured && onAutoSubmit) {
        onAutoSubmit(captured);
      }
    },
    [cleanupMedia, onAutoSubmit, onTranscriptUpdate],
  );

  const startListening = useCallback(
    async (baseText: string, autoSubmitOnStop = false) => {
      if (isListening || isTranscribing) return;
      setVoiceError(null);
      setInterimText("");
      setElapsedSeconds(0);
      latestFinalRef.current = baseText.trim();
      latestCombinedRef.current = baseText.trim();
      autoSubmitFlagRef.current = autoSubmitOnStop;

      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        setVoiceError("Este navegador no admite acceso al micrófono.");
        return;
      }

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;
      } catch (err) {
        setVoiceError(mapMicError(err));
        return;
      }

      timerRef.current = window.setInterval(() => {
        setElapsedSeconds((s) => s + 1);
      }, 1000);

      const SpeechCtor = getSpeechRecognitionCtor();
      if (SpeechCtor) {
        try {
          const recognition = new SpeechCtor();
          recognition.lang = "es-PY";
          recognition.continuous = true;
          recognition.interimResults = true;
          recognitionRef.current = recognition;
          setModeLabel("speech-api");
          setIsListening(true);

          let accumulated = baseText.trim();

          recognition.onresult = (event) => {
            let interim = "";
            let finalSegment = "";
            for (let i = event.resultIndex; i < event.results.length; i += 1) {
              const res = event.results[i];
              const txt = res[0]?.transcript ?? "";
              if (res.isFinal) {
                finalSegment += `${txt} `;
              } else {
                interim += txt;
              }
            }
            if (finalSegment.trim()) {
              accumulated = [accumulated, finalSegment.trim()].filter(Boolean).join(" ");
              latestFinalRef.current = accumulated;
              latestCombinedRef.current = accumulated;
              onTranscriptUpdate(accumulated, true);
            }
            const cleanInterim = interim.trim();
            setInterimText(cleanInterim);
            if (cleanInterim) {
              const combined = [accumulated, cleanInterim].filter(Boolean).join(" ");
              latestCombinedRef.current = combined;
              onTranscriptUpdate(combined, false);
            }
          };

          recognition.onerror = (ev) => {
            if (ev.error !== "aborted") {
              setVoiceError(mapMicError(new Error(ev.error)));
            }
            cleanupMedia();
            setIsListening(false);
            setInterimText("");
          };

          recognition.onend = () => {
            const finalText = (latestCombinedRef.current || latestFinalRef.current).trim();
            if (finalText) {
              onTranscriptUpdate(finalText, true);
            }
            cleanupMedia();
            setIsListening(false);
            setInterimText("");
            if (autoSubmitFlagRef.current && finalText && onAutoSubmit) {
              autoSubmitFlagRef.current = false;
              onAutoSubmit(finalText);
            }
          };

          recognition.start();
          return;
        } catch {
          // Fall through to MediaRecorder fallback
          recognitionRef.current = null;
        }
      }

      // Fallback: MediaRecorder + /api/transcribe
      if (typeof MediaRecorder === "undefined") {
        cleanupMedia();
        setVoiceError("El navegador no admite dictado ni grabación de audio.");
        return;
      }

      try {
        const preferredMime = MediaRecorder.isTypeSupported("audio/webm")
          ? "audio/webm"
          : MediaRecorder.isTypeSupported("audio/mp4")
            ? "audio/mp4"
            : "";
        const recorder = preferredMime
          ? new MediaRecorder(stream, { mimeType: preferredMime })
          : new MediaRecorder(stream);
        chunksRef.current = [];
        recorderRef.current = recorder;
        setModeLabel("audio-upload");
        setIsListening(true);

        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) {
            chunksRef.current.push(ev.data);
          }
        };

        recorder.onstop = async () => {
          const mime = recorder.mimeType || "audio/webm";
          const blob = new Blob(chunksRef.current, { type: mime });
          chunksRef.current = [];
          recorderRef.current = null;
          cleanupMedia();
          setIsListening(false);

          if (blob.size === 0) return;
          setIsTranscribing(true);
          try {
            const audioBase64 = await blobToBase64(blob);
            const res = await fetch("/api/transcribe", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ audioBase64, mimeType: mime }),
            });
            const data = (await res.json()) as { transcript?: string; error?: string };
            if (!res.ok) {
              setVoiceError(data.error || "No se pudo transcribir el audio.");
              return;
            }
            const transcript = (data.transcript ?? "").trim();
            if (transcript) {
              const combined = [baseText.trim(), transcript].filter(Boolean).join(" ");
              latestFinalRef.current = combined;
              onTranscriptUpdate(combined, true);
              if (autoSubmitFlagRef.current && onAutoSubmit) {
                autoSubmitFlagRef.current = false;
                onAutoSubmit(combined);
              }
            }
          } catch (err) {
            setVoiceError(
              err instanceof Error ? err.message : "Error de red al transcribir dictado.",
            );
          } finally {
            setIsTranscribing(false);
          }
        };

        recorder.start();
      } catch (err) {
        cleanupMedia();
        setIsListening(false);
        setVoiceError(mapMicError(err));
      }
    },
    [cleanupMedia, isListening, isTranscribing, onAutoSubmit, onTranscriptUpdate],
  );

  return {
    isListening,
    isTranscribing,
    interimText,
    elapsedSeconds,
    voiceError,
    modeLabel,
    startListening,
    stopListening,
    clearVoiceError: () => setVoiceError(null),
  };
}
