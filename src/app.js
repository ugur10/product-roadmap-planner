import {
	readPlan,
	examplePlan,
	blankPlan,
	rank,
	quarter,
	quarterEnd,
	todayISO,
	toCSV
} from './lib/plan';
const key = 'product-roadmap-planner:v1',
	previous = 'product-roadmap-planner:before-replace',
	main = document.querySelector('main'),
	d = document.querySelector('dialog'),
	now = quarter(todayISO());
let plan = blankPlan(),
	last,
	warning = '',
	view = 'Roadmap',
	drag,
	baseline,
	weighted = false;
const undo = [],
	actions = [],
	esc = (x) =>
		String(x ?? '')
			.replaceAll('&', '&amp;')
			.replaceAll('<', '&lt;')
			.replaceAll('"', '&quot;');
let raw,
	session = false,
	corrupt = false;
const sessionNotice = 'Storage unavailable. Session only. Download a backup before closing.';
try {
	last = localStorage.getItem(key);
	raw = last ?? localStorage.getItem('roadmap-features');
	try {
		plan = raw === null ? examplePlan() : readPlan(raw);
	} catch {
		corrupt = true;
		warning = 'Unreadable plan. Use File to download the original before replacing it.';
	}
	if (!corrupt && last === null) {
		localStorage.setItem(key, JSON.stringify(plan));
		last = JSON.stringify(plan);
	}
} catch {
	session = true;
	warning = sessionNotice;
}
function stale() {
	warning = 'Plan changed in another tab. Export this copy and reload.';
	if (d.open) {
		d.querySelector('p').textContent = warning;
		d.onclose = () => {
			d.onclose = null;
			render();
		};
	} else render();
}
addEventListener('storage', (e) => {
	if (e.key === key || !e.key) stale();
});
function save(next, replace = false, back = false) {
	try {
		const checked = readPlan(JSON.stringify(next)),
			json = JSON.stringify(checked);
		if (corrupt && !replace) throw Error(warning);
		if (!session)
			try {
				if (localStorage.getItem(key) !== last) {
					d.close();
					return stale();
				}

				if (replace && last !== null) localStorage.setItem(previous, last);
				localStorage.setItem(key, json);
			} catch {
				session = true;
			}
		corrupt = false;
		if (back) undo.pop();
		else undo.push(plan);
		last = json;
		plan = checked;
		warning = session ? sessionNotice : '';
		d.close();
		render();
	} catch (e) {
		if (d.open) d.querySelector('p').textContent = e.message;
		else {
			warning = e.message;
			render();
		}
	}
}
const btn = (title, fn, attr = '') =>
	`<button type=button data-action="${actions.push(fn) - 1}" ${attr}>${esc(title)}</button>`;
document.onclick = (e) => {
	const b = e.target.closest('[data-action]');
	if (b) actions[b.dataset.action]();
};
function modal(title, html, submit, fn) {
	d.innerHTML = `<h2>${esc(title)}</h2><form>${html}<p role=alert></p>${btn('Cancel', () => d.close())}${submit ? `<button type=submit>${submit}</button>` : ''}</form>`;
	d.querySelector('form').onsubmit = (e) => {
		e.preventDefault();
		fn(Object.fromEntries(new FormData(e.target)));
	};
	if (!d.open) d.showModal();
}
const field = (name, label, value, type = 'text', attr = '') =>
	`<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" ${attr}></label>`;
const select = (name, label, value, options) =>
	`<label>${esc(label)}<select name="${name}">${options.map(([v, t]) => `<option value="${esc(v)}" ${v === value ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
const statuses = ['planning', 'in_progress', 'testing', 'completed', 'on_hold'].map((v) => [
	v,
	v.replace('_', ' ')
]);
const team = (f) => f.team ?? 'Core',
	cap = (t) => (Object.hasOwn(plan.teams ?? {}, t) ? plan.teams[t] : plan.capacity);
const teams = () => [
	...new Set(['Core', ...Object.keys(plan.teams ?? {}), ...plan.features.map(team)])
];
function settings() {
	const names = teams().filter((t) => t !== 'Core');
	modal(
		'Plan settings',
		field('name', 'Plan name', plan.name, 'text', 'required') +
			field(
				'capacity',
				'Core / default hours',
				plan.capacity,
				'number',
				'required min=1 step=any'
			) +
			field('weight', 'Impact weight %', plan.weight ?? 60, 'number', 'required min=0 max=100') +
			names
				.map((t, i) =>
					field('t' + i, esc(t) + ' hours', cap(t), 'number', 'min=1 step=any required')
				)
				.join('') +
			field('newTeam', 'Add team', '') +
			field('hours', 'New team hours', plan.capacity, 'number', 'min=1 step=any'),
		'Save settings',
		(v) => {
			const pairs = names.map((t, i) => [t, +v['t' + i]]);
			if (v.newTeam.trim() && v.newTeam.trim() !== 'Core') pairs.push([v.newTeam.trim(), +v.hours]);
			save({
				...plan,
				name: v.name,
				capacity: +v.capacity,
				teams: Object.fromEntries(pairs),
				weight: +v.weight
			});
		}
	);
}
const update = (f, patch) =>
	save({
		...plan,
		features: plan.features.map((x) =>
			x === f ? { ...x, ...patch, updatedAt: new Date().toISOString() } : x
		)
	});
function edit(f) {
	const x = f ?? {
		id: crypto.randomUUID(),
		priority: 'medium',
		category: 'other',
		status: 'planning',
		createdAt: new Date().toISOString()
	};
	const num = (n, l, v, max = 1e8, min = 1) =>
		field(n, l, v, 'number', `min=${min} max=${max} required`);
	modal(
		f ? 'Edit feature' : 'New feature',
		field('title', 'Title', x.title, 'text', 'required') +
			field('estimatedHours', 'Hours', x.estimatedHours, 'number', 'min=0.01 step=any required') +
			field('dueDate', 'Due date', x.dueDate, 'date') +
			field('assignee', 'Owner', x.assignee) +
			field('team', 'Team', team(x), 'text', 'required') +
			select('status', 'Status', x.status, statuses) +
			select('depends', 'Depends on', x.depends, [
				['', 'None'],
				...plan.features.filter((a) => a !== f).map((a) => [a.id, a.title])
			]) +
			select(
				'priority',
				'Priority',
				x.priority,
				['low', 'medium', 'high', 'critical'].map((a) => [a, a])
			) +
			num('reach', 'Reach', x.reach ?? 100) +
			num('confidence', 'Confidence %', x.confidence ?? 80, 100, 0) +
			num('impact', 'Impact', x.matrix?.impact ?? 3, 5) +
			num('effort', 'Effort', x.matrix?.effort ?? 3, 5) +
			`<label class=wide>Description<textarea name=description>${esc(x.description)}</textarea></label>` +
			(f
				? btn('Delete', () =>
						modal('Remove feature?', '', 'Delete feature', () =>
							save({ ...plan, features: plan.features.filter((a) => a !== f) })
						)
					)
				: ''),
		f ? 'Save changes' : 'Add feature',
		(v) => {
			const { impact, effort, ...rest } = v;
			const patch = {
				...rest,
				team: v.team.trim(),
				estimatedHours: +v.estimatedHours,
				dueDate: v.dueDate || undefined,
				depends: v.depends || undefined,
				reach: +v.reach,
				confidence: +v.confidence,
				matrix: { ...x.matrix, impact: +impact, effort: +effort }
			};
			if (f) update(f, patch);
			else
				save({ ...plan, features: [...plan.features, { ...x, ...patch, updatedAt: x.createdAt }] });
		}
	);
}
function download(name, text) {
	const a = document.createElement('a');
	a.download = name;
	a.href = URL.createObjectURL(new Blob([text]));
	a.click();
	setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function file() {
	const restore = (raw) => {
		try {
			const next = readPlan(raw);
			modal('Replace with ' + next.name + '?', '', 'Replace plan', () => save(next, true));
		} catch (e) {
			d.querySelector('p').textContent = e.message;
		}
	};
	modal(
		'File',
		(corrupt
			? btn('Download original', () => download('recovery.json', raw))
			: btn('Download backup (.json)', () => download('plan.json', JSON.stringify(plan)))) +
			btn('Export all features (.csv)', () => download('plan.csv', toCSV(plan.features))) +
			'<label class=wide>Import JSON<input type=file accept=".json"></label>' +
			(session
				? ''
				: btn('Restore previous', () => restore(localStorage.getItem(previous) ?? ''))) +
			btn('Load example', () => restore(JSON.stringify(examplePlan())))
	);
	d.querySelector('input').onchange = async (e) => {
		if (e.target.files[0]) restore(await e.target.files[0].text());
	};
}
const period = (f) => (f.dueDate ? quarter(f.dueDate) : 0);
const hours = (rows) => rows.reduce((a, f) => a + f.estimatedHours, 0);
function board() {
	let tip = '';
	const qs = [
		...new Set([now, now + 1, now + 2, ...plan.features.map(period).filter(Boolean)])
	].sort((a, b) => a - b);
	const cols = [0, ...qs]
		.map((q) => {
			const rows = plan.features.filter((f) => period(f) === q);
			const loads = q
				? teams()
						.map((t) => {
							const work = rows.filter((f) => team(f) === t && f.status !== 'completed'),
								h = hours(work),
								limit = cap(t);
							if (h > limit && !tip) {
								const move = work.sort((a, b) => b.estimatedHours - a.estimatedHours)[0];
								tip = `<aside class=suggestion>${esc(t)} exceeds capacity by ${h - limit}h ${btn('Move ' + move.title + ' to backlog', () => update(move, { dueDate: undefined }))}</aside>`;
							}
							return `<div class="${h > limit ? 'excess' : ''}">${esc(t)} · ${h} / ${limit}h<progress max="${limit}" value="${h}"></progress></div>`;
						})
						.join('')
				: '';
			return `<section class="${q === now ? 'current' : ''}" data-quarter="${q}"><div class=columnhead>${q ? 'Q' + ((q % 4) + 1) + ' · ' + Math.floor(q / 4) : 'Backlog'} · ${rows.length}${loads}</div>${rows
				.map((f) => {
					const pre = plan.features.find((a) => a.id === f.depends);
					return btn(
						'',
						() => edit(f),
						`aria-label="Edit ${esc(f.title)}" class=ticket draggable=true data-index="${plan.features.indexOf(f)}"`
					).replace(
						'</button>',
						() =>
							`<small>${esc(team(f))} / ${f.priority} · ${f.estimatedHours}h</small>${esc(f.title)}<small>${esc(f.assignee || 'Unassigned')} · ${f.status.replace('_', ' ')} ${f.dueDate ?? ''}</small>${pre ? `<small>${pre.status === 'completed' ? 'Ready' : 'Blocked'} · ${esc(pre.title)}</small>` : ''}</button>`
					);
				})
				.join('')}</section>`;
		})
		.join('');
	return tip + '<div class=board>' + cols + '</div>';
}
function content() {
	const fs = plan.features;
	if (view === 'Roadmap') return board();
	if (view === 'List')
		return fs
			.map(
				(f) =>
					`<div class=row>${btn(f.title, () => edit(f))}${select(String(fs.indexOf(f)), 'Status for ' + f.title, f.status, statuses)}</div>`
			)
			.join('');
	if (view === 'Progress')
		return (
			'<h2>Open work by owner</h2>' +
			[...new Set(fs.map((f) => f.assignee))]
				.map(
					(a) =>
						`<p class=row>${esc(a || 'Unassigned')} · ${hours(fs.filter((f) => f.assignee === a && f.status !== 'completed'))}h</p>`
				)
				.join('')
		);
	if (view === 'Compare') {
		if (!baseline)
			return '<p>Capture a baseline, then change your roadmap to see the differences here.</p>';
		return (
			`<h2>${esc(baseline.name)} → ${esc(plan.name)}</h2><p>Scheduled hours · ${hours(baseline.features.filter(period))} → ${hours(fs.filter(period))}</p>` +
			[...new Set([...baseline.features, ...fs].map((f) => f.id))]
				.map((id) =>
					[baseline, plan]
						.map((p) => {
							const f = p.features.find((x) => x.id === id);
							return f
								? esc(
										[
											f.title,
											team(f),
											f.dueDate || 'Backlog',
											f.estimatedHours + 'h',
											f.status
										].join(' · ')
									)
								: '—';
						})
						.join(' → ')
				)
				.map((s) => '<p class=row>' + s + '</p>')
				.join('')
		);
	}
	const score = (f) => rank(f, plan.weight ?? 60)[Number(weighted)];
	return `<h2>Ranked by score</h2>${btn(weighted ? 'Use RICE' : 'Use weighted score', () => {
		weighted = !weighted;
		render();
	})}<p>${weighted ? `Impact ${plan.weight ?? 60}% + ease ${100 - (plan.weight ?? 60)}%` : 'Reach × impact × confidence ÷ hours'} · Drag to set impact / effort or edit a feature.</p><div class=matrix>${Array.from({ length: 25 }, (_, i) => `<span data-impact="${5 - Math.floor(i / 5)}" data-effort="${1 + (i % 5)}">${5 - Math.floor(i / 5)} / ${1 + (i % 5)}</span>`).join('')}</div><div class=ranking>${fs
		.slice()
		.sort((a, b) => score(b) - score(a))
		.map((f) =>
			btn(
				f.title + ' · ' + score(f).toFixed(2),
				() => edit(f),
				`class="row rank" draggable=true data-index="${fs.indexOf(f)}"`
			)
		)
		.join('')}</div>`;
}
function render() {
	actions.length = 0;
	main.innerHTML = `<header class=mast><strong>◩ &nbsp; PRODUCT ROADMAP</strong>${btn('Undo', () => undo.length && save(undo.at(-1), false, true), 'class=undo')}${btn(
		'Start blank',
		() =>
			modal('Replace current plan?', '', 'Start blank', () => {
				view = 'Roadmap';
				save(blankPlan(), true);
			})
	)}${btn('File', file)}</header>${warning ? '<p role=alert>' + esc(warning) + '</p>' : ''}<h1>${esc(plan.name)}</h1><small>${plan.features.length} features · N to add · Esc to dismiss · Ctrl/⌘ Z to undo</small><nav>${[
		'Roadmap',
		'Priorities',
		'Progress',
		'List',
		'Compare'
	]
		.map((v) =>
			btn(
				v,
				() => {
					view = v;
					render();
				},
				'aria-pressed=' + (view === v)
			)
		)
		.join('')}${btn('Edit plan settings', settings)}${btn(
		baseline ? 'Replace baseline' : 'Capture baseline',
		() => {
			baseline = plan;
			view = 'Compare';
			render();
		}
	)}${btn('Print / PDF', () => {
		view = 'Roadmap';
		render();
		print();
	})}${btn('+ Feature', () => edit(), 'class=new-feature')}</nav>${content()}`;
}
main.onchange = (e) => update(plan.features[+e.target.name], { status: e.target.value });
main.ondragstart = (e) => {
	drag = plan.features[+e.target.dataset.index];
	e.dataTransfer.setData('text/plain', drag.id);
};
main.ondragover = (e) => e.preventDefault();
main.ondragend = () => (drag = null);
main.ondrop = (e) => {
	e.preventDefault();
	const t = e.target.closest('[data-quarter],[data-impact]')?.dataset;
	if (t && drag)
		update(
			drag,
			t.impact
				? { matrix: { impact: +t.impact, effort: +t.effort } }
				: { dueDate: +t.quarter ? quarterEnd(+t.quarter) : undefined }
		);
	drag = null;
};
document.onkeydown = (e) => {
	if (d.open || e.target.matches('input,select,textarea')) return;
	if (e.key === 'n' && !e.ctrlKey && !e.metaKey) edit();
	if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
		e.preventDefault();
		main.querySelector('.undo').click();
	}
};
render();
