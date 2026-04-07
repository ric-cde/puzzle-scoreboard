import type { Solve, LeagueMemberInfo, TimeRange, LeagueStats, LeagueMemberStats } from '@shared/types';
import { GAME_CONFIG, TIME_RANGE_BUTTONS } from '@shared/constants';
import { formatTime } from '@shared/format';
import { computeLeagueStats, getDateRange, filterSolvesByRange, getAvailableYears } from '@shared/stats';
import { renderSolveChart, CHART_COLORS } from './chart';
import type { Chart } from 'chart.js';

export interface LeagueStatsOptions {
	allSolves: Solve[];
	members: LeagueMemberInfo[];
	game: string;
	games: string[];
	leagueName: string;
	onGameChange: (game: string) => void;
	onBack: () => void;
}

/** Create and render the league stats view. Returns a destroy function. */
export function createLeagueStatsView(
	container: HTMLElement,
	opts: LeagueStatsOptions,
): { destroy: () => void } {
	let chart: Chart | null = null;
	let currentRange: TimeRange = 'year';
	let selectedYear: number = new Date().getFullYear();
	let sortCol: keyof LeagueMemberStats = 'fastestTime';
	let sortAsc = true;

	const availableYears = getAvailableYears(opts.allSolves);
	const escHtml = (s: string) => {
		const d = document.createElement('div');
		d.textContent = s;
		return d.innerHTML;
	};

	container.innerHTML = `
		<div class="stats-header">
			<a class="btn-link stats-back" id="league-stats-back">← Back</a>
		</div>
		<h2 class="stats-title">${escHtml(opts.leagueName)}</h2>
		${opts.games.length > 1 ? `
			<div class="game-picker-row">
				<select id="league-stats-game-picker">${opts.games.map((g) =>
					`<option value="${g}" ${g === opts.game ? 'selected' : ''}>${escHtml(GAME_CONFIG[g]?.displayName ?? g)}</option>`
				).join('')}</select>
			</div>
		` : ''}
		<div class="stats-controls">
			<div style="flex:1"></div>
			<select class="stats-year-picker" id="league-stats-year-picker">
				${availableYears.map((y) =>
					`<option value="${y}" ${y === selectedYear ? 'selected' : ''}>${y}</option>`
				).join('')}
			</select>
		</div>
		<div class="range-bar" id="league-stats-range-bar">
			${TIME_RANGE_BUTTONS.map((b) =>
				`<button class="range-btn${b.value === 'year' ? ' active' : ''}" data-range="${b.value}">${b.label}</button>`
			).join('')}
		</div>
		<div class="stats-chart-container">
			<canvas id="league-stats-chart"></canvas>
		</div>
		<div class="stats-grid" id="league-stats-headlines"></div>
		<div class="stats-league-table-wrap" id="league-stats-table"></div>
	`;

	// Wire listeners
	container.querySelector('#league-stats-back')!.addEventListener('click', opts.onBack);

	const gamePicker = container.querySelector('#league-stats-game-picker') as HTMLSelectElement | null;
	if (gamePicker) {
		gamePicker.addEventListener('change', () => opts.onGameChange(gamePicker.value));
	}

	const yearPicker = container.querySelector('#league-stats-year-picker') as HTMLSelectElement;

	function updateYearPickerState(): void {
		yearPicker.disabled = currentRange !== 'year';
	}
	updateYearPickerState();

	container.querySelectorAll('#league-stats-range-bar .range-btn').forEach((btn) => {
		btn.addEventListener('click', () => {
			const range = (btn as HTMLElement).dataset.range as TimeRange;
			currentRange = range;
			container.querySelectorAll('#league-stats-range-bar .range-btn').forEach((b) => b.classList.remove('active'));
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
		const stats = computeLeagueStats(filtered, opts.members);

		console.log('[PSL] LeagueStats:', { league: opts.leagueName, game: opts.game, range: currentRange, year: selectedYear, stats });

		renderHeadlines(stats);
		renderChart(filtered);
		renderTable(stats);
	}

	function renderHeadlines(stats: LeagueStats): void {
		const h = stats.headlines;
		const el = container.querySelector('#league-stats-headlines')!;

		const card = (label: string, nickname: string | null, value: string) => `
			<div class="stat-card">
				<div class="stat-value">${value}</div>
				${nickname ? `<div class="stat-nickname">${escHtml(nickname)}</div>` : ''}
				<div class="stat-label">${label}</div>
			</div>`;

		el.innerHTML = `
			${card('Fastest', h.fastestTime?.nickname ?? null, h.fastestTime ? formatTime(h.fastestTime.value) : '—')}
			${card('Most Wins', h.mostWins?.nickname ?? null, h.mostWins ? String(h.mostWins.value) : '—')}
			${card('Best Streak', h.longestStreak?.nickname ?? null, h.longestStreak ? `${h.longestStreak.value}d` : '—')}
			${card('Win Streak', h.longestWinStreak?.nickname ?? null, h.longestWinStreak ? `${h.longestWinStreak.value}d` : '—')}
			${card('Total Time', h.lowestTotal?.nickname ?? null, h.lowestTotal ? formatTime(h.lowestTotal.value) : '—')}
			${card('Ties', null, String(h.ties))}
		`;
	}

	function renderChart(solves: Solve[]): void {
		if (chart) {
			chart.destroy();
			chart = null;
		}
		const canvas = container.querySelector('#league-stats-chart') as HTMLCanvasElement;
		if (!canvas || solves.length === 0) return;

		// Build one series per member
		const nicknameMap = new Map<string, string>();
		for (const m of opts.members) {
			nicknameMap.set(m.user_id, m.nickname || m.user_id.slice(0, 8));
		}

		// Group by user
		const byUser = new Map<string, Solve[]>();
		for (const s of solves) {
			if (!byUser.has(s.user_id)) byUser.set(s.user_id, []);
			byUser.get(s.user_id)!.push(s);
		}

		const series = [...byUser.entries()].map(([userId, userSolves], i) => ({
			label: nicknameMap.get(userId) ?? userId.slice(0, 8),
			data: userSolves
				.sort((a, b) => a.print_date.localeCompare(b.print_date))
				.map((s) => ({ x: s.print_date, y: s.solve_time_seconds })),
			color: CHART_COLORS[i % CHART_COLORS.length],
		}));

		chart = renderSolveChart(canvas, series);
	}

	function renderTable(stats: LeagueStats): void {
		const el = container.querySelector('#league-stats-table')!;
		if (stats.members.length === 0) {
			el.innerHTML = '<p style="color:#999;font-size:13px">No data for this period.</p>';
			return;
		}

		const sorted = [...stats.members].sort((a, b) => {
			const aVal = a[sortCol];
			const bVal = b[sortCol];
			if (aVal === null && bVal === null) return 0;
			if (aVal === null) return 1;
			if (bVal === null) return -1;
			if (typeof aVal === 'string' && typeof bVal === 'string') {
				return sortAsc ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
			}
			return sortAsc ? (aVal as number) - (bVal as number) : (bVal as number) - (aVal as number);
		});

		const arrow = (col: keyof LeagueMemberStats) =>
			col === sortCol ? (sortAsc ? ' ↑' : ' ↓') : '';

		const th = (col: keyof LeagueMemberStats, label: string) =>
			`<th class="sortable" data-col="${col}">${label}${arrow(col)}</th>`;

		const rows = sorted.map((m) => `<tr>
			<td>${escHtml(m.nickname)}</td>
			<td class="time">${m.fastestTime !== null ? formatTime(m.fastestTime) : '—'}</td>
			<td>${m.wins}</td>
			<td>${m.longestStreak}</td>
			<td>${m.attempts}</td>
			<td class="time">${m.averageTime !== null ? formatTime(m.averageTime) : '—'}</td>
			<td class="time">${m.totalSeconds > 0 ? formatTime(m.totalSeconds) : '—'}</td>
			<td>${m.totalSolves}</td>
		</tr>`).join('');

		el.innerHTML = `
			<h3 class="stats-section-title">Player Stats</h3>
			<table class="stats-table stats-table-sortable">
				<thead><tr>
					${th('nickname', 'Player')}
					${th('fastestTime', 'Fastest')}
					${th('wins', 'Wins')}
					${th('longestStreak', 'Streak')}
					${th('attempts', 'Attempts')}
					${th('averageTime', 'Avg')}
					${th('totalSeconds', 'Total Time')}
					${th('totalSolves', 'Solves')}
				</tr></thead>
				<tbody>${rows}</tbody>
			</table>
		`;

		// Wire sort headers
		el.querySelectorAll('.sortable').forEach((header) => {
			header.addEventListener('click', () => {
				const col = (header as HTMLElement).dataset.col as keyof LeagueMemberStats;
				if (col === sortCol) {
					sortAsc = !sortAsc;
				} else {
					sortCol = col;
					sortAsc = col === 'nickname'; // alpha default asc, numbers default asc
				}
				const r = getDateRange(currentRange, currentRange === 'year' ? selectedYear : undefined);
				renderTable(computeLeagueStats(
					filterSolvesByRange(opts.allSolves, r.from, r.to),
					opts.members,
				));
			});
		});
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
