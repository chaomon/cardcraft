import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  esbuild: {
    jsx: "automatic",
    jsxImportSource: "preact",
  },
  build: {
    target: "es2020",
    outDir: "dist",
    assetsInlineLimit: 4096,
  },
  server: {
    port: 5173,
  },
});
