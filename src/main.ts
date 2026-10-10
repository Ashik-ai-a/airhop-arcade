import '@fontsource/baloo-2/600.css';
import '@fontsource/baloo-2/800.css';
import './styles.css';
import { Capacitor } from '@capacitor/core';
import { app } from './app';
import './ui/menus';
import './ui/flow';
import './ui/play';
import { engine } from './tracking/engine';

app.root = document.getElementById('app')!;
app.p.sessionCount++;
app.store.bump('app_open');
app.save();
app.applySettings();
// Ads are initialised only after the age screen has been answered.
if (app.p.ageBand) void app.ads.init(app.p.ageBand);
// Audio contexts need a user gesture.
window.addEventListener('pointerdown', () => app.unlockAudio(), { once: true });
// Dev-only QA hook (tree-shaken out of production builds).
if (import.meta.env.DEV) Object.assign(window, { __airhop: { app, engine } });
/** Fonts first (max 1.2 s) so text never reflows mid-animation, then hand
 *  over from the native splash with a cross-fade. */
async function boot(): Promise<void> {
  await Promise.race([
    Promise.all([document.fonts.load('800 1em "Baloo 2"'), document.fonts.load('600 1em "Baloo 2"')]),
    new Promise((r) => setTimeout(r, 1200)),
  ]).catch(() => undefined);
  app.go('splash');
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); // painted
  if (Capacitor.isNativePlatform()) {
    const { SplashScreen } = await import('@capacitor/splash-screen');
    await SplashScreen.hide({ fadeOutDuration: 300 }).catch(() => undefined);
  }
}
void boot();
