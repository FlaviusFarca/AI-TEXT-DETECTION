# TextScan AI Forensic Studio — Frontend

High-precision AI-generated text detection, neural confidence attribution, and stylometric linguistics analysis interface. Built with modern Next.js 15 (App Router), React 19, Tailwind CSS v4, and Lucide primitives.

---

## 🚀 Key Capabilities

- **Multi-Model Forensic Verification**: Dual neural transformers (RoBERTa v1 for ChatGPT, RoBERTa v2 for multi-LLM detection) paired with Random Forest stylometric linguistic analysis.
- **Deep Text Inspection**: Token-level confidence attribution, sentence-level forensic highlight map, and sequential progression analysis.
- **Batch Document Analysis**: Multi-file dropzone supporting PDF, Word (`.docx`), CSV, and TXT with bulk quota tracking and CSV report export.
- **Auditable Cryptographic Registry**: Public SHA-256 certificate verification page (`/verify/[hash]`) ensuring tamper-evident report validation.
- **Developer SaaS Management**: Ephemeral and persistent API key lifecycle, token management, plan tiers, and interactive cURL / Python code snippets.
- **Privacy Assurance**: Ephemeral evaluation guarantees with zero-retention privacy policy and client-side sanitization.

---

## 🛠️ Tech Stack & Dependencies

| Layer | Technologies |
|---|---|
| **Framework** | Next.js 15.2.9 (App Router, Server & Client Components) |
| **UI Library** | React 19, Tailwind CSS v4, Lucide React Icons |
| **Data Visualization** | Recharts (Forensic progression and token distribution) |
| **HTTP Client** | Axios with interceptors and CSRF / Bearer / Cookie handling |
| **Testing** | Vitest, Happy-DOM, Testing Library, Playwright E2E |

---

## 📦 Getting Started

### 1. Prerequisites
- Node.js 20+ and npm 10+
- Running TextScan API backend (FastAPI on `http://localhost:8000`)

### 2. Environment Configuration
Create a `.env.local` file in the `frontend` root:
```bash
NEXT_PUBLIC_API_URL=http://localhost:8000
```

### 3. Installation
```bash
npm ci
```

### 4. Running the Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🧪 Testing & Quality Assurance

- **Unit & Component Tests (Vitest)**:
  ```bash
  npm test
  ```
- **Watch Mode**:
  ```bash
  npm run test:watch
  ```
- **Linting**:
  ```bash
  npm run lint
  ```
- **Production Build Check**:
  ```bash
  npm run build
  ```

---

## 🏛️ Project Directory Structure

```
frontend/src/app/
├── components/
│   ├── common/              # ModelSelector, ThresholdSlider, MetricBadge
│   ├── file-tab/            # FileUploadTab, dropzone, batch table
│   ├── guide-tab/           # ModelGuideTab (architectures, benchmarks)
│   ├── layout/              # AppShell, SaaSTopNavbar, NavigationTabs
│   ├── metrics-tab/         # BenchmarkMetricsTab (ROC, confusion matrix)
│   ├── saas/                # AuthModal, ApiKeysModal, PricingModal, ShareReportModal
│   └── text-tab/            # TextWorkbenchTab, HighlightedText, LinguisticsPanel, EvolutionChart
├── constants/               # System configuration, plan limits, thresholds
├── context/                 # AuthContext, LanguageContext
├── hooks/                   # useDetection, useAuth, useMounted, useFocusTrap
├── services/                # API client with token management and interceptors
├── verify/[hash]/           # Cryptographic SHA-256 certificate validation route
├── globals.css              # Tailwind CSS imports and theme custom properties
├── layout.tsx               # Root layout, metadata, font declarations
└── page.tsx                 # Unified Studio workspace controller
```
