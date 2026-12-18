import type { CapacitorConfig } from "@capacitor/cli";

/**
 * Thin native shell around the hosted Next.js app.
 * Camera stills use @capacitor/camera with saveToGallery: false.
 *
 * Override the WebView target locally:
 *   CAPACITOR_SERVER_URL=http://10.0.0.5:3001 npx cap run android
 */
const config: CapacitorConfig = {
  appId: "com.expire365.app",
  appName: "Expire365",
  webDir: "www",
  server: {
    url: process.env.CAPACITOR_SERVER_URL?.trim() || "https://expire365.com",
    cleartext: Boolean(
      process.env.CAPACITOR_SERVER_URL?.trim().startsWith("http://"),
    ),
  },
};

export default config;
