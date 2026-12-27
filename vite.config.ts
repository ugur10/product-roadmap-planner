import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';
export default defineConfig({
	plugins: [sveltekit()],
	build: { assetsInlineLimit: process.env.PLANNER_OFFLINE === '1' ? Infinity : 4096 },
	test: { include: ['src/**/*.test.ts'], environment: 'node' }
});
