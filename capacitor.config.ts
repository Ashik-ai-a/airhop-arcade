import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.airhoparcade.app', // placeholder — change before first Play upload, it can never change afterwards
  appName: 'AirHop Arcade',
  webDir: 'dist',
  android: { allowMixedContent: false, webContentsDebuggingEnabled: false },
};

export default config;
