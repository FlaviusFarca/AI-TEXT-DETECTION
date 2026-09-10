# Research & Legacy Exploration Scripts

This directory contains exploratory scripts, dataset extraction/benchmarking tools, and the legacy Streamlit prototype developed during initial research.

## Directory Contents

- **pp.py**: Legacy Streamlit UI prototype (v3.0).
- **
equirements.streamlit.txt**: Python dependencies required to run the legacy Streamlit application.
- **Dataset & Benchmark Tools**:
  - download_raid_dataset.py, download_hc3_dataset.py, download_ultrafeedback_dataset.py: Benchmark dataset fetching utilities.
  - nalyze_raid.py, nalyze_hc3_linguistics.py, nalyze_groq_linguistics.py: Statistical and stylometric distributions across datasets.
  - evaluate_1000_per_model.py, evaluate_stylometric_on_raid.py: Comparative evaluation scripts across model architectures.
  - parallel_ai_dataset_generator.py, parallel_ai_demo.py: Concurrency and throughput benchmarking for multi-model inference.

## Note
For the production application, please refer to:
- **FastAPI Backend**: pi/ (dependencies in pi/requirements.txt)
- **Next.js Frontend**: rontend/ (dependencies in rontend/package.json)
