import { builtinModules } from "node:module";
import { defineConfig } from "vite";

const nodeBuiltins = [...builtinModules, ...builtinModules.map((name) => `node:${name}`)];

export default defineConfig({
  ssr: {
    noExternal: true,
  },
  build: {
    ssr: "src/server/index.ts",
    outDir: "dist/server",
    emptyOutDir: true,
    target: "node22",
    sourcemap: false,
    rollupOptions: {
      external: [...nodeBuiltins],
      output: {
        format: "cjs",
        entryFileNames: "index.js",
        inlineDynamicImports: true,
      },
    },
  },
});
