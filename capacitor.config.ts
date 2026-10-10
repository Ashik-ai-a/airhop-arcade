import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.airhoparcade.app', // placeholder — change before first Play upload, it can never change afterwards
  appName: 'AirHop Arcade',
  webDir: 'dist',
  // Dark from the very first frame: no white WebView flash between splash and app.
  backgroundColor: '#14163a',
  android: { allowMixedContent: false, webContentsDebuggingEnabled: false },
  plugins: {
    SplashScreen: {
      // Stay up until the web app has loaded fonts and painted, then cross-fade.
      launchAutoHide: false,
      launchShowDuration: 10000, // safety cap if the web app never calls hide()
      launchFadeOutDuration: 300,
      backgroundColor: '#14163a',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
    },
  },
};

export default config;
