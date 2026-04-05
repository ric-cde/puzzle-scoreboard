import type { MessageRequest } from "@shared/types"
import { handleMessage } from "./messages"
import { flushSolveBuffer, updateBadge } from "./buffer"

console.log("[PSL] Background service worker loaded")

chrome.runtime.onMessage.addListener(
	(message: MessageRequest, sender, sendResponse) => {
		handleMessage(message, sender).then(sendResponse)
		return true // Keep message channel open for async response
	},
)

chrome.runtime.onInstalled.addListener(() => {
	console.log("[PSL] Extension installed")
	flushSolveBuffer()
	updateBadge()
})

chrome.runtime.onStartup.addListener(() => {
	console.log("[PSL] Browser started")
	flushSolveBuffer()
	updateBadge()
})
