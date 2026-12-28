<script lang="ts">
	import { SvelteMap } from 'svelte/reactivity';
	import type { Feature, Status } from '../types';
	import { statuses, priorities, due, dateLabel, sumHours, formatHours, type View } from '../ui';

	let {
		features,
		today,
		edit,
		view,
		update
	}: {
		features: Feature[];
		today: string;
		edit: (item: Feature) => void;
		view: View;
		update: (item: Feature) => void;
	} = $props();

	const columns = {
		title: 'Feature',
		status: 'Status',
		priority: 'Priority',
		assignee: 'Owner',
		estimatedHours: 'Hours',
		dueDate: 'Due date'
	};
	type Column = keyof typeof columns;
	const keys = Object.keys(columns) as Column[];
	const states = Object.keys(statuses) as Status[];
	const order = Object.keys(priorities);
	const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
	let sortBy = $state<Column>('dueDate');
	let descending = $state(false);

	function sort(key: Column) {
		descending = key === sortBy ? !descending : key === 'estimatedHours';
		sortBy = key;
	}
	function compare(a: Feature, b: Feature, key: Column, reverse = false) {
		// Keep unscheduled work and empty assignees last in either direction.
		if (!a[key] !== !b[key]) return a[key] ? -1 : 1;
		let diff: number;
		if (key === 'estimatedHours') diff = a.estimatedHours - b.estimatedHours;
		else if (key === 'priority') diff = order.indexOf(a.priority) - order.indexOf(b.priority);
		else if (key === 'status') diff = states.indexOf(a.status) - states.indexOf(b.status);
		else diff = collator.compare(a[key] || '', b[key] || '');
		return (reverse ? -diff : diff) || collator.compare(a.title, b.title);
	}
	const sorted = $derived([...features].sort((a, b) => compare(a, b, sortBy, descending)));
	const byDate = (a: Feature, b: Feature) => compare(a, b, 'dueDate');
	const date = (f: Feature) =>
		f.dueDate ? dateLabel(f.dueDate) + ', ' + f.dueDate.slice(0, 4) : 'Backlog';

	const colors: Record<Status, string> = {
		completed: '#158363',
		testing: '#7296e9',
		in_progress: 'var(--blue)',
		planning: '#c2cfe6',
		on_hold: '#e09051'
	};
	const breakdown = $derived(
		states.map((state) => {
			const items = features.filter((f) => f.status === state);
			return { state, count: items.length, hours: sumHours(items) };
		})
	);
	const shipped = $derived(features.filter((f) => f.status === 'completed').length);
	const attention = $derived(
		features.filter((f) => due(f, today) || f.status === 'on_hold').sort(byDate)
	);
	const owners = $derived.by(() => {
		const groups = new SvelteMap<string, Feature[]>();
		for (const f of features) {
			if (f.status === 'completed') continue;
			const name = f.assignee || 'Unassigned';
			if (!groups.has(name)) groups.set(name, []);
			groups.get(name)?.push(f);
		}
		return Array.from(groups, ([name, items]) => ({
			name,
			items: items.sort(byDate),
			hours: sumHours(items)
		})).sort((a, b) => b.hours - a.hours || collator.compare(a.name, b.name));
	});
</script>

{#snippet title(f: Feature)}
	<button class="feature" onclick={() => edit(f)}>{f.title}</button>
{/snippet}

{#if view === 'List'}
	<div class="mobile-sort">
		<select
			aria-label="Sort features by"
			value={sortBy}
			onchange={(e) => sort(e.currentTarget.value as Column)}
		>
			{#each keys as key (key)}<option value={key}>Sort by {columns[key]}</option>{/each}
		</select>
		<button onclick={() => sort(sortBy)}>{descending ? 'Descending ↓' : 'Ascending ↑'}</button>
	</div>
	<div class="sheet">
		<table aria-label="Features">
			<thead>
				<tr>
					{#each keys as key (key)}
						<th
							scope="col"
							aria-sort={sortBy === key ? (descending ? 'descending' : 'ascending') : 'none'}
						>
							<button aria-label={'Sort by ' + columns[key]} onclick={() => sort(key)}>
								{columns[key]}<span aria-hidden="true"
									>{sortBy === key ? (descending ? '↓' : '↑') : ''}</span
								>
							</button>
						</th>
					{/each}
				</tr>
			</thead>
			<tbody>
				{#each sorted as f (f.id)}
					<tr>
						<td>{@render title(f)}</td>
						<td>
							<select
								aria-label={'Status for ' + f.title}
								value={f.status}
								onchange={(e) => update({ ...f, status: e.currentTarget.value as Status })}
							>
								{#each states as state (state)}
									<option value={state}>{statuses[state]}</option>
								{/each}
							</select>
						</td>
						<td><span class="key">Priority </span>{priorities[f.priority]}</td>
						<td><span class="key">Owner </span>{f.assignee || 'Unassigned'}</td>
						<td><span class="key">Estimate </span>{formatHours(f.estimatedHours)}</td>
						<td class={{ late: due(f, today) }}>
							{date(f)}
							{#if due(f, today)}<small>Overdue</small>{/if}
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
{:else}
	<div class="report sheet">
		<section>
			<h2>Delivery</h2>
			<p>
				{shipped} of {features.length} shipped · {formatHours(sumHours(features))} estimated in total
			</p>
			<div class="band" aria-hidden="true">
				{#each breakdown as row (row.state)}
					{#if row.count}<span style:background={colors[row.state]} style:flex-grow={row.count}
						></span>{/if}
				{/each}
			</div>
			{#each breakdown as row (row.state)}
				<div class="stat">
					<span><i style:background={colors[row.state]}></i>{statuses[row.state]}</span>
					<strong>{row.count}</strong><span>{formatHours(row.hours)}</span>
				</div>
			{/each}
		</section>
		<section class="owners">
			<h2>Open work by owner</h2>
			{#if owners.length}
				<p>Full estimates for unshipped features, including work on hold.</p>
				{#each owners as owner (owner.name)}
					<details>
						<summary>
							<span>{formatHours(owner.hours)}</span>
							{owner.name} <small>· {owner.items.length}</small>
						</summary>
						{#each owner.items as f (f.id)}
							<div class="work">
								{@render title(f)}
								<small>{statuses[f.status]} · {formatHours(f.estimatedHours)}</small>
							</div>
						{/each}
					</details>
				{/each}
			{:else}
				<p>All features shown have shipped.</p>
			{/if}
		</section>
		<section class="attention">
			<h2>Needs attention</h2>
			{#each attention as f (f.id)}
				<div class="issue">
					{@render title(f)}
					<span>{f.assignee || 'Unassigned'}</span>
					<span>{date(f)}</span>
					<strong class={{ late: due(f, today) }}>
						{due(f, today) ? 'Overdue' : ''}{due(f, today) && f.status === 'on_hold'
							? ' · '
							: ''}{f.status === 'on_hold' ? 'On hold' : ''}
					</strong>
				</div>
			{:else}
				<p>No features shown are overdue or on hold.</p>
			{/each}
		</section>
	</div>
{/if}

<style>
	.sheet {
		background: white;
		border: 1px solid var(--line);
		border-radius: 16px;
		color: var(--ink);
		font-size: 14px;
		font-variant-numeric: tabular-nums;
	}
	.mobile-sort,
	.key {
		display: none;
	}
	table {
		width: 100%;
		border-spacing: 0;
		table-layout: fixed;
	}
	th,
	td {
		padding: 8px 12px;
		text-align: left;
		overflow-wrap: anywhere;
	}
	th:first-child,
	td:first-child {
		padding-left: 20px;
	}
	th:nth-child(2) {
		width: 164px;
	}
	th:nth-child(3) {
		width: 118px;
	}
	th:nth-child(4) {
		width: 16%;
	}
	th:nth-child(5) {
		width: 94px;
	}
	th:last-child {
		width: 144px;
	}
	th {
		padding-block: 4px;
	}
	td {
		border-top: 1px solid var(--line);
	}
	td select {
		width: 100%;
		min-height: 38px;
		font-size: 14px;
	}
	tr:focus-within,
	tbody tr:hover {
		background: #f6f8fc;
	}
	th button,
	.feature {
		background: transparent;
		padding: 0;
		border: 0;
		box-shadow: none;
		min-height: 40px;
		height: auto;
		color: inherit;
	}
	th button {
		font-size: 13px;
		color: var(--muted);
		gap: 4px;
	}
	th[aria-sort='ascending'] button,
	th[aria-sort='descending'] button,
	th button:hover,
	.feature:hover {
		color: var(--blue);
	}
	.feature {
		display: block;
		text-align: left;
		font-size: 15px;
		font-weight: 600;
		white-space: normal;
		overflow-wrap: anywhere;
		line-height: 1.4;
		max-width: 100%;
	}
	.late,
	.issue strong.late {
		color: #b13d2a;
	}
	td small {
		display: block;
	}
	.report {
		display: grid;
		grid-template-columns: 1fr 1fr;
	}
	section {
		padding: clamp(18px, 3vw, 34px);
		min-width: 0;
		overflow-wrap: anywhere;
	}
	h2 {
		margin: 0;
		font-size: 21px;
		letter-spacing: -0.03em;
	}
	p {
		margin: 6px 0 0;
		font-size: 14px;
		color: var(--muted);
		line-height: 1.5;
	}
	.band {
		display: flex;
		height: 13px;
		gap: 3px;
		margin: 22px 0 18px;
		border-radius: 4px;
		overflow: hidden;
	}
	.stat {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto minmax(74px, 22%);
		gap: 8px;
		align-items: center;
		min-height: 32px;
	}
	.stat span:last-child {
		color: var(--muted);
		text-align: right;
	}
	i {
		display: inline-block;
		width: 9px;
		height: 9px;
		margin-right: 10px;
		border-radius: 3px;
	}
	.owners {
		border-left: 1px solid var(--line);
	}
	.owners p {
		margin-bottom: 16px;
	}
	details,
	.attention,
	.issue {
		border-top: 1px solid var(--line);
	}
	summary {
		padding: 16px 0;
		cursor: pointer;
		font-weight: 600;
	}
	summary::marker,
	summary:hover {
		color: var(--blue);
	}
	summary span {
		float: right;
		margin-left: 8px;
	}
	small {
		font-size: 13px;
	}
	summary small,
	.work small,
	.issue span {
		color: var(--muted);
		font-weight: 400;
	}
	.work,
	.issue {
		display: grid;
		align-items: center;
		grid-template-columns: 1fr auto;
		gap: 12px;
		padding: 4px 0;
	}
	.work small {
		text-align: right;
	}
	.attention {
		grid-column: 1/-1;
	}
	.issue {
		grid-template-columns: 2fr 1fr 1fr 1fr;
		padding: 8px 0;
	}
	.issue:first-of-type {
		margin-top: 16px;
	}
	.issue strong {
		color: #8e541c;
	}
	@media (max-width: 880px) {
		.mobile-sort {
			display: flex;
			gap: 8px;
			margin-bottom: 12px;
		}
		.mobile-sort select {
			min-width: 0;
			flex: 1;
		}
		table,
		tbody,
		td {
			display: block;
			width: auto;
		}
		thead {
			display: none;
		}
		tbody tr {
			display: grid;
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 10px;
			align-items: center;
			padding: 14px 16px;
		}
		tbody tr + tr {
			border-top: 1px solid var(--line);
		}
		td,
		td:first-child {
			border: 0;
			padding: 0;
		}
		td:first-child {
			grid-column: 1 / -1;
		}
		td:nth-child(2) {
			grid-row: 2;
			grid-column: 1;
		}
		td:nth-child(6) {
			grid-row: 2;
			grid-column: 2;
		}
		td:nth-child(4) {
			grid-column: 1 / -1;
			grid-row: 4;
		}
		td select {
			padding-inline: 6px;
			min-height: 42px;
		}
		.key {
			display: inline;
			color: var(--muted);
			font-size: 13px;
		}
		.issue {
			grid-template-columns: 1fr 1fr;
			gap: 6px;
		}
	}
	@media (max-width: 700px) {
		.report {
			grid-template-columns: minmax(0, 1fr);
		}
		.owners {
			border-left: 0;
			border-top: 1px solid var(--line);
		}
		.work {
			grid-template-columns: minmax(0, 1fr);
			gap: 0;
		}
		.work small {
			text-align: left;
		}
	}
</style>
