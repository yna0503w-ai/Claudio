import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icons/icon-192.png", "icons/icon-512.png"],
      manifest: false
    })
  ],
  server: {
    port: 5174,
    strictPort: true,
    proxy: {
      "/api": "http://localhost:8765",
      "/tts-cache": "http://localhost:8765",
      "/ws": {
        target: "ws://localhost:8765",
        ws: true
      }
    }
  }
});
