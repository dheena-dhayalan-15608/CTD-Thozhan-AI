import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

const api = process.env.AMEN_DEV_API || "http://127.0.0.1:9100";
export default defineConfig({
  base: "./",
  plugins: [vue({ template: { transformAssetUrls: false } })],
  build: { outDir: "../dist", emptyOutDir: true },
  server: { proxy: { "/server/amen": api } },
  worker: { format: "es" },
  preview: { proxy: { "/server/amen": api } }
});
