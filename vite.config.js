import { defineConfig } from "vite";

export default defineConfig(({ command, isPreview }) => ({
  // GitHub project Pages are served under the repository name.
  base: command === "build" || isPreview ? "/Subaru-FB25-Engine/" : "/",
  server: {
    host: "127.0.0.1",
    port: 5173,
  },
  preview: {
    host: "127.0.0.1",
    port: 4173,
  },
}));
