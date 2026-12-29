import { build } from 'esbuild';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
const { outputFiles } = await build({ entryPoints: ['src/app.js'], bundle: true, write: false });
const dir = process.env.PLANNER_OFFLINE ? 'offline' : 'build';
mkdirSync(dir, { recursive: true });
writeFileSync(
	dir + '/index.html',
	`<!doctype html><html lang=en><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Product Roadmap Planner</title><style>${readFileSync('src/type.css')}${readFileSync('src/style.css')}</style><body><main></main><dialog></dialog><script>${outputFiles[0].text}</script></body></html>`
);
