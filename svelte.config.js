import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

const offline = process.env.PLANNER_OFFLINE === '1';

/** @type {import('@sveltejs/kit').Config} */
export default {
  preprocess: vitePreprocess(),
  kit: {
    adapter: adapter(offline ? { pages: 'offline', assets: 'offline' } : {}),
    output: { bundleStrategy: offline ? 'inline' : 'split' },
    paths: { base: offline ? '' : process.env.BASE_PATH || '' }
  }
};
