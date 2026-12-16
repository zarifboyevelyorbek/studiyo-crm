import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // /api so'rovlari backend'ga (3000-port) yo'naltiriladi
    proxy: { "/api": "http://localhost:3000" },
  },
});
