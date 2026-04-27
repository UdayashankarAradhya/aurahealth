# AuraHealth — Technical Design Document

## Overview

AuraHealth is a healthcare orchestrator platform composed of three specialized modules — **ZenBot**, **PulseMap**, and **MediScan** — unified under a shared authentication layer and data platform. The system is built on:

- **Frontend**: Next.js 14 (App Router) + Tailwind CSS
- **Backend**: Supabase (Auth, PostgreSQL, Realtime, Storage)
- **AI**: OpenAI GPT-4o (ZenBot conversations + MediScan parsing/insights)
- **Maps**: Mapbox GL JS (PulseMap visualization)

The three modules share a single Supabase project but operate on isolated table namespaces with strict Row-Level Security (RLS) policies. All modules are served from a single Next.js application with module-scoped routing (`/zenbot`, `/pulsemap`, `/mediscan`).

### Key Design Principles

- **Security by default**: RLS enforced at the database layer; no module can bypass it.
- **Real-time first**: Supabase Realtime channels drive live UI updates across all modules.
- **AI as a service**: AI calls are isolated in server-side Next.js Route Handlers; the client never holds API keys.
- **Fail-safe escalation**: ZenBot crisis detection is synchronous and never silently discarded.

---

## Architecture

```mermaid
graph TD
    subgraph Client ["Next.js Client (Browser)"]
        UI_ZenBot["ZenBot UI"]
        UI_PulseMap["PulseMap UI (Mapbox)"]
        UI_MediScan["MediScan UI"]
        AuthCtx["Auth Context (Supabase JS)"]
    end

    subgraph NextJS ["Next.js Server (App Router)"]
        MW["Middleware (session guard)"]
        API_ZenBot["/api/zenbot/*"]
        API_PulseMap["/api/pulsemap/*"]
        API_MediScan["/api/mediscan/*"]
    end

    subgraph Supabase ["Supabase Platform"]
        Auth["Supabase Auth"]
        DB["PostgreSQL + RLS"]
        RT["Realtime Channels"]
        Storage["Supabase Storage"]
    end

    subgraph AI ["AI Services"]
        GPT["OpenAI GPT-4o"]
    end

    UI_ZenBot --> API_ZenBot
    UI_PulseMap --> API_PulseMap
    UI_MediScan --> API_MediScan
    AuthCtx --> Auth
    MW --> Auth
    API_ZenBot --> DB
    API_ZenBot --> GPT
    API_PulseMap --> DB
    API_MediScan --> DB
    API_MediScan --> Storage
    API_MediScan --> GPT
    DB --> RT
    RT --> UI_ZenBot
    RT --> UI_PulseMap
    RT --> UI_MediScan
```

### Request Flow

1. Browser sends request → Next.js Middleware validates Supabase session cookie.
2. Unauthenticated requests are redirected to `/auth/signin`.
3. Authenticated requests reach Route Handlers, which use the Supabase service-role client for privileged operations or the user-scoped client for RLS-enforced queries.
4. AI calls are made server-side only; results are persisted to Supabase and streamed back to the client.
5. Supabase Realtime pushes database change events to subscribed clients over WebSocket.

---

## Components and Interfaces

### Authentication Module

| Component | Location | Responsibility |
|---|---|---|
| `AuthProvider` | `components/auth/AuthProvider.tsx` | Wraps app with Supabase session context |
| `SignInPage` | `app/auth/signin/page.tsx` | Email/password + OAuth sign-in form |
| `middleware.ts` | `middleware.ts` | Validates session on every request; redirects unauthenticated users |
| `useAuth` hook | `hooks/useAuth.ts` | Exposes current user, role, and sign-out |

**Role resolution**: After sign-in, the middleware reads `user_roles` table to attach the role (`user`, `operator`, `admin`) to the session. Route Handlers check `req.user.role` before executing privileged operations.

---

### ZenBot Module

| Component | Location | Responsibility |
|---|---|---|
| `ChatWindow` | `components/zenbot/ChatWindow.tsx` | Renders message history, streams AI responses |
| `MessageInput` | `components/zenbot/MessageInput.tsx` | Text input with send button |
| `MoodChart` | `components/zenbot/MoodChart.tsx` | Recharts line chart of mood history |
| `SessionList` | `components/zenbot/SessionList.tsx` | Sidebar list of past sessions |
| `EscalationBanner` | `components/zenbot/EscalationBanner.tsx` | Crisis alert UI shown to user |
| `OperatorEscalationPanel` | `components/zenbot/OperatorEscalationPanel.tsx` | Operator view of open escalations |

**API Routes**:

| Route | Method | Description |
|---|---|---|
| `/api/zenbot/sessions` | GET | List user's sessions |
| `/api/zenbot/sessions` | POST | Create new session |
| `/api/zenbot/sessions/[id]/messages` | POST | Send message, get AI response |
| `/api/zenbot/sessions/[id]/mood` | POST | Log explicit mood entry |
| `/api/zenbot/mood/history` | GET | Fetch mood entries with optional date range |
| `/api/zenbot/mood/export` | GET | Export mood entries as CSV |
| `/api/zenbot/escalations` | GET | Operator: list open escalations |
| `/api/zenbot/escalations/[id]/resolve` | PATCH | Operator: mark escalation resolved |

**Realtime Channels**:
- `escalations` — broadcast channel; operators subscribe to receive new escalation events within 3 seconds.
- `sessions:[session_id]` — postgres_changes on `messages` table; user's chat window receives new messages in real time.

---

### PulseMap Module

| Component | Location | Responsibility |
|---|---|---|
| `MapCanvas` | `components/pulsemap/MapCanvas.tsx` | Mapbox GL JS map container |
| `AmbulanceLayer` | `components/pulsemap/AmbulanceLayer.tsx` | Renders ambulance markers with status colors |
| `DonorLayer` | `components/pulsemap/DonorLayer.tsx` | Renders donor pins (blood/organ) |
| `LayerToggle` | `components/pulsemap/LayerToggle.tsx` | Show/hide layer controls |
| `AmbulanceDetail` | `components/pulsemap/AmbulanceDetail.tsx` | Side panel for selected ambulance |
| `DonorSearchPanel` | `components/pulsemap/DonorSearchPanel.tsx` | Blood/organ search form + results list |
| `RouteOverlay` | `components/pulsemap/RouteOverlay.tsx` | Mapbox Directions API route display |
| `EmergencyEventPanel` | `components/pulsemap/EmergencyEventPanel.tsx` | Creates emergency event, highlights nearest ambulances |

**API Routes**:

| Route | Method | Description |
|---|---|---|
| `/api/pulsemap/ambulances` | GET | List all ambulances |
| `/api/pulsemap/ambulances/[id]` | PATCH | Update ambulance status |
| `/api/pulsemap/donors/search` | POST | Search donors by blood type / organ / radius |
| `/api/pulsemap/donors/[id]/reserve` | PATCH | Mark donor as reserved |
| `/api/pulsemap/events` | POST | Create emergency event |

**Realtime Channels**:
- `ambulances` — postgres_changes on `ambulances` table; all connected operator clients receive position and status updates.
- `donors` — postgres_changes on `donor_records` table; search results list and map pins update live.

---

### MediScan Module

| Component | Location | Responsibility |
|---|---|---|
| `ReportUploader` | `components/mediscan/ReportUploader.tsx` | Drag-and-drop file upload to Supabase Storage |
| `ReportList` | `components/mediscan/ReportList.tsx` | Paginated list of uploaded reports |
| `ExtractViewer` | `components/mediscan/ExtractViewer.tsx` | Renders Structured_Extract fields |
| `PatientTimeline` | `components/mediscan/PatientTimeline.tsx` | Longitudinal history view |
| `InsightCard` | `components/mediscan/InsightCard.tsx` | Displays a single Insight with priority badge |
| `InsightFeed` | `components/mediscan/InsightFeed.tsx` | Ranked list of all insights |
| `NotificationBell` | `components/shared/NotificationBell.tsx` | In-app notification for critical insights |

**API Routes**:

| Route | Method | Description |
|---|---|---|
| `/api/mediscan/reports` | GET | List user's reports |
| `/api/mediscan/reports` | POST | Initiate upload (returns signed URL) |
| `/api/mediscan/reports/[id]/parse` | POST | Trigger AI parsing of uploaded file |
| `/api/mediscan/reports/[id]/extract` | GET | Fetch Structured_Extract |
| `/api/mediscan/reports/[id]/summary` | GET | Pretty-printed human-readable summary |
| `/api/mediscan/profile` | GET | Fetch full Patient_Profile |
| `/api/mediscan/profile/export` | GET | Export FHIR-compliant JSON bundle |
| `/api/mediscan/insights` | GET | List insights for user |

**Realtime Channels**:
- `insights:[user_id]` — postgres_changes on `insights` table; triggers in-app notification for `critical` priority insights.
- `reports:[user_id]` — postgres_changes on `medical_reports` table; updates parsing status in the UI.

---

## Data Models

### Shared / Auth Tables

```sql
-- Managed by Supabase Auth
-- auth.users (id uuid, email, created_at, ...)

CREATE TABLE public.user_roles (
  user_id   uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role      text NOT NULL CHECK (role IN ('user', 'operator', 'admin')),
  created_at timestamptz DEFAULT now()
);

CREATE TABLE public.audit_log (
  id          bigserial PRIMARY KEY,
  user_id     uuid REFERENCES auth.users(id),
  table_name  text NOT NULL,
  operation   text NOT NULL CHECK (operation IN ('INSERT', 'UPDATE', 'DELETE')),
  record_id   text NOT NULL,
  changed_at  timestamptz DEFAULT now(),
  old_data    jsonb,
  new_data    jsonb
);
```

---

### ZenBot Tables

```sql
CREATE TABLE public.sessions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  started_at  timestamptz DEFAULT now(),
  ended_at    timestamptz,
  is_active   boolean DEFAULT true
);

CREATE TABLE public.messages (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id  uuid NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  user_id     uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role        text NOT NULL CHECK (role IN ('user', 'assistant')),
  content     text NOT NULL,
  created_at  timestamptz DEFAULT now()
);

CREATE TABLE public.escalations (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id       uuid NOT NULL REFERENCES public.sessions(id),
  user_id          uuid NOT NULL REFERENCES auth.users(id),
  matched_keywords text[] NOT NULL,
  status           text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
  operator_id      uuid REFERENCES auth.users(id),
  created_at       timestamptz DEFAULT now(),
  resolved_at      timestamptz
);

CREATE TABLE public.mood_entries (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  session_id  uuid REFERENCES public.sessions(id),
  score       smallint NOT NULL CHECK (score BETWEEN 1 AND 10),
  source      text NOT NULL CHECK (source IN ('explicit', 'inferred')),
  created_at  timestamptz DEFAULT now()
);

CREATE TABLE public.risk_keywords (
  id         serial PRIMARY KEY,
  keyword    text NOT NULL UNIQUE,
  category   text NOT NULL CHECK (category IN ('self_harm', 'suicidal_ideation', 'immediate_danger')),
  created_at timestamptz DEFAULT now()
);
```

---

### PulseMap Tables

```sql
CREATE TABLE public.ambulances (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label        text NOT NULL,
  status       text NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'dispatched', 'offline')),
  latitude     double precision NOT NULL,
  longitude    double precision NOT NULL,
  crew         jsonb,
  last_ping_at timestamptz DEFAULT now(),
  updated_at   timestamptz DEFAULT now()
);

CREATE TABLE public.donor_records (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  blood_type        text NOT NULL CHECK (blood_type IN ('A+','A-','B+','B-','AB+','AB-','O+','O-')),
  organs_available  text[] DEFAULT '{}',
  latitude          double precision NOT NULL,
  longitude         double precision NOT NULL,
  availability      text NOT NULL DEFAULT 'available' CHECK (availability IN ('available', 'reserved', 'unavailable')),
  created_at        timestamptz DEFAULT now(),
  updated_at        timestamptz DEFAULT now()
);

CREATE TABLE public.emergency_events (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  operator_id  uuid NOT NULL REFERENCES auth.users(id),
  latitude     double precision NOT NULL,
  longitude    double precision NOT NULL,
  description  text,
  created_at   timestamptz DEFAULT now()
);
```

---

### MediScan Tables

```sql
CREATE TABLE public.patient_profiles (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid UNIQUE NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at  timestamptz DEFAULT now(),
  updated_at  timestamptz DEFAULT now()
);

CREATE TABLE public.medical_reports (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  profile_id      uuid NOT NULL REFERENCES public.patient_profiles(id),
  storage_path    text NOT NULL,
  file_hash       text NOT NULL,
  mime_type       text NOT NULL,
  parse_status    text NOT NULL DEFAULT 'pending' CHECK (parse_status IN ('pending', 'processing', 'complete', 'failed')),
  parse_error     text,
  uploaded_at     timestamptz DEFAULT now()
);

CREATE UNIQUE INDEX medical_reports_user_hash_idx ON public.medical_reports(user_id, file_hash);

CREATE TABLE public.structured_extracts (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id       uuid UNIQUE NOT NULL REFERENCES public.medical_reports(id) ON DELETE CASCADE,
  profile_id      uuid NOT NULL REFERENCES public.patient_profiles(id),
  report_type     text,
  report_date     date,
  patient_name    text,
  diagnoses       jsonb DEFAULT '[]',
  medications     jsonb DEFAULT '[]',
  lab_values      jsonb DEFAULT '[]',
  abnormalities   jsonb DEFAULT '[]',
  raw_json        jsonb NOT NULL,
  created_at      timestamptz DEFAULT now()
);

CREATE TABLE public.patient_history_entries (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id      uuid NOT NULL REFERENCES public.patient_profiles(id) ON DELETE CASCADE,
  entry_type      text NOT NULL CHECK (entry_type IN ('diagnosis', 'medication', 'lab_value')),
  name            text NOT NULL,
  value           text,
  unit            text,
  reference_range text,
  first_observed  date NOT NULL,
  last_confirmed  date NOT NULL,
  source_ids      uuid[] DEFAULT '{}'
);

CREATE TABLE public.insights (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id   uuid NOT NULL REFERENCES public.patient_profiles(id) ON DELETE CASCADE,
  user_id      uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  priority     text NOT NULL CHECK (priority IN ('critical', 'warning', 'informational')),
  title        text NOT NULL,
  body         text NOT NULL,
  source_ids   uuid[] DEFAULT '{}',
  notified     boolean DEFAULT false,
  created_at   timestamptz DEFAULT now()
);
```

---

### Supabase Storage Buckets

| Bucket | Access | Purpose |
|---|---|---|
| `medical-reports` | Private (RLS) | Raw PDF/image uploads for MediScan |

Storage RLS policy: users can only read/write objects where `storage.foldername(name)[1] = auth.uid()::text`.

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*


### Property 1: RLS Data Isolation

*For any* two distinct authenticated users A and B, any query executed under user A's session against Sessions, Mood_Entries, Structured_Extracts, Patient_Profiles, or Donor_Records SHALL return zero rows belonging to user B.

**Validates: Requirements 1.4, 11.3**

---

### Property 2: Each User Has Exactly One Role

*For any* authenticated user in the system, querying `user_roles` for that user SHALL return exactly one row with a role value from the set `{user, operator, admin}`.

**Validates: Requirements 1.5**

---

### Property 3: Message Persistence Round-Trip

*For any* valid message sent to a ZenBot session, retrieving the session's message history SHALL include that message with its content, role, and session_id intact and in the correct chronological position.

**Validates: Requirements 2.1, 2.3**

---

### Property 4: Session Creation Preserves Prior Sessions

*For any* user with N existing sessions, creating a new session SHALL result in N+1 sessions for that user, with all prior sessions' content and metadata unchanged.

**Validates: Requirements 2.5**

---

### Property 5: Session History Ordering

*For any* user with multiple sessions, the list returned by the session history endpoint SHALL be ordered by `started_at` descending, with no two sessions swapped in order.

**Validates: Requirements 2.6**

---

### Property 6: Crisis Detection Completeness

*For any* user message that contains at least one Risk_Keyword from the configured list, the system SHALL: (a) classify the message as a crisis event, (b) create an Escalation record containing the session ID, user ID, timestamp, and matched keywords, and (c) include emergency contact information in the response to the user. No crisis event SHALL be silently discarded.

**Validates: Requirements 3.2, 3.3, 3.4, 3.9**

---

### Property 7: Open Escalation Prevents Session Close

*For any* session that has an associated Escalation record with status `open`, any attempt by the user to close that session SHALL be rejected until an Operator marks the Escalation as `resolved`.

**Validates: Requirements 3.8**

---

### Property 8: Mood Entry Created on Session End

*For any* ZenBot session that transitions to ended state, a Mood_Entry record SHALL exist for that session containing a valid score between 1 and 10, the session ID, and the user ID.

**Validates: Requirements 4.1**

---

### Property 9: Mood History Ordering

*For any* user with multiple Mood_Entries, the list returned by the mood history endpoint SHALL be ordered by `created_at` ascending, with no two entries swapped in order.

**Validates: Requirements 4.3**

---

### Property 10: Mood Aggregate Correctness

*For any* set of Mood_Entries within a given weekly or monthly period, the computed aggregate SHALL satisfy: `min ≤ avg ≤ max`, the `min` equals the smallest score in the set, the `max` equals the largest score in the set, and the `avg` equals the arithmetic mean of all scores in the set.

**Validates: Requirements 4.4**

---

### Property 11: Mood CSV Export Round-Trip

*For any* user's set of Mood_Entries, exporting to CSV and parsing the CSV back SHALL produce a collection of records with identical user_id, session_id, score, source, and created_at values for every entry.

**Validates: Requirements 4.6**

---

### Property 12: Ambulance Status Invariant

*For any* ambulance record in the system, its `status` field SHALL always be one of `{available, dispatched, offline}` — no other value SHALL ever be persisted or returned by the API.

**Validates: Requirements 5.3**

---

### Property 13: Ambulance Detail Completeness

*For any* ambulance selected on the map, the detail panel response SHALL include the ambulance's ID, current status, last known position (latitude and longitude), and crew information.

**Validates: Requirements 5.5**

---

### Property 14: Donor Search Returns Only Compatible Results

*For any* donor search query specifying a blood type or organ type and a radius, every Donor_Record returned SHALL: (a) have a compatible blood type or the requested organ listed as available, (b) have availability status `available` (not `reserved` or `unavailable`), and (c) be within the specified search radius. Results SHALL be sorted by distance ascending.

**Validates: Requirements 6.2, 6.3, 6.7**

---

### Property 15: Reserved Donor Excluded from Search

*For any* Donor_Record with availability status `reserved`, that record SHALL NOT appear in any donor search results regardless of blood type, organ type, or radius parameters.

**Validates: Requirements 6.7**

---

### Property 16: Structured_Extract Contains Required Fields

*For any* successfully parsed Medical_Report, the resulting Structured_Extract SHALL contain non-null values for: report_type, report_date, and at least one of diagnoses, medications, or lab_values. The extract SHALL be associated with the uploading user's Patient_Profile.

**Validates: Requirements 8.3, 8.5**

---

### Property 17: MediScan Parse–Format–Parse Round-Trip

*For any* valid Structured_Extract, formatting it via Pretty_Printer to produce a human-readable summary and then re-parsing that summary SHALL produce a Structured_Extract that is semantically equivalent to the original (same report_type, report_date, diagnoses, medications, lab_values, and abnormalities).

**Validates: Requirements 8.6, 8.7**

---

### Property 18: Report List Ordering

*For any* user with multiple Medical_Reports, the list returned by the reports endpoint SHALL be ordered by `uploaded_at` descending, with no two reports swapped in order.

**Validates: Requirements 8.8**

---

### Property 19: Patient Profile Exists for Every User

*For any* authenticated user who has uploaded at least one Medical_Report, a Patient_Profile record SHALL exist for that user in the database.

**Validates: Requirements 9.1**

---

### Property 20: History Merge Preserves Prior Entries

*For any* Patient_Profile with an existing set of history entries, merging a new Structured_Extract SHALL result in a history that is a superset of the original entries — no prior diagnosis, medication, or lab value entry SHALL be removed or have its `first_observed` date altered. New entries from the extract SHALL be added, and `last_confirmed` dates SHALL be updated for matching entries.

**Validates: Requirements 9.2, 9.3**

---

### Property 21: Full Patient Profile Retrieval

*For any* Patient_Profile, requesting the full profile SHALL return all associated diagnoses, medications, lab values, and linked report IDs without omission.

**Validates: Requirements 9.4**

---

### Property 22: FHIR Export Validity

*For any* Patient_Profile, the exported FHIR bundle SHALL be valid JSON that conforms to the FHIR R4 Bundle resource schema, containing at minimum a Patient resource and one or more Observation or Condition resources derived from the profile's history entries.

**Validates: Requirements 9.6**

---

### Property 23: Lab Trend Insight Generation

*For any* Patient_Profile where a lab value appears in two or more consecutive Structured_Extracts with values outside the normal reference range, at least one Insight SHALL be generated for that lab value with priority `warning` or `critical`.

**Validates: Requirements 10.2**

---

### Property 24: Diagnosis–Medication Interaction Insight

*For any* Patient_Profile where a newly parsed diagnosis is associated with a medication already present in the profile's history, at least one Insight SHALL be generated referencing both the diagnosis and the medication.

**Validates: Requirements 10.3**

---

### Property 25: Insight Priority Ordering

*For any* list of Insights returned for a user, the list SHALL be sorted such that `critical` insights appear before `warning` insights, and `warning` insights appear before `informational` insights.

**Validates: Requirements 10.4**

---

## Error Handling

### Authentication Errors

| Scenario | Behavior |
|---|---|
| No session cookie | Middleware redirects to `/auth/signin` |
| Expired session token | Supabase Auth invalidates token; middleware redirects to `/auth/signin` |
| Insufficient role | Route Handler returns HTTP 403 with `{"error": "Forbidden"}` |
| Unauthenticated API call | Route Handler returns HTTP 401; attempt logged to `audit_log` |

### ZenBot Errors

| Scenario | Behavior |
|---|---|
| AI model unavailable | Return fallback message: "ZenBot is temporarily unavailable. Please try again shortly." Log failure to `zenbot_errors` table. |
| Crisis detection during AI outage | Risk keyword scan runs client-side as a secondary check; escalation is created synchronously before AI call. |
| Session not found | Return HTTP 404 |
| Escalation already resolved | Return HTTP 409 on duplicate resolve attempt |

### PulseMap Errors

| Scenario | Behavior |
|---|---|
| Ambulance ping timeout (>30s) | Background job sets status to `offline`; Realtime broadcast triggers visual alert |
| Donor search returns 0 results | Auto-expand radius by 50%, retry once; notify operator of expansion in response body |
| Mapping API unavailable | Route overlay disabled; UI shows "Routing unavailable" toast |

### MediScan Errors

| Scenario | Behavior |
|---|---|
| Unsupported file type | Return HTTP 422 with descriptive error; file not stored |
| Parse failure | Set `parse_status = 'failed'`, store `parse_error` message; original file preserved in Storage |
| Duplicate upload (same hash) | Return HTTP 409 with message "Duplicate report detected"; no new record created |
| AI unavailable during insight generation | Enqueue task in `insight_queue` table; background worker retries every 5 minutes |
| AI unavailable during parsing | Set `parse_status = 'failed'` with error "AI service unavailable"; user notified to retry |

### General API Error Format

All Route Handlers return errors in a consistent JSON envelope:

```json
{
  "error": "Human-readable error message",
  "code": "MACHINE_READABLE_CODE",
  "details": {}
}
```

---

## Testing Strategy

### Dual Testing Approach

AuraHealth uses a combination of unit/example-based tests and property-based tests for comprehensive coverage.

- **Unit tests**: Verify specific examples, edge cases, error conditions, and integration points.
- **Property tests**: Verify universal properties across many generated inputs (see Correctness Properties above).

### Property-Based Testing

**Library**: [fast-check](https://github.com/dubzzz/fast-check) (TypeScript/JavaScript)

Each property test runs a minimum of **100 iterations** with randomized inputs. Tests are tagged with a comment referencing the design property they validate.

Tag format: `// Feature: aura-health, Property {N}: {property_text}`

**Example property test structure**:

```typescript
// Feature: aura-health, Property 10: Mood Aggregate Correctness
it('mood aggregate satisfies min ≤ avg ≤ max', () => {
  fc.assert(
    fc.property(
      fc.array(fc.integer({ min: 1, max: 10 }), { minLength: 1 }),
      (scores) => {
        const result = computeMoodAggregate(scores);
        return result.min <= result.avg && result.avg <= result.max
          && result.min === Math.min(...scores)
          && result.max === Math.max(...scores);
      }
    ),
    { numRuns: 100 }
  );
});
```

### Unit / Example-Based Tests

Focus areas:
- Auth redirect behavior (unauthenticated, expired token, wrong role)
- ZenBot fallback message when AI is unavailable
- Ambulance offline detection after 30s ping timeout
- Donor search radius auto-expansion on zero results
- MediScan duplicate detection by file hash
- Wellness check prompt trigger when 7-day average < 4
- Account deletion cascade
- HTTP 401 on unauthenticated API access

### Integration Tests

Focus areas:
- Supabase Realtime: escalation broadcast reaches operator clients
- Supabase Realtime: ambulance position update propagates to map
- Supabase Realtime: critical insight triggers in-app notification
- Supabase Storage: file upload and signed URL retrieval
- Mapbox Directions API: routing overlay returns travel time

### Test Organization

```
tests/
  unit/
    zenbot/
      riskDetection.test.ts       # Property 6
      moodAggregate.test.ts       # Property 10
      sessionOrdering.test.ts     # Property 5
      csvExport.test.ts           # Property 11
    mediscan/
      roundTrip.test.ts           # Property 17
      historyMerge.test.ts        # Property 20
      insightGeneration.test.ts   # Properties 23, 24, 25
      reportOrdering.test.ts      # Property 18
    pulsemap/
      donorSearch.test.ts         # Properties 14, 15
      ambulanceStatus.test.ts     # Property 12
    auth/
      rlsIsolation.test.ts        # Property 1
      roleInvariant.test.ts       # Property 2
  integration/
    realtime/
      escalationBroadcast.test.ts
      ambulanceUpdates.test.ts
      insightNotification.test.ts
    storage/
      fileUpload.test.ts
```

### Security Testing

- RLS policies verified with Supabase's built-in policy testing tools
- HTTP 401/403 responses verified for all protected routes
- Audit log entries verified for all write operations
- File hash duplicate detection verified with identical file uploads
