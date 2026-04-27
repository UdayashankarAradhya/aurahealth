# AuraHealth — Product Overview

AuraHealth is a healthcare orchestrator platform with three core modules:

- **ZenBot**: Mental health conversational AI agent. Detects crisis signals (risk keywords), tracks mood over time, escalates to human operators or emergency services when needed.
- **PulseMap**: Real-time emergency resource dashboard. Tracks ambulance GPS positions, matches blood/organ donors, visualizes live emergency assets on a map.
- **MediScan**: AI-powered medical document module. Parses PDFs and images into structured patient data, maintains longitudinal patient history, surfaces health insights.

All three modules share a single authentication layer and Supabase backend, served from one Next.js application.

## User Roles

- `user` — personal health management, ZenBot sessions, MediScan uploads
- `operator` — PulseMap dispatch, ZenBot escalation response
- `admin` — elevated platform management

## Key Constraints

- Health data must be encrypted at rest (AES-256) and in transit (TLS 1.2+)
- Row-Level Security enforced at the database layer — no cross-user data access
- Crisis detection in ZenBot is synchronous and must never be silently discarded
- AI calls are server-side only; clients never hold API keys
