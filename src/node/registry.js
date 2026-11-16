import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { defineApp } from '../runtime.js';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

/** Where apps live. Override with PHOSPHOR_APPS. */
export const appsDir = () => path.resolve(process.env.PHOSPHOR_APPS || path.join(ROOT, 'apps'));

const NAME = /^[a-z0-9][a-z0-9_-]{0,63}$/;

export function appPath(name) {
  if (!NAME.test(String(name))) throw new Error(`bad app name "${name}" — use lowercase a-z, 0-9, - and _`);
  return path.join(appsDir(), name + '.js');
}

export function appNames() {
  const dir = appsDir();
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.endsWith('.js') && NAME.test(f.slice(0, -3))).map((f) => f.slice(0, -3)).sort();
}

// Apps import from 'phosphor'. For an apps dir outside this package, make that resolvable.
function ensureLink() {
  const dir = appsDir();
  if (dir.startsWith(ROOT + path.sep)) return;
  try {
    const nm = path.join(dir, 'node_modules');
    fs.mkdirSync(nm, { recursive: true });
    const link = path.join(nm, 'phosphor');
    if (!fs.existsSync(link)) fs.symlinkSync(ROOT, link, 'dir');
  } catch { /* best effort */ }
}

/** Import an app module fresh (picks up edits) and return its validated spec. */
export async function loadApp(name) {
  const file = appPath(name);
  if (!fs.existsSync(file)) throw new Error(`no app "${name}". Available: ${appNames().join(', ') || '(none)'}`);
  ensureLink();
  const mod = await import(pathToFileURL(file).href + '?v=' + fs.statSync(file).mtimeMs);
  if (!mod.default) throw new Error(`${name}.js must \`export default\` an app object`);
  return defineApp({ ...mod.default, name });
}

export async function listApps() {
  const out = [];
  for (const name of appNames()) {
    try {
      const a = await loadApp(name);
      out.push({ name, title: a.title ?? name, tagline: a.tagline, description: a.description, fps: a.fps, params: Object.keys(a.params ?? {}) });
    } catch (e) {
      out.push({ name, error: String(e.message ?? e).split('\n')[0] });
    }
  }
  return out;
}

export function writeApp(name, code) {
  const file = appPath(name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, code);
  return file;
}
