import type { Status, Priority, Category, Feature } from './types';
import { quarter, quarterEnd } from './plan';
export const statuses: Record<Status, string> = {
	planning: 'Planned',
	in_progress: 'In progress',
	testing: 'Testing',
	completed: 'Shipped',
	on_hold: 'On hold'
};
export const priorities: Record<Priority, string> = {
	critical: 'Critical',
	high: 'High',
	medium: 'Medium',
	low: 'Low'
};
export const categories: Record<Category, string> = {
	frontend: 'Frontend',
	backend: 'Backend',
	design: 'Design',
	infrastructure: 'Infrastructure',
	research: 'Research',
	other: 'Other'
};
export const qName = (q: number) =>
	Number.isFinite(q) ? 'Q' + ((q % 4) + 1) + ' ' + Math.floor(q / 4) : 'Backlog';
export const qMonths = ['Jan – Mar', 'Apr – Jun', 'Jul – Sep', 'Oct – Dec'];
export const period = (item: Feature) => (item.dueDate ? quarter(item.dueDate) : -1);
export const sumHours = (rows: Feature[]) =>
	Math.round(rows.reduce((n, f) => n + f.estimatedHours, 0) * 100) / 100;
export const balance = (capacity: number, features: Feature[]) =>
	Math.round((capacity - sumHours(features)) * 100) / 100;
export const dateLabel = (date?: string) =>
	date
		? new Date(date + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
		: 'No date';
export const quarterDate = (index: number) => (index < 0 ? '' : quarterEnd(index));
export const due = (item: Feature, today: string) =>
	item.status !== 'completed' && !!item.dueDate && item.dueDate < today;
export const formatHours = (hours: number) => Number(hours.toFixed(2)) + 'h';
export type View = 'Roadmap' | 'List' | 'Priorities' | 'Progress';
