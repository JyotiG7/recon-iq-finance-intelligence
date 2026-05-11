import { useCallback, useEffect, useRef, useState } from "react";

type SR = any;

export function useSpeechRecognition({
  onResult,
  onFinal,
  lang = "en-US",
}: {
  onResult?: (text: string, isFinal: boolean) => void;
  onFinal?: (text: string) => void;
  lang?: string;
}) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<SR | null>(null);

  useEffect(() => {
    const Ctor =
      (typeof window !== "undefined" &&
        ((window as any).SpeechRecognition ||
          (window as any).webkitSpeechRecognition)) ||
      null;
    setSupported(!!Ctor);
  }, []);

  const start = useCallback(() => {
    setError(null);
    const Ctor =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;
    if (!Ctor) {
      setError("Voice input is not supported in this browser.");
      return;
    }
    try {
      const rec: SR = new Ctor();
      rec.lang = lang;
      rec.continuous = false;
      rec.interimResults = true;
      rec.maxAlternatives = 1;

      let finalText = "";

      rec.onstart = () => setListening(true);
      rec.onerror = (e: any) => {
        setError(e?.error || "voice-error");
        setListening(false);
      };
      rec.onend = () => {
        setListening(false);
        if (finalText.trim()) onFinal?.(finalText.trim());
      };
      rec.onresult = (e: any) => {
        let interim = "";
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const res = e.results[i];
          if (res.isFinal) finalText += res[0].transcript;
          else interim += res[0].transcript;
        }
        onResult?.(finalText + interim, !!finalText && !interim);
      };

      recRef.current = rec;
      rec.start();
    } catch (err: any) {
      setError(err?.message ?? "voice-error");
    }
  }, [lang, onFinal, onResult]);

  const stop = useCallback(() => {
    try {
      recRef.current?.stop();
    } catch {}
  }, []);

  useEffect(() => () => {
    try { recRef.current?.abort(); } catch {}
  }, []);

  return { supported, listening, error, start, stop };
}
