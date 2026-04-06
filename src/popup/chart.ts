import {
	Chart,
	LineController,
	LineElement,
	PointElement,
	LinearScale,
	CategoryScale,
	Tooltip,
	Legend,
} from 'chart.js';
import { formatTime } from '@shared/format';

Chart.register(LineController, LineElement, PointElement, LinearScale, CategoryScale, Tooltip, Legend);

export interface ChartDataSeries {
	label: string;
	data: { x: string; y: number }[];
	color: string;
}

export const CHART_COLORS = [
	'#4a6cf7', '#e74c3c', '#27ae60', '#f39c12', '#9b59b6',
	'#1abc9c', '#e67e22', '#2980b9', '#c0392b', '#16a085',
];

function formatShortDate(dateStr: string): string {
	const d = new Date(dateStr + 'T00:00:00');
	return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/**
 * Render a solve-time chart onto a canvas element.
 * Supports single series (personal) or multiple series (league).
 */
export function renderSolveChart(canvas: HTMLCanvasElement, series: ChartDataSeries[]): Chart {
	// Collect all unique dates across all series, sorted chronologically
	const allDates = new Set<string>();
	for (const s of series) {
		for (const d of s.data) allDates.add(d.x);
	}
	const labels = [...allDates].sort();
	const shortLabels = labels.map(formatShortDate);

	const datasets = series.map((s) => {
		// Map data to label indices, null for missing dates
		const dataByDate = new Map(s.data.map((d) => [d.x, d.y]));
		return {
			label: s.label,
			data: labels.map((date) => dataByDate.get(date) ?? null),
			borderColor: s.color,
			backgroundColor: s.color + '33',
			pointBackgroundColor: s.color,
			pointRadius: series.length > 3 ? 3 : 4,
			pointHoverRadius: 6,
			tension: 0.25,
			spanGaps: false,
			borderWidth: 2,
		};
	});

	return new Chart(canvas, {
		type: 'line',
		data: { labels: shortLabels, datasets },
		options: {
			responsive: true,
			maintainAspectRatio: false,
			interaction: {
				mode: 'index',
				intersect: false,
			},
			plugins: {
				tooltip: {
					callbacks: {
						title: (items) => {
							const idx = items[0]?.dataIndex;
							return idx !== undefined ? labels[idx] : '';
						},
						label: (ctx) => {
							const val = ctx.parsed.y;
							return val !== null ? `${ctx.dataset.label}: ${formatTime(val)}` : '';
						},
					},
				},
				legend: {
					display: series.length > 1,
					position: 'top',
					labels: { boxWidth: 12, font: { size: 11 } },
				},
			},
			scales: {
				x: {
					ticks: {
						font: { size: 10 },
						maxTicksLimit: 12,
						maxRotation: 45,
					},
					grid: { display: false },
				},
				y: {
					title: { display: true, text: 'Time', font: { size: 11 } },
					ticks: {
						callback: (value) => formatTime(value as number),
						font: { size: 10 },
					},
					beginAtZero: true,
				},
			},
		},
	});
}
