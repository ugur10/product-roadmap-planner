<script lang="ts">
	import type { Plan, Feature } from '../plan';
	import { score } from '../plan';
	import {
		period,
		qName,
		qMonths,
		balance,
		sumHours,
		statuses,
		dateLabel,
		due,
		formatHours
	} from '../ui';
	import Icon from './Icon.svelte';
	let {
		plan,
		features,
		current,
		today,
		start = $bindable(),
		move,
		edit,
		add,
		filtered,
		changeSettings,
		showList
	}: {
		plan: Plan;
		features: Feature[];
		current: number;
		today: string;
		start: number;
		move: (item: Feature, q: number) => void;
		edit: (item: Feature) => void;
		add: (q: number) => void;
		filtered: boolean;
		changeSettings: () => void;
		showList: () => void;
	} = $props();
	let quarters = $derived([start, start + 1, start + 2]);
	let outside = $derived(features.filter((f) => period(f) >= 0 && !quarters.includes(period(f))));
	let dragging = $state<Feature>();
	let over = $state<number>();
	let columns = $derived(
		[-1, ...quarters].map((q) => {
			const all = plan.features.filter((f) => period(f) === q);
			const shown = features.filter((f) => period(f) === q);
			return { q, all, shown, remaining: balance(plan.capacity, all), hours: sumHours(all) };
		})
	);
	// Suggest one small deferral only if it actually resolves both quarters.
	let proposal = $derived.by(() => {
		if (filtered) return;
		for (const c of columns) {
			if (c.q < current || c.remaining >= 0) continue;
			const candidates = c.all
				.filter(
					(f) =>
						f.status === 'planning' && f.priority !== 'critical' && f.estimatedHours >= -c.remaining
				)
				.sort((a, b) => score(a) - score(b) || a.estimatedHours - b.estimatedHours);
			for (const next of columns.filter((n) => n.q > c.q)) {
				const candidate = candidates.find((f) => f.estimatedHours <= next.remaining);
				if (candidate) return { candidate, from: c.q, to: next.q, extra: -c.remaining };
			}
		}
	});
	function begin(e: DragEvent, f: Feature) {
		dragging = f;
		if (e.dataTransfer) {
			e.dataTransfer.effectAllowed = 'move';
			e.dataTransfer.setData('text/plain', f.id);
		}
	}
	function stop() {
		dragging = undefined;
		over = undefined;
	}
	function drop(e: DragEvent, q: number) {
		e.preventDefault();
		if (dragging) move(dragging, q);
		stop();
	}
	function label(q: number) {
		return q < 0 ? 'Backlog' : qName(q);
	}
	function initial(owner?: string) {
		return owner?.trim().slice(0, 1).toUpperCase() || '–';
	}
</script>

<div class="range">
	<div class="stepper">
		<button aria-label="Previous quarter" disabled={start <= 4} onclick={() => start--}
			><Icon name="previous" /></button
		>
		<button class="now" onclick={() => (start = current)}>Today</button>
		<button aria-label="Next quarter" disabled={start >= 39997} onclick={() => start++}
			><Icon name="next" /></button
		>
	</div>
	{#if outside.length}
		<button class="link" onclick={showList}
			>{outside.length} outside this range <Icon name="arrow" size={16} /></button
		>
	{:else}
		<span class="hint">Drag to reschedule or open a feature to edit.</span>
	{/if}
</div>
<div class="schedule">
	<div class="board">
		{#each columns as { q, remaining, shown, hours } (q)}
			<section
				data-period={q}
				aria-label={label(q)}
				class={{ receiving: over === q, backlog: q < 0, current: q === current }}
				ondragover={(e) => {
					if (dragging) {
						e.preventDefault();
						over = q;
					}
				}}
				ondrop={(e) => drop(e, q)}
			>
				<div class="columnhead">
					<div class="columnrow">
						<h2>{label(q)} <span class="count">{shown.length}</span></h2>
						<button
							class="quiet"
							onclick={() => add(q)}
							aria-label={'Add to ' + label(q)}
							title={'Add to ' + label(q)}><Icon name="add" /></button
						>
					</div>
					{#if q >= 0}
						<button
							class={['capacity', { excess: remaining < 0 }]}
							onclick={changeSettings}
							title={formatHours(hours) +
								' of ' +
								formatHours(plan.capacity) +
								' planned. Edit capacity'}
						>
							<span>{qMonths[q % 4]}</span><b
								>{formatHours(Math.abs(remaining))} {remaining < 0 ? 'over' : 'left'}</b
							>
							<span class="gauge" aria-hidden="true"
								><span style:width={Math.min(100, (hours * 100) / plan.capacity) + '%'}
								></span></span
							>
						</button>
					{:else}
						<div class="unplanned"><span>Unscheduled</span><span>{formatHours(hours)}</span></div>
					{/if}
				</div>
				<div class="stack">
					{#each shown as f (f.id)}
						<button
							class={['ticket', { dragging: dragging?.id === f.id }]}
							aria-label={'Edit ' + f.title}
							draggable="true"
							ondragstart={(e) => begin(e, f)}
							ondragend={stop}
							onclick={() => edit(f)}
						>
							<span class="row">
								<span class={'status ' + f.status}><i></i>{statuses[f.status]}</span>
								<span class="hours">{formatHours(f.estimatedHours)}</span>
							</span>
							<strong>{f.title}</strong>
							<span class="row meta">
								<span class="person"
									><span
										aria-hidden="true"
										class="avatar"
										data-color={(f.assignee?.charCodeAt(1) ?? 0) % 5}>{initial(f.assignee)}</span
									><span>{f.assignee || 'Unassigned'}</span></span
								>
								{#if f.dueDate}<span class={{ late: due(f, today) }}
										>{due(f, today) ? 'Late · ' : ''}{dateLabel(f.dueDate)}</span
									>{:else}<span>{f.priority[0].toUpperCase() + f.priority.slice(1)}</span>{/if}
							</span>
						</button>
					{:else}
						{#if filtered}<p class="noresult">No matches</p>{:else}<button
								class="placeholder"
								onclick={() => add(q)}><Icon name="add" />Add feature</button
							>{/if}
					{/each}
				</div>
			</section>
		{/each}
	</div>
	{#if proposal}
		<aside class="suggestion">
			<Icon name="flag" />
			<div>
				<strong>{qName(proposal.from)} is {formatHours(proposal.extra)} over capacity.</strong>
				Moving “{proposal.candidate.title}” to {qName(proposal.to)} would bring both quarters within budget.
			</div>
			<button onclick={() => proposal && move(proposal.candidate, proposal.to)}
				>Move to {qName(proposal.to)} <Icon name="arrow" size={16} /></button
			>
		</aside>
	{/if}
</div>

<style>
	.range,
	.columnrow,
	.unplanned,
	.row,
	.suggestion,
	.person,
	.stepper,
	.status {
		display: flex;
		align-items: center;
	}
	.range,
	.columnrow,
	.unplanned,
	.row {
		justify-content: space-between;
		gap: 7px;
	}
	.range {
		margin: 19px 0 17px;
		min-height: 34px;
		font-size: 13px;
		color: var(--muted);
	}
	.hint {
		order: -1;
	}
	.stepper button {
		padding: 0 7px;
		min-height: 32px;
		border-radius: 0;
		font-size: 13px;
	}
	.stepper button:first-child {
		border-radius: 8px 0 0 8px;
	}
	.stepper button:last-child {
		border-radius: 0 8px 8px 0;
	}
	.stepper .now {
		padding: 0 12px;
		border-inline: 0;
	}
	.board {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 16px;
	}
	section {
		border-radius: 14px;
		padding: 8px;
		background: #e9edf5;
		border: 1px solid #e3e8f1;
		min-width: 0;
		transition:
			background 0.2s,
			border-color 0.2s;
	}
	.backlog {
		background: #eef0f4;
		border-color: #e6e9ee;
	}
	.current {
		background: #e6edff;
		border-color: #d6e1ff;
	}
	section.receiving {
		border-color: var(--blue);
		background: #dce6ff;
	}
	.columnhead {
		padding: 4px 7px 14px;
	}
	h2 {
		font-size: 18px;
		letter-spacing: -0.04em;
		display: flex;
		align-items: center;
		gap: 9px;
		line-height: 1.4;
		margin: 0;
	}
	.current h2 {
		color: #2249bb;
	}
	.count {
		font-weight: 500;
		font-size: 13px;
		letter-spacing: 0;
		color: var(--muted);
	}
	.columnrow button {
		padding: 0;
		min-width: 30px;
		min-height: 30px;
		margin-right: -4px;
		color: #4e5d75;
	}
	.columnrow button:hover {
		background: #fff;
	}
	.capacity,
	.unplanned {
		font-size: 12px;
		font-weight: 500;
		color: #54627a;
		padding: 0;
		margin-top: 6px;
		border: none;
		box-shadow: none;
		background: none;
		display: grid;
		grid-template-columns: 1fr auto;
		gap: 9px;
		text-align: left;
		min-height: 0;
		width: 100%;
		border-radius: 0;
		line-height: 16px;
	}
	.capacity:hover {
		color: var(--blue);
		background: none;
	}
	.unplanned:after,
	.gauge {
		grid-column: 1/-1;
		content: '';
		display: block;
		height: 6px;
		background: #d0d8e5;
		border-radius: 2px;
		mask-image: repeating-linear-gradient(
			to right,
			#000 0 calc(5% - 2px),
			transparent calc(5% - 2px) 5%
		);
	}
	.unplanned:after {
		background: #d5dbe6;
	}
	.gauge span {
		height: 100%;
		display: block;
		background: #5374d4;
	}
	.capacity b {
		color: #254cb5;
		font-weight: 650;
	}
	.excess b,
	.late {
		color: #a03f18;
	}
	.excess .gauge span {
		background: #dd7345;
	}
	.stack {
		display: grid;
		gap: 9px;
	}
	.ticket,
	.placeholder {
		width: 100%;
		min-width: 0;
	}
	.ticket {
		display: flex;
		flex-direction: column;
		align-items: stretch;
		gap: 10px;
		text-align: left;
		font-size: 13px;
		padding: 15px 15px 14px;
		background: #fff;
		border: 1px solid #dce1ed;
		border-radius: 10px;
		box-shadow:
			0 1px 2px #1c32510c,
			0 3px 8px #2c3d5c03;
		cursor: grab;
		transition:
			transform 0.16s,
			border-color 0.16s,
			box-shadow 0.16s;
	}
	.ticket:hover {
		border-color: #9daed0;
		transform: translateY(-2px);
		box-shadow: 0 5px 12px #182d5510;
	}
	.ticket:active {
		cursor: grabbing;
	}
	.dragging {
		opacity: 0.5;
	}
	.ticket strong {
		font-size: 16px;
		letter-spacing: -0.028em;
		font-weight: 640;
		line-height: 1.34;
		overflow-wrap: anywhere;
	}
	.row {
		font-size: 12px;
		color: var(--muted);
		font-weight: 500;
	}
	.status {
		gap: 6px;
		color: #506078;
	}
	.status i {
		display: inline-block;
		width: 11px;
		height: 11px;
		border: 1.5px solid #8593a8;
		border-radius: 50%;
	}
	.in_progress {
		color: #224fbf;
	}
	.in_progress i {
		background: linear-gradient(90deg, #3d63d0 50%, transparent 50%);
		border-color: #3d63d0;
	}
	.testing {
		color: #8a5a0e;
	}
	.testing i {
		border: 3px double #aa7319;
	}
	.completed {
		color: #187452;
	}
	.completed i {
		background: #1e8865;
		border: none;
		position: relative;
	}
	.completed i:after {
		content: '';
		position: absolute;
		left: 3px;
		top: 2px;
		width: 3px;
		height: 5px;
		transform: rotate(45deg);
		border: solid white;
		border-width: 0 1.5px 1.5px 0;
	}
	.on_hold i {
		background: linear-gradient(90deg, #8d96a8 35%, transparent 35% 65%, #8d96a8 65%);
		border: 0;
		width: 8px;
		border-radius: 1px;
	}
	.meta {
		margin-top: 5px;
		white-space: nowrap;
	}
	.avatar {
		display: grid;
		place-items: center;
		width: 22px;
		height: 22px;
		border-radius: 50%;
		flex: none;
		font-size: 11px;
		color: #534078;
		background: #eee6f8;
		font-weight: 650;
	}
	.avatar[data-color='2'] {
		background: #f9e5ce;
		color: #7d4728;
	}
	.avatar[data-color='4'] {
		background: #dceee7;
		color: #2d604f;
	}
	.avatar[data-color='1'] {
		background: #e2ebff;
		color: #294896;
	}
	.person {
		gap: 7px;
		min-width: 0;
	}
	.person span + span {
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.noresult {
		text-align: center;
		color: var(--muted);
		font-size: 13px;
		padding: 20px 0;
	}
	.placeholder {
		background: transparent;
		border: 1px dashed #aebbd2;
		min-height: 80px;
		color: #536587;
	}
	.suggestion {
		margin: 20px 0 0;
		gap: 12px;
		border-top: 1px solid var(--line);
		padding: 18px 0 0;
		font-size: 14px;
		line-height: 1.5;
		color: var(--muted);
	}
	.suggestion strong {
		color: var(--ink);
	}
	.suggestion div {
		flex: 1;
		overflow-wrap: anywhere;
	}
	.suggestion :global(svg) {
		color: var(--blue);
	}
	.suggestion button {
		font-size: 13px;
		color: var(--blue);
	}
	@media (max-width: 990px) {
		.board {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	@media (max-width: 630px) {
		.schedule {
			display: flex;
			flex-direction: column;
		}
		.board {
			grid-template-columns: minmax(0, 1fr);
			gap: 13px;
		}
		.hint {
			display: none;
		}
		.range {
			margin: 13px 0;
			justify-content: flex-end;
		}
		.stepper {
			margin-right: auto;
		}
		.backlog {
			order: 1;
		}
		.stack {
			gap: 7px;
		}
		.columnhead {
			padding: 1px 7px 11px;
		}
		.ticket {
			gap: 5px;
			padding: 12px 14px;
		}
		.meta {
			margin-top: 3px;
		}
		.suggestion {
			align-items: flex-start;
			flex-wrap: wrap;
			order: -1;
			margin: 0 0 12px;
			padding: 12px 14px;
			gap: 8px;
			background: #fff;
			border: 1px solid var(--line);
			border-radius: 12px;
			font-size: 13px;
		}
		.suggestion button {
			margin-left: 26px;
			padding: 0;
			border: none;
			min-height: 26px;
			box-shadow: none;
		}
		.suggestion div {
			flex-basis: 80%;
		}
	}
	@media print {
		.stepper,
		.columnrow button,
		.hint,
		.suggestion button {
			display: none;
		}
		.board {
			grid-template-columns: repeat(2, 1fr);
		}
		section {
			break-inside: avoid;
		}
	}
</style>
