<script lang="ts">
	import favicon from '$lib/assets/favicon.svg';
	import '$lib/styles/global.css';
	let { children } = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<title>Product Roadmap Planner</title>
	<meta
		name="description"
		content="Decide what fits each quarter. Move features, compare impact and effort, and back up your roadmap in your browser."
	/>
</svelte:head>
{@render children()}
