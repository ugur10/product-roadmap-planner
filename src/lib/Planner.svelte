<script lang="ts">
	import { onMount, tick } from 'svelte';
	import Icon from './components/Icon.svelte';
	import Trail from './components/Trail.svelte';
	import FeatureForm from './components/FeatureForm.svelte';
	import PriorityMatrix from './components/PriorityMatrix.svelte';
	import Board from './components/Board.svelte';
	import Report from './components/Report.svelte';
	import { createFeaturesStore } from './stores/features.svelte';
	import {
		blankPlan,
		examplePlan,
		readPlan,
		toCSV,
		quarter,
		todayISO,
		type Plan,
		type Feature
	} from './plan';
	import { statuses, categories, priorities, period, qName, quarterDate, type View } from './ui';
	let { initial }: { initial: View } = $props();
	const store = createFeaturesStore();
	let plan = $derived(store.plan);
	const views: View[] = ['Roadmap', 'List', 'Priorities', 'Progress'];
	let view = $state<View>('Roadmap');
	let ready = $state(false);
	let today = $state(todayISO());
	let current = $derived(quarter(today));
	let start = $state(0);
	let query = $state(''),
		status = $state(''),
		owner = $state(''),
		category = $state(''),
		priority = $state('');
	let filters = $state(false);
	let matched = $derived(
		plan.features.filter((f) => {
			return (
				(!status || f.status === status) &&
				(!owner || (f.assignee || 'Unassigned') === owner) &&
				(!priority || f.priority === priority) &&
				(!category || f.category === category) &&
				[f.title, f.description, f.assignee, priorities[f.priority], categories[f.category]]
					.join(' ')
					.toLowerCase()
					.includes(query.trim().toLowerCase())
			);
		})
	);
	let filtered = $derived(!!(query || status || owner || category || priority));
	let shipped = $derived(plan.features.filter((f) => f.status === 'completed').length);
	let focus = $state<Feature>();
	let creating = $state(false);
	type Mode = 'edit' | 'file' | 'settings' | 'replace' | 'delete';
	let mode = $state<Mode>('file');
	let modal = $state<HTMLDialogElement>()!;
	let nextPlan = $state<Plan>();
	let name = $state(''),
		capacity = $state(80);
	let error = $state('');
	let version = $state(0);
	let file = $state<HTMLInputElement>()!;
	function clear() {
		status = owner = category = priority = query = '';
	}
	function reset() {
		clear();
		filters = false;
		start = current;
	}
	function syncView() {
		const hash = location.hash.slice(1);
		view = views.find((v) => v.toLowerCase() === hash) ?? initial;
	}
	function selectView(value: View) {
		if (view === value) return;
		location.hash = value.toLowerCase();
		view = value;
	}
	onMount(() => {
		today = todayISO();
		start = current;
		syncView();
		const dispose = store.load();
		ready = true;
		const updateDay = () => (today = todayISO());
		const clock = setInterval(updateDay, 60000);
		window.addEventListener('hashchange', syncView);
		return () => {
			dispose();
			clearInterval(clock);
			window.removeEventListener('hashchange', syncView);
		};
	});
	function close() {
		modal.close();
		focus = undefined;
		nextPlan = undefined;
		error = '';
	}
	async function open(m: Mode) {
		error = '';
		mode = m;
		version++;
		if (m === 'settings') {
			name = plan.name;
			capacity = plan.capacity;
		}
		await tick();
		if (!modal.open) modal.showModal();
		if (['edit', 'settings'].includes(mode)) modal.querySelector('input')?.focus();
		else modal.querySelector('h2')?.focus();
		modal.scrollTop = 0;
	}
	function edit(f: Feature) {
		creating = false;
		focus = f;
		open('edit');
	}
	function add(q = -1) {
		const now = new Date().toISOString();
		focus = {
			id: crypto.randomUUID(),
			title: '',
			description: '',
			priority: 'medium',
			status: 'planning',
			category: 'other',
			estimatedHours: 8,
			assignee: '',
			dueDate: quarterDate(q) || undefined,
			createdAt: now,
			updatedAt: now,
			matrix: { impact: 3, effort: 3 }
		};
		creating = true;
		open('edit');
	}
	function reveal(q: number) {
		if (q >= 0 && (q < start || q > start + 2)) start = Math.min(q, 39997);
	}
	function change(f: Feature, action = 'Feature updated') {
		const item = { ...f, updatedAt: new Date().toISOString() };
		const exists = plan.features.some((other) => other.id === f.id);
		const features = exists
			? plan.features.map((other) => (other.id === f.id ? item : other))
			: [...plan.features, item];
		store.commit({ ...plan, features }, action);
	}
	function saveFeature(f: Feature) {
		change(f, creating ? 'Feature added' : 'Changes saved');
		if (!matched.some((m) => m.id === f.id)) clear();
		reveal(period(f));
		close();
	}
	function remove() {
		if (focus) {
			store.commit(
				{ ...plan, features: plan.features.filter((f) => f.id !== focus?.id) },
				'Feature deleted'
			);
			close();
		}
	}
	function move(f: Feature, q: number) {
		if (period(f) === q) return;
		change({ ...f, dueDate: quarterDate(q) || undefined }, 'Moved to ' + qName(q < 0 ? NaN : q));
		reveal(q);
	}
	function settings(e: SubmitEvent) {
		e.preventDefault();
		if (!name.trim() || !capacity) return;
		store.commit({ ...plan, name: name.trim(), capacity }, 'Plan settings saved');
		close();
	}
	function undo() {
		store.undo();
		if (filtered && !matched.length) clear();
	}
	function replace(p: Plan) {
		nextPlan = p;
		open('replace');
	}
	function apply() {
		if (!nextPlan) return;
		store.commit(nextPlan, 'Roadmap replaced', true);
		reset();
		selectView('Roadmap');
		close();
	}
	function backup(body: string, extension: string, type = 'application/json') {
		const a = document.createElement('a');
		a.href = URL.createObjectURL(new Blob([body], { type }));
		a.download =
			(plan.name.replace(/[^a-z0-9_-]/gi, '-').slice(0, 55) || 'roadmap') +
			'-' +
			today +
			'.' +
			extension;
		a.click();
		setTimeout(() => URL.revokeObjectURL(a.href), 5000);
	}
	async function importFile() {
		const selected = file.files?.[0];
		if (!selected) return;
		file.value = '';
		try {
			if (selected.size > 10_000_000) throw new Error('Select a backup under 10 MB.');
			const imported = readPlan(await selected.text());
			if (modal.open && mode === 'file') replace(imported);
		} catch (e) {
			error = e instanceof Error ? e.message : 'Cannot open this file.';
		}
	}
	function restore() {
		try {
			replace(store.restore());
		} catch (e) {
			error = e instanceof Error ? e.message : 'Unable to restore plan.';
		}
	}
	function shortcut(e: KeyboardEvent) {
		if (
			modal.open ||
			e.target instanceof HTMLInputElement ||
			e.target instanceof HTMLSelectElement ||
			e.target instanceof HTMLTextAreaElement
		)
			return;
		if ((e.metaKey || e.ctrlKey) && e.key === 'z' && store.canUndo) {
			e.preventDefault();
			undo();
		} else if (e.key === '/' && !e.metaKey && !e.ctrlKey) {
			e.preventDefault();
			document.querySelector<HTMLInputElement>('#search')?.focus();
		}
	}
</script>

<svelte:window onkeydown={shortcut} />
<header class="mast">
	<div class="wrap">
		<div class="brand">
			<svg aria-hidden="true" viewBox="0 0 32 32" width="30" height="30"
				><path fill="#3059dc" d="M1 7 10 3V25L1 29Z M22 7 31 3V25L22 29Z" /><path
					fill="#83a3fc"
					d="M11.5 3 20.5 7V29L11.5 25Z"
				/></svg
			>Roadmap Planner
		</div>
		{#if ready}
			<div class="actions">
				<span class="save"
					>{store.saved
						? 'Saved in this browser'
						: store.warning
							? 'Unsaved changes'
							: 'Example plan'}</span
				>
				<button
					class="quiet undo"
					aria-label="Undo"
					title="Undo the last change"
					disabled={!store.canUndo}
					onclick={undo}><Icon name="undo" /><span>Undo</span></button
				>
				<button onclick={() => open('file')}
					><Icon name="file" /> File <Icon name="down" size={14} /></button
				>
			</div>
		{/if}
	</div>
</header>
{#if ready}
	<main class="wrap">
		{#if store.warning}<div class="warning" role="alert">{store.warning}</div>{/if}
		<div class="hero">
			{#if plan.name.length < 21}<Trail />{/if}
			<div class="identity">
				<h1>
					<button
						class="name"
						aria-label="Edit plan settings"
						title="Change plan name or quarterly capacity"
						onclick={() => open('settings')}
						><span>{plan.name}</span><Icon name="edit" size={19} /></button
					>
				</h1>
				<div class="summary">
					{shipped} of {plan.features.length} shipped
					<span>·</span><button class="link capacity" onclick={() => open('settings')}
						>{plan.capacity}h per quarter</button
					>
					{#if plan.example}<span>·</span><button class="link" onclick={() => replace(blankPlan())}
							>Start blank</button
						>{/if}
				</div>
			</div>
			<button class="primary new-feature" onclick={() => add()}
				><Icon name="add" size={20} />Add feature</button
			>
		</div>
		<div class="tools">
			<nav aria-label="Views">
				{#each views as tab (tab)}
					<button aria-pressed={view === tab} onclick={() => selectView(tab)}
						><Icon name={tab} />{tab}</button
					>
				{/each}
			</nav>
			<div class="searchtools">
				<div class="search">
					<Icon name="search" /><input
						id="search"
						type="search"
						aria-label="Search features"
						placeholder="Search features"
						bind:value={query}
					/>
				</div>
				<button
					class={{ active: filters || !!(category || status || owner || priority) }}
					aria-expanded={filters}
					onclick={() => (filters = !filters)}><Icon name="filter" />Filter</button
				>
			</div>
		</div>
		{#if filters}
			<div class="filters">
				<select aria-label="Filter by status" bind:value={status}
					><option value="">All statuses</option
					>{#each Object.entries(statuses) as [val, label] (val)}<option value={val}>{label}</option
						>{/each}</select
				>
				<select aria-label="Filter by owner" bind:value={owner}
					><option value="">All owners</option
					>{#each [...new Set(plan.features.map((f) => f.assignee || 'Unassigned'))].sort() as person (person)}<option
							>{person}</option
						>{/each}</select
				>
				<select aria-label="Filter by priority" bind:value={priority}
					><option value="">All priorities</option
					>{#each Object.entries(priorities) as [val, label] (val)}<option value={val}
							>{label}</option
						>{/each}</select
				>
				<select aria-label="Filter by category" bind:value={category}
					><option value="">All categories</option
					>{#each Object.entries(categories) as [val, label] (val)}<option value={val}
							>{label}</option
						>{/each}</select
				>
			</div>
		{/if}
		{#if filtered}<div class="notice">
				{matched.length} of {plan.features.length} features shown. {view === 'Roadmap'
					? 'Capacity includes all features.'
					: ''} <button class="link" onclick={clear}>Clear filters</button>
			</div>{/if}
		{#if !matched.length && (filtered || view !== 'Roadmap')}
			<div class="empty">
				<h2>{filtered ? 'No matching features' : 'No features yet'}</h2>
				{#if filtered}<button onclick={clear}>Clear search and filters</button>{:else}<button
						onclick={() => add()}>Add your first feature</button
					>{/if}
			</div>
		{:else if view === 'Roadmap'}
			<Board
				{plan}
				features={matched}
				{today}
				{current}
				bind:start
				{edit}
				{move}
				{add}
				{filtered}
				changeSettings={() => open('settings')}
				showList={() => selectView('List')}
			/>
		{:else if view === 'Priorities'}
			<PriorityMatrix features={matched} {edit} update={(f) => change(f, 'Ratings updated')} />
		{:else}
			<Report
				features={matched}
				{today}
				{edit}
				{view}
				update={(f) => change(f, 'Status updated')}
			/>
		{/if}
		<footer>
			{store.warning ? 'Export before leaving.' : 'Stored in this browser only.'}
			<button class="link" onclick={() => backup(JSON.stringify(plan, null, 2), 'json')}
				>Download backup</button
			>
		</footer>
	</main>
	<div role="status" aria-live="polite">
		{#if store.message}<div class="toast">
				{store.message}
				{#if store.canUndo}<button onclick={undo}>Undo</button>{/if}
			</div>{/if}
	</div>
	<dialog bind:this={modal} aria-label={mode === 'edit' ? 'Feature details' : 'Plan options'}>
		{#key version}
			{#if mode === 'edit' && focus}
				<FeatureForm
					feature={focus}
					{creating}
					onSave={saveFeature}
					onClose={close}
					onDelete={() => open('delete')}
				/>
			{:else if mode === 'delete'}
				<h2 tabindex="-1">Delete “{focus?.title}”?</h2>
				<p>You can undo this change until you reload.</p>
				<div class="actions">
					<button onclick={() => open('edit')}>Cancel</button><button
						class="danger"
						onclick={remove}>Delete feature</button
					>
				</div>
			{:else if mode === 'settings'}
				<form onsubmit={settings}>
					<h2>Plan settings</h2>
					<label>Plan name<input required maxlength="100" bind:value={name} /></label>
					<label
						>Hours per quarter<input
							type="number"
							min="1"
							max="1000000"
							step="any"
							required
							bind:value={capacity}
						/></label
					>
					<p>
						Capacity is the team's total time for a quarter. Shipped work still counts against that
						budget.
					</p>
					<div class="actions">
						<button type="button" onclick={close}>Cancel</button><button
							class="primary"
							disabled={!name.trim()}>Save settings</button
						>
					</div>
				</form>
			{:else if mode === 'replace' && nextPlan}
				<h2 tabindex="-1">
					{!nextPlan.features.length ? 'Start a blank roadmap?' : 'Open “' + nextPlan.name + '”?'}
				</h2>
				<p>
					This replaces your current {plan.features.length} features with {nextPlan.features.length} features.
					Download a backup first if you want to keep this copy.
				</p>
				<button class="link" onclick={() => backup(JSON.stringify(plan, null, 2), 'json')}
					>Download current plan</button
				>
				<div class="actions">
					<button onclick={close}>Cancel</button><button class="primary" onclick={apply}
						>{nextPlan.features.length ? 'Replace plan' : 'Start blank'}</button
					>
				</div>
			{:else if mode === 'file'}
				<div class="filetitle">
					<h2 tabindex="-1">File</h2>
					<button class="quiet" aria-label="Close" onclick={close}><Icon name="close" /></button>
				</div>
				<div class="filelist">
					<button onclick={() => open('settings')}>Plan settings</button>
					<button onclick={() => backup(JSON.stringify(plan, null, 2), 'json')}
						>Download backup (.json)</button
					>
					<button onclick={() => file.click()}>Import backup (.json)</button>
					<input
						type="file"
						accept=".json,application/json"
						bind:this={file}
						onchange={importFile}
						hidden
					/>
					{#if store.recovery !== null}<button
							onclick={() => backup(store.recovery ?? '', 'original.json')}
							>Download unreadable original</button
						>{/if}
					<button onclick={() => backup(toCSV(plan.features), 'csv', 'text/csv;charset=utf-8')}
						>Export all features (.csv)</button
					>
					<button
						onclick={() => {
							close();
							window.print();
						}}>Print current view</button
					>
					<button onclick={() => replace(blankPlan())}>Start blank</button>
					<button onclick={() => replace(examplePlan())}>Load example</button>
					<button onclick={restore}>Restore previous plan</button>
				</div>
				{#if error}<p class="warning" role="alert">{error}</p>{/if}
				<p>
					JSON includes the full roadmap. CSV is for spreadsheets. Your files stay on this device.
				</p>
			{/if}
		{/key}
	</dialog>
{:else}
	<main class="wrap">
		<p>Opening your roadmap…</p>
		<noscript>Enable JavaScript to edit this roadmap.</noscript>
	</main>
{/if}
