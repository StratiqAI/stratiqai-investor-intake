import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { fileURLToPath } from "url";
import os from "os";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
  server: { port: 5173 },
  // Avoid EBUSY on Windows when project is in Dropbox: cache outside project
  cacheDir: path.join(os.tmpdir(), "vite-stratiqai-investor-intake"),
});
