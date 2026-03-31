import type { MessageRequest, MessageResponse, League, Solve } from '@shared/types';
import { formatTime } from '@shared/format';

// --- Helpers ---

function formatDateLabel(dateStr: string): string {
	const date = new Date(dateStr + 'T00:00:00');
	const today = new Date();
	today.setHours(0, 0, 0, 0);
	const diff = Math.round((today.getTime() - date.getTime()) / 86400000);
	if (diff === 0) return 'Today';
	if (diff === 1) return 'Yesterday';
	return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

function getTodayStr(): string {
	const d = new Date();
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function addDays(dateStr: string, days: number): string {
	const d = new Date(dateStr + 'T00:00:00');
	d.setDate(d.getDate() + days);
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

async function sendMessage(msg: MessageRequest): Promise<MessageResponse> {
	return chrome.runtime.sendMessage(msg);
}

// --- Views ---

const views = {
	loading: document.getElementById('view-loading')!,
	signIn: document.getElementById('view-sign-in')!,
	noLeague: document.getElementById('view-no-league')!,
	scores: document.getElementById('view-scores')!,
};

function showView(view: keyof typeof views): void {
	for (const [key, el] of Object.entries(views)) {
		el.classList.toggle('hidden', key !== view);
	}
}

// --- State ---

let currentUser: { id: string; email: string; display_name: string } | null = null;
let leagues: League[] = [];
let leagueDates: Map<string, string> = new Map(); // leagueId -> selected date

// --- Init ---

async function init(): Promise<void> {
	showView('loading');

	const status = await sendMessage({ type: 'get-auth-status' });

	if (!status.ok || !status.user) {
		showView('signIn');
		return;
	}

	currentUser = status.user;
	await loadLeagues();
}

async function loadLeagues(): Promise<void> {
	const result = await sendMessage({ type: 'get-leagues' });

	if (!result.ok || !result.leagues) {
		showView('noLeague');
		return;
	}

	leagues = result.leagues;

	if (leagues.length === 0) {
		showView('noLeague');
		return;
	}

	showView('scores');
	await renderLeagues();
}

// --- Rendering ---

async function renderLeagues(): Promise<void> {
	const container = document.getElementById('leagues-container')!;
	container.innerHTML = '';

	for (const league of leagues) {
		const dateStr = leagueDates.get(league.id) ?? getTodayStr();
		leagueDates.set(league.id, dateStr);

		const card = document.createElement('div');
		card.className = 'league-card';
		card.dataset.leagueId = league.id;

		// Header
		card.innerHTML = `<h3>${escapeHtml(league.name)}</h3>`;

		// Date nav
		const dateNav = document.createElement('div');
		dateNav.className = 'date-nav';
		dateNav.innerHTML = `
			<button class="date-prev">&larr;</button>
			<span class="date-label">${formatDateLabel(dateStr)}</span>
			<button class="date-next">&rarr;</button>
			<input type="date" value="${dateStr}" class="date-picker">
		`;
		card.appendChild(dateNav);

		// Score table placeholder
		const tableWrapper = document.createElement('div');
		tableWrapper.className = 'score-table-wrapper';
		tableWrapper.innerHTML = '<p style="color:#999;font-size:12px">Loading scores...</p>';
		card.appendChild(tableWrapper);

		// Invite section (owner only)
		if (currentUser && league.owner_id === currentUser.id) {
			const invite = document.createElement('div');
			invite.className = 'invite-section';
			invite.innerHTML = `
				<div>Invite code: <span class="invite-code">${league.invite_code}</span></div>
				<p>Share this code with others so they can join your league.</p>
			`;
			card.appendChild(invite);
		}

		// League actions
		const actions = document.createElement('div');
		actions.className = 'league-actions';
		if (currentUser && league.owner_id === currentUser.id) {
			actions.innerHTML = `
				<button class="btn btn-small btn-danger btn-delete-league">Delete League</button>
			`;
		} else {
			actions.innerHTML = `
				<button class="btn btn-small btn-danger btn-leave-league">Leave League</button>
			`;
		}
		card.appendChild(actions);

		container.appendChild(card);

		// Wire up date nav
		dateNav.querySelector('.date-prev')!.addEventListener('click', () => {
			navigateDate(league.id, -1);
		});
		dateNav.querySelector('.date-next')!.addEventListener('click', () => {
			navigateDate(league.id, 1);
		});
		dateNav.querySelector('.date-picker')!.addEventListener('change', (e) => {
			const newDate = (e.target as HTMLInputElement).value;
			leagueDates.set(league.id, newDate);
			refreshLeagueScores(league.id);
		});

		// Wire up actions
		const deleteBtn = actions.querySelector('.btn-delete-league');
		if (deleteBtn) {
			deleteBtn.addEventListener('click', () => deleteLeague(league.id));
		}
		const leaveBtn = actions.querySelector('.btn-leave-league');
		if (leaveBtn) {
			leaveBtn.addEventListener('click', () => leaveLeague(league.id));
		}

		// Load scores
		loadScores(league.id, dateStr, tableWrapper);
	}
}

async function loadScores(leagueId: string, dateStr: string, wrapper: HTMLElement): Promise<void> {
	const result = await sendMessage({ type: 'get-scores', leagueId, printDate: dateStr });

	if (!result.ok || !result.solves) {
		wrapper.innerHTML = '<p class="error">Failed to load scores</p>';
		return;
	}

	if (result.solves.length === 0) {
		wrapper.innerHTML = '<p style="color:#999;font-size:13px;padding:8px 0">No solves yet for this date.</p>';
		return;
	}

	// Sort by solve time (fastest first)
	const sorted = [...result.solves].sort((a, b) => a.solve_time_seconds - b.solve_time_seconds);

	const table = document.createElement('table');
	table.className = 'score-table';
	table.innerHTML = `
		<thead>
			<tr>
				<th>#</th>
				<th>Player</th>
				<th>Time</th>
				<th></th>
			</tr>
		</thead>
		<tbody>
			${sorted.map((solve, i) => `
				<tr>
					<td>${i + 1}</td>
					<td>${escapeHtml(solve.user_id.slice(0, 8))}</td>
					<td class="time">${formatTime(solve.solve_time_seconds)}</td>
					<td class="aid">${solve.aids_used.length > 0 ? '🔍' : ''}</td>
				</tr>
			`).join('')}
		</tbody>
	`;

	wrapper.innerHTML = '';
	wrapper.appendChild(table);
}

function navigateDate(leagueId: string, delta: number): void {
	const current = leagueDates.get(leagueId) ?? getTodayStr();
	const newDate = addDays(current, delta);

	// Don't go into the future
	if (newDate > getTodayStr()) return;

	leagueDates.set(leagueId, newDate);
	refreshLeagueScores(leagueId);
}

function refreshLeagueScores(leagueId: string): void {
	const dateStr = leagueDates.get(leagueId) ?? getTodayStr();
	const card = document.querySelector(`.league-card[data-league-id="${leagueId}"]`);
	if (!card) return;

	// Update date label
	const label = card.querySelector('.date-label');
	if (label) label.textContent = formatDateLabel(dateStr);

	// Update date picker
	const picker = card.querySelector('.date-picker') as HTMLInputElement;
	if (picker) picker.value = dateStr;

	// Reload scores
	const wrapper = card.querySelector('.score-table-wrapper') as HTMLElement;
	if (wrapper) {
		wrapper.innerHTML = '<p style="color:#999;font-size:12px">Loading...</p>';
		loadScores(leagueId, dateStr, wrapper);
	}
}

// --- Actions ---

async function handleSignIn(): Promise<void> {
	const btn = document.getElementById('btn-sign-in') as HTMLButtonElement;
	btn.disabled = true;
	btn.textContent = 'Signing in...';

	const result = await sendMessage({ type: 'sign-in' });

	if (result.ok && result.user) {
		currentUser = result.user;
		await loadLeagues();
	} else {
		btn.disabled = false;
		btn.textContent = 'Sign in with Google';
	}
}

async function handleSignOut(): Promise<void> {
	await sendMessage({ type: 'sign-out' });
	currentUser = null;
	leagues = [];
	showView('signIn');
}

async function handleCreateLeague(nameInput: HTMLInputElement, errorEl: HTMLElement): Promise<void> {
	const name = nameInput.value.trim();
	if (!name) {
		showError(errorEl, 'Enter a league name');
		return;
	}

	const result = await sendMessage({ type: 'create-league', name });

	if (result.ok) {
		nameInput.value = '';
		hideError(errorEl);
		await loadLeagues();
	} else {
		showError(errorEl, result.error);
	}
}

async function handleJoinLeague(codeInput: HTMLInputElement, errorEl: HTMLElement): Promise<void> {
	const code = codeInput.value.trim();
	if (!code) {
		showError(errorEl, 'Enter an invite code');
		return;
	}

	const result = await sendMessage({ type: 'join-league', inviteCode: code });

	if (result.ok) {
		codeInput.value = '';
		hideError(errorEl);
		await loadLeagues();
	} else {
		showError(errorEl, result.error);
	}
}

async function deleteLeague(leagueId: string): Promise<void> {
	if (!confirm('Delete this league? This cannot be undone.')) return;

	const result = await sendMessage({ type: 'delete-league', leagueId });
	if (result.ok) {
		await loadLeagues();
	}
}

async function leaveLeague(leagueId: string): Promise<void> {
	if (!confirm('Leave this league?')) return;

	const result = await sendMessage({ type: 'leave-league', leagueId });
	if (result.ok) {
		await loadLeagues();
	}
}

// --- Utilities ---

function escapeHtml(str: string): string {
	const div = document.createElement('div');
	div.textContent = str;
	return div.innerHTML;
}

function showError(el: HTMLElement, msg: string): void {
	el.textContent = msg;
	el.classList.remove('hidden');
}

function hideError(el: HTMLElement): void {
	el.classList.add('hidden');
}

// --- Event listeners ---

document.getElementById('btn-sign-in')!.addEventListener('click', handleSignIn);
document.getElementById('btn-sign-out-1')!.addEventListener('click', handleSignOut);
document.getElementById('btn-sign-out-2')!.addEventListener('click', handleSignOut);

// No-league view
document.getElementById('btn-create-league')!.addEventListener('click', () => {
	handleCreateLeague(
		document.getElementById('input-league-name') as HTMLInputElement,
		document.getElementById('create-error')!,
	);
});
document.getElementById('btn-join-league')!.addEventListener('click', () => {
	handleJoinLeague(
		document.getElementById('input-invite-code') as HTMLInputElement,
		document.getElementById('join-error')!,
	);
});

// Scores view - additional create/join
document.getElementById('btn-create-league-2')!.addEventListener('click', () => {
	handleCreateLeague(
		document.getElementById('input-league-name-2') as HTMLInputElement,
		document.getElementById('scores-error')!,
	);
});
document.getElementById('btn-join-league-2')!.addEventListener('click', () => {
	handleJoinLeague(
		document.getElementById('input-invite-code-2') as HTMLInputElement,
		document.getElementById('scores-error')!,
	);
});

// --- Start ---

init();
