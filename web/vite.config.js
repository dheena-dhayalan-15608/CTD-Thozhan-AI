import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

const api = process.env.AMEN_DEV_API || "http://127.0.0.1:9100";
export default defineConfig({
  base: "./",
  plugins: [vue({ template: { transformAssetUrls: false } })],
  /* the date of the build, added to links to the other pages: the host lets browsers keep those for a year too */
  define: { __BUILT__: JSON.stringify(new Date().toISOString().slice(0, 16).replace(/\D/g, "")) },
  build: { outDir: "../dist", emptyOutDir: true },
  server: { proxy: { "/server/amen": api } },
  worker: { format: "es" },
  preview: { proxy: { "/server/amen": api } }
});
