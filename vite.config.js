import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite";

export default defineConfig({
  base: "/",
  build: {
    target: "es2022",
    cssCodeSplit: false,
  },
  server: {
    host: "127.0.0.1",
    port: 5173,
  },
  plugins: [cloudflare()],
});
