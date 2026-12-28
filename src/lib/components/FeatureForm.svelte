<script lang="ts">
	import { untrack } from 'svelte';
	import { quarter, quarterEnd, score, todayISO, type Feature } from '../plan';
	import { statuses, priorities, categories, qName } from '../ui';

	type Props = {
		feature: Feature;
		creating: boolean;
		onSave: (item: Feature) => void;
		onDelete: () => void;
		onClose: () => void;
	};
	let { feature, creating, onSave, onDelete, onClose }: Props = $props();

	// The dialog remounts per edit. Cancel must leave the original item untouched.
	let draft = $state(
		untrack(() => ({
			...feature,
			assignee: feature.assignee ?? '',
			dueDate: feature.dueDate ?? '',
			matrix: { impact: feature.matrix?.impact ?? 3, effort: feature.matrix?.effort ?? 3 }
		}))
	);
	const current = quarter(todayISO());
	const ratings = [1, 2, 3, 4, 5] as const;
	let titleInput: HTMLInputElement;

	function submit(event: SubmitEvent) {
		event.preventDefault();
		if (!draft.title.trim()) {
			titleInput.setCustomValidity('Enter a feature title.');
			titleInput.reportValidity();
			return;
		}
		const { impact, effort } = draft.matrix;
		const keepPosition = feature.matrix?.impact === impact && feature.matrix?.effort === effort;
		onSave({
			...draft,
			title: draft.title.trim(),
			assignee: draft.assignee.trim() || undefined,
			dueDate: draft.dueDate || undefined,
			matrix: keepPosition ? { ...feature.matrix, impact, effort } : { impact, effort },
			updatedAt: new Date().toISOString()
		});
	}
</script>

<form onsubmit={submit}>
	<h2>{creating ? 'Add feature' : 'Edit feature'}</h2>
	<label
		>Title
		<input
			required
			bind:this={titleInput}
			bind:value={draft.title}
			oninput={() => titleInput.setCustomValidity('')}
		/>
	</label>
	<div class="basics">
		<label
			>Status
			<select bind:value={draft.status}>
				{#each Object.entries(statuses) as [value, label] (value)}
					<option {value}>{label}</option>
				{/each}
			</select>
		</label>
		<label
			>Hours
			<input
				type="number"
				min="0.01"
				step="any"
				max={Number.MAX_SAFE_INTEGER}
				required
				inputmode="decimal"
				bind:value={draft.estimatedHours}
			/>
		</label>
		<label class="owner"
			>Owner
			<input bind:value={draft.assignee} placeholder="Unassigned" />
		</label>
	</div>
	<div class="schedule">
		<label
			>Due date
			<input type="date" min="0001-01-01" max="9999-12-31" bind:value={draft.dueDate} />
		</label>
		<div class="dates">
			{#each [current, current + 1] as period (period)}
				<button
					type="button"
					title={'Set due date to ' + quarterEnd(period)}
					aria-pressed={draft.dueDate === quarterEnd(period)}
					onclick={() => (draft.dueDate = quarterEnd(period))}>{qName(period)}</button
				>
			{/each}
			<button type="button" aria-pressed={!draft.dueDate} onclick={() => (draft.dueDate = '')}
				>Backlog</button
			>
		</div>
	</div>
	<label
		>Notes
		<textarea rows="2" bind:value={draft.description}></textarea>
	</label>
	<details>
		<summary>Priority and scoring <span>Score {score(draft)}</span></summary>
		<div class="ratings">
			<label
				>Priority
				<select bind:value={draft.priority}>
					{#each Object.entries(priorities) as [value, label] (value)}
						<option {value}>{label}</option>
					{/each}
				</select>
			</label>
			<label
				>Category
				<select bind:value={draft.category}>
					{#each Object.entries(categories) as [value, label] (value)}
						<option {value}>{label}</option>
					{/each}
				</select>
			</label>
			<label
				>Impact
				<select bind:value={draft.matrix.impact}>
					{#each ratings as value (value)}<option {value}>{value}</option>{/each}
				</select>
			</label>
			<label
				>Effort
				<select bind:value={draft.matrix.effort}>
					{#each ratings as value (value)}<option {value}>{value}</option>{/each}
				</select>
			</label>
		</div>
		<p>Rate each from 1 (low) to 5 (high). The score is twice the impact minus the effort.</p>
	</details>
	<div class="actions">
		{#if !creating}
			<button class="danger" type="button" onclick={onDelete}>Delete</button>
		{/if}
		<button class="quiet" type="button" onclick={onClose}>Cancel</button>
		<button class="primary" type="submit">{creating ? 'Add feature' : 'Save changes'}</button>
	</div>
</form>

<style>
	form,
	.basics,
	.schedule,
	.ratings {
		display: grid;
		gap: 14px;
		grid-template-columns: minmax(0, 1fr);
	}
	.basics {
		grid-template-columns: 1fr 0.65fr 1.25fr;
	}
	.ratings {
		grid-template-columns: 1fr 1fr;
	}
	.schedule {
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: end;
	}
	label,
	input,
	select,
	textarea {
		min-width: 0;
	}
	input,
	select,
	textarea {
		width: 100%;
	}
	textarea {
		resize: vertical;
	}
	.dates {
		display: flex;
		gap: 4px;
	}
	.dates button {
		flex: 1;
		padding: 0 10px;
		min-height: 40px;
		font-size: 13px;
		white-space: nowrap;
	}
	.dates [aria-pressed='true'] {
		background: var(--ink, #263f36);
		border-color: var(--ink, #263f36);
		color: white;
	}
	details {
		border-block: 1px solid #19242021;
	}
	summary {
		cursor: pointer;
		padding-block: 14px;
		font-size: 14px;
		font-weight: 600;
	}
	summary span {
		float: right;
		font-variant-numeric: tabular-nums;
	}
	p {
		font-size: 13px;
		line-height: 1.5;
		margin: 10px 0 14px;
	}
	.actions {
		justify-content: end;
	}
	.danger {
		margin-right: auto;
	}
	@media (max-width: 550px) {
		.basics {
			grid-template-columns: 1.6fr 1fr;
		}
		.owner {
			grid-column: 1 / -1;
		}
		.schedule {
			grid-template-columns: minmax(0, 1fr);
			gap: 6px;
		}
		.dates button,
		.actions button {
			padding-inline: 6px;
			min-height: 44px;
		}
		.actions {
			flex-wrap: wrap;
			gap: 4px;
		}
	}
</style>
