import { builtinModules } from "node:module";
import { defineConfig } from "vite";

const nodeBuiltins = [...builtinModules, ...builtinModules.map((name) => `node:${name}`)];

export default defineConfig({
  ssr: {
    noExternal: true,
  },
  build: {
    ssr: "src/server/local.ts",
    outDir: "dist/local",
    emptyOutDir: true,
    target: "node22",
    rollupOptions: {
      external: [...nodeBuiltins],
      output: {
        format: "es",
        entryFileNames: "index.mjs",
        inlineDynamicImports: true,
      },
    },
  },
});
