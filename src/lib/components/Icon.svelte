<script lang="ts">
	const paths: Record<string, string> = {
		Roadmap: 'M3 4h18v16H3z M9 4v16 M15 4v16',
		List: 'M4 6h.1M4 12h.1M4 18h.1M9 6h11M9 12h11M9 18h11',
		Priorities:
			'M4 4v16h16M10 7a2 2 0 1 1 -4 0 2 2 0 1 1 4 0M19 13a2 2 0 1 1 -4 0 2 2 0 1 1 4 0M12 15h.1M17 5h.1',
		Progress: 'M12 3a9 9 0 1 0 9 9h-9zM16 3.6V8h4.4A9 9 0 0 0 16 3.6',
		search: 'M17 10.5a6.5 6.5 0 1 1 -13 0 6.5 6.5 0 1 1 13 0 M16 16l5 5',
		filter: 'M3 7h6 M13 7h8 M3 17h9M16 17h5 M9 4v6M16 14v6',
		add: 'M12 5v14M5 12h14',
		previous: 'm14 6-6 6 6 6',
		next: 'm10 6 6 6-6 6',
		down: 'm6 9 6 6 6-6',
		undo: 'M4 10h10a6 6 0 0 1 6 6v2M9 5l-5 5 5 5',
		close: 'M6 6l12 12M18 6 6 18',
		check: 'm4 12 5 5L20 6',
		file: 'M5 4h6l2 3h8v13H3V4z',
		edit: 'M4 20l4-1L20 7l-3-3L5 16zM14 7l3 3',
		clock: 'M21 12a9 9 0 1 1 -18 0 9 9 0 1 1 18 0M12 7v5l3 2',
		arrow: 'M4 12h16M14 6l6 6-6 6',
		flag: 'M5 21V4q4-2 7 0t7 0v10q-4 2-7 0t-7 0',
		saved: 'M7 18h11a4 4 0 0 0 0-8 6.5 6.5 0 0 0 -13-1A4.6 4.6 0 0 0 7 18 M9 12l2 2 4-4'
	};
	let { name, size = 18 }: { name: string; size?: number } = $props();
</script>

<svg
	width={size}
	height={size}
	aria-hidden="true"
	viewBox="0 0 24 24"
	fill="none"
	stroke="currentColor"
	stroke-width="1.8"
	stroke-linecap="round"
	stroke-linejoin="round"><path d={paths[name]} /></svg
>
