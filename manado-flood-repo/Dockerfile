FROM node:20-slim AS web
WORKDIR /w
COPY frontend/ .
RUN npm install && npm run build
FROM python:3.12-slim
WORKDIR /app
COPY backend backend
COPY data data
COPY --from=web /w/dist frontend/dist
RUN pip install --no-cache-dir -r backend/requirements.txt
CMD uvicorn main:app --app-dir backend --host 0.0.0.0 --port ${PORT:-8000}
