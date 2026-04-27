# Requirements Document

## Introduction

AuraHealth is a high-impact healthcare orchestrator platform composed of three core modules:

- **ZenBot**: A mental health conversational agent that detects crisis signals, tracks mood over time, and escalates to human support or emergency services when risk is identified.
- **PulseMap**: A real-time emergency resource dashboard that tracks ambulances, matches blood/organ donors, and visualizes live emergency assets on a map.
- **MediScan**: An AI-powered medical document module that parses reports (PDFs and images), maintains structured patient history, and surfaces relevant health insights.

The platform is built on Next.js and Tailwind CSS for the frontend, Supabase (auth, realtime, postgres, storage) for the backend, and AI models powering ZenBot and MediScan.

---

## Glossary

- **AuraHealth**: The overall healthcare orchestrator platform.
- **ZenBot**: The mental health conversational AI agent module.
- **PulseMap**: The real-time emergency resource tracking and visualization module.
- **MediScan**: The AI-powered medical document parsing and patient history module.
- **Session**: A single continuous conversation between a user and ZenBot.
- **Risk_Keyword**: A word or phrase in a ZenBot message that indicates potential self-harm, suicidal ideation, or immediate danger.
- **Escalation**: The act of routing a ZenBot session to a human support agent or emergency services.
- **Mood_Entry**: A timestamped record of a user's self-reported or inferred emotional state within a ZenBot session.
- **Emergency_Resource**: Any tracked asset in PulseMap, including ambulances, hospitals, blood banks, and organ availability records.
- **Ambulance**: A tracked emergency vehicle with a real-time GPS position and availability status.
- **Donor_Record**: A record in PulseMap representing a blood or organ donor with type, availability, and location.
- **Medical_Report**: A PDF or image file uploaded to MediScan containing clinical data such as lab results, diagnoses, or prescriptions.
- **Structured_Extract**: A machine-readable JSON object produced by MediScan from a Medical_Report.
- **Patient_Profile**: A persistent record in AuraHealth containing a patient's identity, medical history, and MediScan extracts.
- **Insight**: A summarized, clinically relevant observation surfaced by MediScan from a Patient_Profile.
- **Supabase**: The backend platform providing authentication, PostgreSQL database, realtime subscriptions, and file storage.
- **Operator**: An authenticated staff member with elevated privileges who manages PulseMap resources or responds to ZenBot escalations.
- **User**: An authenticated individual using AuraHealth for personal health management or mental health support.

---

## Requirements

### Requirement 1: User Authentication and Authorization

**User Story:** As a user or operator, I want to securely sign in and have role-appropriate access, so that my data is protected and I only see what I am permitted to see.

#### Acceptance Criteria

1. THE AuraHealth SHALL authenticate users and operators via Supabase Auth using email/password and OAuth providers.
2. WHEN a user attempts to access a resource without a valid session, THE AuraHealth SHALL redirect the user to the sign-in page.
3. WHEN a user successfully authenticates, THE AuraHealth SHALL issue a session token with a maximum lifetime of 24 hours.
4. WHILE a session is active, THE AuraHealth SHALL enforce row-level security policies in Supabase so that each user can only read and write their own records.
5. THE AuraHealth SHALL assign each authenticated account exactly one role from the set: `user`, `operator`, or `admin`.
6. WHEN an operator or admin role is required for an action, THE AuraHealth SHALL reject requests from accounts with the `user` role and return an HTTP 403 response.
7. IF a session token expires, THEN THE AuraHealth SHALL invalidate the token and require re-authentication before granting access.

---

### Requirement 2: ZenBot — Conversational Session Management

**User Story:** As a user, I want to have a continuous mental health conversation with ZenBot, so that I can express my feelings and receive supportive responses.

#### Acceptance Criteria

1. THE ZenBot SHALL maintain a persistent Session for each authenticated user, storing all messages in Supabase Postgres.
2. WHEN a user sends a message, THE ZenBot SHALL respond within 5 seconds under normal operating conditions.
3. WHEN a user sends a message, THE ZenBot SHALL append both the user message and the ZenBot response to the Session history in chronological order.
4. WHILE a Session is active, THE ZenBot SHALL retain the full message history of that Session as context for generating responses.
5. THE ZenBot SHALL allow a user to start a new Session at any time, preserving all prior Sessions in history.
6. WHEN a user requests their Session history, THE ZenBot SHALL return all Sessions belonging to that user, ordered by start time descending.
7. IF the AI model service is unavailable, THEN THE ZenBot SHALL return a fallback message informing the user of the temporary unavailability and log the failure event.

---

### Requirement 3: ZenBot — Risk Keyword Detection and Escalation

**User Story:** As a platform operator, I want ZenBot to detect crisis signals in user messages and escalate appropriately, so that users in danger receive timely human or emergency intervention.

#### Acceptance Criteria

1. THE ZenBot SHALL maintain a configurable list of Risk_Keywords covering self-harm, suicidal ideation, and expressions of immediate danger.
2. WHEN a user message contains one or more Risk_Keywords, THE ZenBot SHALL classify the message as a crisis event within the same response cycle.
3. WHEN a crisis event is classified, THE ZenBot SHALL immediately present the user with emergency contact information and a prompt to connect with a human support agent.
4. WHEN a crisis event is classified, THE ZenBot SHALL create an Escalation record in Supabase containing the session ID, timestamp, matched keywords, and user ID.
5. WHEN an Escalation record is created, THE ZenBot SHALL notify all online Operators via Supabase Realtime within 3 seconds.
6. WHERE human support integration is enabled, THE ZenBot SHALL transfer the active Session to an available Operator upon escalation.
7. IF no Operator is available at the time of escalation, THEN THE ZenBot SHALL display emergency services contact information (e.g., national crisis hotline numbers) to the user.
8. WHILE an Escalation is open, THE ZenBot SHALL prevent the session from being closed by the user until an Operator marks the Escalation as resolved.
9. THE ZenBot SHALL never discard a crisis event silently; every detected crisis event MUST produce an Escalation record and a user-facing response.

---

### Requirement 4: ZenBot — Mood Tracking

**User Story:** As a user, I want ZenBot to track my mood over time, so that I can understand my emotional patterns and share them with a care provider.

#### Acceptance Criteria

1. WHEN a Session ends or a user explicitly logs a mood, THE ZenBot SHALL create a Mood_Entry containing a timestamp, session ID, user ID, and a mood score on a scale of 1 to 10.
2. THE ZenBot SHALL infer a mood score from the sentiment of the conversation when the user does not explicitly provide one.
3. WHEN a user requests their mood history, THE ZenBot SHALL return all Mood_Entries for that user ordered by timestamp ascending.
4. THE ZenBot SHALL aggregate Mood_Entries into weekly and monthly summaries, each containing the average, minimum, and maximum mood score for the period.
5. WHEN a user's average mood score over any 7-day rolling window falls below 4, THE ZenBot SHALL surface a wellness check prompt at the start of the next Session.
6. WHERE data export is enabled, THE ZenBot SHALL allow a user to export their Mood_Entries as a CSV file containing all fields.

---

### Requirement 5: PulseMap — Ambulance Tracking

**User Story:** As an operator, I want to see the real-time location and status of all ambulances, so that I can dispatch the nearest available unit to an emergency.

#### Acceptance Criteria

1. THE PulseMap SHALL display the real-time GPS position of every registered Ambulance on a live map, updated at a maximum interval of 5 seconds.
2. WHEN an Ambulance's position changes, THE PulseMap SHALL update the map marker for that Ambulance via Supabase Realtime without requiring a page reload.
3. THE PulseMap SHALL represent each Ambulance with a status indicator from the set: `available`, `dispatched`, or `offline`.
4. WHEN an Operator changes an Ambulance status, THE PulseMap SHALL persist the new status to Supabase and broadcast the change to all connected clients within 2 seconds.
5. WHEN an Operator selects an Ambulance on the map, THE PulseMap SHALL display the Ambulance's ID, current status, last known position, and assigned crew.
6. IF an Ambulance has not sent a position update within 30 seconds, THEN THE PulseMap SHALL mark that Ambulance as `offline` and display a visual alert to Operators.
7. THE PulseMap SHALL provide a routing overlay that calculates and displays the estimated travel time from a selected Ambulance to a specified destination using a mapping API.

---

### Requirement 6: PulseMap — Blood and Organ Donor Matching

**User Story:** As an operator, I want to search for compatible blood and organ donors near a patient's location, so that I can coordinate life-saving transfers quickly.

#### Acceptance Criteria

1. THE PulseMap SHALL maintain a registry of Donor_Records, each containing donor ID, blood type, organ availability list, location coordinates, and availability status.
2. WHEN an Operator submits a donor search with a required blood type and location, THE PulseMap SHALL return all compatible Donor_Records within a configurable radius, sorted by distance ascending.
3. WHEN an Operator submits an organ search with a required organ type and location, THE PulseMap SHALL return all Donor_Records with that organ listed as available, sorted by distance ascending.
4. THE PulseMap SHALL display matched Donor_Records as pins on the live map alongside Ambulance markers.
5. WHEN a Donor_Record availability status changes, THE PulseMap SHALL update the map and the search results list via Supabase Realtime within 2 seconds.
6. IF a donor search returns zero results within the configured radius, THEN THE PulseMap SHALL automatically expand the search radius by 50% and repeat the query once, notifying the Operator of the radius expansion.
7. THE PulseMap SHALL allow an Operator to mark a Donor_Record as `reserved` during an active transfer, preventing it from appearing in concurrent searches.

---

### Requirement 7: PulseMap — Live Map Visualization

**User Story:** As an operator, I want a unified live map showing all emergency resources, so that I can make fast, informed dispatch decisions from a single view.

#### Acceptance Criteria

1. THE PulseMap SHALL render a full-screen interactive map as the primary operator interface, displaying Ambulances and Donor_Records simultaneously.
2. THE PulseMap SHALL support map zoom levels from city-wide (zoom level 10) to street-level (zoom level 18).
3. WHEN the map viewport changes, THE PulseMap SHALL load and display all Emergency_Resources within the new viewport bounds within 1 second.
4. THE PulseMap SHALL provide layer toggles allowing Operators to independently show or hide Ambulances, blood donors, and organ donors.
5. WHEN an emergency event is created, THE PulseMap SHALL center the map on the event location and highlight the three nearest available Ambulances.
6. THE PulseMap SHALL support a search bar that accepts an address or coordinates and pans the map to that location.
7. WHILE the map is in active use, THE PulseMap SHALL maintain a Supabase Realtime subscription for all visible Emergency_Resources and apply updates without full re-renders.

---

### Requirement 8: MediScan — Medical Report Parsing

**User Story:** As a user or operator, I want to upload medical reports and have them automatically parsed into structured data, so that I can access key clinical information without reading raw documents.

#### Acceptance Criteria

1. THE MediScan SHALL accept Medical_Report uploads in PDF and common image formats (JPEG, PNG, TIFF) via Supabase Storage.
2. WHEN a Medical_Report is uploaded, THE MediScan SHALL begin parsing the document and return a processing status within 3 seconds of upload completion.
3. WHEN parsing completes, THE MediScan SHALL produce a Structured_Extract containing at minimum: report type, date, patient identifiers, diagnoses, medications, lab values, and any flagged abnormalities.
4. WHEN parsing fails due to an unreadable or unsupported document, THE MediScan SHALL return a descriptive error message identifying the failure reason and preserve the original file in Supabase Storage.
5. THE MediScan SHALL associate every Structured_Extract with the uploading user's Patient_Profile.
6. THE Pretty_Printer SHALL format any Structured_Extract back into a human-readable summary document.
7. FOR ALL valid Structured_Extracts, parsing a Medical_Report then formatting via Pretty_Printer then re-parsing the output SHALL produce a Structured_Extract equivalent to the original (round-trip property).
8. WHEN a user requests a list of their uploaded reports, THE MediScan SHALL return all Medical_Reports associated with that user's Patient_Profile, ordered by upload date descending.

---

### Requirement 9: MediScan — Patient Medical History

**User Story:** As a user, I want my medical history to be maintained across all uploaded reports, so that I have a longitudinal view of my health.

#### Acceptance Criteria

1. THE MediScan SHALL maintain a Patient_Profile for each authenticated user, persisted in Supabase Postgres.
2. WHEN a new Structured_Extract is linked to a Patient_Profile, THE MediScan SHALL merge the extract's data into the Patient_Profile's longitudinal history without overwriting prior entries.
3. THE MediScan SHALL record each medication, diagnosis, and lab value with the date it was first observed and the date it was last confirmed.
4. WHEN a user requests their Patient_Profile, THE MediScan SHALL return the full history including all diagnoses, medications, lab trends, and linked report IDs.
5. THE MediScan SHALL detect duplicate report uploads by comparing file hash and report date; IF a duplicate is detected, THEN THE MediScan SHALL reject the upload and notify the user without creating a duplicate Structured_Extract.
6. WHERE data portability is enabled, THE MediScan SHALL allow a user to export their full Patient_Profile as a FHIR-compliant JSON bundle.

---

### Requirement 10: MediScan — Health Insights

**User Story:** As a user, I want MediScan to surface relevant health insights from my medical history, so that I can understand trends and take proactive action.

#### Acceptance Criteria

1. WHEN a new Structured_Extract is added to a Patient_Profile, THE MediScan SHALL generate updated Insights for that profile within 60 seconds.
2. THE MediScan SHALL generate an Insight for any lab value that has trended outside the normal reference range across two or more consecutive reports.
3. THE MediScan SHALL generate an Insight when a newly parsed diagnosis is associated with a medication already present in the Patient_Profile's history.
4. WHEN Insights are generated, THE MediScan SHALL rank them by clinical priority using the categories: `critical`, `warning`, and `informational`.
5. WHEN a `critical` Insight is generated, THE MediScan SHALL notify the user via an in-app notification within 30 seconds of generation.
6. THE MediScan SHALL present Insights in plain language, avoiding unexplained clinical abbreviations.
7. IF the AI model service is unavailable during Insight generation, THEN THE MediScan SHALL queue the generation task and retry within 5 minutes, without data loss.

---

### Requirement 11: Cross-Module Data Privacy and Compliance

**User Story:** As a user, I want my health data to be handled securely and in compliance with applicable regulations, so that my sensitive information is protected.

#### Acceptance Criteria

1. THE AuraHealth SHALL encrypt all health-related data at rest using AES-256 encryption provided by Supabase.
2. THE AuraHealth SHALL encrypt all data in transit using TLS 1.2 or higher.
3. THE AuraHealth SHALL enforce that no module can read another user's Patient_Profile, Session, Mood_Entry, or Donor_Record without explicit authorization.
4. WHEN a user requests deletion of their account, THE AuraHealth SHALL permanently delete or anonymize all associated Sessions, Mood_Entries, Structured_Extracts, and Patient_Profile data within 30 days.
5. THE AuraHealth SHALL maintain an audit log of all create, update, and delete operations on health records, retaining each log entry for a minimum of 12 months.
6. IF a data access request is made by an unauthenticated client, THEN THE AuraHealth SHALL reject the request with an HTTP 401 response and log the attempt.
