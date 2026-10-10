import '@fontsource/baloo-2/600.css';
import '@fontsource/baloo-2/800.css';
import './styles.css';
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
app.go('splash');
