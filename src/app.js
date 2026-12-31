import {
	suggestMoves,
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
		console.error(JSON.stringify({ version: '2.5.0', operation: 'load', code: 'INVALID_PLAN' }));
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
// Round calculated hours before comparing decimal estimates with capacity.
// The original estimates and team settings stay untouched in the saved plan.
const roundHours = (value) => Number(value.toPrecision(14));
const hours = (rows) => roundHours(rows.reduce((a, f) => a + f.estimatedHours, 0));
const paths = {
	Roadmap: 'M3 4h18v16H3zM9 4v16M15 4v16M3 10h6M9 15h6M15 8h6',
	Priorities: 'M4 19v-4m5 4v-8m5 8V7m5 12V3',
	Progress: 'M10 3a9 9 0 1 0 11 11H10zM14 3v7h7a8 8 0 0 0-7-7z',
	List: 'M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11',
	Compare: 'M3 5h7v14H3zM14 5h7v14h-7z',
	Settings: 'M3 7h5m5 0h8M3 17h9m5 0h4M8 5h5v4H8zM12 15h5v4h-5z',
	Baseline: 'M3 6h18v14H3zM8 6l2-3h4l2 3M16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
	Print: 'M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6zM17 11h1',
	File: 'M3 5h7l2 2h9v12H3z',
	Undo: 'M8 4L3 9l5 5M3 9h11a5 5 0 0 1 0 10H9',
	clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
	warning: 'M12 3L2 21h20zM12 10v4m0 3v.2',
	calendar: 'M4 5h16v16H4zM4 10h16M8 3v4m8-4v4'
};
function icon(k) {
	return `<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" fill="none"><path d="${paths[k]}"/></svg>`;
}
function tool(k, title, fn, attr = '') {
	return btn(title, fn, attr).replace('>', () => '>' + icon(k));
}
const moveArrows = ['ArrowRight', 'ArrowLeft'];
function ticket(f) {
	const pre = plan.features.find((a) => a.id === f.depends);
	const name = f.assignee || 'Unassigned';
	const initials = Array.from(name.trim()).slice(0, 1).join('').toUpperCase();
	const tone = (name.codePointAt(0) || 0) % 7;
	const date = f.dueDate
		? new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(
				new Date(f.dueDate + 'T12:00:00')
			)
		: '';
	return btn(
		'',
		() => edit(f),
		`aria-label="Edit ${esc(f.title)}" aria-keyshortcuts="${moveArrows.map((arrow) => 'Shift+' + arrow).join(' ')}" title="Move with Shift + ← or →" class=ticket data-card="${esc(f.id)}" draggable=true data-index="${plan.features.indexOf(f)}"`
	).replace(
		'</button>',
		() => `<span class=spec><span class="priority ${f.priority}"><i></i>${f.priority}</span><span>${icon('clock')}${f.estimatedHours}h</span></span>
 <b>${esc(f.title)}</b>
 <span class=who><span class=avatar style="--h:${tone * 48 + 6}">${esc(initials)}</span>${esc(name)}<span class=due>${date ? icon('calendar') + date : ''}</span></span>
 <span class=spec><span class="phase ${f.status}">${f.status.replace('_', ' ')}</span><span>${esc(team(f))}</span></span>
 ${pre ? `<small>${pre.status === 'completed' ? 'Ready' : 'Blocked'} · ${esc(pre.title)}</small>` : ''}</button>`
	);
}
function sequence() {
 const byId=new Map(plan.features.map(f=>[f.id,f]));
 const date=q => q ? 'Q'+(q%4+1)+' '+Math.floor(q/4) : 'Backlog';
 const moves=suggestMoves(plan,now);
 const links=plan.features.filter(f=>f.depends).map(f=>{
  const pre=byId.get(f.depends);
  const ready=pre.status==='completed';
  const conflict=!ready && f.status!=='completed' && period(f) && (!period(pre)||period(pre)>=period(f));
  const node=x=>`<div><b>${esc(x.title)}</b><small>${esc(team(x))} · ${date(period(x))}</small></div>`;
  return `<div class="chain ${conflict?'check':''}">${node(pre)}<span>→</span>${node(f)}<small>${conflict?'Check order':ready?'Ready':'Linked'}</small></div>`;
 }).join('');
 const suggestions=moves.map(m=>{
  const f=byId.get(m.id);
  return `<div class=move-preview><b>${esc(f.title)} · ${f.estimatedHours}h</b><span>${date(m.from)} → ${date(m.to)}</span>
    <small>${esc(team(f))} · ${m.used} / ${m.limit}h after move${m.remaining?' · '+m.remaining+'h still over in original quarter':''}</small>
    <progress value="${m.used}" max="${m.limit}" aria-label="Team load after move"></progress>
    ${btn('Move to '+date(m.to),()=>{
      update(f,{dueDate:quarterEnd(m.to)});
      main.querySelector('[data-card="' + CSS.escape(f.id) + '"]')?.focus();
    },'aria-label="Move '+esc(f.title)+' to '+date(m.to)+'"')}</div>`
 }).join('');
 modal('Schedule review',`<div class=sequence><h3>Suggested moves</h3>
 <div>Planning work only. Check the next eight quarters, leaving a quarter boundary between linked features. Each option stands alone. Undo restores the prior plan.</div>
 ${suggestions || '<div class=move-preview>No eligible moves within capacity. Check unscheduled prerequisites and team limits.</div>'}
 <h3>Dependencies</h3>${links||'Choose “Depends on” when editing a feature to see its connection here.'}</div>`);
}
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
								limit = roundHours(cap(t));
							if (h > limit && !tip) {
								const move = work.filter(f => f.status === 'planning' &&
                                    !plan.features.some(x => x.depends === f.id && period(x) && x.status !== 'completed')).sort((a, b) => b.estimatedHours - a.estimatedHours)[0];
								tip = `<aside class=suggestion>${icon('warning')}<span><strong>${esc(t)}</strong> is ${roundHours(h - limit)}h over capacity in Q${(q % 4) + 1} ${Math.floor(q / 4)}</span> ${move ? btn('Move ' + move.title + ' to backlog', () => update(move, { dueDate: undefined })) : btn('Review dependencies', sequence)}</aside>`;
							}
							return `<div class="load ${h > limit ? 'excess' : ''}" data-load="${h}" data-team="${esc(t)}"><span>${esc(t)}</span><output>${h} / ${limit}h</output><progress aria-label="${esc(t)} hours used" max="${limit}" value="${h}"></progress><span class="balance">${h > limit ? roundHours(h - limit) + 'h over' : roundHours(limit - h) + 'h free'}</span></div>`;
						})
						.join('')
				: `<div class=pool>${hours(rows)}h · Unscheduled</div>`;
			return `<section class="${q === now ? 'current' : ''}" data-quarter="${q}">
    <div class=columnhead><h2>${q ? 'Q' + ((q % 4) + 1) + ' ' + Math.floor(q / 4) : 'Backlog'} <span>${rows.length}</span>${q === now ? '<small>Now</small>' : ''}</h2>${loads}</div>
    ${rows.length ? '' : '<div class=empty>Drop a feature here</div>'}
    ${rows.map(ticket).join('')}</section>`;
		})
		.join('');
	return '<div class=review-link>'+btn('Review schedule →',sequence)+'</div>' + tip + '<div class=board>' + cols + '</div>';
}
function comparePlans() {
	const back = btn('Return to board', () => {
		view = 'Roadmap';
		render();
		main.querySelector('.views [aria-pressed=true]').focus();
	});
	if (!baseline)
		return `<div class="comparison">
  <h2>Try a different schedule</h2><p>Capture the plan as it stands. Move a feature, adjust hours or change teams to see the difference here.</p>
  ${btn(
		'Use current plan as baseline',
		() => {
			baseline = plan;
			render();
		},
		'class="new-feature"'
	)}</div>`;
	const before = new Map(baseline.features.map((f) => [f.id, f]));
	const after = new Map(plan.features.map((f) => [f.id, f]));
	const scheduled = (data) => hours(data.features.filter(period));
	const oldHours = scheduled(baseline),
		newHours = scheduled(plan);
	const delta = roundHours(newHours - oldHours);
	const attributes = [
		['Title', (f) => f.title],
		['Due', (f) => f.dueDate || 'Backlog'],
		['Team', team],
		['Estimate', (f) => f.estimatedHours + 'h'],
		['Owner', (f) => f.assignee || 'Unassigned'],
		['Stage', (f) => f.status.replaceAll('_', ' ')],
		['Priority', (f) => f.priority],
		['Category', (f) => f.category],
		['Description', (f) => f.description || '—'],
		['Dependency', (f) => f.depends],
		['Reach', (f) => f.reach ?? 100],
		['Confidence', (f) => (f.confidence ?? 80) + '%'],
		['Impact', (f) => f.matrix?.impact ?? '—'],
		['Effort', (f) => f.matrix?.effort ?? '—']
	];
	const pair = (field, oldValue, value) =>
		`<div class="pair-change"><span>${esc(field)}</span><s>${esc(oldValue)}</s><strong>${esc(value)}</strong></div>`;
	const rows = [];
	for (const id of new Set([...before.keys(), ...after.keys()])) {
		const old = before.get(id),
			current = after.get(id);
		const detail = attributes
			.map(([key, read]) => {
				const a = old ? read(old, before) : '—',
					b = current ? read(current, after) : '—';
				if ((!old || !current) && !['Due', 'Team', 'Estimate'].includes(key)) return '';
				if (a === b) return '';
				if (key === 'Dependency') {
					const left = before.get(a)?.title ?? 'None',
						right = after.get(b)?.title ?? 'None';
					return pair(
						key,
						left === right && a ? left + ' · ' + a : left,
						left === right && b ? right + ' · ' + b : right
					);
				}
				return pair(key, a, b);
			})
			.join('');
		if (!detail) continue;
		const kind = !old ? 'Added' : !current ? 'Removed' : 'Changed';
		rows.push(
			`<article class="compare-row"><h3><span data-kind="${kind}">${kind}</span>${esc((current || old).title)}</h3>${detail}</article>`
		);
	}
	const capacities = (data) => {
		const result = new Map([['Core', data.capacity]]);
		for (const f of data.features) result.set(team(f), data.capacity);
		for (const [name, limit] of Object.entries(data.teams ?? {})) result.set(name, limit);
		return result;
	};
	const oldTeams = capacities(baseline),
		newTeams = capacities(plan);
	const hoursLabel = (value) => (value === undefined ? '—' : value + 'h');
	const settings = [...new Set([...oldTeams.keys(), ...newTeams.keys()])]
		.map((name) => {
			const a = oldTeams.get(name),
				b = newTeams.get(name);
			return a === b ? '' : pair(name + ' capacity', hoursLabel(a), hoursLabel(b));
		})
		.join('');
	const limit = Math.max(1, oldHours, newHours);
	return `<div class="comparison">
 <div class="difference"><div><span>Scheduled hours</span><strong>${delta > 0 ? '+' : ''}${delta}h</strong></div>
 <div class="hour-pair">${[
		['Baseline', oldHours],
		['Current', newHours]
 ]
		.map(
			([label, value]) =>
				`<div>${label}<i><b style="width:${(100 * value) / limit}%"></b></i><strong>${value}h</strong></div>`
		)
		.join('')}</div></div>
 <div class="compare-title"><h2>${rows.length} feature${rows.length === 1 ? '' : 's'} changed</h2>${back}</div>
 <p>${esc(baseline.name)} · Baseline &nbsp; / &nbsp; ${esc(plan.name)} · Current</p>
 ${settings ? '<article class="compare-row"><h3>Team hours per quarter</h3>' + settings + '</article>' : ''}
 ${rows.join('') || '<p>Change a feature on the board to see it here. The baseline lasts until you reload.</p>'}</div>`;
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
	if (view === 'Progress') return analytics(fs);
	if (view === 'Compare') return comparePlans();
	const score = (f) => rank(f, plan.weight ?? 60)[Number(weighted)];
	return `<h2>Ranked by score</h2>${btn(weighted ? 'Use RICE' : 'Use weighted score', () => {
		weighted = !weighted;
		render();
	})}<p>${weighted ? `Impact ${plan.weight ?? 60}% + ease ${100 - (plan.weight ?? 60)}%` : 'Reach × impact × confidence ÷ hours'} · Drag to set impact / effort or edit a feature.</p><div class=scores><div class=matrix>${Array.from({ length: 25 }, (_, i) => `<span style="--level:${(4 - Math.floor(i / 5) - (i % 5) + 4) / 8}" data-impact="${5 - Math.floor(i / 5)}" data-effort="${1 + (i % 5)}">${5 - Math.floor(i / 5)} / ${1 + (i % 5)}</span>`).join('')}</div><div class=ranking>${fs
		.slice()
		.sort((a, b) => score(b) - score(a))
		.map((f) =>
			btn(
				f.title + ' · ' + score(f).toFixed(2),
				() => edit(f),
				`class="row rank" draggable=true data-index="${fs.indexOf(f)}"`
			)
		)
		.join('')}</div></div>`;
}
const phaseInk = {
	planning: '#8271ea',
	in_progress: '#489bff',
	testing: '#e9a636',
	completed: '#1ca887',
	on_hold: '#df6f77'
};
function analytics(fs) {
	if (!fs.length) return '<h2>Open work by owner</h2><p>Add a feature to see team workloads.</p>';
	const total = hours(fs);
	const done = fs.filter((f) => f.status === 'completed');
	const open = fs.filter((f) => f.status !== 'completed');
	let start = 0;
	const phases = statuses.map(([id, label]) => {
		const h = hours(fs.filter((f) => f.status === id));
		const segment = { label, id, h, share: (h / total) * 100, start };
		start += segment.share;
		return segment;
	});
	const owners = new Map();
	for (const f of open) {
		const name = f.assignee || 'Unassigned';
		if (!owners.has(name)) owners.set(name, []);
		owners.get(name).push(f);
	}
	const loads = [...owners]
		.map(([name, rows]) => ({ name, rows, h: hours(rows) }))
		.sort((a, b) => b.h - a.h);
	function segment(f, totalHours) {
		const title = f.title + ' · ' + f.estimatedHours + 'h · ' + f.status.replace('_', ' ');
		return btn(
			'',
			() => edit(f),
			`aria-label="Edit ${esc(title)}" data-hours="${f.estimatedHours}" data-hint="${esc(title)}" style="--segment:${phaseInk[f.status]};flex:0 0 ${(100 * f.estimatedHours) / totalHours}%"`
		);
	}
	const quarters = [...new Set([now, now + 1, now + 2, ...open.map(period).filter(Boolean)])].sort(
		(a, b) => a - b
	);
	const distribution = teams()
		.map((t) => {
			const limit = roundHours(cap(t));
			return `<div class=gridline><b>${esc(t)}</b>${quarters
				.map((q) => {
					const h = hours(open.filter((f) => team(f) === t && period(f) === q));
					return `<div class="cell ${h > limit ? 'hot' : ''}" style="--fill:${Math.min(h / limit, 1) * 100}%"><strong>${h}h</strong> / ${limit}h<span>${h > limit ? roundHours(h - limit) + 'h over' : roundHours(limit - h) + 'h free'}</span></div>`;
				})
				.join('')}</div>`;
		})
		.join('');
	return `<div class=metrics>
 <div class=summary>
 <div class=wheel>
 <svg viewBox="0 0 120 120" aria-hidden="true">
 ${phases
		.filter((p) => p.h)
		.map(
			(p) =>
				`<circle cx="60" cy="60" r="51" pathLength="100" stroke="${phaseInk[p.id]}" stroke-dasharray="${p.share} ${100 - p.share}" stroke-dashoffset="${-p.start}"/>`
		)
		.join('')}
 </svg>
 <div><b>${hours(done)}h</b>of ${total}h done</div></div>
 <div class=legend><h2>Hours by status</h2>
 ${phases.map((p) => `<div style="--segment:${phaseInk[p.id]}"><i></i>${p.label}<b>${p.h}h</b></div>`).join('')}</div>
 </div>
 <div class=workmix>
 <h2>Open work by owner</h2>
 <p>Each segment opens a feature. Colors show its status.</p>
 ${
		loads
			.map(
				({
					name,
					rows,
					h
				}) => `<div class=allocation><div><strong>${esc(name)}</strong><b>${h}h</b></div>
 <div class=scale><div class=stack style="width:${(100 * h) / loads[0].h}%">${rows.map((f) => segment(f, h)).join('')}</div></div></div>`
			)
			.join('') || '<p>All work is complete.</p>'
 }
 ${done.length ? `<details><summary>Completed · ${done.length}</summary>${done.map((f) => btn(f.title + ' · ' + f.estimatedHours + 'h', () => edit(f), `data-hours="${f.estimatedHours}"`)).join('')}</details>` : ''}
 </div>
 </div>
 <div class=capacity><h2>Team capacity</h2>
 <p>Open hours scheduled each quarter. ${hours(open.filter((f) => !period(f)))}h in the backlog.</p>
 <div class=gridwrap tabindex="0" role="region" aria-label="Quarterly team capacity" style="--columns:${quarters.length}">
 <div class=gridline><span>Team</span>${quarters.map((q) => `<strong>Q${(q % 4) + 1} ${Math.floor(q / 4)}</strong>`).join('')}</div>${distribution}</div></div>`;
}

// Carry positions through a re-render even if a deletion changes feature indexes.
function positions() {
	return new Map(
		[...main.querySelectorAll('[data-card]')].map((el) => [
			el.dataset.card,
			el.getBoundingClientRect()
		])
	);
}
function relocate(previous) {
	const changes = [];
	main.querySelectorAll('[data-card]').forEach((el) => {
		const old = previous.get(el.dataset.card);
		if (!old) return;
		const rect = el.getBoundingClientRect();
		const dx = old.x - rect.x,
			dy = old.y - rect.y;
		if (Math.abs(dx) + Math.abs(dy) > 1) changes.push({ el, dx, dy });
	});
	for (const { el, dx, dy } of changes) {
		el.animate(
			[
				{ transform: `translate(${dx}px,${dy}px)`, zIndex: dx ? 3 : 1 },
				{ transform: 'translate(0,0)', zIndex: dx ? 3 : 1 }
			],
			{ duration: dx ? 440 : 310, easing: 'cubic-bezier(.18,.8,.24,1)' }
		);
	}
}

function render() {
	const motion =
		window.matchMedia('(prefers-reduced-motion: no-preference)').matches &&
		typeof Element.prototype.animate === 'function';
	const previousRects = motion && view === 'Roadmap' ? positions() : null;
	const oldMeters =
		previousRects &&
		[...main.querySelectorAll('.load')].map((el) => [
			el.closest('section').dataset.quarter,
			el.dataset.team,
			el.querySelector('progress').position
		]);
	actions.length = 0;
	const nav = ['Roadmap', 'Priorities', 'Progress', 'List', 'Compare']
		.map((v) =>
			tool(
				v,
				v,
				() => {
					view = v;
					render();
					main.querySelector('[aria-pressed=true]').focus({ preventScroll: true });
				},
				'aria-pressed=' + (view === v)
			)
		)
		.join('');
	main.innerHTML = `<nav>
 <div class=logo><svg width="30" height="32" viewBox="0 0 32 32" aria-hidden="true"><path fill="#ad9fff" d="M0 20L14 2H28L14 20Z"/><path fill="#7766f6" d="M4 30l14-18h14L18 30Z"/></svg>Roadmap</div>
 <small>Workspace</small><div class=views>${nav}</div>
 <small>Plan tools</small><div class=tools>${tool('Settings', 'Edit plan settings', settings)}${tool(
		'Baseline',
		baseline ? 'Replace baseline' : 'Capture baseline',
		() => {
			baseline = plan;
			view = 'Compare';
			render();
		}
 )}${tool('Print', 'Print / PDF', () => {
		view = 'Roadmap';
		render();
		print();
 })}</div>
 <div class=keys><p>Move card <kbd>⇧ ← →</kbd></p><p>New feature <kbd>N</kbd></p><p>Undo <kbd>Ctrl / ⌘ Z</kbd></p><p>Dismiss <kbd>Esc</kbd></p></div>
 <svg class=hills aria-hidden="true" viewBox="0 0 230 168" fill="none"><circle cx="147" cy="73" r="36" fill="#cbbfff"/><path fill="#524b96" d="M0 97Q63 37 121 89T230 69V168H0"/><path fill="#8173ed" d="M0 66Q46 56 101 107T230 106V168H0"/><path fill="#383369" d="M0 150Q65 149 122 105T230 57V168H0"/><path fill="#b2a1ff" d="M0 139Q99 83 230 151V168H0"/><path fill="#292652" d="M0 108Q77 108 142 168H0"/><path d="M45 32h10m-5-5v10m143-20h6m-3-3v6m-119 32h6m-3-3v6" stroke="#ddd8ff"/></svg></nav>
 <div class=workspace><header class=mast><span>Workspace &nbsp; / &nbsp; <b>${view}</b></span>
 ${tool('Undo', 'Undo', () => undo.length && save(undo.at(-1), false, true), 'class=undo ' + (!undo.length ? 'disabled' : ''))}
 ${btn('Start blank', () =>
		modal('Replace current plan?', '', 'Start blank', () => {
			view = 'Roadmap';
			save(blankPlan(), true);
		})
 )}${tool('File', 'File', file)}</header>
 ${warning ? '<p role=alert>' + esc(warning) + '</p>' : ''}
 <div class=title><div><h1>${esc(plan.name)}</h1><span>${plan.features.length} features &nbsp; · &nbsp; ${hours(plan.features.filter((f) => f.status !== 'completed'))}h open</span></div>
 ${btn('+ Feature', () => edit(), 'class=new-feature')}</div>
 ${content()}</div>`;
	if (previousRects) {
		relocate(previousRects);
		main.querySelectorAll('.load').forEach((el) => {
			const old = oldMeters.find(
				([q, t]) => q === el.closest('section').dataset.quarter && t === el.dataset.team
			);
			const meter = el.querySelector('progress');
			if (old && old[2] === meter.position) return;
			if (meter.position > 0) meter.style.setProperty('--from', (old?.[2] ?? 0) / meter.position);
		});
	}
}
main.onchange = (e) => update(plan.features[+e.target.name], { status: e.target.value });
let target;
function preview(column, delta) {
	column.classList.toggle('over', !!delta);
	const load = Array.from(column.querySelectorAll('[data-load]')).find(
		(el) => el.dataset.team === team(drag)
	);
	if (!load) return;
	const h = roundHours(
		+load.dataset.load +
			(delta && period(drag) !== +column.dataset.quarter && drag.status !== 'completed'
				? drag.estimatedHours
				: 0)
	);
	const meter = load.querySelector('progress');
	meter.value = h;
	load.querySelector('output').textContent = h + ' / ' + meter.max + 'h';
	load.classList.toggle('excess', h > meter.max);
	load.querySelector('.capacity-preview')?.remove();
	if (delta && h !== +load.dataset.load) {
		const hint = document.createElement('span');
		const remaining = roundHours(meter.max - h);
		hint.className = 'capacity-preview';
		hint.textContent =
			remaining < 0 ? -remaining + 'h over after move' : remaining + 'h free after move';
		load.append(hint);
	}
}
function clearPreview() {
	if (target && drag) preview(target, false);
	target = null;
}
main.ondragstart = (e) => {
	const source = e.target.closest('[data-index]');
	if (!source) return;
	drag = plan.features[+source.dataset.index];
	e.dataTransfer.setData('text/plain', drag.id);
};
main.ondragover = (e) => {
	if (!drag) return;
	e.preventDefault();
	const el = e.target.closest('[data-quarter],[data-impact]');
	if (target === el) return;
	clearPreview();
	if (el) {
		target = el;
		preview(el, true);
	}
};
main.ondragleave = (e) => {
	if (!target?.contains(e.relatedTarget)) clearPreview();
};
main.ondragend = () => {
	clearPreview();
	drag = null;
};
main.ondrop = (e) => {
	e.preventDefault();
	clearPreview();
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
	if (
		e.target.matches('.ticket') &&
		e.shiftKey &&
		!e.altKey &&
		!e.metaKey &&
		!e.ctrlKey &&
		moveArrows.includes(e.key)
	) {
		e.preventDefault();
		const col = e.target.closest('[data-quarter]');
		const next = e.key === 'ArrowRight' ? col.nextElementSibling : col.previousElementSibling;
		if (!next || e.repeat) return;
		const q = +next.dataset.quarter;
		const index = +e.target.dataset.index;
		update(plan.features[index], { dueDate: q ? quarterEnd(q) : undefined });
		main.querySelector(`.ticket[data-index="${index}"]`)?.focus();
		return;
	}
	if (e.key === 'n' && !e.ctrlKey && !e.metaKey) edit();
	if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
		e.preventDefault();
		main.querySelector('.undo').click();
	}
};
render();
