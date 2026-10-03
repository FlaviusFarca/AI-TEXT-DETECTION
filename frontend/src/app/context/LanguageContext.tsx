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

  // Hero & Header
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

  // Editor
  "editor.threshold_desc": {
    en: "Any text fragment with AI probability ≥ this threshold is flagged as artificially generated.",
    ro: "Orice fragment de text cu probabilitate AI ≥ acest prag este clasificat ca generat artificial.",
  },
  "loading.stage_0": {
    en: "Partitioning sliding text chunks...",
    ro: "Segmentare fragmente de text glisante...",
  },
  "loading.stage_1": {
    en: "Computing RoBERTa attention vectors...",
    ro: "Calculare vectori de atenție RoBERTa...",
  },
  "loading.stage_2": {
    en: "Correlating stylometric features...",
    ro: "Corelare caracteristici stilometrice...",
  },
  "loading.stage_3": {
    en: "Calibrating forensic certainty...",
    ro: "Calibrare certitudine criminalistică...",
  },
  "toast.offline": {
    en: "No internet connection. Your text has been safely preserved.",
    ro: "Conexiune internet indisponibilă. Textul dvs. este păstrat în siguranță.",
  },

  // Model Guide
  "guide.title": {
    en: "Model Architecture & Benchmark Specifications",
    ro: "Arhitectură Modele & Specificații Benchmark",
  },
  "guide.subtitle": {
    en: "Technical evaluation matrices, training distributions, and statistical boundary conditions for each forensic engine.",
    ro: "Matrice de evaluare tehnică, distribuții de antrenare și condiții limită statistice pentru fiecare motor criminalistic.",
  },
  "guide.matrix_title": {
    en: "Forensic Engine Comparative Matrix",
    ro: "Matrice Comparativă a Motoarelor Criminalistice",
  },
  "guide.scenarios_title": {
    en: "Scenario Recommendation Engine",
    ro: "Recomandare Inteligentă după Scenariu",
  },
  "guide.scenarios_subtitle": {
    en: "Select your evaluation context",
    ro: "Selectează contextul de evaluare",
  },
  "guide.guardrails_title": {
    en: "Methodological Guardrails & False-Positive Mitigation",
    ro: "Limite Metodologice & Prevenirea Fals-Pozitivelor",
  },
  "guide.recommended_strategy": {
    en: "Recommended Strategy:",
    ro: "Strategie Recomandată:",
  },
  "guide.validated": {
    en: "Empirically Validated",
    ro: "Validat Empiric",
  },

  // Cookie Notice
  "cookie.message": {
    en: "TextScan uses strictly essential technical session cookies for security, CSRF protection, and zero-retention analysis.",
    ro: "TextScan utilizează exclusiv cookie-uri tehnice esențiale pentru securitate, protecție CSRF și evaluare efemeră.",
  },
  "cookie.accept": {
    en: "Got it",
    ro: "Am înțeles",
  },

  // Result Cards
  "card.prob_ai_origin": {
    en: "Probability of AI Origin",
    ro: "Probabilitate de Origine AI",
  },
  "card.certainty": {
    en: "Certainty",
    ro: "Certitudine",
  },
  "card.actions": {
    en: "Actions",
    ro: "Acțiuni",
  },
  "card.export": {
    en: "Export",
    ro: "Exportă",
  },
  "card.share": {
    en: "Share Analysis",
    ro: "Distribuie Analiza",
  },
  "card.analyzed_across": {
    en: "Analyzed across",
    ro: "Analizat pe",
  },
  "card.fragment": {
    en: "fragment",
    ro: "fragment",
  },
  "card.fragments": {
    en: "fragments",
    ro: "fragmente",
  },
  "card.evaluated": {
    en: "evaluated",
    ro: "evaluate",
  },
  "card.no_threshold": {
    en: "No fragments exceeded threshold.",
    ro: "Niciun fragment nu a depășit pragul.",
  },

  // Auth & SaaS
  "auth.sign_in": { en: "Sign In", ro: "Autentificare" },
  "auth.sign_up": { en: "Create Account", ro: "Creează Cont" },
  "auth.logout": { en: "Sign Out", ro: "Deconectare" },
  "auth.guest": { en: "Guest Mode", ro: "Mod Vizitator" },
  "auth.email": { en: "Email Address", ro: "Adresă de Email" },
  "auth.password": { en: "Password", ro: "Parolă" },
  "auth.full_name": { en: "Full Name", ro: "Nume Complet" },
  "saas.pricing": { en: "Pricing & Plans", ro: "Planuri & Prețuri" },
  "saas.api_keys": { en: "API & Webhooks", ro: "Chei API & Webhooks" },
  "saas.history": { en: "Audit History", ro: "Istoric Verificări" },

  // Pricing Modal
  "pricing.title": { en: "Calibrated Detection Plans", ro: "Planuri de Detecție Calibrate" },
  "pricing.subtitle": { en: "Select the forensic tier that matches your research or organization workload.", ro: "Selectează nivelul criminalistic potrivit pentru cercetare sau volum organizațional." },
  "pricing.monthly": { en: "Monthly", ro: "Lunar" },
  "pricing.annual": { en: "Annual (Save 20%)", ro: "Anual (Economisește 20%)" },
  "pricing.starter_plan": { en: "Free Starter", ro: "Starter Gratuit" },
  "pricing.pro_plan": { en: "Pro Researcher", ro: "Pro Cercetător" },
  "pricing.institutional_plan": { en: "Institutional & Lab", ro: "Instituțional & Laborator" },
  "pricing.current_plan": { en: "Current Plan", ro: "Plan Curent" },
  "pricing.upgrade_plan": { en: "Upgrade Plan", ro: "Schimbă Planul" },

  // API Keys Modal
  "api_keys.title": { en: "Developer API Keys", ro: "Chei API Dezvoltator" },
  "api_keys.subtitle": { en: "Integrate TextScan directly into your LMS, editorial pipeline, or research scripts.", ro: "Integrează TextScan direct în LMS, pipeline editorial sau scripturi de cercetare." },
  "api_keys.create": { en: "Create New Key", ro: "Creează Cheie Nouă" },
  "api_keys.name_placeholder": { en: "Key name (e.g. Production CI/CD)", ro: "Nume cheie (ex: CI/CD Producție)" },
  "api_keys.rate_limit_info": { en: "Default quota: 120 req/min with burst buffer", ro: "Cotă implicită: 120 cereri/min cu buffer burst" },

  // File Upload Tab
  "file_tab.drop_title": { en: "Drop documents to analyze", ro: "Trage documentele pentru analiză" },
  "file_tab.drop_desc": { en: "Supports PDF, DOCX, TXT, CSV up to 25 MB each", ro: "Suportă PDF, DOCX, TXT, CSV până la 25 MB fiecare" },
  "file_tab.browse_files": { en: "Browse files", ro: "Selectează fișiere" },
  "file_tab.batch_scan": { en: "Run Batch Forensic Scan", ro: "Rulează Scanare Criminalistică Batch" },
  "file_tab.clear_files": { en: "Clear All", ro: "Șterge Tot" },
  "file_tab.export_csv": { en: "Export CSV", ro: "Exportă CSV" },
  "file_tab.export_txt": { en: "Export TXT", ro: "Exportă TXT" },

  // History Drawer
  "history.title": { en: "Verification Audit Trail", ro: "Jurnal de Verificare Criminalistică" },
  "history.empty": { en: "No evaluations recorded yet.", ro: "Nicio evaluare înregistrată încă." },
  "history.clear": { en: "Clear History", ro: "Șterge Istoric" },
  "history.restore": { en: "Load Text", ro: "Încarcă Text" },
};

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextType>({
  language: "en",
  setLanguage: () => {},
  t: (key: string) => translations[key]?.en || key,
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>("en");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("textscan_language") as Language;
      if (saved === "en" || saved === "ro") {
        setLanguageState(saved);
      }
    } catch {}
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("textscan_language", language);
    } catch {}
  }, [language]);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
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
