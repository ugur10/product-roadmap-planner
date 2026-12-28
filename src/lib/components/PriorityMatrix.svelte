<script lang="ts">
	import { SvelteMap } from 'svelte/reactivity';
	import { score, type Feature } from '../plan';
	import { statuses, formatHours } from '../ui';
	import type { ImpactScore, EffortScore } from '../types';

	let {
		features,
		edit,
		update
	}: {
		features: Feature[];
		edit: (item: Feature) => void;
		update: (item: Feature) => void;
	} = $props();

	const rising = [1, 2, 3, 4, 5] as const;
	const falling = [...rising].reverse();
	const cell = (impact: number, effort: number) => impact * 10 + effort;
	const position = (item: Feature) => cell(item.matrix?.impact ?? 3, item.matrix?.effort ?? 3);
	const ranked = $derived(
		[...features].sort(
			(a, b) =>
				score(b) - score(a) || a.estimatedHours - b.estimatedHours || a.title.localeCompare(b.title)
		)
	);
	const groups = $derived.by(() => {
		const map = new SvelteMap<number, number[]>();
		ranked.forEach((item, index) => {
			const key = position(item);
			if (!map.has(key)) map.set(key, []);
			map.get(key)?.push(index);
		});
		return map;
	});

	let hovering = $state('');
	let dragging = $state('');
	let target = $state(0);
	let expanded = $state(0);
	const focused = $derived(ranked.findIndex((item) => item.id === (dragging || hovering)));
	const selected = $derived(groups.get(expanded) ?? []);

	function begin(event: DragEvent, item: Feature) {
		dragging = item.id;
		if (event.dataTransfer) {
			event.dataTransfer.setData('application/x-roadmap-feature', item.id);
			event.dataTransfer.effectAllowed = 'move';
		}
	}
	function over(event: DragEvent, key: number) {
		if (!dragging) return;
		event.preventDefault();
		if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
		target = key;
	}
	function reset() {
		target = 0;
		dragging = '';
		hovering = '';
	}
	function drop(event: DragEvent, impact: ImpactScore, effort: EffortScore) {
		event.preventDefault();
		const item = features.find((f) => f.id === dragging);
		reset();
		expanded = 0;
		if (item && position(item) !== cell(impact, effort)) {
			update({ ...item, matrix: { impact, effort } });
		}
	}

	function slots(impact: ImpactScore) {
		return rising.map((effort) => {
			const key = cell(impact, effort);
			const members = groups.get(key) ?? [];
			const index = members.includes(focused) ? focused : members[0];
			return { key, members, index, effort, multi: members.length > 1, item: ranked[index] };
		});
	}
</script>

{#snippet row(index: number, item: Feature)}
	<button
		type="button"
		class={['rank', { lit: focused === index }]}
		draggable="true"
		ondragstart={(e) => begin(e, item)}
		ondragend={reset}
		onpointerenter={() => (hovering = item.id)}
		onpointerleave={() => (hovering = '')}
		onfocus={() => (hovering = item.id)}
		onblur={() => (hovering = '')}
		onclick={() => edit(item)}
	>
		<span class={['index', { high: score(item) >= 6 }]}>{index + 1}</span>
		<span class="entry">
			<strong>{item.title}</strong>
			<small
				>{statuses[item.status]} · {formatHours(item.estimatedHours)} · Impact {item.matrix
					?.impact ?? 3} · Effort {item.matrix?.effort ?? 3}</small
			>
		</span>
		<b><span class="sr-score">Score </span>{score(item)}</b>
	</button>
{/snippet}

<div class="matrix">
	<section class="chart">
		<h2>Impact and effort</h2>
		<p>Drag a number to change its ratings, or select a feature to edit.</p>
		<div class="plot">
			<span class="ylabel">Impact ↑</span>
			<div class="ticks">
				{#each falling as n (n)}<span>{n}</span>{/each}
			</div>
			<div class="grid">
				{#each falling as impact (impact)}
					{#each slots(impact) as { key, members, index, multi, effort, item } (key)}
						<div
							role="group"
							aria-label={'Impact ' + impact + ', effort ' + effort}
							class={['slot', { prime: impact >= 4 && effort <= 2, over: target === key }]}
							data-impact={impact}
							data-effort={effort}
							ondragover={(e) => over(e, key)}
							ondrop={(e) => drop(e, impact, effort)}
						>
							{#if members.length}
								<button
									type="button"
									class={[
										'dot',
										{
											high: score(item) >= 6,
											lit: focused === index || (expanded === key && multi)
										}
									]}
									aria-label={multi
										? 'Show ' +
											members.length +
											' features at impact ' +
											impact +
											', effort ' +
											effort
										: 'Edit ' + item.title}
									aria-expanded={multi ? expanded === key : undefined}
									title={multi ? 'Show all ' + members.length + ' features here' : item.title}
									draggable={!multi}
									ondragstart={(e) => begin(e, item)}
									ondragend={reset}
									onpointerenter={() => (hovering = item.id)}
									onpointerleave={() => (hovering = '')}
									onfocus={() => (hovering = item.id)}
									onblur={() => (hovering = '')}
									onclick={() => {
										if (multi) expanded = expanded === key ? 0 : key;
										else edit(item);
									}}
								>
									{index + 1}
									{#if multi}<span class="more"
											>+{members.length > 99 ? '99' : members.length - 1}</span
										>{/if}
								</button>
							{/if}
						</div>
					{/each}
				{/each}
			</div>
			<div class="xticks">
				{#each rising as n (n)}<span>{n}</span>{/each}
			</div>
			<span class="xlabel">Effort →</span>
		</div>
		{#if selected.length > 1}
			<div class="cluster">
				<strong>Impact {Math.floor(expanded / 10)} · Effort {expanded % 10}</strong>
				{#each selected as index (ranked[index].id)}
					{@render row(index, ranked[index])}
				{/each}
			</div>
		{:else}
			<div class="hint">
				{#if target}
					Drop at impact {Math.floor(target / 10)}, effort {target % 10}
				{:else if focused >= 0}
					<strong>{ranked[focused].title}</strong> · Impact {ranked[focused].matrix?.impact ?? 3} · Effort
					{ranked[focused].matrix?.effort ?? 3}
				{:else}
					<span class="swatch"></span> Higher impact, lower effort
				{/if}
			</div>
		{/if}
	</section>
	<section class="ranking">
		<h2>Ranked by score</h2>
		<p>Score = 2 × impact − effort. Shorter estimates break ties.</p>
		{#if ranked.length}
			<div class="entries">
				{#each ranked as item, i (item.id)}
					{@render row(i, item)}
				{/each}
			</div>
		{:else}
			<p class="empty">No features to rank yet.</p>
		{/if}
	</section>
</div>

<style>
	.matrix {
		display: grid;
		grid-template-columns: minmax(0, 1.18fr) minmax(0, 1fr);
		gap: 18px;
		font-variant-numeric: tabular-nums;
	}
	section {
		min-width: 0;
		padding: clamp(16px, 2vw, 28px);
		background: #fff;
		border: 1px solid var(--line);
		border-radius: 16px;
		color: var(--ink);
	}
	h2 {
		margin: 0;
		font-size: 19px;
		letter-spacing: -0.035em;
	}
	p,
	.hint {
		margin: 7px 0 0;
		font-size: 13px;
		color: var(--muted);
		line-height: 1.5;
	}
	.plot {
		margin: 24px 0 18px;
		display: grid;
		align-items: stretch;
		grid-template-columns: 16px 26px minmax(0, 1fr);
		grid-template-rows: clamp(310px, 33vw, 440px) 26px 18px;
		font-size: 12px;
		color: var(--muted);
		text-align: center;
	}
	.ylabel,
	.xlabel {
		font-weight: 600;
		color: var(--ink);
		font-size: 13px;
		align-self: center;
	}
	.ylabel {
		writing-mode: vertical-rl;
		transform: rotate(180deg);
	}
	.xlabel,
	.xticks {
		grid-column: 3;
	}
	.ticks,
	.xticks {
		display: grid;
		place-items: center;
	}
	.ticks {
		grid-template-rows: repeat(5, 1fr);
	}
	.xticks,
	.grid {
		grid-template-columns: repeat(5, minmax(0, 1fr));
	}
	.grid {
		display: grid;
		grid-template-rows: repeat(5, minmax(0, 1fr));
		gap: 1px;
		background: var(--line);
		border: 1px solid var(--line);
		border-radius: 10px;
	}
	.slot {
		background: #fbfcff;
		display: grid;
		place-items: center;
		position: relative;
		min-width: 0;
	}
	.slot:first-child {
		border-top-left-radius: 9px;
	}
	.slot:nth-child(5) {
		border-top-right-radius: 9px;
	}
	.slot:nth-child(21) {
		border-bottom-left-radius: 9px;
	}
	.slot:last-child {
		border-bottom-right-radius: 9px;
	}
	.prime,
	.swatch {
		background: #e5edff;
	}
	.slot.over {
		background: #d2dfff;
		box-shadow: inset 0 0 0 2px var(--blue);
	}
	.index,
	.dot {
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: #dee6f8;
		color: #29458b;
		font-weight: 650;
		font-size: 13px;
		border: 0;
	}
	.dot {
		min-height: 0;
		width: min(40px, 85%);
		aspect-ratio: 1;
		padding: 0;
		position: relative;
		cursor: grab;
		box-shadow:
			0 0 0 2px white,
			0 2px 7px #223a782a;
		transition: box-shadow 0.16s;
	}
	.dot[aria-expanded] {
		cursor: pointer;
	}
	.index {
		width: 30px;
		height: 30px;
		font-size: 12px;
	}
	.index.high,
	.dot.high {
		background: var(--blue);
		color: white;
	}
	.dot:hover,
	.dot.lit,
	.dot:focus-visible {
		box-shadow:
			0 0 0 2px white,
			0 0 0 4px var(--blue);
		background: var(--ink);
		color: white;
		z-index: 1;
	}
	.more {
		position: absolute;
		top: -5px;
		right: -4px;
		padding: 2px 4px;
		background: var(--ink);
		color: white;
		border-radius: 10px;
		font-size: 10px;
	}
	.swatch {
		display: inline-block;
		width: 12px;
		height: 12px;
		border: 1px solid #b5c9f7;
		border-radius: 3px;
		vertical-align: -1px;
		margin-right: 4px;
	}
	.hint {
		min-height: 20px;
		overflow-wrap: anywhere;
	}
	.hint strong {
		color: var(--ink);
	}
	.entries,
	.cluster {
		margin-top: 18px;
		max-height: 540px;
		overflow: auto;
		scrollbar-width: thin;
	}
	.cluster {
		font-size: 14px;
		max-height: 240px;
	}
	.cluster > strong {
		display: block;
		margin-bottom: 8px;
	}
	.rank {
		display: grid;
		grid-template-columns: 30px minmax(0, 1fr) 26px;
		column-gap: 12px;
		width: 100%;
		padding: 12px 4px;
		text-align: left;
		white-space: normal;
		background: white;
		border: 0;
		border-radius: 0;
		box-shadow: none;
		border-top: 1px solid var(--line);
		font-weight: 400;
		color: var(--ink);
	}
	.entry {
		display: grid;
		min-width: 0;
		overflow-wrap: anywhere;
		gap: 4px;
	}
	.entry strong {
		font-weight: 600;
		font-size: 14px;
		line-height: 1.3;
	}
	.entry small {
		font-size: 12px;
		line-height: 1.4;
		color: var(--muted);
	}
	.rank b {
		text-align: right;
		font-size: 17px;
		font-weight: 600;
	}
	.sr-score {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
	.rank:hover,
	.rank.lit {
		background: #f1f5fe;
	}
	.rank:focus-visible {
		outline: 2px solid var(--blue);
		outline-offset: -2px;
	}
	.empty {
		margin-top: 30px;
	}
	@media (max-width: 850px) {
		.matrix {
			grid-template-columns: minmax(0, 1fr);
		}
		.entries {
			max-height: none;
		}
		.plot {
			grid-template-rows: clamp(255px, 72vw, 385px) 26px 18px;
		}
	}
	@media (max-width: 470px) {
		.plot {
			grid-template-columns: 14px 19px minmax(0, 1fr);
		}
		.rank {
			column-gap: 8px;
			padding-inline: 0;
		}
		.dot {
			font-size: 12px;
		}
	}
	@media print {
		.matrix {
			display: block;
		}
		.chart,
		.rank {
			break-inside: avoid;
		}
		.entries {
			max-height: none;
			overflow: visible;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.dot {
			transition: none;
		}
	}
</style>
