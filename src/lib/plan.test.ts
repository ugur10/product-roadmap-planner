import { describe, expect, it } from 'vitest';
import {
	blankPlan,
	examplePlan,
	quarter,
	quarterEnd,
	readPlan,
	score,
	todayISO,
	toCSV
} from './plan';

const example = examplePlan(new Date(2026, 11, 27));
const item = example.features[0];

describe('Calendar quarters', () => {
	it('uses the local day, including the hours on either side of midnight', () => {
		expect(todayISO(new Date(2027, 0, 1, 0, 1))).toBe('2027-01-01');
		expect(todayISO(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
	});

	it('keeps quarter boundaries intact over a year change', () => {
		const start = 2026 * 4;
		const ends = ['2026-03-31', '2026-06-30', '2026-09-30', '2026-12-31', '2027-03-31'];
		ends.forEach((end, index) => {
			expect(quarterEnd(start + index)).toBe(end);
			expect(quarter(end)).toBe(start + index);
		});
		expect(quarter('2026-04-01')).toBe(start + 1);
		expect(quarter('2027-01-01')).toBe(start + 4);
	});

	it('rejects nonexistent dates without rolling them into another month', () => {
		for (const date of ['', '2026-13-01', '2024-04-31', '2100-02-29', '2026-02-29']) {
			expect(Number.isNaN(quarter(date))).toBe(true);
		}
		expect(quarter('2000-02-29')).toBe(8000);
		expect(quarter('2028-02-29')).toBe(8112);
	});
});

describe('Roadmap planning', () => {
	it('shows one overloaded quarter and leaves room in the others', () => {
		const hours = [0, 0, 0];
		for (const f of example.features) {
			if (f.dueDate) hours[quarter(f.dueDate) - 8107] += f.estimatedHours;
		}
		expect(example.capacity).toBe(80);
		expect(hours).toEqual([64, 88, 52]);
		expect(example.features.filter((f) => !f.dueDate)).toHaveLength(2);
	});

	it('weights impact twice and uses neutral ratings for unscored legacy items', () => {
		expect(score({ ...item, matrix: { impact: 5, effort: 1 } })).toBe(9);
		expect(score({ ...item, matrix: { impact: 1, effort: 5 } })).toBe(-3);
		expect(score({ ...item, matrix: undefined })).toBe(3);
	});
});

describe('Backup and restore', () => {
	it('round-trips a complete backup including team data and accepts an empty plan', () => {
		expect(readPlan(JSON.stringify(example))).toEqual(example);
		expect(readPlan(JSON.stringify(blankPlan()))).toEqual(blankPlan());
	});

	it('accepts a legacy array, retaining overdue dates and old matrix coordinates', () => {
		const legacy = [{ ...item, dueDate: '2024-02-15', matrix: { ...item.matrix, x: 32, y: 90 } }];
		expect(readPlan(JSON.stringify(legacy))).toEqual({ ...blankPlan(), features: legacy });
		expect(readPlan('[]')).toEqual(blankPlan());
	});

	it('rejects malformed input and invalid capacities', () => {
		expect(() => readPlan('[')).toThrowError(/JSON/);
		expect(() => readPlan('{}')).toThrowError(/feature list/);
		expect(() => readPlan(JSON.stringify({ ...example, capacity: 0 }))).toThrowError(/capacity/);
		expect(() => readPlan(JSON.stringify([item, item]))).toThrowError(/duplicate ID/);
	});

	it('reports the failing row even when the preceding items are valid', () => {
		for (const invalid of [
			{ title: ' ' },
			{ dueDate: '2027-02-29' },
			{ estimatedHours: -1 },
			{ status: 'invalid' },
			{ category: [] },
			{ priority: 'invalid' },
			{ createdAt: 'today' },
			{ assignee: 42 },
			{ matrix: { impact: 8, effort: 2 } },
			{ matrix: { impact: 2, effort: 3.5 } }
		]) {
			const json = JSON.stringify([item, { ...item, id: 'second', ...invalid }]);
			expect(() => readPlan(json)).toThrowError(/Item 2/);
		}
	});
});

describe('CSV export', () => {
	it('quotes commas, embedded quotes and line breaks and preserves non-ASCII text', () => {
		const csv = toCSV([{ ...item, title: 'Mix, "İzmir"', description: 'One\nTwo' }]);
		expect(csv).toContain('"Mix, ""İzmir"""');
		expect(csv).toContain('"One\nTwo"');
		expect(csv).toContain(',32,');
	});

	it('neutralizes spreadsheet formulas in free text without changing a numeric score', () => {
		for (const title of ['=1+2', '  +42', '@SUM(A1)', '\t-4', '-1', '＝1']) {
			const csv = toCSV([{ ...item, title, matrix: { impact: 1, effort: 5 } }]);
			expect(csv).toContain('"' + "'" + title + '"');
			expect(csv).toContain(',-3,');
		}
	});
});

import { rank } from './plan';
it('scores reach per hour and rejects cycles', () => {
	expect(
		rank(
			{ ...item, reach: 100, confidence: 80, estimatedHours: 10, matrix: { impact: 2, effort: 4 } },
			60
		)
	).toEqual([16, 2]);
	expect(() =>
		readPlan(JSON.stringify({ ...example, features: [{ ...item, depends: item.id }] }))
	).toThrow();
});

it('proposes a free quarter between prerequisite and dependent without mutating the plan', async () => {
 const {suggestMoves}=await import('./plan');
 const q=quarter('2027-01-01');
 const work=(id:string, offset:number):typeof item=>({...item,id,dueDate:quarterEnd(q+offset),estimatedHours:10,status:'planning'});
 const plan={...blankPlan(),capacity:10,features:[work('first',0),{...work('move',0),depends:'first'},work('busy',1),{...work('last',3),depends:'move'}]};
 const before=JSON.stringify(plan);
 const options=suggestMoves(plan,q);
 expect(options.find(r=>r.id==='move')?.to).toBe(q+2);
 expect(options.some(r=>r.id==='first')).toBe(false);
 expect(JSON.stringify(plan)).toBe(before);
 plan.features[3].dueDate=quarterEnd(q+2);
 expect(suggestMoves(plan,q).some(r=>r.id==='move')).toBe(false);
 plan.features[1].status='in_progress';
 expect(suggestMoves(plan,q)).toHaveLength(0);
});

it('shows no residual overload after moving fractional hours', async () => {
 const {suggestMoves}=await import('./plan');
 const q=quarter('2027-01-01');
 const plan={...blankPlan(),features:[{...item,id:'a',estimatedHours:80,dueDate:quarterEnd(q)}, {...item,status:'planning' as const,id:'b',estimatedHours:0.4,dueDate:quarterEnd(q)}]};
 expect(suggestMoves(plan,q)[0].remaining).toEqual(0);
});
