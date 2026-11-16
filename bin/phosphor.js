#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { createLauncher, renderApp } from '../src/index.js';
import { ROOT, appPath, appsDir, listApps, loadApp, runMcp, runTerminal, startServer } from '../src/node/index.js';

const HELP = `phosphor — glyph-grid runtime for sims, animations, art and micro apps

  phosphor                      open the launcher in this terminal
  phosphor <app>                run an app in this terminal
  phosphor serve [--port N]     browser host with hot reload (http://localhost:4173)
  phosphor render <app> [opts]  print one frame   --seconds 2 --size 100x32 --ansi | --svg --no-hud
                                                  --theme volt|ion|flare|mono|paper --set key=value
  phosphor list                 list installed apps
  phosphor new <name>           scaffold apps/<name>.js
  phosphor mcp                  run as an MCP server on stdio

Apps live in ${appsDir()}  (override with PHOSPHOR_APPS)`;

const argv = process.argv.slice(2);
const flags = {}, pos = [], sets = {};
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--set') { const [k, ...v] = String(argv[++i] ?? '').split('='); sets[k] = v.join('='); } else if (a.startsWith('--no-')) flags[a.slice(5)] = false;
  else if (a.startsWith('--')) flags[a.slice(2)] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true;
  else pos.push(a);
}
for (const [k, v] of Object.entries(sets)) if (v === 'true' || v === 'false') sets[k] = v === 'true'; else if (v !== '' && !isNaN(v)) sets[k] = +v;

const common = { theme: flags.theme, hud: flags.hud, params: sets };

async function main() {
  const [cmd, arg] = pos;
  if (flags.help || cmd === 'help') return console.log(HELP);
  switch (cmd) {
    case 'mcp': return runMcp();
    case 'list':
      for (const a of await listApps()) console.log(`${a.name.padEnd(14)} ${a.error ? 'FAULT: ' + a.error : a.tagline ?? a.description ?? ''}`);
      return;
    case 'serve': {
      const s = await startServer({ port: +(flags.port || 4173), host: flags.host || '127.0.0.1' });
      console.log(`phosphor serving ${s.url}  (ctrl-c to stop)`);
      return;
    }
    case 'render': {
      if (!arg) throw new Error('usage: phosphor render <app>');
      const [cols, rows] = String(flags.size || '100x32').split('x').map(Number);
      process.stdout.write(renderApp(await loadApp(arg), { ...common, cols, rows, seconds: +(flags.seconds ?? 2), format: flags.svg ? 'svg' : flags.ansi ? 'ansi' : 'text' }) + '\n');
      return;
    }
    case 'new': {
      if (!arg) throw new Error('usage: phosphor new <name>');
      const file = appPath(arg);
      if (fs.existsSync(file)) throw new Error(`${file} already exists`);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, fs.readFileSync(path.join(ROOT, 'docs/template.js'), 'utf8').replaceAll('__NAME__', arg));
      console.log(`created ${file}\nrun it:  phosphor ${arg}`);
      return;
    }
    case 'run': case undefined: default: {
      let name = cmd === 'run' ? arg : cmd;
      if (name) return void (await runTerminal(await loadApp(name), common));
      for (;;) {
        const pick = await runTerminal(createLauncher(await listApps()), { theme: flags.theme });
        if (!pick?.launch) return;
        await runTerminal(await loadApp(pick.launch), common);
      }
    }
  }
}

main().catch((e) => { console.error('phosphor: ' + (e?.message ?? e)); process.exit(1); });
