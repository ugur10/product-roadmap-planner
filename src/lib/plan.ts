import type { Feature, Status } from './types';

export type { Feature } from './types';
export type Plan = {
	teams?: Record<string, number>;
	weight?: number;
	name: string;
	capacity: number;
	features: Feature[];
	example: boolean;
};

const pad = (n: number) => String(n).padStart(2, '0');

// Due dates are local calendar dates. Do not convert midnight to a UTC instant.
export function todayISO(date = new Date()): string {
	return [
		String(date.getFullYear()).padStart(4, '0'),
		pad(date.getMonth() + 1),
		pad(date.getDate())
	].join('-');
}

export function quarter(date: string): number {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return NaN;
	const [year, month, day] = date.split('-').map(Number);
	const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
	const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
	if (!year || !days[month - 1] || day < 1 || day > days[month - 1]) return NaN;
	return year * 4 + Math.floor((month - 1) / 3);
}

export function quarterEnd(index: number): string {
	if (!Number.isInteger(index) || index < 4 || index >= 40000) {
		throw new RangeError('Choose a quarter between years 1 and 9999.');
	}
	const year = String(Math.floor(index / 4)).padStart(4, '0');
	return year + ['-03-31', '-06-30', '-09-30', '-12-31'][index % 4];
}

export function score(feature: Feature): number {
	return 2 * (feature.matrix?.impact ?? 3) - (feature.matrix?.effort ?? 3);
}

export function blankPlan(): Plan {
	return { name: 'My roadmap', capacity: 80, features: [], example: false };
}

export function examplePlan(today = new Date()): Plan {
	const current = quarter(todayISO(today));
	const now = today.toISOString();
	const features: Feature[] = [];
	function item(
		title: string,
		description: string,
		assignee: string,
		offset: number | null,
		status: Status,
		estimatedHours: number,
		priority: Feature['priority'],
		category: Feature['category'],
		matrix: NonNullable<Feature['matrix']>
	) {
		features.push({
			id: 'fieldnotes-' + (features.length + 1),
			title,
			description,
			assignee,
			status,
			estimatedHours,
			priority,
			category,
			matrix,
			dueDate: offset === null ? undefined : quarterEnd(current + offset),
			createdAt: now,
			updatedAt: now
		});
	}
	item(
		'Clean up room noise',
		'Preview the voice track with room tone removed before applying the edit.',
		'Emre',
		0,
		'in_progress',
		32,
		'critical',
		'backend',
		{ impact: 5, effort: 4 }
	);
	item(
		'Transcript search',
		'Jump from any matching phrase to its time in the recording.',
		'Mina',
		0,
		'testing',
		20,
		'high',
		'frontend',
		{ impact: 5, effort: 2 }
	);
	item(
		'Chapter markers',
		'Press M to mark a chapter during playback and rename it later.',
		'Jo',
		0,
		'completed',
		12,
		'medium',
		'design',
		{ impact: 3, effort: 1 }
	);
	item(
		'Edit by transcript',
		'Cut a sentence in the transcript and hear the corresponding audio edit.',
		'Mina',
		1,
		'planning',
		40,
		'critical',
		'frontend',
		{ impact: 5, effort: 5 }
	);
	item(
		'Match speaker levels',
		'Balance the guest and host tracks before mixing.',
		'Emre',
		1,
		'planning',
		32,
		'high',
		'backend',
		{ impact: 4, effort: 3 }
	);
	item(
		'Guest review links',
		'Send a private preview that accepts time-stamped comments.',
		'Jo',
		1,
		'planning',
		16,
		'medium',
		'frontend',
		{ impact: 4, effort: 2 }
	);
	item(
		'Recover recordings',
		'Restore the last saved take after a browser interruption.',
		'Emre',
		2,
		'planning',
		36,
		'high',
		'infrastructure',
		{ impact: 5, effort: 3 }
	);
	item(
		'Episode templates',
		'Reuse intro music, cover art and export settings across a series.',
		'Jo',
		2,
		'planning',
		16,
		'medium',
		'design',
		{ impact: 3, effort: 2 }
	);
	item(
		'Export captions',
		'Save timed captions as an SRT file for video platforms.',
		'Mina',
		null,
		'planning',
		8,
		'medium',
		'frontend',
		{ impact: 4, effort: 1 }
	);
	item(
		'Remote interviews',
		'Test separate audio capture for guests on unreliable connections.',
		'Emre',
		null,
		'on_hold',
		56,
		'low',
		'research',
		{ impact: 3, effort: 5 }
	);
	return { ...blankPlan(), name: 'Fieldnotes', features, example: true };
}

function record(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function positive(value: unknown): value is number {
	return typeof value === 'number' && value > 0 && value <= Number.MAX_SAFE_INTEGER;
}

function timestamp(value: unknown): boolean {
	return (
		typeof value === 'string' &&
		Number.isFinite(quarter(value.slice(0, 10))) &&
		Number.isFinite(Date.parse(value))
	);
}

function validateFeature(item: unknown, index: number): asserts item is Feature {
	const label = 'Item ' + (index + 1);
	if (!record(item)) throw new Error(label + ' is missing its details.');
	if (typeof item.id !== 'string' || !item.id.trim()) throw new Error(label + ' needs an ID.');
	if (typeof item.title !== 'string' || !item.title.trim())
		throw new Error(label + ' needs a title.');
	if (
		typeof item.description !== 'string' ||
		(item.assignee !== undefined && typeof item.assignee !== 'string')
	) {
		throw new Error(label + ' has an invalid description or assignee.');
	}
	if (!positive(item.estimatedHours)) throw new Error(label + ' needs a positive hour estimate.');
	if (
		item.dueDate !== undefined &&
		(typeof item.dueDate !== 'string' || !Number.isFinite(quarter(item.dueDate)))
	) {
		throw new Error(label + ' needs a valid due date in YYYY-MM-DD format.');
	}
	if (!timestamp(item.createdAt) || !timestamp(item.updatedAt)) {
		throw new Error(label + ' has an invalid creation or update time.');
	}
	const choices = {
		priority: ['low', 'medium', 'high', 'critical'],
		status: ['planning', 'in_progress', 'testing', 'completed', 'on_hold'],
		category: ['frontend', 'backend', 'infrastructure', 'design', 'research', 'other']
	};
	for (const [field, allowed] of Object.entries(choices)) {
		const value = item[field];
		if (typeof value !== 'string' || !allowed.includes(value)) {
			throw new Error(label + ' has an unknown ' + field + '.');
		}
	}
	const m = item.matrix;
	if (m !== undefined) {
		if (
			!record(m) ||
			![m.impact, m.effort].every((n) => positive(n) && Number.isInteger(n) && n <= 5)
		) {
			throw new Error(label + ' needs impact and effort ratings from 1 to 5.');
		}
		for (const n of [m.x, m.y]) {
			if (n !== undefined && !(typeof n === 'number' && n >= 0 && n <= 100)) {
				throw new Error(label + ' has an invalid matrix position.');
			}
		}
	}
}

/** Read the original feature array or a complete backup. Validate every row before replacing a plan. */
export function readPlan(json: string): Plan {
	let parsed: unknown;
	try {
		parsed = JSON.parse(json.trim());
	} catch {
		throw new Error('Could not read this JSON file. Choose a roadmap backup.');
	}
	const data = Array.isArray(parsed) ? { ...blankPlan(), features: parsed } : parsed;
	if (!record(data) || !Array.isArray(data.features))
		throw new Error('This file has no feature list.');
	if (typeof data.name !== 'string' || !data.name.trim())
		throw new Error('The roadmap needs a name.');
	if (!positive(data.capacity)) throw new Error('Quarterly capacity must be greater than zero.');
	if (typeof data.example !== 'boolean')
		throw new Error('The roadmap is missing its example setting.');
	const ids = new Set<string>();
	const features = data.features.map((item: unknown, index: number) => {
		validateFeature(item, index);
		if (ids.has(item.id)) throw new Error('Item ' + (index + 1) + ' has a duplicate ID.');
		ids.add(item.id);
		return item;
	});

	const extras: Partial<Plan> = {};
	if (data.teams !== undefined) {
		if (
			!record(data.teams) ||
			Object.entries(data.teams).some(([k, v]) => !k.trim() || !positive(v))
		)
			throw Error('Invalid team capacity');
		extras.teams = data.teams as Record<string, number>;
	}
	if (data.weight !== undefined) {
		if (typeof data.weight !== 'number' || !(data.weight >= 0 && data.weight <= 100))
			throw Error('Invalid weight');
		extras.weight = data.weight;
	}
	const links = new Map(features.map((f) => [f.id, f.depends]));
	const done = new Set<string>();
	for (const f of features) {
		if (
			(f.team !== undefined && (typeof f.team !== 'string' || !f.team.trim())) ||
			(f.reach !== undefined && !positive(f.reach)) ||
			(f.confidence !== undefined &&
				(typeof f.confidence !== 'number' || !(f.confidence >= 0 && f.confidence <= 100)))
		)
			throw Error('Invalid team or score');
		const path = new Set<string>();
		let id: string | undefined = f.id;
		while (id !== undefined && !done.has(id)) {
			if (!links.has(id) || path.has(id)) throw Error('Missing dependency or dependency loop');
			path.add(id);
			id = links.get(id);
		}
		path.forEach((x) => done.add(x));
	}
	return { ...extras, name: data.name, capacity: data.capacity, features, example: data.example };
}

function cell(value: string | number | undefined): string {
	if (typeof value === 'number') return String(value);
	let text = value ?? '';
	// Quoting alone does not prevent spreadsheets from evaluating a formula.
	if (/^[\s\u200b]*[=+@\-＝＋＠－]|^[\t\r\n]/u.test(text)) text = "'" + text;
	return '"' + text.replaceAll('"', '""') + '"';
}

export function toCSV(features: Feature[]): string {
	const header =
		'Title,Status,Owner,Due date,Hours,Priority,Impact,Effort,Score,Category,Description,ID,Created,Updated';
	const rows = features.map((f) =>
		[
			f.title,
			f.status.replaceAll('_', ' '),
			f.assignee,
			f.dueDate,
			f.estimatedHours,
			f.priority,
			f.matrix?.impact ?? 3,
			f.matrix?.effort ?? 3,
			score(f),
			f.category,
			f.description,
			f.id,
			f.createdAt,
			f.updatedAt
		]
			.map(cell)
			.join(',')
	);
	return '\uFEFF' + [header, ...rows].join('\r\n') + '\r\n';
}
export function rank(f: Feature, weight: number) {
	const { impact, effort } = f.matrix ?? { impact: 3, effort: 3 };
	return [
		((f.reach ?? 100) * impact * (f.confidence ?? 80)) / 100 / f.estimatedHours,
		(weight * impact + (100 - weight) * (6 - effort)) / 100
	];
}

// Suggest one move at a time. Recalculate capacity after each accepted move.
export function suggestMoves(plan: Plan, now: number) {
 const team = (f: Feature) => f.team ?? 'Core';
 const period = (f: Feature) => f.dueDate ? quarter(f.dueDate) : 0;
 const rows = plan.features;
 const loads = new Map<string, Map<number,number>>();
 const byId = new Map(rows.map(f=>[f.id,f]));
 const next = new Map<string, number>();
 for (const f of rows) {
  const q = period(f);
  if (!q || f.status === 'completed') continue;
  if (f.depends) next.set(f.depends,Math.min(q,next.get(f.depends) ?? Infinity));
  const load = loads.get(team(f)) ?? new Map<number,number>();
  load.set(q,(load.get(q) ?? 0)+f.estimatedHours);
  loads.set(team(f),load);
 }
 const round = (n:number)=>Number(n.toPrecision(14));
 const moves = [];
 for (const f of rows) {
  const from=period(f);
  if (!from || f.status!=='planning') continue;
  const t=team(f);
  const limit=round(Object.hasOwn(plan.teams ?? {},t) ? plan.teams![t] : plan.capacity);
  const load=loads.get(t)!;
  const excess=round((load.get(from) ?? 0)-limit);
  const pre=f.depends ? byId.get(f.depends) : undefined;
  const bound=pre && pre.status!=='completed' ? period(pre) : -1;
  if (!bound || (round(load.get(from) ?? 0)<=limit && from>bound)) continue;
  const start=Math.max(now,from+1,bound+1);
  for(let q=start; q<Math.min(now+8,40000,next.get(f.id) ?? Infinity);q++){
   const used=round((load.get(q) ?? 0)+f.estimatedHours);
   if(used>limit) continue;
   moves.push({id:f.id,from,to:q,used,limit,remaining:Math.max(0,round(excess-f.estimatedHours))});
   break;
  }
 }
 return moves.sort((a,b)=>a.remaining-b.remaining || a.to-b.to);
}
