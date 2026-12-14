FROM python:3.12-slim

RUN apt-get update \
    && apt-get install -y --no-install-recommends ffmpeg libwebp7 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY renderer/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

COPY renderer/ ./

ENV PORT=8080
EXPOSE 8080

CMD ["sh", "-c", "uvicorn app:app --host 0.0.0.0 --port ${PORT:-8080}"]
