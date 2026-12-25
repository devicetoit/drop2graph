import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Plotly（約1.1MB）は遅延読み込みする独立したチャンクなので、警告の対象から外す
  build: { chunkSizeWarningLimit: 1200 },
});
