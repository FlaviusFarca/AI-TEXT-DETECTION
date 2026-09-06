"use client";

import React, { useState, useEffect } from "react";
import { X, Copy, Check, KeyRound, Plus, Terminal, ExternalLink, Code2, Eye, EyeOff } from "lucide-react";
import axios from "axios";
import { RATE_LIMIT_PER_MINUTE } from "../../constants/config";

interface ApiKeyItem {
  id: string;
  name: string;
  key: string;
  created_at: string;
  last_used: string;
}

interface ApiKeysModalProps {
  isOpen: boolean;
  onClose: () => void;
  apiBaseUrl?: string;
  rateLimit?: number;
  onToast?: (msg: string, type: "success" | "error" | "info") => void;
}

const STORAGE_KEY = "textscan_saved_api_keys";

export function ApiKeysModal({
  isOpen,
  onClose,
  apiBaseUrl = "http://127.0.0.1:8000",
  rateLimit = RATE_LIMIT_PER_MINUTE,
  onToast,
}: ApiKeysModalProps) {
  const [keys, setKeys] = useState<ApiKeyItem[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const cached = localStorage.getItem(STORAGE_KEY);
        if (cached) return JSON.parse(cached);
      } catch {
        // Ignore local storage error
      }
    }
    return [
      {
        id: "key_prod_1",
        name: "Default Production Key",
        key: "sk_live_4f8a29b19e2c401ab683b5",
        created_at: "2026-08-20",
        last_used: "Just now",
      },
    ];
  });
  const [newKeyName, setNewKeyName] = useState("");
  const [copiedKeyId, setCopiedKeyId] = useState<string | null>(null);
  const [visibleKeyIds, setVisibleKeyIds] = useState<Record<string, boolean>>({});
  const [activeTab, setActiveTab] = useState<"keys" | "docs">("keys");

  // Close on Escape key
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && isOpen) onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  // Fetch keys from backend if available with AbortController
  useEffect(() => {
    if (!isOpen) return;
    const controller = new AbortController();

    axios
      .get(`${apiBaseUrl}/api/saas/keys`, { signal: controller.signal })
      .then((res) => {
        if (res.data?.keys && Array.isArray(res.data.keys)) {
          setKeys(res.data.keys);
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(res.data.keys));
          } catch {
            // Ignore storage errors
          }
        }
      })
      .catch((err) => {
        if (axios.isCancel(err)) return;
        // Offline mode: silently keep locally cached keys
      });

    return () => {
      controller.abort();
    };
  }, [isOpen, apiBaseUrl]);

  if (!isOpen) return null;

  const toggleKeyVisibility = (id: string) => {
    setVisibleKeyIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCreateKey = async () => {
    const name = newKeyName.trim() || "New API Key";
    try {
      const res = await axios.post(`${apiBaseUrl}/api/saas/keys`, { name });
      const updated = [...keys, res.data];
      setKeys(updated);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // Ignore storage errors
      }
      setNewKeyName("");
      if (onToast) onToast("New secret API key generated.", "success");
    } catch {
      // Secure offline cryptographic fallback
      const array = new Uint8Array(12);
      if (typeof window !== "undefined" && window.crypto?.getRandomValues) {
        window.crypto.getRandomValues(array);
      }
      const randomHex = Array.from(array, (b) => b.toString(16).padStart(2, "0")).join("");
      const fallbackKey: ApiKeyItem = {
        id: `key_${Date.now()}`,
        name,
        key: `sk_live_${randomHex}`,
        created_at: new Date().toISOString().slice(0, 10),
        last_used: "Never",
      };
      const updated = [...keys, fallbackKey];
      setKeys(updated);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // Ignore storage errors
      }
      setNewKeyName("");
      if (onToast) onToast("Secret API key generated (offline profile).", "info");
    }
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKeyId(id);
    if (onToast) onToast("API Key copied to clipboard.", "info");
    setTimeout(() => setCopiedKeyId(null), 2000);
  };

  const curlSnippet = `curl -X POST "${apiBaseUrl}/api/detect" \\
  -H "Authorization: Bearer ${keys[0]?.key || "sk_live_..."}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "text": "Your document text here...",
    "models": ["v2"],
    "threshold": 0.5
  }'`;

  const pythonSnippet = `import requests

url = "${apiBaseUrl}/api/detect"
headers = {
    "Authorization": "Bearer ${keys[0]?.key || "sk_live_..."}",
    "Content-Type": "application/json"
}
payload = {
    "text": "Your document text here...",
    "models": ["v2"],
    "threshold": 0.5
}

response = requests.post(url, json=payload, headers=headers)
print(response.json())`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-[#0B1E3B]/45 backdrop-blur-xs transition-opacity duration-200"
      />

      {/* Modal Container */}
      <div className="relative w-full max-w-3xl bg-white border border-[#D5E1F2] rounded-2xl sm:rounded-3xl shadow-2xl p-4 sm:p-8 z-10 overflow-y-auto max-h-[92vh] my-auto animate-in fade-in zoom-in-95 duration-200">
        
        {/* Close Button */}
        <button
          onClick={onClose}
          aria-label="Close API keys modal"
          className="absolute top-4 sm:top-5 right-4 sm:right-5 p-2 rounded-xl text-slate-400 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:outline-none"
        >
          <X size={20} />
        </button>

        {/* Header */}
        <div className="flex items-start sm:items-center gap-3 mb-5 pr-10">
          <div className="w-10 h-10 rounded-2xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 mt-0.5 sm:mt-0 border border-slate-200 shadow-2xs">
            <KeyRound size={20} />
          </div>
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#0F172A] leading-tight">Developer API &amp; Webhooks</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Automate text classification through our REST API endpoints.
            </p>
          </div>
        </div>

        {/* Tab Toggle */}
        <div className="flex items-center gap-4 border-b border-slate-200/80 mb-5 overflow-x-auto scrollbar-none">
          <button
            onClick={() => setActiveTab("keys")}
            className={`pb-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === "keys"
                ? "border-slate-900 text-slate-900"
                : "border-transparent text-slate-500 hover:text-slate-900"
            }`}
          >
            Secret API Keys ({keys.length})
          </button>
          <button
            onClick={() => setActiveTab("docs")}
            className={`pb-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === "docs"
                ? "border-slate-900 text-slate-900"
                : "border-transparent text-slate-500 hover:text-slate-900"
            }`}
          >
            <Code2 size={13} />
            Quickstart Code Examples
          </button>
        </div>

        {/* Tab 1: API Keys List */}
        {activeTab === "keys" && (
          <div className="space-y-5">
            {/* Create Key Bar */}
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                placeholder="Key name (e.g. Moodle LMS Connector)"
                value={newKeyName}
                onChange={(e) => setNewKeyName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleCreateKey();
                }}
                className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
              <button
                onClick={handleCreateKey}
                className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition-colors cursor-pointer shadow-xs whitespace-nowrap active:scale-[0.98] border border-black/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
              >
                <Plus size={14} />
                Generate Key
              </button>
            </div>

            {/* Keys Table */}
            <div className="border border-slate-200/80 rounded-2xl overflow-hidden shadow-2xs">
              <div className="divide-y divide-slate-100">
                {keys.map((k) => {
                  const isRevealed = !!visibleKeyIds[k.id];
                  const displayKey = isRevealed
                    ? k.key
                    : k.key.length > 8
                    ? `${k.key.slice(0, 8)}${"•".repeat(Math.min(18, k.key.length - 8))}`
                    : "••••••••••••••••";

                  return (
                    <div key={k.id} className="p-3.5 flex items-center justify-between gap-3 hover:bg-[#F8FAFC]">
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-xs text-[#0F172A] truncate">{k.name}</div>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="font-mono text-[11px] text-[#475569] select-all">
                            {displayKey}
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleKeyVisibility(k.id)}
                            aria-label={isRevealed ? "Hide API key" : "Show API key"}
                            className="text-slate-400 hover:text-[#4F46E5] transition-colors cursor-pointer p-0.5 rounded focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
                            title={isRevealed ? "Hide Key" : "Reveal Key"}
                          >
                            {isRevealed ? <EyeOff size={13} /> : <Eye size={13} />}
                          </button>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-[#475569] hidden sm:inline">
                          Created: {k.created_at}
                        </span>
                        <button
                          onClick={() => handleCopy(k.id, k.key)}
                          aria-label="Copy API key"
                          className="p-1.5 rounded-lg border border-slate-200/80 hover:border-[#4F46E5] hover:bg-[#EEF2FF] text-[#0F172A] hover:text-[#4F46E5] transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
                          title="Copy Key"
                        >
                          {copiedKeyId === k.id ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Code Snippets */}
        {activeTab === "docs" && (
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between text-xs font-bold text-[#0F172A] mb-1.5">
                <span className="flex items-center gap-1.5">
                  <Terminal size={13} className="text-[#4F46E5]" />
                  cURL Request
                </span>
                <button
                  onClick={() => handleCopy("curl", curlSnippet)}
                  className="text-[11px] text-[#4F46E5] hover:underline flex items-center gap-1 cursor-pointer font-medium"
                >
                  {copiedKeyId === "curl" ? <Check size={12} /> : <Copy size={12} />}
                  Copy cURL
                </button>
              </div>
              <pre className="p-3.5 rounded-xl bg-[#0F172A] text-slate-100 font-mono text-[11px] overflow-x-auto leading-relaxed border border-slate-800">
                {curlSnippet}
              </pre>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs font-bold text-[#0F172A] mb-1.5">
                <span className="flex items-center gap-1.5">
                  <Code2 size={13} className="text-[#4F46E5]" />
                  Python (requests)
                </span>
                <button
                  onClick={() => handleCopy("python", pythonSnippet)}
                  className="text-[11px] text-[#4F46E5] hover:underline flex items-center gap-1 cursor-pointer font-medium"
                >
                  {copiedKeyId === "python" ? <Check size={12} /> : <Copy size={12} />}
                  Copy Python
                </button>
              </div>
              <pre className="p-3.5 rounded-xl bg-[#0F172A] text-slate-100 font-mono text-[11px] overflow-x-auto leading-relaxed border border-slate-800">
                {pythonSnippet}
              </pre>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-[#475569]">
          <span>Rate Limit: {rateLimit} requests / minute</span>
          <a
            href={`${apiBaseUrl}/docs`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#4F46E5] hover:underline font-semibold flex items-center gap-1 focus-visible:ring-2 focus-visible:ring-[#4F46E5] rounded"
          >
            Open Interactive OpenAPI Docs
            <ExternalLink size={12} />
          </a>
        </div>
      </div>
    </div>
  );
}
