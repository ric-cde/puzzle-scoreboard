import type { Solve, TimeRange, PersonalStats } from '@shared/types';
import { GAME_CONFIG, TIME_RANGE_BUTTONS } from '@shared/constants';
import { formatTime } from '@shared/format';
import { computePersonalStats, getDateRange, filterSolvesByRange, getAvailableYears } from '@shared/stats';
import { renderSolveChart, CHART_COLORS } from './chart';
import type { Chart } from 'chart.js';

export interface PersonalStatsOptions {
	allSolves: Solve[];
	game: string;
	games: string[];
	nickname: string;
	onGameChange: (game: string) => void;
	onBack: () => void;
}

/** Create and render the personal stats view. Returns a destroy function. */
export function createPersonalStatsView(
	container: HTMLElement,
	opts: PersonalStatsOptions,
): { destroy: () => void } {
	let chart: Chart | null = null;
	let currentRange: TimeRange = 'year';
	let selectedYear: number = new Date().getFullYear();

	const config = GAME_CONFIG[opts.game];
	const availableYears = getAvailableYears(opts.allSolves);
	const escHtml = (s: string) => {
		const d = document.createElement('div');
		d.textContent = s;
		return d.innerHTML;
	};

	// Build skeleton HTML
	container.innerHTML = `
		<div class="stats-header">
			<a class="btn-link stats-back" id="stats-back">← Back</a>
		</div>
		<h2 class="stats-title">${escHtml(opts.nickname || 'Your Stats')}</h2>
		${opts.games.length > 1 ? `
			<div class="game-picker-row">
				<select id="stats-game-picker">${opts.games.map((g) =>
					`<option value="${g}" ${g === opts.game ? 'selected' : ''}>${escHtml(GAME_CONFIG[g]?.displayName ?? g)}</option>`
				).join('')}</select>
			</div>
		` : ''}
		<div class="stats-controls">
			<select class="stats-metric-picker" id="stats-metric-picker">
				${(config?.metrics ?? []).map((m) =>
					`<option value="${m.key}">${escHtml(m.label)}</option>`
				).join('')}
			</select>
			<select class="stats-year-picker" id="stats-year-picker">
				${availableYears.map((y) =>
					`<option value="${y}" ${y === selectedYear ? 'selected' : ''}>${y}</option>`
				).join('')}
			</select>
		</div>
		<div class="range-bar" id="stats-range-bar">
			${TIME_RANGE_BUTTONS.map((b) =>
				`<button class="range-btn${b.value === 'year' ? ' active' : ''}" data-range="${b.value}">${b.label}</button>`
			).join('')}
		</div>
		<div class="stats-chart-container">
			<canvas id="stats-chart"></canvas>
		</div>
		<div class="stats-grid" id="stats-grid"></div>
		<div class="stats-top-ten" id="stats-top-ten"></div>
	`;

	// Wire event listeners
	container.querySelector('#stats-back')!.addEventListener('click', opts.onBack);

	const gamePicker = container.querySelector('#stats-game-picker') as HTMLSelectElement | null;
	if (gamePicker) {
		gamePicker.addEventListener('change', () => opts.onGameChange(gamePicker.value));
	}

	const yearPicker = container.querySelector('#stats-year-picker') as HTMLSelectElement;

	function updateYearPickerState(): void {
		yearPicker.disabled = currentRange !== 'year';
	}
	updateYearPickerState();

	container.querySelectorAll('#stats-range-bar .range-btn').forEach((btn) => {
		btn.addEventListener('click', () => {
			const range = (btn as HTMLElement).dataset.range as TimeRange;
			currentRange = range;
			container.querySelectorAll('#stats-range-bar .range-btn').forEach((b) => b.classList.remove('active'));
			btn.classList.add('active');
			if (range === 'year') {
				selectedYear = new Date().getFullYear();
				yearPicker.value = String(selectedYear);
			}
			updateYearPickerState();
			refresh();
		});
	});

	yearPicker.addEventListener('change', () => {
		selectedYear = parseInt(yearPicker.value, 10);
		refresh();
	});

	function refresh(): void {
		const range = getDateRange(currentRange, currentRange === 'year' ? selectedYear : undefined);
		const filtered = filterSolvesByRange(opts.allSolves, range.from, range.to);
		const stats = computePersonalStats(filtered);

		console.log('[PSL] PersonalStats:', { game: opts.game, range: currentRange, year: selectedYear, stats });

		renderStatGrid(stats);
		renderChart(filtered);
		renderTopTen(stats.topTen);
	}

	function renderStatGrid(stats: PersonalStats): void {
		const grid = container.querySelector('#stats-grid')!;
		grid.innerHTML = `
			<div class="stat-card"><div class="stat-value">${stats.fastestTime !== null ? formatTime(stats.fastestTime) : '—'}</div><div class="stat-label">Fastest</div></div>
			<div class="stat-card"><div class="stat-value">${stats.averageTime !== null ? formatTime(stats.averageTime) : '—'}</div><div class="stat-label">Average</div></div>
			<div class="stat-card"><div class="stat-value">${stats.totalSeconds > 0 ? formatTime(stats.totalSeconds) : '—'}</div><div class="stat-label">Total Time</div></div>
			<div class="stat-card"><div class="stat-value">${stats.currentStreak}<span class="stat-unit">d</span></div><div class="stat-label">Streak</div></div>
			<div class="stat-card"><div class="stat-value">${stats.longestStreak}<span class="stat-unit">d</span></div><div class="stat-label">Best Streak</div></div>
			<div class="stat-card"><div class="stat-value">${stats.totalSolves}</div><div class="stat-label">Solves</div></div>
		`;
	}

	function renderChart(solves: Solve[]): void {
		if (chart) {
			chart.destroy();
			chart = null;
		}
		const canvas = container.querySelector('#stats-chart') as HTMLCanvasElement;
		if (!canvas || solves.length === 0) return;

		const sorted = [...solves].sort((a, b) => a.print_date.localeCompare(b.print_date));
		const series = [{
			label: GAME_CONFIG[opts.game]?.displayName ?? opts.game,
			data: sorted.map((s) => ({ x: s.print_date, y: s.solve_time_seconds })),
			color: CHART_COLORS[0],
		}];
		chart = renderSolveChart(canvas, series);
	}

	function renderTopTen(topTen: Solve[]): void {
		const el = container.querySelector('#stats-top-ten')!;
		if (topTen.length === 0) {
			el.innerHTML = '';
			return;
		}

		const config = GAME_CONFIG[opts.game];
		const rows = topTen.map((s, i) => {
			const url = buildPuzzleUrl(config?.puzzleUrlTemplate, s.print_date);
			const dateLabel = new Date(s.print_date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
			return `<tr>
				<td>${i + 1}</td>
				<td>${escHtml(dateLabel)}</td>
				<td class="time">${formatTime(s.solve_time_seconds)}</td>
				<td>${url ? `<a href="${url}" target="_blank" class="puzzle-link">→</a>` : ''}</td>
			</tr>`;
		}).join('');

		el.innerHTML = `
			<h3 class="stats-section-title">Top 10 Fastest</h3>
			<table class="stats-table">
				<thead><tr><th>#</th><th>Date</th><th>Time</th><th></th></tr></thead>
				<tbody>${rows}</tbody>
			</table>
		`;
	}

	// Initial render
	refresh();

	return {
		destroy() {
			if (chart) chart.destroy();
			chart = null;
		},
	};
}

function buildPuzzleUrl(template: string | undefined, printDate: string): string | null {
	if (!template) return null;
	const [y, m, d] = printDate.split('-');
	return template.replace('{YYYY}', y).replace('{MM}', m).replace('{DD}', d);
}
