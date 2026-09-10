FROM python:3.11-slim

WORKDIR /app

# Install system dependencies (including DejaVu fonts for Unicode PDF report generation)
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    curl \
    fonts-dejavu-core \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements and install
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy application files
COPY . .

# Ensure calibrated stylometric Random Forest model is pre-baked into image
RUN python -c "import os; from train_stylometric import train_and_save_stylometric_model; os.path.exists('stylometric_rf.joblib') or train_and_save_stylometric_model()"

# Pre-cache RoBERTa model weights from Hugging Face into image cache for offline deployment
ENV HF_HOME=/app/.cache/huggingface
RUN python -c "\
from transformers import RobertaTokenizer, RobertaForSequenceClassification; \
RobertaTokenizer.from_pretrained('FlaviusA/roberta-v1-ai-detector'); \
RobertaForSequenceClassification.from_pretrained('FlaviusA/roberta-v1-ai-detector'); \
RobertaTokenizer.from_pretrained('FlaviusA/roberta-v2-ai-detector'); \
RobertaForSequenceClassification.from_pretrained('FlaviusA/roberta-v2-ai-detector'); \
" || echo "HF download deferred or local weights mounted"

# Create non-root user and switch for production security
RUN adduser --disabled-password --gecos "" appuser && chown -R appuser:appuser /app
USER appuser

# Expose port
EXPOSE 8000

# Health check
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD curl -f http://localhost:8000/ || exit 1

# Start command
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
