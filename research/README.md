# Research & Exploration Scripts (Academic Prototype)

> [!NOTE]
> **Academic Research Disclaimer**: The scripts and utilities in this directory were developed strictly for academic evaluation, benchmarking, and experimental dataset collection in support of the Bachelor's thesis (*Detecția textului generat de AI prin fine-tuning RoBERTa*, Universitatea Politehnica Timișoara). Any scraping utilities are intended solely for academic research purposes and subject to the Terms of Service of respective model providers.

---

## Directory Contents

- **`app.py`**: Exploratory Streamlit UI prototype (v3.0) used for initial visualization and benchmarking.
- **`requirements.streamlit.txt`**: Python dependencies required to run the exploratory Streamlit application.
- **`progress_state.json`**: Checkpoint state for benchmark generations across model families.
- **Dataset & Benchmark Tools**:
  - `download_raid_dataset.py`, `download_hc3_dataset.py`, `download_ultrafeedback_dataset.py`: Benchmark dataset fetching utilities.
  - `analyze_raid.py`, `analyze_hc3_linguistics.py`, `analyze_groq_linguistics.py`: Statistical and stylometric distributions across datasets.
  - `evaluate_1000_per_model.py`, `evaluate_stylometric_on_raid.py`: Comparative evaluation scripts across model architectures.
  - `parallel_ai_dataset_generator.py`, `parallel_ai_demo.py`: Concurrency and throughput benchmarking for multi-model inference.

## Production Application

For the production-grade deployment, refer to:
- **FastAPI Backend**: `api/` (dependencies in `api/requirements.txt`, endpoints in `api/routers/`)
- **Next.js Frontend**: `frontend/` (Next.js 15 App Router, TypeScript, Tailwind CSS)
- **Nginx Gateway**: `nginx.conf` (TLS termination, reverse proxy, strict security headers)
