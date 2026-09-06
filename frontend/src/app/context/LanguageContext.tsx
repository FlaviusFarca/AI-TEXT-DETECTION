"use client";

import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";

export type Language = "en" | "ro";

interface Translations {
  [key: string]: {
    en: string;
    ro: string;
  };
}

export const translations: Translations = {
  // Navigation
  "nav.text": { en: "Write / Paste text", ro: "Scrie / Lipește text" },
  "nav.file": { en: "Upload file", ro: "Încarcă fișier" },
  "nav.guide": { en: "Model Guide", ro: "Ghid Modele" },
  "nav.metrics": { en: "Performance Metrics", ro: "Metrice Performanță" },

  // Hero
  "hero.title": { en: "AI Generated Text Detection", ro: "Detecție Text Generat de AI" },
  "hero.subtitle": { 
    en: "Neural (RoBERTa) & Stylometric Forensics — Multi-model text verification studio with calibrated confidence scoring.", 
    ro: "Criminalistică Neurală (RoBERTa) & Stilometrică — Studio multi-model de verificare a textului cu scor calibrat de încredere." 
  },

  // Actions
  "action.detect": { en: "Detect text", ro: "Analizează textul" },
  "action.analyzing": { en: "Analyzing with forensic neural models...", ro: "Se analizează cu modelele criminalistice..." },
  "action.clear": { en: "Clear", ro: "Șterge" },
  "action.download_pdf": { en: "Download Signed PDF Report", ro: "Descarcă Raport PDF Semnat" },
  "action.share": { en: "Share Report", ro: "Distribuie Raportul" },
  "action.copy_md": { en: "Copy MD", ro: "Copiază MD" },
  "action.copy_json": { en: "Copy JSON", ro: "Copiază JSON" },

  // Verdicts
  "verdict.ai": { en: "AI-Generated", ro: "Generat de AI" },
  "verdict.human": { en: "Human-Written", ro: "Scris de Om" },
  "verdict.mixed": { en: "Mixed Origin", ro: "Origine Mixtă (Hibrid)" },

  // Inspector Tabs
  "inspector.overview": { en: "Overview", ro: "Privire de Ansamblu" },
  "inspector.sentences": { en: "Sentences", ro: "Fraze & Atenție" },
  "inspector.linguistics": { en: "Linguistics", ro: "Stilometrie & Lingvistică" },
  "inspector.progression": { en: "Progression", ro: "Curba de Evoluție" },

  // Auth & SaaS
  "auth.sign_in": { en: "Sign In", ro: "Autentificare" },
  "auth.sign_up": { en: "Create Account", ro: "Creează Cont" },
  "auth.logout": { en: "Sign Out", ro: "Deconectare" },
  "auth.guest": { en: "Guest Mode", ro: "Mod Vizitator" },
  "saas.pricing": { en: "Pricing & Plans", ro: "Planuri & Prețuri" },
  "saas.api_keys": { en: "API & Webhooks", ro: "Chei API & Webhooks" },
  "saas.history": { en: "Audit History", ro: "Istoric Verificări" },
};

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextType>({
  language: "en",
  setLanguage: () => {},
  t: (key: string) => key,
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>("en");

  useEffect(() => {
    const saved = localStorage.getItem("textscan_language") as Language;
    if (saved === "en" || saved === "ro") {
      setLanguageState(saved);
    }
  }, []);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem("textscan_language", lang);
  };

  const t = (key: string): string => {
    const item = translations[key];
    if (!item) return key;
    return item[language] || item.en || key;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
