import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";

const CRAWLER_UA_REGEX =
  /bot|crawler|spider|facebookexternalhit|twitterbot|linkedinbot|slackbot|discordbot|whatsapp|telegrambot|curl|wget|opengraph|preview/i;

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      "/api": {
        target: "http://localhost:3001",
        changeOrigin: true,
      },
      "/reports": {
        target: "http://localhost:3001",
        changeOrigin: true,
        bypass(req) {
          const userAgent = req.headers["user-agent"] ?? "";
          if (!CRAWLER_UA_REGEX.test(userAgent)) {
            // Serve React SPA directly for regular human browsers
            return "/index.html";
          }
          // Forward social crawlers to Express for dynamic OG/Twitter meta HTML
          return undefined;
        },
      },
    },
  },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
});
