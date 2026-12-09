import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { getPreference, setPreference } from "@/services/auth-storage";
import { translate, type Language, type StringKey } from "@/utils/i18n";

export type TextSize = "normal" | "large" | "xlarge";

type Prefs = {
  ready: boolean;
  textSize: TextSize;
  language: Language;
  tourSeen: boolean;
  setTextSize: (s: TextSize) => void;
  setLanguage: (l: Language) => void;
  setTourSeen: (v: boolean) => void;
  t: (key: StringKey, vars?: Record<string, string | number>) => string;
};

const Ctx = createContext<Prefs | null>(null);

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [textSize, setTextSizeState] = useState<TextSize>("normal");
  const [language, setLanguageState] = useState<Language>("en");
  const [tourSeen, setTourSeenState] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [s, l, t] = await Promise.all([getPreference("textSize"), getPreference("language"), getPreference("tourSeen")]);
        if (s === "large" || s === "xlarge" || s === "normal") setTextSizeState(s);
        if (l === "fil" || l === "en") setLanguageState(l);
        setTourSeenState(t === "1");
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const setTextSize = useCallback((s: TextSize) => {
    setTextSizeState(s);
    void setPreference("textSize", s);
  }, []);
  const setLanguage = useCallback((l: Language) => {
    setLanguageState(l);
    void setPreference("language", l);
  }, []);
  const setTourSeen = useCallback((v: boolean) => {
    setTourSeenState(v);
    void setPreference("tourSeen", v ? "1" : "0");
  }, []);
  const t = useCallback((key: StringKey, vars?: Record<string, string | number>) => translate(language, key, vars), [language]);

  const value = useMemo(
    () => ({ ready, textSize, language, tourSeen, setTextSize, setLanguage, setTourSeen, t }),
    [ready, textSize, language, tourSeen, setTextSize, setLanguage, setTourSeen, t],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePrefs(): Prefs {
  const v = useContext(Ctx);
  if (!v) throw new Error("usePrefs must be used inside PreferencesProvider");
  return v;
}
