import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

export default defineConfig({
  define: {
    __WASM_PATH__: JSON.stringify(process.env.WASM_PATH || "/assets/klocki/klocki_wasm_bg.wasm"),
  },
  optimizeDeps: {
    exclude: ["klocki-wasm"],
  },
  plugins: [viteSingleFile()],
});
