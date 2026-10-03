/**
 * TextScan — Static Asset Path Utility
 * Ensures static assets resolve cleanly even when deployed under a subpath or custom basePath.
 */

export function getAssetPath(path: string): string {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return `${basePath}${cleanPath}`;
}

export const ASSET_PATHS = {
  icon: getAssetPath("/brand/icon.png"),
  verificationSeal: getAssetPath("/brand/verification_seal.png"),
  inspectorEmpty: getAssetPath("/brand/inspector_empty.png"),
  authVault: getAssetPath("/brand/auth_vault.png"),
  apiKeyMark: getAssetPath("/brand/api_key_mark.png"),
  models: {
    v2: getAssetPath("/brand/model_v2.png"),
    v1: getAssetPath("/brand/model_v1.png"),
    rf: getAssetPath("/brand/model_rf.png"),
  },
  tabs: {
    text: getAssetPath("/brand/tab_text.png"),
    file: getAssetPath("/brand/tab_upload.png"),
    guide: getAssetPath("/brand/tab_guide.png"),
    metrics: getAssetPath("/brand/tab_metrics.png"),
  },
  marks: {
    guardrails: getAssetPath("/brand/mark_guardrails.jpg"),
    blueprint: getAssetPath("/brand/mark_blueprint.jpg"),
    inspector: getAssetPath("/brand/mark_inspector.jpg"),
    history: getAssetPath("/brand/mark_history.jpg"),
    cpu: getAssetPath("/brand/mark_cpu.jpg"),
    validated: getAssetPath("/brand/mark_validated.jpg"),
  },
} as const;
