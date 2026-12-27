import { examplePlan, blankPlan, readPlan, type Plan } from '../plan';

const key = 'product-roadmap-planner:v1';
const legacy = 'roadmap-features';
const previous = 'product-roadmap-planner:before-replace';

export function createFeaturesStore() {
	let plan = $state<Plan>(blankPlan());
	let undoStack = $state<string[]>([]);
	let warning = $state('');
	let message = $state('');
	let saved = $state(false);
	let recovery = $state<string | null>(null);
	let last: string | null = null;
	let blocked = $state(false);
	let timer: ReturnType<typeof setTimeout>;
	function tell(text: string) {
		message = text;
		clearTimeout(timer);
		timer = setTimeout(() => (message = ''), 5000);
	}
	function load() {
		let raw: string | null = null;
		try {
			last = localStorage.getItem(key);
			raw = last ?? localStorage.getItem(legacy);
			plan = raw !== null ? readPlan(raw) : examplePlan();
			saved = raw !== null;
		} catch {
			plan = blankPlan();
			blocked = true;
			recovery = raw;
			warning =
				raw !== null
					? 'The saved plan could not be read. Download the original in File before replacing it.'
					: 'Storage is unavailable. Export your plan before closing this tab.';
		}
		function changed(event: StorageEvent) {
			if (event.key === key || event.key === null) {
				blocked = true;
				saved = false;
				warning =
					'Your plan changed in another tab. Export this copy, then reload for the latest version.';
			}
		}
		window.addEventListener('storage', changed);
		return () => {
			clearTimeout(timer);
			window.removeEventListener('storage', changed);
		};
	}
	function save(replacing = false) {
		saved = false;
		if (blocked) return;
		try {
			if (localStorage.getItem(key) !== last) {
				blocked = true;
				warning = 'Another tab changed this plan. Export your work and reload.';
				return;
			}
			if (replacing && undoStack.length) localStorage.setItem(previous, undoStack.at(-1)!);
			const json = JSON.stringify(plan);
			localStorage.setItem(key, json);
			last = json;
			saved = true;
			warning = '';
		} catch {
			warning = 'Could not save on this device. Download a backup from File before leaving.';
		}
	}
	function commit(next: Plan, text: string, replacing = false) {
		undoStack = [...undoStack.slice(-19), JSON.stringify(plan)];
		plan = next;
		if (replacing && recovery !== null) {
			try {
				localStorage.setItem(previous, recovery);
				recovery = null;
				blocked = false;
			} catch {
				warning = 'The original was kept. Download your changes before closing.';
			}
		}
		save(replacing);
		tell(text);
	}
	function undo() {
		const snapshot = undoStack.pop();
		if (!snapshot) return;
		plan = readPlan(snapshot);
		save();
		tell('Change undone');
	}
	function restore() {
		const old = localStorage.getItem(previous);
		if (!old) throw new Error('No earlier plan is saved on this device.');
		return readPlan(old);
	}
	return {
		get plan() {
			return plan;
		},
		get saved() {
			return saved;
		},
		get warning() {
			return warning;
		},
		get message() {
			return message;
		},
		get recovery() {
			return recovery;
		},
		get canUndo() {
			return !!undoStack.length;
		},
		load,
		commit,
		undo,
		restore,
		tell
	};
}
