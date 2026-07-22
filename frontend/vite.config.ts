import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  return {
    base: env.VITE_BASE_PATH || "/",
    plugins: [react()],
    server: {
      port: 5173,
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes("node_modules")) {
              return undefined;
            }

            if (id.includes("/echarts-for-react/")) {
              return "vendor-echarts-react";
            }

            if (id.includes("/zrender/")) {
              return "vendor-zrender";
            }

            if (
              id.includes("/echarts/core/") ||
              id.includes("/echarts/charts/") ||
              id.includes("/echarts/components/") ||
              id.includes("/echarts/renderers/")
            ) {
              return "vendor-echarts-core";
            }

            if (id.includes("/framer-motion/") || id.includes("/motion-dom/") || id.includes("/motion-utils/")) {
              return "vendor-motion";
            }

            if (
              id.includes("/react/") ||
              id.includes("/react-dom/") ||
              id.includes("/react-router/") ||
              id.includes("/react-router-dom/")
            ) {
              return "vendor-react";
            }

            if (id.includes("/@tanstack/") || id.includes("/zustand/")) {
              return "vendor-state";
            }

            return undefined;
          },
        },
      },
    },
  };
});
