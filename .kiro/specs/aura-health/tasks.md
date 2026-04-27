# Implementation Plan: AuraHealth

## Overview

Incremental implementation of the AuraHealth platform across three modules — ZenBot, PulseMap, and MediScan — on a shared Next.js 14 + Supabase + OpenAI GPT-4o stack. Tasks are sequenced so each step builds on the previous, ending with full integration. Property-based tests use `fast-check` (min 100 iterations). Optional test sub-tasks are marked with `*`.

---

## Tasks

- [ ] 1. Set up Next.js project structure with Tailwind and Shadcn UI
  - Initialise Next.js 14 App Router project with TypeScript
  - Install and configure Tailwind CSS
  - Install and configure Shadcn UI component library
  - Create top-level directory scaffold: `app/`, `components/{auth,zenbot,pulsemap,mediscan,shared}/`, `hooks/`, `lib/supabase/`, `tests/unit/{zenbot,pulsemap,mediscan,auth}/`, `tests/integration/{realtime,storage}/`
  - Add `next.config.ts`, `tailwind.config.ts`, `tsconfig.json`, `.env.local.example`
  - Install project dependencies: `@supabase/supabase-js`, `@supabase/ssr`, `openai`, `mapbox-gl`, `recharts`, `fast-check`, `vitest`, `@testing-library/react`
  - Configure Vitest (`vitest.config.ts`) with jsdom environment and path aliases
  - _Requirements: cross-cutting_


- [ ] 2. Supabase project configuration and database schema
  - Create `lib/supabase/server.ts` (service-role client) and `lib/supabase/client.ts` (user-scoped browser client) using `@supabase/ssr`
  - Write SQL migration for shared tables: `user_roles`, `audit_log`
  - Write SQL migration for ZenBot tables: `sessions`, `messages`, `escalations`, `mood_entries`, `risk_keywords`
  - Write SQL migration for PulseMap tables: `ambulances`, `donor_records`, `emergency_events`
  - Write SQL migration for MediScan tables: `patient_profiles`, `medical_reports` (with unique index on `user_id, file_hash`), `structured_extracts`, `patient_history_entries`, `insights`
  - Create `medical-reports` private Storage bucket
  - Seed `risk_keywords` table with initial keywords covering `self_harm`, `suicidal_ideation`, `immediate_danger` categories
  - _Requirements: 1.4, 2.1, 3.1, 4.1, 5.1, 6.1, 8.1, 9.1, 11.1_

- [ ] 3. Row-Level Security policies and audit log trigger
  - Write RLS policies for `sessions`, `messages`, `mood_entries`: users read/write own rows only
  - Write RLS policies for `escalations`: users read own rows; operators read all open escalations
  - Write RLS policies for `patient_profiles`, `medical_reports`, `structured_extracts`, `patient_history_entries`, `insights`: users read/write own rows only
  - Write RLS policies for `donor_records`, `ambulances`: operators read/write; users read-only
  - Write RLS policy for `medical-reports` Storage bucket: `storage.foldername(name)[1] = auth.uid()::text`
  - Write `audit_log` trigger function that fires on INSERT/UPDATE/DELETE for all health record tables and inserts a row into `audit_log`
  - Enable RLS on all tables
  - _Requirements: 1.4, 11.3, 11.5_

  - [ ]* 3.1 Write property test for RLS data isolation
    - **Property 1: RLS Data Isolation**
    - Simulate two user sessions; assert zero cross-user rows returned for all protected tables
    - Tag: `// Feature: aura-health, Property 1: RLS Data Isolation`
    - **Validates: Requirements 1.4, 11.3**

  - [ ]* 3.2 Write property test for role invariant
    - **Property 2: Each User Has Exactly One Role**
    - Generate arbitrary user IDs; assert `user_roles` returns exactly one row per user with a valid role value
    - Tag: `// Feature: aura-health, Property 2: Each User Has Exactly One Role`
    - **Validates: Requirements 1.5**


- [ ] 4. Authentication module
  - Implement `middleware.ts`: validate Supabase session cookie on every request; redirect unauthenticated requests to `/auth/signin`; attach role from `user_roles` to request context
  - Implement `components/auth/AuthProvider.tsx`: wrap app with Supabase session context using `@supabase/ssr`
  - Implement `app/auth/signin/page.tsx`: email/password sign-in form and OAuth provider buttons
  - Implement `hooks/useAuth.ts`: expose `user`, `role`, and `signOut`
  - Implement role-check helper in `lib/supabase/server.ts`: return HTTP 403 when required role not met
  - Implement HTTP 401 guard in all Route Handlers for unauthenticated API calls; log attempt to `audit_log`
  - Wire `AuthProvider` into `app/layout.tsx`
  - _Requirements: 1.1, 1.2, 1.3, 1.5, 1.6, 1.7, 11.6_

  - [ ]* 4.1 Write unit tests for auth redirect and role enforcement
    - Test unauthenticated request → redirect to `/auth/signin`
    - Test expired token → redirect to `/auth/signin`
    - Test `user` role accessing operator route → HTTP 403
    - Test unauthenticated API call → HTTP 401 + audit log entry
    - _Requirements: 1.2, 1.6, 1.7, 11.6_

- [ ] 5. Checkpoint — auth and database foundation
  - Ensure all tests pass, ask the user if questions arise.


- [ ] 6. ZenBot — session management and messaging
  - [ ] 6.1 Implement ZenBot API route handlers for sessions
    - `POST /api/zenbot/sessions` — create new session for authenticated user
    - `GET /api/zenbot/sessions` — list user's sessions ordered by `started_at` descending
    - `POST /api/zenbot/sessions/[id]/messages` — send user message, call OpenAI GPT-4o for response, append both to `messages` table, return AI response
    - Handle AI unavailability: return fallback message "ZenBot is temporarily unavailable. Please try again shortly." and log failure
    - Retain full session message history as context for GPT-4o calls
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7_

  - [ ]* 6.2 Write property test for message persistence round-trip
    - **Property 3: Message Persistence Round-Trip**
    - Generate arbitrary message content; assert retrieved history includes the message with correct content, role, session_id, and chronological position
    - Tag: `// Feature: aura-health, Property 3: Message Persistence Round-Trip`
    - **Validates: Requirements 2.1, 2.3**

  - [ ]* 6.3 Write property test for session creation preserves prior sessions
    - **Property 4: Session Creation Preserves Prior Sessions**
    - Generate N sessions; create one more; assert total is N+1 and all prior sessions unchanged
    - Tag: `// Feature: aura-health, Property 4: Session Creation Preserves Prior Sessions`
    - **Validates: Requirements 2.5**

  - [ ]* 6.4 Write property test for session history ordering
    - **Property 5: Session History Ordering**
    - Generate sessions with arbitrary timestamps; assert list is ordered by `started_at` descending
    - Tag: `// Feature: aura-health, Property 5: Session History Ordering`
    - **Validates: Requirements 2.6**

  - [ ] 6.5 Implement ZenBot UI components
    - `components/zenbot/ChatWindow.tsx` — render message history, stream AI responses
    - `components/zenbot/MessageInput.tsx` — text input with send button
    - `components/zenbot/SessionList.tsx` — sidebar list of past sessions
    - `app/zenbot/page.tsx` — compose ChatWindow, MessageInput, SessionList
    - Subscribe to Supabase Realtime `sessions:[session_id]` channel for live message updates
    - _Requirements: 2.1, 2.3, 2.5, 2.6_


- [ ] 7. ZenBot — risk keyword detection and escalation
  - [ ] 7.1 Implement risk keyword detection logic
    - Create `lib/zenbot/riskDetection.ts`: scan user message against `risk_keywords` table; return matched keywords list
    - Integrate into `POST /api/zenbot/sessions/[id]/messages`: if keywords matched, classify as crisis event synchronously before AI call
    - On crisis: create `escalations` record (session_id, user_id, timestamp, matched_keywords), include emergency contact info in response
    - Broadcast escalation to operators via Supabase Realtime `escalations` channel within 3 seconds
    - If no operator available, display emergency services contact info (crisis hotline numbers)
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.9_

  - [ ]* 7.2 Write property test for crisis detection completeness
    - **Property 6: Crisis Detection Completeness**
    - Generate messages containing random risk keywords; assert escalation record created with correct fields and emergency info in response; no silent discards
    - Tag: `// Feature: aura-health, Property 6: Crisis Detection Completeness`
    - **Validates: Requirements 3.2, 3.3, 3.4, 3.9**

  - [ ] 7.3 Implement escalation session lock and operator resolution
    - Modify session close logic: reject close when an open escalation exists for the session
    - `GET /api/zenbot/escalations` — operator: list open escalations
    - `PATCH /api/zenbot/escalations/[id]/resolve` — operator: mark escalation resolved, set `resolved_at`
    - _Requirements: 3.6, 3.8_

  - [ ]* 7.4 Write property test for open escalation prevents session close
    - **Property 7: Open Escalation Prevents Session Close**
    - Generate sessions with open escalations; assert close attempt is rejected; assert close succeeds after resolution
    - Tag: `// Feature: aura-health, Property 7: Open Escalation Prevents Session Close`
    - **Validates: Requirements 3.8**

  - [ ] 7.5 Implement escalation UI components
    - `components/zenbot/EscalationBanner.tsx` — crisis alert UI shown to user with emergency contacts
    - `components/zenbot/OperatorEscalationPanel.tsx` — operator view of open escalations with resolve action
    - Wire Realtime subscription for escalation events in operator panel
    - _Requirements: 3.3, 3.5, 3.6, 3.7_


- [ ] 8. ZenBot — mood tracking
  - [ ] 8.1 Implement mood entry API and inference logic
    - `POST /api/zenbot/sessions/[id]/mood` — log explicit mood entry (score 1–10)
    - On session end: infer mood score from conversation sentiment via GPT-4o; create `mood_entries` record with `source = 'inferred'`
    - `GET /api/zenbot/mood/history` — return mood entries ordered by `created_at` ascending, with optional date range filter
    - Implement weekly/monthly aggregate computation: average, min, max per period
    - Implement 7-day rolling average check: if average < 4, flag for wellness check prompt on next session start
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5_

  - [ ]* 8.2 Write property test for mood entry created on session end
    - **Property 8: Mood Entry Created on Session End**
    - Generate sessions that transition to ended state; assert a mood_entry exists with valid score (1–10), correct session_id and user_id
    - Tag: `// Feature: aura-health, Property 8: Mood Entry Created on Session End`
    - **Validates: Requirements 4.1**

  - [ ]* 8.3 Write property test for mood history ordering
    - **Property 9: Mood History Ordering**
    - Generate mood entries with arbitrary timestamps; assert list is ordered by `created_at` ascending
    - Tag: `// Feature: aura-health, Property 9: Mood History Ordering`
    - **Validates: Requirements 4.3**

  - [ ]* 8.4 Write property test for mood aggregate correctness
    - **Property 10: Mood Aggregate Correctness**
    - Generate arrays of scores (1–10); assert `min ≤ avg ≤ max`, min equals smallest, max equals largest, avg equals arithmetic mean
    - Tag: `// Feature: aura-health, Property 10: Mood Aggregate Correctness`
    - **Validates: Requirements 4.4**

  - [ ] 8.5 Implement mood CSV export
    - `GET /api/zenbot/mood/export` — export mood entries as CSV with columns: user_id, session_id, score, source, created_at
    - _Requirements: 4.6_

  - [ ]* 8.6 Write property test for mood CSV export round-trip
    - **Property 11: Mood CSV Export Round-Trip**
    - Generate mood entries; export to CSV; parse CSV back; assert all fields match original entries
    - Tag: `// Feature: aura-health, Property 11: Mood CSV Export Round-Trip`
    - **Validates: Requirements 4.6**

  - [ ] 8.7 Implement mood tracking UI
    - `components/zenbot/MoodChart.tsx` — Recharts line chart of mood history with weekly/monthly toggle
    - Integrate wellness check prompt display at session start when 7-day average < 4
    - _Requirements: 4.3, 4.4, 4.5_

- [ ] 9. Checkpoint — ZenBot module complete
  - Ensure all tests pass, ask the user if questions arise.


- [ ] 10. PulseMap — ambulance tracking
  - [ ] 10.1 Implement ambulance API route handlers
    - `GET /api/pulsemap/ambulances` — list all ambulances with current position, status, crew
    - `PATCH /api/pulsemap/ambulances/[id]` — operator: update ambulance status; persist to Supabase; broadcast via Realtime within 2 seconds
    - Implement 30-second ping timeout detection: background check marks ambulances as `offline` if `last_ping_at` exceeds 30 seconds; broadcast visual alert
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.6_

  - [ ]* 10.2 Write property test for ambulance status invariant
    - **Property 12: Ambulance Status Invariant**
    - Generate arbitrary ambulance records; assert `status` is always one of `{available, dispatched, offline}`
    - Tag: `// Feature: aura-health, Property 12: Ambulance Status Invariant`
    - **Validates: Requirements 5.3**

  - [ ]* 10.3 Write property test for ambulance detail completeness
    - **Property 13: Ambulance Detail Completeness**
    - Generate ambulance records; assert detail response includes id, status, latitude, longitude, and crew
    - Tag: `// Feature: aura-health, Property 13: Ambulance Detail Completeness`
    - **Validates: Requirements 5.5**

  - [ ] 10.4 Implement PulseMap map canvas and ambulance layer
    - `components/pulsemap/MapCanvas.tsx` — Mapbox GL JS full-screen map container with zoom levels 10–18
    - `components/pulsemap/AmbulanceLayer.tsx` — render ambulance markers with status-colored icons; subscribe to Supabase Realtime `ambulances` channel for live position/status updates
    - `components/pulsemap/AmbulanceDetail.tsx` — side panel showing ambulance ID, status, position, crew on marker click
    - _Requirements: 5.1, 5.2, 5.3, 5.5_

  - [ ]* 10.5 Write unit tests for ambulance ping timeout and offline detection
    - Test ambulance with `last_ping_at` > 30s ago is marked `offline`
    - Test ambulance with recent ping retains current status
    - _Requirements: 5.6_


- [ ] 11. PulseMap — donor matching and search
  - [ ] 11.1 Implement donor search API route handlers
    - `POST /api/pulsemap/donors/search` — accept blood_type or organ_type + location + radius; return compatible `donor_records` sorted by distance ascending; exclude `reserved` and `unavailable` donors
    - Implement auto-expand: if zero results, expand radius by 50%, retry once, include expansion notice in response
    - `PATCH /api/pulsemap/donors/[id]/reserve` — operator: mark donor as `reserved`; broadcast via Realtime within 2 seconds
    - Implement distance calculation using Haversine formula in `lib/pulsemap/distance.ts`
    - _Requirements: 6.1, 6.2, 6.3, 6.5, 6.6, 6.7_

  - [ ]* 11.2 Write property test for donor search returns only compatible results
    - **Property 14: Donor Search Returns Only Compatible Results**
    - Generate donor records and search queries; assert every returned donor has compatible blood type or requested organ, status `available`, and is within radius; results sorted by distance ascending
    - Tag: `// Feature: aura-health, Property 14: Donor Search Returns Only Compatible Results`
    - **Validates: Requirements 6.2, 6.3, 6.7**

  - [ ]* 11.3 Write property test for reserved donor excluded from search
    - **Property 15: Reserved Donor Excluded from Search**
    - Generate donor records with `reserved` status; assert they never appear in search results
    - Tag: `// Feature: aura-health, Property 15: Reserved Donor Excluded from Search`
    - **Validates: Requirements 6.7**

  - [ ] 11.4 Implement donor UI components
    - `components/pulsemap/DonorLayer.tsx` — render donor pins on map (blood/organ); subscribe to Realtime `donors` channel
    - `components/pulsemap/DonorSearchPanel.tsx` — search form (blood type, organ type, radius) + results list with distance
    - _Requirements: 6.2, 6.3, 6.4, 6.5_

  - [ ]* 11.5 Write unit tests for donor search edge cases
    - Test zero-result auto-expansion by 50%
    - Test reserved donor exclusion from concurrent searches
    - _Requirements: 6.6, 6.7_


- [ ] 12. PulseMap — live map features and emergency events
  - [ ] 12.1 Implement map interaction features
    - `components/pulsemap/LayerToggle.tsx` — toggle visibility of ambulances, blood donors, organ donors independently
    - `components/pulsemap/RouteOverlay.tsx` — Mapbox Directions API integration; display estimated travel time from selected ambulance to destination
    - Implement search bar in `MapCanvas.tsx`: accept address or coordinates, pan map to location
    - Load Emergency_Resources within viewport bounds on viewport change (within 1 second)
    - Maintain Supabase Realtime subscriptions for all visible resources; apply updates without full re-renders
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.6, 7.7_

  - [ ] 12.2 Implement emergency event creation
    - `POST /api/pulsemap/events` — operator: create emergency event with location and description
    - `components/pulsemap/EmergencyEventPanel.tsx` — create event form; on creation, center map on event location and highlight three nearest available ambulances
    - _Requirements: 7.5_

  - [ ] 12.3 Wire PulseMap page
    - `app/pulsemap/page.tsx` — compose MapCanvas, AmbulanceLayer, DonorLayer, LayerToggle, DonorSearchPanel, RouteOverlay, EmergencyEventPanel, AmbulanceDetail
    - Ensure operator role check on page load
    - _Requirements: 7.1_

- [ ] 13. Checkpoint — PulseMap module complete
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 14. MediScan — report upload and parsing
  - [ ] 14.1 Implement report upload and parsing API
    - `POST /api/mediscan/reports` — initiate upload: generate signed URL for Supabase Storage (`medical-reports` bucket, user-scoped folder); compute file hash; reject duplicates (HTTP 409) by checking `medical_reports(user_id, file_hash)` unique index
    - Accept PDF, JPEG, PNG, TIFF; reject unsupported types with HTTP 422
    - `POST /api/mediscan/reports/[id]/parse` — trigger GPT-4o parsing; set `parse_status = 'processing'`; on success produce `structured_extracts` record with report_type, report_date, patient_name, diagnoses, medications, lab_values, abnormalities; on failure set `parse_status = 'failed'` with `parse_error`; preserve original file
    - Return processing status within 3 seconds of upload completion
    - Auto-create `patient_profiles` record if not exists for user
    - `GET /api/mediscan/reports` — list user's reports ordered by `uploaded_at` descending
    - `GET /api/mediscan/reports/[id]/extract` — fetch Structured_Extract for a report
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.8, 9.1, 9.5_

  - [ ]* 14.2 Write property test for Structured_Extract required fields
    - **Property 16: Structured_Extract Contains Required Fields**
    - Generate parsed reports; assert extract has non-null report_type, report_date, and at least one of diagnoses/medications/lab_values; assert linked to user's patient_profile
    - Tag: `// Feature: aura-health, Property 16: Structured_Extract Contains Required Fields`
    - **Validates: Requirements 8.3, 8.5**

  - [ ]* 14.3 Write property test for report list ordering
    - **Property 18: Report List Ordering**
    - Generate reports with arbitrary upload dates; assert list ordered by `uploaded_at` descending
    - Tag: `// Feature: aura-health, Property 18: Report List Ordering`
    - **Validates: Requirements 8.8**

  - [ ] 14.4 Implement Pretty_Printer and round-trip logic
    - `GET /api/mediscan/reports/[id]/summary` — format Structured_Extract into human-readable summary
    - Implement `lib/mediscan/prettyPrinter.ts`: convert Structured_Extract to formatted text
    - Implement `lib/mediscan/parser.ts`: parse formatted text back to Structured_Extract (for round-trip verification)
    - _Requirements: 8.6, 8.7_

  - [ ]* 14.5 Write property test for parse-format-parse round-trip
    - **Property 17: MediScan Parse-Format-Parse Round-Trip**
    - Generate valid Structured_Extracts; format via Pretty_Printer; re-parse; assert semantic equivalence (same report_type, report_date, diagnoses, medications, lab_values, abnormalities)
    - Tag: `// Feature: aura-health, Property 17: MediScan Parse-Format-Parse Round-Trip`
    - **Validates: Requirements 8.6, 8.7**

  - [ ] 14.6 Implement MediScan upload UI components
    - `components/mediscan/ReportUploader.tsx` — drag-and-drop file upload with progress indicator; subscribe to Realtime `reports:[user_id]` for parsing status updates
    - `components/mediscan/ReportList.tsx` — paginated list of uploaded reports with status badges
    - `components/mediscan/ExtractViewer.tsx` — render Structured_Extract fields in readable layout
    - _Requirements: 8.1, 8.2, 8.8_

  - [ ]* 14.7 Write unit tests for MediScan upload edge cases
    - Test duplicate file hash detection returns HTTP 409
    - Test unsupported file type returns HTTP 422
    - Test parse failure preserves original file and sets error message
    - _Requirements: 8.4, 9.5_


- [ ] 15. MediScan — patient history and profile
  - [ ] 15.1 Implement patient history merge and profile API
    - Implement `lib/mediscan/historyMerge.ts`: merge new Structured_Extract into `patient_history_entries`; add new entries; update `last_confirmed` for existing matches; never remove or alter `first_observed` of prior entries
    - Trigger history merge automatically when a new Structured_Extract is created
    - `GET /api/mediscan/profile` — return full Patient_Profile with all diagnoses, medications, lab values, and linked report IDs
    - _Requirements: 9.2, 9.3, 9.4_

  - [ ]* 15.2 Write property test for patient profile exists for every user
    - **Property 19: Patient Profile Exists for Every User**
    - Generate users with uploaded reports; assert a patient_profile record exists for each
    - Tag: `// Feature: aura-health, Property 19: Patient Profile Exists for Every User`
    - **Validates: Requirements 9.1**

  - [ ]* 15.3 Write property test for history merge preserves prior entries
    - **Property 20: History Merge Preserves Prior Entries**
    - Generate existing history entries and a new extract; merge; assert result is superset of original; no prior entry removed; `first_observed` unchanged; `last_confirmed` updated for matches
    - Tag: `// Feature: aura-health, Property 20: History Merge Preserves Prior Entries`
    - **Validates: Requirements 9.2, 9.3**

  - [ ]* 15.4 Write property test for full patient profile retrieval
    - **Property 21: Full Patient Profile Retrieval**
    - Generate profiles with known entries; assert GET profile returns all diagnoses, medications, lab values, and report IDs without omission
    - Tag: `// Feature: aura-health, Property 21: Full Patient Profile Retrieval`
    - **Validates: Requirements 9.4**

  - [ ] 15.5 Implement FHIR export
    - `GET /api/mediscan/profile/export` — export Patient_Profile as FHIR R4 Bundle JSON containing Patient resource and Observation/Condition resources
    - Implement `lib/mediscan/fhirExport.ts`: transform patient_history_entries into FHIR resources
    - _Requirements: 9.6_

  - [ ]* 15.6 Write property test for FHIR export validity
    - **Property 22: FHIR Export Validity**
    - Generate patient profiles; export as FHIR bundle; assert valid JSON with Patient resource and at least one Observation or Condition resource
    - Tag: `// Feature: aura-health, Property 22: FHIR Export Validity`
    - **Validates: Requirements 9.6**

  - [ ] 15.7 Implement patient history UI
    - `components/mediscan/PatientTimeline.tsx` — longitudinal history view showing diagnoses, medications, lab values with first_observed/last_confirmed dates
    - _Requirements: 9.2, 9.3, 9.4_


- [ ] 16. MediScan — health insights
  - [ ] 16.1 Implement insight generation API
    - Implement `lib/mediscan/insightGenerator.ts`: on new Structured_Extract, generate insights within 60 seconds
    - Lab trend insight: detect lab values outside normal range across 2+ consecutive reports; generate `warning` or `critical` insight
    - Diagnosis-medication interaction insight: detect new diagnosis associated with existing medication; generate insight referencing both
    - Rank insights by priority: `critical` > `warning` > `informational`
    - Present insights in plain language (no unexplained clinical abbreviations)
    - `GET /api/mediscan/insights` — list insights for user, sorted by priority
    - Handle AI unavailability: queue generation task; retry within 5 minutes; no data loss
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7_

  - [ ]* 16.2 Write property test for lab trend insight generation
    - **Property 23: Lab Trend Insight Generation**
    - Generate profiles with lab values outside normal range in 2+ consecutive extracts; assert at least one insight generated with priority `warning` or `critical`
    - Tag: `// Feature: aura-health, Property 23: Lab Trend Insight Generation`
    - **Validates: Requirements 10.2**

  - [ ]* 16.3 Write property test for diagnosis-medication interaction insight
    - **Property 24: Diagnosis-Medication Interaction Insight**
    - Generate profiles where new diagnosis is associated with existing medication; assert at least one insight references both
    - Tag: `// Feature: aura-health, Property 24: Diagnosis-Medication Interaction Insight`
    - **Validates: Requirements 10.3**

  - [ ]* 16.4 Write property test for insight priority ordering
    - **Property 25: Insight Priority Ordering**
    - Generate insights with mixed priorities; assert list sorted: critical before warning before informational
    - Tag: `// Feature: aura-health, Property 25: Insight Priority Ordering`
    - **Validates: Requirements 10.4**

  - [ ] 16.5 Implement critical insight notification
    - Subscribe to Supabase Realtime `insights:[user_id]` channel
    - On `critical` insight creation, trigger in-app notification within 30 seconds
    - `components/shared/NotificationBell.tsx` — display notification badge and dropdown for critical insights
    - _Requirements: 10.5_

  - [ ] 16.6 Implement insight UI components
    - `components/mediscan/InsightCard.tsx` — display single insight with priority badge (critical/warning/informational)
    - `components/mediscan/InsightFeed.tsx` — ranked list of all insights
    - Wire into `app/mediscan/page.tsx`
    - _Requirements: 10.4, 10.6_

- [ ] 17. Checkpoint — MediScan module complete
  - Ensure all tests pass, ask the user if questions arise.


- [ ] 18. Cross-cutting — audit log, account deletion, and data export
  - [ ] 18.1 Verify audit log trigger coverage
    - Confirm audit_log trigger fires on INSERT/UPDATE/DELETE for: `sessions`, `messages`, `escalations`, `mood_entries`, `patient_profiles`, `medical_reports`, `structured_extracts`, `patient_history_entries`, `insights`, `ambulances`, `donor_records`
    - Ensure each log entry contains user_id, table_name, operation, record_id, changed_at, old_data, new_data
    - Ensure log entries are retained for minimum 12 months (set no auto-delete policy)
    - _Requirements: 11.5_

  - [ ] 18.2 Implement account deletion cascade
    - Create API route or Supabase function: on user account deletion request, permanently delete or anonymize all associated Sessions, Mood_Entries, Structured_Extracts, Patient_Profile, messages, escalations, insights, medical_reports, patient_history_entries within 30 days
    - Leverage `ON DELETE CASCADE` foreign keys where defined; handle remaining tables explicitly
    - _Requirements: 11.4_

  - [ ]* 18.3 Write unit tests for account deletion cascade
    - Test that deleting a user removes all associated records across all tables
    - Test that audit log entries are created for the deletions
    - _Requirements: 11.4, 11.5_

- [ ] 19. Wire MediScan page and final UI integration
  - Compose `app/mediscan/page.tsx` with ReportUploader, ReportList, ExtractViewer, PatientTimeline, InsightFeed
  - Ensure all Realtime subscriptions are active: `reports:[user_id]`, `insights:[user_id]`
  - Add navigation between modules in root layout (ZenBot, PulseMap, MediScan links)
  - _Requirements: 8.1, 9.4, 10.4_

- [ ] 20. Integration tests
  - [ ]* 20.1 Write integration test for escalation Realtime broadcast
    - Simulate crisis event; assert operator client receives escalation via Supabase Realtime
    - _Requirements: 3.5_

  - [ ]* 20.2 Write integration test for ambulance position Realtime updates
    - Update ambulance position; assert connected map client receives update via Realtime
    - _Requirements: 5.2_

  - [ ]* 20.3 Write integration test for critical insight notification
    - Create critical insight; assert in-app notification triggered via Realtime within 30 seconds
    - _Requirements: 10.5_

  - [ ]* 20.4 Write integration test for Supabase Storage file upload
    - Upload file to `medical-reports` bucket; retrieve via signed URL; assert file content matches
    - _Requirements: 8.1_

  - [ ]* 20.5 Write integration test for Mapbox routing overlay
    - Request route between two coordinates; assert response includes travel time estimate
    - _Requirements: 5.7_

- [ ] 21. Final checkpoint — all modules integrated
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation at module boundaries
- Property tests validate the 25 universal correctness properties from the design document using `fast-check` with min 100 iterations
- Unit tests validate specific examples and edge cases
- All AI calls (GPT-4o) are server-side only via Next.js Route Handlers
- Supabase Realtime subscriptions drive live UI updates across all modules
