// The full-window browser host: launcher + router on top of mount().
// Route is the URL hash: /#appname. Query: ?font=15&theme=ion&hud=0
import { createLauncher, errorApp } from '../index.js';
import { mount } from './mount.js';

const query = new URLSearchParams(location.search);
let current = null;

const host = mount(document.getElementById('screen'), null, {
  fontSize: +(query.get('font') || 15),
  hud: query.get('hud') !== '0',
  theme: query.get('theme') ?? undefined,
  keyboard: true,
  reducedMotion: 'ignore',
  onQuit: () => { if (current) location.hash = ''; },
  onExit: (v) => { if (v?.launch) location.hash = v.launch; },
  onTheme: (theme) => { document.body.style.background = '#' + theme.bg.toString(16).padStart(6, '0'); },
});

async function load(name, keep = false) {
  let app;
  try {
    if (!name) app = createLauncher(await (await fetch('/api/apps')).json());
    else app = { ...(await import(`/apps/${name}.js?v=${Date.now()}`)).default, name };
    if (!app.draw) throw new Error(`${name}.js must export default an app object with draw()`);
  } catch (e) {
    app = errorApp(name || 'launcher', e);
  }
  host.load(app, keep && current === name);
  current = name;
  document.title = name ? `${name} — PHOSPHOR` : 'PHOSPHOR';
}

addEventListener('hashchange', () => load(location.hash.slice(1)));

// Hot reload: the server tells us when a file in the apps dir changes.
let reloadTimer = 0;
new EventSource('/events').onmessage = (m) => {
  const { file } = JSON.parse(m.data);
  if (current && file !== current + '.js') return;
  clearTimeout(reloadTimer);
  reloadTimer = setTimeout(() => load(current, true), 120);
};

window.phosphor = host;
load(location.hash.slice(1));
