import type {
	MessageRequest,
	MessageResponse,
	League,
	Solve,
} from "@shared/types"
import { STORAGE_KEYS, AID_EMOJI_MAP, GAMES, GAME_CONFIG } from "@shared/constants"
import { formatTime } from "@shared/format"
import { createPersonalStatsView } from "./stats-personal"
import { createLeagueStatsView } from "./stats-league"

// --- Inline SVG icons (Lucide) ---

const ICON_COPY = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>`

const ICON_CHECK = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>`

const ICON_SETTINGS = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>`

// Dropdown menu icons (Lucide, 16x16)
const ICON_PENCIL = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/></svg>`

const ICON_USER = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`

const ICON_TRASH = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>`

const ICON_LOG_OUT = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/></svg>`

// Stats icon (Lucide chart-column-increasing)
const ICON_CHART = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 17V9"/><path d="M18 17V5"/><path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M8 17v-3"/></svg>`

// --- Helpers ---

function formatDateLabel(dateStr: string): string {
	const date = new Date(dateStr + "T00:00:00")
	const today = new Date()
	today.setHours(0, 0, 0, 0)
	const diff = Math.round((today.getTime() - date.getTime()) / 86400000)
	if (diff === 0) return "Today"
	if (diff === 1) return "Yesterday"
	return date.toLocaleDateString("en-US", {
		weekday: "short",
		month: "short",
		day: "numeric",
	})
}

function getTodayStr(): string {
	const d = new Date()
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

function addDays(dateStr: string, days: number): string {
	const d = new Date(dateStr + "T00:00:00")
	d.setDate(d.getDate() + days)
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

async function sendMessage(msg: MessageRequest): Promise<MessageResponse> {
	return chrome.runtime.sendMessage(msg)
}

// --- Views ---

const views = {
	loading: document.getElementById("view-loading")!,
	signIn: document.getElementById("view-sign-in")!,
	nickname: document.getElementById("view-nickname")!,
	noLeague: document.getElementById("view-no-league")!,
	scores: document.getElementById("view-scores")!,
	personalStats: document.getElementById("view-personal-stats")!,
	leagueStats: document.getElementById("view-league-stats")!,
}

/** Shared signed-in chrome (header, personal score, date nav).
 *  Shown for both noLeague and scores views. */
const signedInShared = document.getElementById("signed-in-shared")!

function showView(view: keyof typeof views): void {
	// Destroy any active stats view when navigating away
	if (activeStatsView) {
		activeStatsView.destroy()
		activeStatsView = null
	}
	for (const [key, el] of Object.entries(views)) {
		el.classList.toggle("hidden", key !== view)
	}
	// Show shared signed-in header for the two main authenticated views
	signedInShared.classList.toggle("hidden", view !== "noLeague" && view !== "scores")
}

// --- State ---

let currentUser: { id: string; email: string; display_name: string } | null =
	null
let leagues: League[] = []
let currentDate: string = getTodayStr()
let currentGame: string = GAMES.NYT_MINI
let subscribedGames: string[] = [GAMES.NYT_MINI]
/** Track which cog dropdown is open so we can close it */
let openDropdown: HTMLElement | null = null
/** Active stats view cleanup handle */
let activeStatsView: { destroy: () => void } | null = null

// --- Smart debounce for date navigation ---
// First click fires instantly and starts a cooldown. Subsequent clicks during
// cooldown are debounced (1 s, or 2 s if >5 rapid clicks). This avoids
// hammering the DB when the user clicks the arrow many times quickly.

let debounceTimer: ReturnType<typeof setTimeout> | null = null
let cooldownActive = false
let clickCount = 0
let cooldownTimer: ReturnType<typeof setTimeout> | null = null

/** Reset (or start) the cooldown window. Each click during cooldown renews it,
 *  so the session stays "active" until 5 s of inactivity. */
function renewCooldown(): void {
	if (cooldownTimer) clearTimeout(cooldownTimer)
	cooldownActive = true
	cooldownTimer = setTimeout(() => {
		cooldownActive = false
		clickCount = 0
		cooldownTimer = null
	}, 5000)
}

function scheduleScoreRefresh(): void {
	if (!cooldownActive) {
		// First click: fire immediately, start cooldown
		doScoreRefresh()
		clickCount = 1
		renewCooldown()
	} else {
		// Subsequent clicks: debounce, escalate delay if rapid
		clickCount++
		renewCooldown()
		if (debounceTimer) clearTimeout(debounceTimer)
		const delay = clickCount > 5 ? 2000 : 1000
		debounceTimer = setTimeout(() => {
			doScoreRefresh()
			debounceTimer = null
		}, delay)
	}
}

function doScoreRefresh(): void {
	refreshAllLeagueScores()
	loadPersonalScore()
}

// --- Global date nav ---

const globalDateNav = document.getElementById("global-date-nav")!
const globalDateLabel = globalDateNav.querySelector(".date-label")!
const globalDatePicker = globalDateNav.querySelector(".date-picker") as HTMLInputElement
const jumpTodayBtn = document.getElementById("btn-jump-today")!

function updateGlobalDateDisplay(): void {
	globalDateLabel.textContent = formatDateLabel(currentDate)
	globalDatePicker.value = currentDate
	jumpTodayBtn.classList.toggle("hidden", currentDate === getTodayStr())
}

function setGlobalDate(newDate: string): void {
	if (newDate > getTodayStr()) return
	currentDate = newDate
	updateGlobalDateDisplay()
	scheduleScoreRefresh()
}

globalDateNav.querySelector(".date-prev")!.addEventListener("click", () => {
	setGlobalDate(addDays(currentDate, -1))
})
globalDateNav.querySelector(".date-next")!.addEventListener("click", () => {
	setGlobalDate(addDays(currentDate, 1))
})
globalDatePicker.addEventListener("change", () => {
	// Ignore incomplete dates while the user is still typing (e.g. "01/mm/yyyy")
	if (!globalDatePicker.value || !globalDatePicker.validity.valid) return
	setGlobalDate(globalDatePicker.value)
})
jumpTodayBtn.addEventListener("click", () => {
	setGlobalDate(getTodayStr())
})

// --- Game picker (10-B2) ---

const gamePickerRow = document.getElementById("game-picker-row")!
const gameLabel = document.getElementById("game-label")!
const gamePicker = document.getElementById("game-picker") as HTMLSelectElement

/** Load the user's subscribed games, populate the dropdown, and set currentGame. */
async function loadGamePicker(): Promise<void> {
	const cached = await chrome.storage.local.get([
		STORAGE_KEYS.SUBSCRIBED_GAMES_CACHE,
		STORAGE_KEYS.SUBSCRIBED_GAMES_CACHED_AT,
		STORAGE_KEYS.LAST_SOLVED_GAME,
	])

	let games = (cached[STORAGE_KEYS.SUBSCRIBED_GAMES_CACHE] as string[] | undefined) ?? []
	const cachedAt = (cached[STORAGE_KEYS.SUBSCRIBED_GAMES_CACHED_AT] as number | undefined) ?? 0
	const lastSolvedGame = (cached[STORAGE_KEYS.LAST_SOLVED_GAME] as string | undefined) ?? null

	// Refresh from DB if cache is stale (>1 hour) or empty
	if (games.length === 0 || Date.now() - cachedAt > 60 * 60 * 1000) {
		const result = await sendMessage({ type: "get-subscribed-games" })
		if (result.ok && result.games) {
			games = result.games.map((g) => g.game)
			await chrome.storage.local.set({
				[STORAGE_KEYS.SUBSCRIBED_GAMES_CACHE]: games,
				[STORAGE_KEYS.SUBSCRIBED_GAMES_CACHED_AT]: Date.now(),
			})
		}
	}

	// Fall back to NYT Mini if nothing subscribed
	if (games.length === 0) games = [GAMES.NYT_MINI]
	subscribedGames = games

	// Pick default game: last-solved > first subscribed
	if (lastSolvedGame && games.includes(lastSolvedGame)) {
		currentGame = lastSolvedGame
		// Consume the key so it doesn't persist across popup opens
		chrome.storage.local.remove(STORAGE_KEYS.LAST_SOLVED_GAME)
	} else {
		currentGame = games[0]
	}

	if (games.length <= 1) {
		// Single game: show label with icon instead of dropdown
		const config = GAME_CONFIG[currentGame]
		gameLabel.innerHTML = `<span class="game-icon">${config?.icon ?? '🧩'}</span> ${escapeHtml(config?.displayName ?? currentGame)}`
		gameLabel.classList.remove("hidden")
		gamePicker.classList.add("hidden")
	} else {
		// Multiple games: show dropdown
		gameLabel.classList.add("hidden")
		gamePicker.classList.remove("hidden")
		gamePicker.innerHTML = ""
		for (const game of games) {
			const opt = document.createElement("option")
			opt.value = game
			opt.textContent = GAME_CONFIG[game]?.displayName ?? game
			gamePicker.appendChild(opt)
		}
		gamePicker.value = currentGame
	}
}

gamePicker.addEventListener("change", () => {
	currentGame = gamePicker.value
	doScoreRefresh()
})

// Close cog dropdown on outside click
document.addEventListener("click", (e) => {
	if (openDropdown && !(e.target as HTMLElement).closest(".league-header")) {
		openDropdown.remove()
		openDropdown = null
	}
})

// --- Init ---

async function init(): Promise<void> {
	showView("loading")

	// Read the puzzle date stored by the content script (from the active tab's puzzle page)
	try {
		const stored = await chrome.storage.local.get(STORAGE_KEYS.CURRENT_PUZZLE_DATE)
		const storedDate = stored[STORAGE_KEYS.CURRENT_PUZZLE_DATE]
		if (storedDate && typeof storedDate === "string" && storedDate <= getTodayStr()) {
			currentDate = storedDate
		}
	} catch {
		// Ignore — fall back to today
	}
	updateGlobalDateDisplay()

	const status = await sendMessage({ type: "get-auth-status" })

	if (!status.ok || !status.user) {
		showView("signIn")
		await showBufferedSolvesNotice()
		return
	}

	currentUser = status.user
	await checkNicknameThenLoadLeagues()
}

/** After sign-in, check if the user has a default nickname. If not, prompt. */
async function checkNicknameThenLoadLeagues(): Promise<void> {
	// Load game picker before leagues so currentGame is set (10-B2)
	await loadGamePicker()

	try {
		const stored = await chrome.storage.local.get(STORAGE_KEYS.DEFAULT_NICKNAME)
		if (stored[STORAGE_KEYS.DEFAULT_NICKNAME]) {
			await loadLeagues()
			return
		}
	} catch {
		// Ignore storage errors
	}
	// No stored nickname — show the prompt
	showView("nickname")
}

/** Show count of buffered (unsynced) solves below the sign-in button (9-S2/9-S4). */
async function showBufferedSolvesNotice(): Promise<void> {
	const el = document.getElementById("buffered-message")
	if (!el) return
	try {
		const stored = await chrome.storage.local.get(STORAGE_KEYS.SOLVE_BUFFER)
		const buffer = (stored[STORAGE_KEYS.SOLVE_BUFFER] as unknown[] | undefined) ?? []
		if (buffer.length > 0) {
			el.textContent = buffer.length === 1
				? "Solve saved — sign in to sync your score."
				: `${buffer.length} solves saved — sign in to sync your scores.`
			el.classList.remove("hidden")
		}
	} catch {
		// Ignore storage errors
	}
}

async function handleSaveNickname(nickname: string): Promise<void> {
	const trimmed = nickname.trim()
	if (trimmed) {
		await chrome.storage.local.set({ [STORAGE_KEYS.DEFAULT_NICKNAME]: trimmed })
	} else {
		// User skipped — store a sentinel so we don't prompt again
		await chrome.storage.local.set({ [STORAGE_KEYS.DEFAULT_NICKNAME]: "__skipped__" })
	}
	await loadLeagues()
}

async function loadLeagues(): Promise<void> {
	const result = await sendMessage({ type: "get-leagues" })

	if (!result.ok || !result.leagues) {
		showView("noLeague")
		return
	}

	leagues = result.leagues

	if (leagues.length === 0) {
		showView("noLeague")
		// Show personal score even without leagues
		loadPersonalScore()
		return
	}

	showView("scores")
	await renderLeagues()
	loadPersonalScore()
}

// --- Auto-set nickname on league create/join ---

async function autoSetNickname(leagueId: string): Promise<void> {
	try {
		const stored = await chrome.storage.local.get(STORAGE_KEYS.DEFAULT_NICKNAME)
		const nickname = stored[STORAGE_KEYS.DEFAULT_NICKNAME] as string | undefined
		if (nickname && nickname !== "__skipped__") {
			await sendMessage({ type: "set-nickname", leagueId, nickname })
		}
	} catch {
		// Ignore — not critical
	}
}

// --- Personal score card ---

async function loadPersonalScore(): Promise<void> {
	const card = document.getElementById("personal-score-card")!
	const scoreEl = document.getElementById("personal-score-value")!
	const bestEl = document.getElementById("personal-best-value")!

	const result = await sendMessage({
		type: "get-personal-score",
		game: currentGame,
		printDate: currentDate,
	})

	if (!result.ok || !result.personalScore) {
		card.classList.add("hidden")
		return
	}

	const { solve, bestTime } = result.personalScore
	scoreEl.textContent = solve ? formatTime(solve.solve_time_seconds) : "—"
	bestEl.textContent = bestTime !== null ? formatTime(bestTime) : "—"
	card.classList.remove("hidden")

	// Add "Your stats" link if not already present
	if (!card.querySelector(".stats-link")) {
		const link = document.createElement("button")
		link.className = "stats-link"
		link.innerHTML = `${ICON_CHART} Your stats`
		link.addEventListener("click", () => openPersonalStats())
		card.appendChild(link)
	}
}

// --- Rendering ---

async function renderLeagues(): Promise<void> {
	const container = document.getElementById("leagues-container")!
	container.innerHTML = ""

	for (const league of leagues) {
		const card = document.createElement("div")
		card.className = "league-card"
		card.dataset.leagueId = league.id

		// Header with name + settings icon
		const header = document.createElement("div")
		header.className = "league-header"

		const h3 = document.createElement("h3")
		h3.textContent = league.name
		header.appendChild(h3)

		const cogBtn = document.createElement("button")
		cogBtn.className = "btn-cog"
		cogBtn.title = "Settings"
		cogBtn.innerHTML = ICON_SETTINGS
		header.appendChild(cogBtn)

		card.appendChild(header)

		// Wire up cog button
		cogBtn.addEventListener("click", (e) => {
			e.stopPropagation()
			toggleCogDropdown(league, header)
		})

		// Score table placeholder
		const tableWrapper = document.createElement("div")
		tableWrapper.className = "score-table-wrapper"
		tableWrapper.innerHTML =
			'<p style="color:#999;font-size:12px">Loading scores...</p>'
		card.appendChild(tableWrapper)

		// League stats link
		const statsLink = document.createElement("button")
		statsLink.className = "stats-link"
		statsLink.innerHTML = `${ICON_CHART} League stats`
		statsLink.addEventListener("click", () => openLeagueStats(league))
		card.appendChild(statsLink)

		// Invite section (owner only)
		if (currentUser && league.owner_id === currentUser.id) {
			const invite = document.createElement("div")
			invite.className = "invite-section"
			invite.innerHTML = `
				<div class="invite-row">
					<span>Invite code: <span class="invite-code">${league.invite_code}</span></span>
					<button class="btn-copy" title="Copy to clipboard">${ICON_COPY}</button>
				</div>
				<p>Share with others so they can join you.</p>
			`
			card.appendChild(invite)

			// Wire up copy button
			const copyBtn = invite.querySelector(".btn-copy")!
			copyBtn.addEventListener("click", () => {
				navigator.clipboard.writeText(league.invite_code).then(() => {
					copyBtn.classList.add("copied")
					copyBtn.innerHTML = ICON_CHECK
					setTimeout(() => {
						copyBtn.classList.remove("copied")
						copyBtn.innerHTML = ICON_COPY
					}, 1500)
				})
			})
		}

		container.appendChild(card)

		// Load scores
		loadScores(league, currentDate, tableWrapper)
	}
}

// --- Cog dropdown ---

function toggleCogDropdown(league: League, header: HTMLElement): void {
	// Close any existing dropdown
	if (openDropdown) {
		openDropdown.remove()
		openDropdown = null
	}

	const dropdown = document.createElement("div")
	dropdown.className = "cog-dropdown"

	const isOwner = currentUser?.id === league.owner_id

	// Rename league (owner only)
	if (isOwner) {
		dropdown.appendChild(
			createDropdownItem(ICON_PENCIL, "Rename league", () => {
				dropdown.remove()
				openDropdown = null
				startRenameLeague(league, header)
			}),
		)
	}

	// Set nickname
	dropdown.appendChild(
		createDropdownItem(ICON_USER, "Set my nickname", () => {
			dropdown.remove()
			openDropdown = null
			startSetNickname(league)
		}),
	)

	// Divider
	const divider = document.createElement("div")
	divider.className = "cog-dropdown-divider"
	dropdown.appendChild(divider)

	// Delete (owner) or Leave (non-owner)
	if (isOwner) {
		const item = createDropdownItem(ICON_TRASH, "Delete league", () => {
			dropdown.remove()
			openDropdown = null
			deleteLeague(league.id)
		})
		item.classList.add("danger")
		dropdown.appendChild(item)
	} else {
		const item = createDropdownItem(ICON_LOG_OUT, "Leave league", () => {
			dropdown.remove()
			openDropdown = null
			leaveLeague(league.id)
		})
		item.classList.add("danger")
		dropdown.appendChild(item)
	}

	header.appendChild(dropdown)
	openDropdown = dropdown
}

function createDropdownItem(
	icon: string,
	label: string,
	onClick: () => void,
): HTMLButtonElement {
	const btn = document.createElement("button")
	btn.className = "cog-dropdown-item"
	btn.innerHTML = `<span class="dropdown-icon">${icon}</span>${escapeHtml(label)}`
	btn.addEventListener("click", (e) => {
		e.stopPropagation()
		onClick()
	})
	return btn
}

// --- Inline rename ---

function startRenameLeague(league: League, header: HTMLElement): void {
	const h3 = header.querySelector("h3")!
	const originalName = league.name

	const input = document.createElement("input")
	input.type = "text"
	input.className = "league-rename-input"
	input.value = originalName
	input.maxLength = 50

	h3.replaceWith(input)
	input.focus()
	input.select()

	async function save(): Promise<void> {
		const newName = input.value.trim()
		if (!newName || newName === originalName) {
			revert()
			return
		}
		const result = await sendMessage({
			type: "rename-league",
			leagueId: league.id,
			name: newName,
		})
		if (result.ok) {
			league.name = newName
			const newH3 = document.createElement("h3")
			newH3.textContent = newName
			input.replaceWith(newH3)
		} else {
			revert()
		}
	}

	function revert(): void {
		const newH3 = document.createElement("h3")
		newH3.textContent = originalName
		input.replaceWith(newH3)
	}

	input.addEventListener("keydown", (e) => {
		if (e.key === "Enter") save()
		if (e.key === "Escape") revert()
	})
	input.addEventListener("blur", () => save())
}

// --- Inline set nickname ---

function startSetNickname(league: League): void {
	const card = document.querySelector(
		`.league-card[data-league-id="${league.id}"]`,
	)
	if (!card) return

	// Don't add duplicate nickname row
	if (card.querySelector(".nickname-input-row")) return

	const header = card.querySelector(".league-header")!
	const row = document.createElement("div")
	row.className = "nickname-input-row"
	row.innerHTML = `
		<input type="text" placeholder="Your nickname (max 30)" maxlength="30">
		<button class="btn btn-primary btn-small">Save</button>
		<button class="btn btn-small" style="background:#eee;color:#333">Cancel</button>
	`
	header.after(row)

	const input = row.querySelector("input")!
	const saveBtn = row.querySelector(".btn-primary")!
	const cancelBtn = row.querySelectorAll(".btn")[1]!

	input.focus()

	async function save(): Promise<void> {
		const nickname = input.value.trim()
		const result = await sendMessage({
			type: "set-nickname",
			leagueId: league.id,
			nickname,
		})
		row.remove()
		if (result.ok && card) {
			// Also update stored default so future leagues get this nickname
			if (nickname) {
				chrome.storage.local.set({ [STORAGE_KEYS.DEFAULT_NICKNAME]: nickname })
			}
			// Refresh scores to show updated name
			const wrapper = card.querySelector(".score-table-wrapper") as HTMLElement
			if (wrapper) loadScores(league, currentDate, wrapper)
		}
	}

	saveBtn.addEventListener("click", () => save())
	cancelBtn.addEventListener("click", () => row.remove())
	input.addEventListener("keydown", (e) => {
		if (e.key === "Enter") save()
		if (e.key === "Escape") row.remove()
	})
}

// --- Score rendering ---

async function loadScores(
	league: League,
	dateStr: string,
	wrapper: HTMLElement,
): Promise<void> {
	const result = await sendMessage({
		type: "get-scores",
		leagueId: league.id,
		game: currentGame,
		printDate: dateStr,
	})

	if (!result.ok || !result.solves) {
		wrapper.innerHTML = '<p class="error">Failed to load scores</p>'
		return
	}

	// Build user_id → display name map from members
	const nameMap = new Map<string, string>()
	if (result.members) {
		for (const m of result.members) {
			nameMap.set(m.user_id, m.nickname || m.user_id.slice(0, 8))
		}
	}

	if (result.solves.length === 0) {
		wrapper.innerHTML =
			'<p style="color:#999;font-size:13px;padding:8px 0">No solves yet for this date.</p>'
		return
	}

	// Sort by solve time (fastest first)
	const sorted = [...result.solves].sort(
		(a, b) => a.solve_time_seconds - b.solve_time_seconds,
	)

	const table = document.createElement("table")
	table.className = "score-table"
	table.innerHTML = `
		<thead>
			<tr>
				<th>#</th>
				<th>Player</th>
				<th>Time</th>
				<th>Used</th>
			</tr>
		</thead>
		<tbody>
			${sorted
				.map(
					(solve, i) => `
				<tr>
					<td>${i + 1}</td>
					<td>${escapeHtml(nameMap.get(solve.user_id) || solve.user_id.slice(0, 8))}</td>
					<td class="time">${formatTime(solve.solve_time_seconds)}</td>
					<td class="aid">${renderAidEmojis(solve)}</td>
				</tr>
			`,
				)
				.join("")}
		</tbody>
	`

	wrapper.innerHTML = ""
	wrapper.appendChild(table)
}

/** Render aid emojis with CSS-only tooltips (no title attr to avoid double tooltip) */
function renderAidEmojis(solve: Solve): string {
	if (!solve.aids_used || solve.aids_used.length === 0) return ""

	const gameMap = AID_EMOJI_MAP[solve.game]
	if (!gameMap) return ""

	return solve.aids_used
		.map((aid) => {
			const mapping = gameMap[aid]
			if (!mapping) return ""
			return `<span class="aid-emoji">${mapping.emoji}<span class="aid-tooltip">${escapeHtml(mapping.label)}</span></span>`
		})
		.join("")
}

/** Refresh all league score tables.
 *  @param showLoading — show "Loading..." placeholder (true for user nav, false for cache updates to avoid jitter) */
function refreshAllLeagueScores(showLoading = true): void {
	for (const league of leagues) {
		const card = document.querySelector(
			`.league-card[data-league-id="${league.id}"]`,
		)
		if (!card) continue

		const wrapper = card.querySelector(".score-table-wrapper") as HTMLElement
		if (wrapper) {
			if (showLoading) {
				wrapper.innerHTML =
					'<p style="color:#999;font-size:12px">Loading...</p>'
			}
			loadScores(league, currentDate, wrapper)
		}
	}
}

// --- Stats navigation (10-B5, 10-B8) ---

async function openPersonalStats(): Promise<void> {
	const result = await sendMessage({ type: "get-personal-solves", game: currentGame })
	if (!result.ok || !result.solves) return

	const stored = await chrome.storage.local.get(STORAGE_KEYS.DEFAULT_NICKNAME)
	const nickname = (stored[STORAGE_KEYS.DEFAULT_NICKNAME] as string | undefined) ?? ""

	showView("personalStats")
	activeStatsView = createPersonalStatsView(views.personalStats, {
		allSolves: result.solves,
		game: currentGame,
		games: subscribedGames,
		nickname: nickname === "__skipped__" ? "" : nickname,
		onGameChange: (game) => {
			currentGame = game
			gamePicker.value = game
			openPersonalStats()
		},
		onBack: () => {
			showView("scores")
			doScoreRefresh()
		},
	})
}

async function openLeagueStats(league: League): Promise<void> {
	const result = await sendMessage({
		type: "get-league-stats",
		leagueId: league.id,
		game: currentGame,
	})
	if (!result.ok || !result.solves || !result.members) return

	showView("leagueStats")
	activeStatsView = createLeagueStatsView(views.leagueStats, {
		allSolves: result.solves,
		members: result.members,
		game: currentGame,
		games: subscribedGames,
		leagueName: league.name,
		onGameChange: (game) => {
			currentGame = game
			gamePicker.value = game
			openLeagueStats(league)
		},
		onBack: () => {
			showView("scores")
			doScoreRefresh()
		},
	})
}

// --- Actions ---

async function handleSignIn(): Promise<void> {
	const btn = document.getElementById("btn-sign-in") as HTMLButtonElement
	btn.disabled = true
	btn.textContent = "Signing in..."

	const result = await sendMessage({ type: "sign-in" })

	if (result.ok && result.user) {
		currentUser = result.user
		await checkNicknameThenLoadLeagues()
	} else {
		btn.disabled = false
		btn.textContent = "Sign in with Google"
		await showBufferedSolvesNotice()
	}
}

async function handleSignOut(): Promise<void> {
	await sendMessage({ type: "sign-out" })
	currentUser = null
	leagues = []
	showView("signIn")
}

async function handleCreateLeague(
	nameInput: HTMLInputElement,
	errorEl: HTMLElement,
): Promise<void> {
	const name = nameInput.value.trim()
	if (!name) {
		showError(errorEl, "Enter a league name")
		return
	}

	const result = await sendMessage({ type: "create-league", name })

	if (result.ok) {
		nameInput.value = ""
		hideError(errorEl)
		// Auto-set stored default nickname on the new league
		if (result.league) {
			await autoSetNickname(result.league.id)
		}
		await loadLeagues()
	} else {
		showError(errorEl, result.error)
	}
}

async function handleJoinLeague(
	codeInput: HTMLInputElement,
	errorEl: HTMLElement,
): Promise<void> {
	const code = codeInput.value.trim()
	if (!code) {
		showError(errorEl, "Enter an invite code")
		return
	}

	const result = await sendMessage({ type: "join-league", inviteCode: code })

	if (result.ok) {
		codeInput.value = ""
		hideError(errorEl)
		// Auto-set stored default nickname on the joined league
		if (result.league) {
			await autoSetNickname(result.league.id)
		}
		await loadLeagues()
	} else {
		showError(errorEl, result.error)
	}
}

async function deleteLeague(leagueId: string): Promise<void> {
	if (!confirm("Delete this league? This cannot be undone.")) return

	const result = await sendMessage({ type: "delete-league", leagueId })
	if (result.ok) {
		await loadLeagues()
	}
}

async function leaveLeague(leagueId: string): Promise<void> {
	if (!confirm("Leave this league?")) return

	const result = await sendMessage({ type: "leave-league", leagueId })
	if (result.ok) {
		await loadLeagues()
	}
}

// --- Utilities ---

function escapeHtml(str: string): string {
	const div = document.createElement("div")
	div.textContent = str
	return div.innerHTML
}

function showError(el: HTMLElement, msg: string): void {
	el.textContent = msg
	el.classList.remove("hidden")
}

function hideError(el: HTMLElement): void {
	el.classList.add("hidden")
}

// --- Event listeners ---

document.getElementById("btn-sign-in")!.addEventListener("click", handleSignIn)
document.getElementById("btn-sign-out")!.addEventListener("click", handleSignOut)

// Nickname prompt
document.getElementById("btn-save-nickname")!.addEventListener("click", () => {
	const input = document.getElementById("input-nickname") as HTMLInputElement
	handleSaveNickname(input.value)
})
document.getElementById("btn-skip-nickname")!.addEventListener("click", () => {
	handleSaveNickname("")
})
document.getElementById("input-nickname")!.addEventListener("keydown", (e) => {
	if (e.key === "Enter") {
		const input = document.getElementById("input-nickname") as HTMLInputElement
		handleSaveNickname(input.value)
	}
})

// No-league view
document.getElementById("btn-create-league")!.addEventListener("click", () => {
	handleCreateLeague(
		document.getElementById("input-league-name") as HTMLInputElement,
		document.getElementById("create-error")!,
	)
})
document.getElementById("btn-join-league")!.addEventListener("click", () => {
	handleJoinLeague(
		document.getElementById("input-invite-code") as HTMLInputElement,
		document.getElementById("join-error")!,
	)
})

// Scores view - additional create/join
document
	.getElementById("btn-create-league-2")!
	.addEventListener("click", () => {
		handleCreateLeague(
			document.getElementById("input-league-name-2") as HTMLInputElement,
			document.getElementById("scores-error")!,
		)
	})
document.getElementById("btn-join-league-2")!.addEventListener("click", () => {
	handleJoinLeague(
		document.getElementById("input-invite-code-2") as HTMLInputElement,
		document.getElementById("scores-error")!,
	)
})

// --- Solve-detected listener (10-A4) ---
// When a new solve lands in SolveStore (written by the background worker after
// detection + DB write), refresh the popup once: personal score card + league
// leaderboards. The background also clears the league cache, so league fetches
// hit DB and pick up the new solve.
chrome.storage.onChanged.addListener((changes, area) => {
	if (area !== "local" || !currentUser) return
	if (STORAGE_KEYS.SOLVE_STORE in changes) {
		loadPersonalScore()
		refreshAllLeagueScores(false)
	}
})

// --- Start ---

init()
