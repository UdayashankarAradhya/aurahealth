# AuraHealth — Tech Stack

## Frontend
- **Framework**: Next.js 14 (App Router)
- **Styling**: Tailwind CSS
- **Maps**: Mapbox GL JS
- **Charts**: Recharts
- **Property-Based Testing**: fast-check

## Backend
- **Platform**: Supabase
  - Auth (email/password + OAuth)
  - PostgreSQL with Row-Level Security (RLS)
  - Realtime (WebSocket subscriptions via postgres_changes and broadcast channels)
  - Storage (private buckets with RLS policies)

## AI
- **Model**: OpenAI GPT-4o
  - ZenBot: conversation generation
  - MediScan: document parsing and insight generation

## Key Libraries / Patterns
- Supabase JS client — used server-side (service-role client) and client-side (user-scoped client)
- Next.js Middleware (`middleware.ts`) for session validation on every request
- Next.js Route Handlers (`/api/**`) for all server-side logic; clients never call AI or DB directly
- AI calls are always made server-side only

## Common Commands

```bash
# Install dependencies
npm install

# Run development server
npm run dev

# Run tests (single pass, no watch)
npx vitest --run
# or
npm test -- --run

# Run a specific test file
npx vitest --run tests/unit/zenbot/moodAggregate.test.ts

# Type checking
npx tsc --noEmit

# Lint
npm run lint
```

## Testing

- **Unit / property tests**: `tests/unit/`
- **Integration tests**: `tests/integration/`
- Property-based tests use `fast-check` with a minimum of 100 iterations per property
- Each property test must include a tag comment: `// Feature: aura-health, Property {N}: {description}`
