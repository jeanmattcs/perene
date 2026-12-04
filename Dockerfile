# Reproducible deployment from a clean checkout.
FROM node:22-bookworm-slim AS frontend
WORKDIR /work/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

FROM mcr.microsoft.com/dotnet/sdk:10.0.404 AS build
WORKDIR /work
COPY global.json Directory.Build.props ./
COPY src/ src/
RUN dotnet restore src/Perene.Api --locked-mode
COPY --from=frontend /work/src/Perene.Api/wwwroot/ src/Perene.Api/wwwroot/
RUN dotnet publish src/Perene.Api -c Release --no-restore -o /out && test -f /out/wwwroot/index.html && test -f /out/wwwroot/third-party-notices.txt

FROM mcr.microsoft.com/dotnet/aspnet:10.0@sha256:aac50ceef10391e78a899e3d2ccd00bbafa2dcb56ccf4586cbccf00edb84fc21 AS runtime
USER root
RUN apt-get update && apt-get install -y --no-install-recommends postgresql-client python3-minimal && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=build /out/ ./
COPY db/ /migrations/
COPY deploy/render-start.py /app/render-start.py
USER $APP_UID
EXPOSE 10000
ENTRYPOINT ["python3", "/app/render-start.py"]
