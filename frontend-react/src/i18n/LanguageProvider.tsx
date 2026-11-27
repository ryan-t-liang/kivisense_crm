import { createContext, Fragment, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { getActiveLocale, readStoredLocale, setActiveLocale, storeLocale, type AppLocale } from "./locale";

type LanguageContextValue = { locale: AppLocale; setLocale: (locale: AppLocale) => void };
const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<AppLocale>(() => { const initial = readStoredLocale(); setActiveLocale(initial); return initial; });
  useEffect(() => { document.documentElement.lang = locale; }, [locale]);
  const value = useMemo<LanguageContextValue>(() => ({
    locale,
    setLocale: (next) => { if (next === getActiveLocale()) return; setActiveLocale(next); storeLocale(next); setLocaleState(next); },
  }), [locale]);
  return <LanguageContext.Provider value={value}><Fragment key={locale}>{children}</Fragment></LanguageContext.Provider>;
}

export function useLanguage() {
  const value = useContext(LanguageContext);
  if (!value) throw new Error("useLanguage must be used inside LanguageProvider");
  return value;
}

export function useOptionalLanguage() {
  return useContext(LanguageContext);
}
