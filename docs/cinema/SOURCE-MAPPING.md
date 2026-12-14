# CINEMA portal source mapping

The portal is based on the user-supplied files reviewed on December 14, 2026:

- `CINEMA_New_Idea_Submission.docx`: full extracted text reviewed. Job aid v3.0, version log dated May 19, 2026. Defines CINEMA as Capital Innovation Execution & Management, submitter intake, idea-type requirements, maintenance capital/quote requirements, benefit calculations, and Submit for Review.
- `CINEMA New Idea Submission.mp4`: 4:33 walkthrough; visual samples reviewed across its duration, with additional inspection of intake fields. The original video is included as the playable guide. Audio is preserved for playback; no generated transcript or captions are presented as original speech.
- `b6f2bc10-d664-4e9b-95a6-e1afe256dc24.jpg`: idea fields, organizational context, AI flags, and strategic alignment.
- `78785482-98ce-49cc-b2fb-df99e9c60eed.jpg`: ten-phase delivery diagram, health status, review sections, ATS UFD reference, and schedule.
- `7b8efb1d-d78e-4f8d-bb6d-08469b621b0e.jpg`: benefit categories, annual benefit summaries, VP benefit/opportunity allocations, saved FTE, and 35% revenue margins.

## Implementation mapping

| Source material | Portal implementation |
| --- | --- |
| Required intake fields (video 0:18–0:28) | Project-linked idea form, submitter, LOB, problem, solution, system/process/role/organization/product impact, network impact, idea type |
| Idea types (0:50) | ASET / Self-Serve, Automation - New Enhancement, five Maintenance variants, Mandate, Process Only |
| Benefit calculations (1:15 onward) | Named records, VP/AVP, KPI source, savings type, allocations, dynamic productivity / annual amount inputs |
| Savings options (1:40–2:30) | Productivity, Cost Avoidance, Revenue Acceleration/Growth/Protection, Operational Expense Savings; Benefits Outside CSO from screenshot |
| Productivity estimate (2:55) | Monthly volume, minutes saved, resource allocation, work country, entered loaded labor rate/source |
| Maintenance (3:45 and job aid) | Risk/benefit statement, capital requested, typed maintenance quote upload required before submission |
| Submitter status (4:10 and job aid) | Save draft, readiness checklist, ordered reviewer setup, submit/review/resubmit, retained prior round snapshots |
| Process diagram | Submission → Evaluation → Estimation → Funding → Solution → Development → Testing → Deploy to Production → Benefit Realization → Lifecycle Management |
| Collapsed review/reference sections | BSM / BL notes, business / portfolio / program notes, ATS UFD reference notes, health status and notes |
| Schedule | Per-phase status, progress, target date, completion timestamp, notes, and saved schedule table |
| Source guide | Authenticated video streaming with byte ranges, chapter seek buttons, downloadable job aid, expandable source screenshots |

The provided diagram specifies phase names, not durations or automatic gate rules. Target dates and phase completion are entered by the project team. Operational descriptions for later phases are Amethyst tracking prompts, not additional official gate requirements. Collapsed screenshot sections do not expose their internal forms; the portal provides labeled notes without inventing required fields.

Benefit amounts are planning estimates. Productivity is annualized from entered volume/time/rate and allocations. Revenue uses an editable margin, defaulted to the supplied screenshot's 35%. FTE is a manual estimate because the reference does not supply its conversion formula. These calculations do not claim to reproduce unpublished finance rules.

This portal persists project work and approvals inside Amethyst. It does not integrate with external Quickbase CINEMA, send the external confirmation email, or infer external approval. Official IDs and links can be recorded separately. Video, job aid, and screenshots are served behind existing authentication, not from the public frontend bundle.

## Verification

Backend tests cover draft/readiness validation, conditional benefits and quotes, document access, review round snapshots, editable phase schedules, conflicts, organization boundaries, and authenticated MP4 range requests. Frontend tests cover phase definitions, planning estimates, and readiness conditions. Browser checks exercise real forms and playback against a disposable database.

Validation completed: 67 backend tests, 12 frontend tests, lint and production build; 19 browser layout checks at 390/768/1440px; saved idea/phase/note/approval/create flows; actual MP4 playback and chapter seeking to 2:55; decoded video frame and dark-mode layout verified. Preview used only a disposable local database.
