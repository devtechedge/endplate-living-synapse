import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

/**
 * Keep the 3D runtime in its own long-lived chunk so the app shell can be
 * parsed and painted while Three.js is still downloading.
 */
function chunkFor(id: string): string | undefined {
  if (!id.includes("node_modules")) return undefined;
  if (
    id.includes("/three/") ||
    id.includes("three-stdlib") ||
    id.includes("@react-three") ||
    id.includes("postprocessing") ||
    id.includes("troika") ||
    id.includes("maath") ||
    id.includes("camera-controls") ||
    id.includes("meshline")
  ) {
    return "three-vendor";
  }
  if (id.includes("/react/") || id.includes("/react-dom/") || id.includes("scheduler") || id.includes("zustand")) {
    return "react-vendor";
  }
  return undefined;
}

export default defineConfig({
  plugins: [react()],
  server: { host: "127.0.0.1", port: 5173 },
  preview: { host: "127.0.0.1", port: 4173 },
  build: {
    target: "es2022",
    chunkSizeWarningLimit: 1400,
    rollupOptions: {
      output: {
        manualChunks: chunkFor,
      },
    },
  },
});
