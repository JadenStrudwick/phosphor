// A dependency-free MCP server (JSON-RPC 2.0 over stdio, newline-delimited).
// It lets a model author, run and look at Phosphor apps.
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { renderApp } from '../runtime.js';
import { ROOT, appPath, listApps, loadApp, writeApp } from './registry.js';
import { startServer } from './server.js';

const size = {
  cols: { type: 'integer', minimum: 20, maximum: 240, description: 'Grid width in cells (default 100)' },
  rows: { type: 'integer', minimum: 8, maximum: 100, description: 'Grid height in cells (default 32)' },
};
const renderProps = {
  seconds: { type: 'number', minimum: 0, maximum: 60, description: 'Simulated time to run before capturing the frame (default 2)' },
  ...size,
  params: { type: 'object', description: 'Param overrides, e.g. {"speed": 2}' },
  hud: { type: 'boolean', description: 'Include the shell chrome and params panel (default true)' },
  theme: { type: 'string', enum: ['volt', 'ion', 'flare', 'mono', 'paper'] },
};

const TOOLS = [
  { name: 'guide', description: 'Read the Phosphor app-authoring guide and API reference. Read this before write_app.', inputSchema: { type: 'object', properties: {} } },
  { name: 'list_apps', description: 'List the installed Phosphor apps with their titles and params.', inputSchema: { type: 'object', properties: {} } },
  { name: 'read_app', description: 'Read the source code of an app.', inputSchema: { type: 'object', properties: { name: { type: 'string' } }, required: ['name'] } },
  {
    name: 'write_app',
    description: 'Create or replace an app from JavaScript source (an ES module that `export default`s an app object). The app is validated by running it headless; the result is a rendered text frame or the error. Open browser tabs hot-reload.',
    inputSchema: { type: 'object', properties: { name: { type: 'string', description: 'lowercase id: a-z 0-9 - _' }, code: { type: 'string' }, ...renderProps }, required: ['name', 'code'] },
  },
  { name: 'render_app', description: 'Run an app headless for some simulated seconds and return the resulting frame as text, so you can see what it looks like.', inputSchema: { type: 'object', properties: { name: { type: 'string' }, ...renderProps }, required: ['name'] } },
  { name: 'open_app', description: 'Start the local web host if needed and return the URL where a person can view and interact with an app (omit name for the launcher).', inputSchema: { type: 'object', properties: { name: { type: 'string' } } } },
];

let web = null;

async function render(name, a) {
  const app = await loadApp(name);
  return renderApp(app, { cols: a.cols ?? 100, rows: a.rows ?? 32, seconds: a.seconds ?? 2, params: a.params, hud: a.hud, theme: a.theme });
}

async function call(name, a = {}) {
  switch (name) {
    case 'guide': return fs.readFileSync(path.join(ROOT, 'docs/API.md'), 'utf8');
    case 'list_apps': return JSON.stringify(await listApps(), null, 2);
    case 'read_app': return fs.readFileSync(appPath(a.name), 'utf8');
    case 'write_app': {
      const file = writeApp(a.name, String(a.code));
      try {
        return `saved ${file}\n\n${await render(a.name, a)}`;
      } catch (e) {
        throw new Error(`saved ${file}, but it fails to run:\n${e?.stack ?? e}`);
      }
    }
    case 'render_app': return render(a.name, a);
    case 'open_app': {
      if (a.name) appPath(a.name);
      web ??= await startServer({ port: +(process.env.PHOSPHOR_PORT || 4173) });
      return `${web.url}/${a.name ? '#' + a.name : ''}`;
    }
    default: throw new Error(`unknown tool: ${name}`);
  }
}

export function runMcp() {
  // stdout is the protocol channel; keep app logging off it.
  console.log = console.info = console.debug = (...args) => console.error(...args);
  const send = (msg) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...msg }) + '\n');
  const rl = readline.createInterface({ input: process.stdin });
  let queue = Promise.resolve(); // handle requests one at a time, in order
  rl.on('line', (line) => { queue = queue.then(() => handle(line)); });
  async function handle(line) {
    if (!line.trim()) return;
    let msg;
    try { msg = JSON.parse(line); } catch { return send({ id: null, error: { code: -32700, message: 'parse error' } }); }
    const { id, method, params } = msg;
    if (id === undefined) return; // notification
    try {
      if (method === 'initialize') {
        send({ id, result: {
          protocolVersion: params?.protocolVersion ?? '2025-06-18',
          capabilities: { tools: {} },
          serverInfo: { name: 'phosphor', version: '0.1.0' },
          instructions: 'Phosphor renders code-defined glyph-grid apps (sims, animations, art, micro UIs). Call `guide` first, then write_app / render_app / open_app.',
        } });
      } else if (method === 'ping') send({ id, result: {} });
      else if (method === 'tools/list') send({ id, result: { tools: TOOLS } });
      else if (method === 'tools/call') {
        try {
          send({ id, result: { content: [{ type: 'text', text: await call(params?.name, params?.arguments) }] } });
        } catch (e) {
          send({ id, result: { content: [{ type: 'text', text: String(e?.message ?? e) }], isError: true } });
        }
      } else send({ id, error: { code: -32601, message: `method not found: ${method}` } });
    } catch (e) {
      send({ id, error: { code: -32603, message: String(e?.message ?? e) } });
    }
  }
  rl.on('close', () => queue.then(() => { web?.close(); process.exit(0); }));
}
