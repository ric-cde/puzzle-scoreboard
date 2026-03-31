# Verification Instructions

Instructions used to verify the extraction strategy (Phase 1 of the project plan). Results are in `verification-findings.md`.

## Step 1: Verify localStorage key discovery and structure

Before solving, run this in the console to confirm we can find and read the localStorage key:

```js
// Find all matching keys
const keys = Object.keys(localStorage).filter((k) =>
	k.startsWith("games-state-crossword_mini/"),
)
console.log("Found keys:", keys)

// Read and parse each one
keys.forEach((k) => {
	const parsed = JSON.parse(localStorage.getItem(k))
	const state = parsed.states?.[0]
	console.log("Key:", k)
	console.log("  puzzleId:", state?.puzzleId)
	console.log("  printDate:", state?.printDate)
	console.log("  completionFraction:", state?.data?.completionFraction)
	console.log("  playTimeSeconds:", state?.data?.playTimeSeconds)
	console.log("  checked:", state?.data?.checked)
	console.log("  revealed:", state?.data?.revealed)
	console.log("  Full state:", state)
})
```

Record: how many keys exist, what the structure looks like, what `completionFraction` is before solving (should be 0 or between 0 and 1).

## Step 2: Verify MutationObserver detects the congrats modal (and not false positives)

Set up the observer before solving the puzzle:

```js
const observer = new MutationObserver((mutations) => {
	for (const m of mutations) {
		for (const node of m.addedNodes) {
			if (node.nodeType !== 1) continue
			const el = node

			// Check if this node or any descendant has modal-system-container
			const modal = el.classList?.contains("modal-system-container")
				? el
				: el.querySelector?.(".modal-system-container")

			if (!modal) continue

			const text = modal.textContent || ""
			const isCongrats = text.includes("Congratulations")
			const isPause = text.includes("paused")

			console.log("--- MODAL DETECTED ---")
			console.log("  Classes:", modal.className)
			console.log("  Is congrats:", isCongrats)
			console.log("  Is pause:", isPause)
			console.log("  Text (first 200 chars):", text.slice(0, 200))

			if (isCongrats) {
				console.log(">>> CONGRATS MODAL CONFIRMED <<<")
				// Try to extract time from text as fallback
				const timeMatch = text.match(/in (\d+):(\d{2})/)
				const secMatch = text.match(/in (\d+) second/)
				if (timeMatch) {
					const mins = parseInt(timeMatch[1])
					const secs = parseInt(timeMatch[2])
					console.log(
						"  Fallback time (from text):",
						mins * 60 + secs,
						"seconds",
						`(${mins}:${timeMatch[2]})`,
					)
				} else if (secMatch) {
					console.log(
						"  Fallback time (from text):",
						parseInt(secMatch[1]),
						"seconds",
					)
				} else {
					console.log(
						"  WARNING: Could not parse time from modal text",
					)
				}
			}
		}
	}
})
observer.observe(document.body, { childList: true, subtree: true })
console.log(
	"Observer is running. Now solve the puzzle (or pause/unpause to test false positive filtering).",
)
```

Now do these things in order and record the console output for each:

1. **Pause the game** -- should log "Is pause: true", "Is congrats: false"
2. **Resume and solve the puzzle** -- should log "CONGRATS MODAL CONFIRMED" with the parsed time

## Step 3: Verify localStorage updates on completion

Immediately after the congrats modal appears (step 2), run the localStorage read script from step 1 again in the console.

Verify:

- `completionFraction` is now `1`
- `playTimeSeconds` matches the time shown in the congrats modal
- `checked` / `revealed` arrays reflect any aids you used

This confirms localStorage is updated by the time the modal appears (i.e. no race condition).

## Step 4: Verify the combined flow (simulates what the content script will do)

This combines detection + extraction into a single script. Run this on a fresh unsolved puzzle:

```js
const extractSolveData = () => {
	const keys = Object.keys(localStorage).filter((k) =>
		k.startsWith("games-state-crossword_mini/"),
	)
	for (const k of keys) {
		try {
			const parsed = JSON.parse(localStorage.getItem(k))
			const state = parsed.states?.[0]
			if (state?.data?.completionFraction === 1) {
				return {
					source: "localStorage",
					key: k,
					puzzleId: state.puzzleId,
					printDate: state.printDate,
					playTimeSeconds: state.data.playTimeSeconds,
					usedAids:
						state.data.checked?.length > 0 ||
						state.data.revealed?.length > 0,
					firstSolveUsedAid: state.data.firstSolveUsedAid,
					isTimerReset: state.data.isTimerReset,
				}
			}
		} catch (e) {
			console.warn("Failed to parse localStorage key:", k, e)
		}
	}
	return null
}

const extractFromModalText = (text) => {
	const timeMatch = text.match(/in (\d+):(\d{2})/)
	if (timeMatch) return parseInt(timeMatch[1]) * 60 + parseInt(timeMatch[2])
	const secMatch = text.match(/in (\d+) second/)
	if (secMatch) return parseInt(secMatch[1])
	return null
}

// Check if already solved on page load
const existingData = extractSolveData()
if (existingData) {
	console.log("ALREADY SOLVED (detected on page load):", existingData)
} else {
	console.log("Puzzle not yet solved. Watching for completion...")
}

// Watch for congrats modal
const observer = new MutationObserver((mutations) => {
	for (const m of mutations) {
		for (const node of m.addedNodes) {
			if (node.nodeType !== 1) continue
			const el = node
			const modal = el.classList?.contains("modal-system-container")
				? el
				: el.querySelector?.(".modal-system-container")
			if (!modal) continue
			const text = modal.textContent || ""
			if (!text.includes("Congratulations")) continue

			console.log(">>> PUZZLE COMPLETED <<<")

			// Primary: localStorage
			const data = extractSolveData()
			if (data) {
				console.log("PRIMARY (localStorage):", data)
			} else {
				console.warn("localStorage read failed, using fallback")
			}

			// Fallback: modal text
			const fallbackTime = extractFromModalText(text)
			console.log("FALLBACK (modal text):", fallbackTime, "seconds")

			// Compare
			if (data && fallbackTime) {
				const match = data.playTimeSeconds === fallbackTime
				console.log(
					"Times match:",
					match,
					`(localStorage: ${data.playTimeSeconds}s, modal: ${fallbackTime}s)`,
				)
			}

			observer.disconnect()
		}
	}
})
observer.observe(document.body, { childList: true, subtree: true })
```

Record: whether both sources return a time, and whether they match.

## Step 5: Verify the timer element class name

We need to confirm the actual class name used for the timer in the DOM. While the puzzle timer is visible, run:

```js
// Check both possible class names
const timerHyphen = document.querySelector(".timer-count")
const timerUnderscore = document.querySelector(".timer_count")
console.log("timer-count (hyphen):", timerHyphen?.textContent)
console.log("timer_count (underscore):", timerUnderscore?.textContent)

// Also search broadly
const allTimerLike = document.querySelectorAll("[class*='timer']")
allTimerLike.forEach((el) => {
	console.log(
		"Timer element:",
		el.tagName,
		el.className,
		"text:",
		el.textContent?.trim(),
	)
})
```

Record: which class name is actually used.
