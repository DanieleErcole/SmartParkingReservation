import { defineConfig } from "vite";
import path from "path";

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, "index.html"),
        map: path.resolve(__dirname, "src/pages/map.html"),
        booking: path.resolve(__dirname, "src/pages/booking.html"),
        reservations: path.resolve(__dirname, "src/pages/reservations.html"),
        signin: path.resolve(__dirname, "src/pages/signin.html"),
      },
    },
  },
});