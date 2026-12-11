import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.wsmusic.app",
  appName: "Ws Music",
  webDir: "dist/client",
  backgroundColor: "#050b2e",
  android: {
    allowMixedContent: false,
    backgroundColor: "#050b2e",
  },
};

export default config;
