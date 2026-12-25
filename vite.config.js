import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    // Local development only. On the VM, Nginx does this job.
    proxy: { "/api": "http://127.0.0.1:3000" },
  },
});
