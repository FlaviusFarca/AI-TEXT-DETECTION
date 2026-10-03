"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { X, Copy, Check, KeyRound, Plus, Terminal, ExternalLink, Code2, Eye, EyeOff, Loader2 } from "lucide-react";
import axios from "axios";
import { apiClient, extractErrorMessage, getSessionEphemeralApiKey, setSessionEphemeralApiKey } from "../../services/api";
import { RATE_LIMIT_PER_MINUTE } from "../../constants/config";
import { ASSET_PATHS } from "../../utils/assets";
import { useFocusTrap } from "../../hooks/useFocusTrap";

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

export function ApiKeysModal({
  isOpen,
  onClose,
  apiBaseUrl,
  rateLimit = RATE_LIMIT_PER_MINUTE,
  onToast,
}: ApiKeysModalProps) {
  const [keys, setKeys] = useState<ApiKeyItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [newKeyName, setNewKeyName] = useState("");
  const [copiedKeyId, setCopiedKeyId] = useState<string | null>(null);
  const [visibleKeyIds, setVisibleKeyIds] = useState<Record<string, boolean>>({});
  const [activeTab, setActiveTab] = useState<"keys" | "docs">("keys");
  const [ephemeralKeyInput, setEphemeralKeyInput] = useState("");
  const [activeEphemeralKey, setActiveEphemeralKey] = useState<string | null>(() => getSessionEphemeralApiKey());
  const modalRef = useFocusTrap(isOpen, onClose);

  // Close on Escape key
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && isOpen) onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  // Fetch keys from backend via authenticated apiClient
  useEffect(() => {
    if (!isOpen) return;
    const controller = new AbortController();
    setIsLoading(true);
    setErrorMessage(null);

    apiClient
      .get<{ keys: ApiKeyItem[] }>("/api/saas/keys", { signal: controller.signal })
      .then((res) => {
        if (res.data?.keys && Array.isArray(res.data.keys)) {
          setKeys(res.data.keys);
        }
      })
      .catch((err) => {
        if (axios.isCancel(err)) return;
        if (err?.response?.status === 401) {
          setErrorMessage("Authentication required. Please sign in to view and create secret API keys.");
        } else {
          setErrorMessage("Could not load API keys from the server. Check your connection or sign in.");
        }
      })
      .finally(() => {
        setIsLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const toggleKeyVisibility = (id: string) => {
    setVisibleKeyIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCreateKey = async () => {
    const name = newKeyName.trim() || "New API Key";
    try {
      const res = await apiClient.post<ApiKeyItem>("/api/saas/keys", { name });
      setKeys((prev) => [...prev, res.data]);
      setNewKeyName("");
      setErrorMessage(null);
      if (onToast) onToast("New secret API key generated.", "success");
    } catch (err: unknown) {
      const msg = extractErrorMessage(err) || "Failed to generate API key. Please sign in or check server status.";
      if (onToast) onToast(msg, "error");
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setCopiedKeyId(id);
        if (onToast) onToast("API Key copied to clipboard.", "info");
        setTimeout(() => setCopiedKeyId(null), 2000);
      } else {
        if (onToast) onToast("Clipboard access unavailable in this environment.", "error");
      }
    } catch {
      if (onToast) onToast("Failed to copy API key: permission denied.", "error");
    }
  };

  const handleApplyEphemeralKey = () => {
    const trimmed = ephemeralKeyInput.trim();
    if (!trimmed) return;
    setSessionEphemeralApiKey(trimmed);
    setActiveEphemeralKey(trimmed);
    setEphemeralKeyInput("");
    if (onToast) onToast("Ephemeral custom API key applied in-memory (no storage).", "success");
  };

  const handleClearEphemeralKey = () => {
    setSessionEphemeralApiKey(null);
    setActiveEphemeralKey(null);
    if (onToast) onToast("Ephemeral session API key removed.", "info");
  };

  const effectiveApiBaseUrl =
    apiBaseUrl ||
    (typeof window !== "undefined"
      ? process.env.NEXT_PUBLIC_API_URL || window.location.origin
      : "http://localhost:8000");

  const isMaskedKey = (keyStr: string) => !keyStr || keyStr.includes("•") || keyStr.endsWith("...");

  const primaryKey =
    (activeEphemeralKey && !isMaskedKey(activeEphemeralKey) && activeEphemeralKey) ||
    keys.find((k) => !isMaskedKey(k.key))?.key ||
    "YOUR_SECRET_API_KEY";

  const curlSnippet = `curl -X POST "${effectiveApiBaseUrl}/api/detect" \\
  -H "Authorization: Bearer ${primaryKey}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "text": "Your document text here...",
    "models": ["v2"],
    "threshold": 0.5
  }'`;

  const pythonSnippet = `import requests

url = "${effectiveApiBaseUrl}/api/detect"
headers = {
    "Authorization": "Bearer ${primaryKey}",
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
      <div
        ref={modalRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="api-keys-modal-title"
        className="relative w-full max-w-3xl bg-white border border-[#D5E1F2] rounded-2xl sm:rounded-3xl shadow-2xl p-4 sm:p-8 z-10 overflow-y-auto max-h-[92vh] my-auto animate-in fade-in zoom-in-95 duration-200 focus:outline-none"
      >
        
        {/* Close Button */}
        <button
          onClick={onClose}
          aria-label="Close API keys modal"
          className="absolute top-4 sm:top-5 right-4 sm:right-5 p-2 rounded-xl text-slate-400 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:outline-none"
        >
          <X size={20} />
        </button>

        {/* Header */}
        <div className="flex items-start sm:items-center gap-3.5 mb-5 pr-10">
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white p-1.5 flex items-center justify-center shrink-0 mt-0.5 sm:mt-0 border border-slate-200/90 shadow-2xs overflow-hidden">
            <Image
              src={ASSET_PATHS.apiKeyMark}
              alt="Developer API Key Vault"
              width={64}
              height={64}
              className="w-full h-full object-contain"
            />
          </div>
          <div>
            <h2 id="api-keys-modal-title" className="font-display text-lg sm:text-xl font-bold text-[#0F172A] leading-tight">Developer API &amp; Webhooks</h2>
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

            {/* Error / Auth Notice */}
            {errorMessage && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200/80 flex items-start gap-2.5 text-xs text-amber-800">
                <div className="w-4 h-4 rounded-xs overflow-hidden shrink-0 mt-0.5 shadow-2xs">
                  <Image
                    src={ASSET_PATHS.marks.guardrails}
                    alt="Notice"
                    width={16}
                    height={16}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div>
                  <div className="font-semibold">{errorMessage}</div>
                  <div className="text-[11px] text-amber-700 mt-0.5">
                    Keys generated through the API allow programmatic access with dedicated quota limits.
                  </div>
                </div>
              </div>
            )}

            {/* Keys Table / State */}
            {isLoading ? (
              <div className="p-8 border border-slate-200/80 rounded-2xl flex flex-col items-center justify-center gap-2 text-slate-500 text-xs">
                <Loader2 size={18} className="animate-spin text-[#4F46E5]" />
                <span>Loading secret API keys...</span>
              </div>
            ) : keys.length === 0 && !errorMessage ? (
              <div className="p-8 border border-dashed border-slate-200 rounded-2xl flex flex-col items-center justify-center gap-2 text-center">
                <div className="w-8 h-8 rounded-lg overflow-hidden shrink-0 opacity-70">
                  <Image
                    src={ASSET_PATHS.apiKeyMark}
                    alt="No Keys"
                    width={32}
                    height={32}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="text-xs font-semibold text-slate-700">No API keys generated yet</div>
                <div className="text-[11px] text-slate-400 max-w-xs">
                  Enter a label above and click &quot;Generate Key&quot; to provision a secret key for external scripts and pipelines.
                </div>
              </div>
            ) : keys.length > 0 ? (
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
                          <button
                            type="button"
                            onClick={() => {
                              if (isMaskedKey(k.key)) {
                                if (onToast) onToast("Full secret key is not stored for security. Enter your key in the custom field below.", "info");
                                return;
                              }
                              setSessionEphemeralApiKey(k.key);
                              setActiveEphemeralKey(k.key);
                              if (onToast) onToast(`Applied "${k.name}" as active session key.`, "success");
                            }}
                            title={isMaskedKey(k.key) ? "Full plaintext key is only shown once at creation. Paste your saved key below to use as session key." : "Use as in-memory session key"}
                            aria-label={`Use ${k.name} as active session key`}
                            className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors flex items-center gap-1 focus-visible:ring-2 focus-visible:ring-slate-900 ${
                              isMaskedKey(k.key)
                                ? "border-slate-200 text-slate-400 bg-slate-50 cursor-not-allowed opacity-75"
                                : activeEphemeralKey === k.key
                                ? "bg-emerald-50 text-emerald-700 border-emerald-300 cursor-pointer"
                                : "border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                            }`}
                          >
                            {activeEphemeralKey === k.key ? (
                              <>
                                <Check size={12} className="text-emerald-600" />
                                <span>Active</span>
                              </>
                            ) : (
                              <span>Use as session key</span>
                            )}
                          </button>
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
            ) : null}

            {/* Ephemeral Custom Key (In-Memory Only, Zero Storage) */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-2.5 mt-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <KeyRound size={15} className="text-slate-600" />
                  <span className="text-xs font-bold text-[#0F172A]">
                    Manual Ephemeral Key (In-Memory Session Only)
                  </span>
                </div>
                {activeEphemeralKey ? (
                  <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                    <Check size={11} /> Active in Memory
                  </span>
                ) : (
                  <span className="text-[10.5px] text-slate-400 font-medium">
                    No session key attached
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Manually attach a custom developer key for this session. Held strictly in JavaScript runtime memory and never saved to localStorage or cookies.
              </p>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="password"
                  placeholder="Paste custom API key (e.g. sk_live_...)"
                  value={ephemeralKeyInput}
                  onChange={(e) => setEphemeralKeyInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleApplyEphemeralKey();
                  }}
                  className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
                <button
                  type="button"
                  onClick={handleApplyEphemeralKey}
                  className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition-colors cursor-pointer shadow-xs whitespace-nowrap active:scale-[0.98]"
                >
                  Apply Key
                </button>
                {activeEphemeralKey && (
                  <button
                    type="button"
                    onClick={handleClearEphemeralKey}
                    className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-rose-600 hover:bg-rose-50 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap active:scale-[0.98]"
                  >
                    Clear Key
                  </button>
                )}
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
            href={`${effectiveApiBaseUrl}/docs`}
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
