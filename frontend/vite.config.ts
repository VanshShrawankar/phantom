import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Where the FastAPI backend lives. localhost for local dev; in docker-compose
// the frontend reaches it by service name (BACKEND_URL=http://backend:8000).
const backend = process.env.BACKEND_URL ?? "http://localhost:8000";
const backendWs = backend.replace(/^http/, "ws");

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      // Forward API + WebSocket calls to the FastAPI backend.
      "/api": { target: backend, changeOrigin: true },
      "/ws": { target: backendWs, ws: true },
    },
  },
});
