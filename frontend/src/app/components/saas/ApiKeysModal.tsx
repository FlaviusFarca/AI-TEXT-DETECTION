"use client";

import React, { useState, useEffect } from "react";
import { X, Copy, Check, KeyRound, Plus, Terminal, ExternalLink, Code2 } from "lucide-react";
import axios from "axios";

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
  onToast?: (msg: string, type: "success" | "error" | "info") => void;
}

export function ApiKeysModal({
  isOpen,
  onClose,
  apiBaseUrl = "http://127.0.0.1:8000",
  onToast,
}: ApiKeysModalProps) {
  const [keys, setKeys] = useState<ApiKeyItem[]>([
    {
      id: "key_prod_1",
      name: "Default Production Key",
      key: "sk_live_4f8a29b19e2c401ab683b5",
      created_at: "2026-08-20",
      last_used: "Just now",
    },
  ]);
  const [newKeyName, setNewKeyName] = useState("");
  const [copiedKeyId, setCopiedKeyId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"keys" | "docs">("keys");

  // Close on Escape key
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && isOpen) onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  // Fetch keys from backend if available
  useEffect(() => {
    if (!isOpen) return;
    axios
      .get(`${apiBaseUrl}/api/saas/keys`)
      .then((res) => {
        if (res.data?.keys) setKeys(res.data.keys);
      })
      .catch(() => {
        // Fallback to local state if backend not reachable
      });
  }, [isOpen, apiBaseUrl]);

  if (!isOpen) return null;

  const handleCreateKey = async () => {
    const name = newKeyName.trim() || "New API Key";
    try {
      const res = await axios.post(`${apiBaseUrl}/api/saas/keys`, { name });
      setKeys((prev) => [...prev, res.data]);
      setNewKeyName("");
      if (onToast) onToast("New secret API key generated.", "success");
    } catch {
      // Offline fallback
      const fallbackKey: ApiKeyItem = {
        id: `key_${Date.now()}`,
        name,
        key: `sk_live_${Math.random().toString(36).substring(2, 14)}`,
        created_at: "Today",
        last_used: "Never",
      };
      setKeys((prev) => [...prev, fallbackKey]);
      setNewKeyName("");
      if (onToast) onToast("Secret API key generated.", "success");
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
          className="absolute top-4 sm:top-5 right-4 sm:right-5 p-2 rounded-xl text-[#475569] hover:text-[#0B2C6B] hover:bg-[#F0F4FA] transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-[#0B2C6B] focus-visible:outline-none"
        >
          <X size={20} />
        </button>

        {/* Header */}
        <div className="flex items-start sm:items-center gap-3 mb-5 pr-10">
          <div className="w-10 h-10 rounded-2xl bg-[#F0F4FA] text-[#0B2C6B] flex items-center justify-center shrink-0 mt-0.5 sm:mt-0 border border-[#0B2C6B]/15 shadow-2xs">
            <KeyRound size={20} />
          </div>
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#0A192F] leading-tight">Developer API &amp; Webhooks</h2>
            <p className="text-xs text-[#475569] mt-0.5">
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
                ? "border-[#0B2C6B] text-[#0B2C6B]"
                : "border-transparent text-[#475569] hover:text-[#0A192F]"
            }`}
          >
            Secret API Keys ({keys.length})
          </button>
          <button
            onClick={() => setActiveTab("docs")}
            className={`pb-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === "docs"
                ? "border-[#0B2C6B] text-[#0B2C6B]"
                : "border-transparent text-[#475569] hover:text-[#0A192F]"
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
                className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200/80 text-xs focus:outline-none focus:ring-2 focus:ring-[#0B2C6B]"
              />
              <button
                onClick={handleCreateKey}
                className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B2C6B] text-white text-xs font-semibold hover:bg-[#071E4A] transition-colors cursor-pointer shadow-2xs whitespace-nowrap active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-[#0B2C6B]"
              >
                <Plus size={14} />
                Generate Key
              </button>
            </div>

            {/* Keys Table */}
            <div className="border border-slate-200/80 rounded-2xl overflow-hidden shadow-2xs">
              <div className="divide-y divide-slate-100">
                {keys.map((k) => (
                  <div key={k.id} className="p-3.5 flex items-center justify-between gap-3 hover:bg-[#F8FAFC]">
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-xs text-[#0A192F] truncate">{k.name}</div>
                      <div className="font-mono text-[11px] text-[#475569] mt-0.5 select-all">
                        {k.key}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-[#475569] hidden sm:inline">
                        Created: {k.created_at}
                      </span>
                      <button
                        onClick={() => handleCopy(k.id, k.key)}
                        aria-label="Copy API key"
                        className="p-1.5 rounded-lg border border-slate-200/80 hover:border-[#0B2C6B] hover:bg-[#F0F4FA] text-[#0A192F] hover:text-[#0B2C6B] transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-[#0B2C6B]"
                        title="Copy Key"
                      >
                        {copiedKeyId === k.id ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Code Snippets */}
        {activeTab === "docs" && (
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between text-xs font-bold text-[#0A192F] mb-1.5">
                <span className="flex items-center gap-1.5">
                  <Terminal size={13} className="text-[#0B2C6B]" />
                  cURL Request
                </span>
                <button
                  onClick={() => handleCopy("curl", curlSnippet)}
                  className="text-[11px] text-[#0B2C6B] hover:underline flex items-center gap-1 cursor-pointer font-medium"
                >
                  {copiedKeyId === "curl" ? <Check size={12} /> : <Copy size={12} />}
                  Copy cURL
                </button>
              </div>
              <pre className="p-3.5 rounded-xl bg-[#0A192F] text-slate-100 font-mono text-[11px] overflow-x-auto leading-relaxed border border-slate-800">
                {curlSnippet}
              </pre>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs font-bold text-[#0A192F] mb-1.5">
                <span className="flex items-center gap-1.5">
                  <Code2 size={13} className="text-[#0B2C6B]" />
                  Python (requests)
                </span>
                <button
                  onClick={() => handleCopy("python", pythonSnippet)}
                  className="text-[11px] text-[#0B2C6B] hover:underline flex items-center gap-1 cursor-pointer font-medium"
                >
                  {copiedKeyId === "python" ? <Check size={12} /> : <Copy size={12} />}
                  Copy Python
                </button>
              </div>
              <pre className="p-3.5 rounded-xl bg-[#0A192F] text-slate-100 font-mono text-[11px] overflow-x-auto leading-relaxed border border-slate-800">
                {pythonSnippet}
              </pre>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-[#475569]">
          <span>Rate Limit: 120 requests / minute</span>
          <a
            href="http://127.0.0.1:8000/docs"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#0B2C6B] hover:underline font-semibold flex items-center gap-1 focus-visible:ring-2 focus-visible:ring-[#0B2C6B] rounded"
          >
            Open Interactive OpenAPI Docs
            <ExternalLink size={12} />
          </a>
        </div>
      </div>
    </div>
  );
}
