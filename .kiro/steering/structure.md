# AuraHealth — Project Structure

## Top-Level Layout

```
/
├── app/                        # Next.js App Router pages and API routes
│   ├── auth/
│   │   └── signin/page.tsx
│   ├── zenbot/page.tsx
│   ├── pulsemap/page.tsx
│   ├── mediscan/page.tsx
│   └── api/
│       ├── zenbot/             # ZenBot route handlers
│       ├── pulsemap/           # PulseMap route handlers
│       └── mediscan/           # MediScan route handlers
├── components/
│   ├── auth/                   # AuthProvider, sign-in form
│   ├── zenbot/                 # ChatWindow, MessageInput, MoodChart, SessionList, EscalationBanner, OperatorEscalationPanel
│   ├── pulsemap/               # MapCanvas, AmbulanceLayer, DonorLayer, LayerToggle, DonorSearchPanel, RouteOverlay, EmergencyEventPanel
│   ├── mediscan/               # ReportUploader, ReportList, ExtractViewer, PatientTimeline, InsightCard, InsightFeed
│   └── shared/                 # NotificationBell and other cross-module components
├── hooks/
│   └── useAuth.ts              # Exposes current user, role, sign-out
├── lib/
│   └── supabase/               # Supabase client helpers (server-side and client-side)
├── middleware.ts               # Session guard — runs on every request
├── tests/
│   ├── unit/
│   │   ├── zenbot/
│   │   ├── pulsemap/
│   │   ├── mediscan/
│   │   └── auth/
│   └── integration/
│       ├── realtime/
│       └── storage/
└── .kiro/
    ├── specs/aura-health/      # Requirements, design, tasks
    └── steering/               # These steering files
```

## Conventions

- **Module scoping**: Each module (zenbot, pulsemap, mediscan) has its own subfolder under `components/`, `app/`, and `tests/unit/`. Do not mix module concerns.
- **API routes**: All backend logic lives in `app/api/{module}/`. Route handlers use the Supabase service-role client for privileged ops and the user-scoped client for RLS-enforced queries.
- **Shared components**: Only truly cross-module UI (e.g. `NotificationBell`) goes in `components/shared/`.
- **Hooks**: Custom React hooks live in `hooks/`. Keep them thin — data fetching belongs in route handlers or server components.
- **No client-side secrets**: API keys (OpenAI, Mapbox server-side ops) must never be exposed to the browser.

## Routing

| Path | Module |
|---|---|
| `/auth/signin` | Authentication |
| `/zenbot` | ZenBot |
| `/pulsemap` | PulseMap |
| `/mediscan` | MediScan |
| `/api/zenbot/*` | ZenBot API |
| `/api/pulsemap/*` | PulseMap API |
| `/api/mediscan/*` | MediScan API |

## Database Namespacing

Tables are prefixed by module concern and live in the `public` schema:

- Shared: `user_roles`, `audit_log`
- ZenBot: `sessions`, `messages`, `escalations`, `mood_entries`, `risk_keywords`
- PulseMap: `ambulances`, `donor_records`, `emergency_events`
- MediScan: `patient_profiles`, `medical_reports`, `structured_extracts`, `patient_history_entries`, `insights`
