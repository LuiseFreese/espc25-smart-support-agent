# Multi-stage build for Demos UI with FFmpeg support
# Stage 1: Build frontend
FROM node:20-alpine AS frontend-builder

WORKDIR /app/frontend
COPY demos-ui/frontend/package*.json ./
RUN npm ci --silent

COPY demos-ui/frontend/ ./
RUN npm run build

# Stage 2: Build backend
FROM node:20-alpine AS backend-builder

WORKDIR /app/backend
COPY demos-ui/backend/package*.json ./
RUN npm ci --silent

COPY demos-ui/backend/ ./
RUN npm run build

# Stage 2.5: Build Demo 03 agent
FROM node:20-alpine AS demo03-builder

WORKDIR /app/demos/03-agent-with-tools/agent
COPY demos/03-agent-with-tools/agent/package*.json ./
RUN npm ci --silent

COPY demos/03-agent-with-tools/agent/ ./
RUN npm run build

# Stage 3: Production image with FFmpeg
FROM node:20-alpine

# Install FFmpeg for audio processing
RUN apk add --no-cache ffmpeg

WORKDIR /app

# Copy backend built files and dependencies
COPY --from=backend-builder /app/backend/dist ./dist
COPY --from=backend-builder /app/backend/node_modules ./node_modules
COPY --from=backend-builder /app/backend/package.json ./

# Copy frontend built files to serve statically
COPY --from=frontend-builder /app/frontend/dist ./public

# Copy Demo 03 agent files (built + dependencies)
# Note: Required for /api/agent-tools endpoint which spawns child process
COPY --from=demo03-builder /app/demos/03-agent-with-tools/agent ./demos/03-agent-with-tools/agent

# Create directory for temporary audio files
RUN mkdir -p /app/dist/audio && chmod 777 /app/dist/audio

# Set environment variables
ENV NODE_ENV=production
ENV PORT=8080

# Expose port
EXPOSE 8080

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "require('http').get('http://localhost:8080/api/health', (r) => {if(r.statusCode !== 200) throw new Error(r.statusCode)})"

# Start the application
CMD ["node", "dist/server-unified.js"]
