import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";

// Vite does not execute PHP. Serve the same public manifest during local development/preview.
function serveManifest(_request: IncomingMessage, response: ServerResponse) {
  response.setHeader("Content-Type", "application/manifest+json; charset=utf-8");
  response.end(readFileSync(new URL("./public/manifest.webmanifest", import.meta.url)));
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: "local-public-manifest",
      configureServer(server) {
        server.middlewares.use("/manifest.php", serveManifest);
      },
      configurePreviewServer(server) {
        server.middlewares.use("/manifest.php", serveManifest);
      },
    },
  ],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  build: { outDir: "dist-cpanel" },
});
