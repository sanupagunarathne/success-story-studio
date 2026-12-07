# Native CLI only. AI credentials, n8n and project secrets are never in this image.
FROM node:26.13.1-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends chromium ffmpeg ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /opt/hyperframes
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
# Explicitly install the Chrome security helper omitted by --no-install-recommends.
RUN apt-get update && apt-get install -y --no-install-recommends chromium-sandbox && rm -rf /var/lib/apt/lists/*
ENV HYPERFRAMES_BROWSER_PATH=/usr/bin/chromium \
    HYPERFRAMES_CHROME_SANDBOX=1 \
    HYPERFRAMES_FFMPEG_PATH=/usr/bin/ffmpeg \
    HYPERFRAMES_FFPROBE_PATH=/usr/bin/ffprobe \
    HYPERFRAMES_CACHE_DIR=/tmp/hyperframes \
    HYPERFRAMES_NO_TELEMETRY=1
USER node
WORKDIR /episode
ENTRYPOINT ["node","/opt/hyperframes/node_modules/hyperframes/bin/hyperframes.mjs"]
