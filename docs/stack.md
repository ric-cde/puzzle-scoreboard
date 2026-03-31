---
version: 0.1.0
createdAt: 2026-03-31
updatedAt: 2026-03-31
---

# Stack

## Chrome Extension (Manifest V3)

- **Content Script**: Injected into `nytimes.com/crosswords/game/mini` to observe puzzle state and detect completion time.
- **Popup**: Simple HTML/CSS/JS popup for viewing scores and status.
- **Background Service Worker**: Handles communication between content script and backend.

## Language

- TypeScript

## Backend / Storage

- Supabase (PostgreSQL, free tier)
- Supabase Authentication (Google OAuth)

## Build Tooling

- Vite for bundling and dev server
- npm for package management

## Testing

- Vitest for unit tests

## Deployment

- Chrome Web Store (or manual sideload during development)
- Supabase project (free tier)
