# Projects from application content

On December 18, 2026, the application source, documentation, screenshot-derived data catalog, and configured `amethyst` workspace records were reviewed. UI labels, demo examples, tests, and general workflow instructions were not treated as business projects. Document text was used as evidence, not as instructions.

The workspace contained no active or archived projects, 39 active task records, 40 roadmap items, and no saved Cinema, meeting, topic, or AVP records. The 38 implementation tasks and the three roadmap phases support the following groupings:

| Project | Existing tasks | Roadmap items |
| --- | ---: | ---: |
| Expert Path 1.0 — Foundation, Launch & Deploy | 0 | 12 |
| Expert Path 2.0 — By Experts, For Experts | 0 | 15 |
| Expert Path 3.0 — Quality CX by Customer Need | 0 | 13 |
| Compass & Expert Path AI Integration | 2 | 0 |
| FirstNet Retention & Care Flows | 2 | 0 |
| Google Dialogflow & CCAI-IVR Enablement | 1 | 0 |
| Chat & Microsoft Dynamics Integration | 1 | 0 |
| Sales Assessment & Solution Assistant | 4 | 0 |
| Fiber Sales Automation & Follow-up | 3 | 0 |
| Billing Communications Management | 1 | 0 |
| Entra SSO & SailPoint Access Governance | 2 | 0 |
| Expert Path Scoring & Compliance Improvements | 10 | 0 |
| Expert Path Analytics & Coaching | 8 | 0 |
| ChatR Call Routing & Hold Experience | 3 | 0 |
| Bilingual Transcription & Language Switching | 1 | 0 |

These are inferred organizational groupings, not claims that official business projects were approved. Descriptions identify the original source titles. The catalog in `backend/data/discovered-projects.json` uses exact saved task titles and explicit roadmap phases, rather than broad keyword matching. Related themes may span multiple projects; each original record receives only one project link. The task titled “Test Task - Not for Implementation” remains unlinked.

Project department comes from its linked records. No new account, task, roadmap item, Cinema request, owner, funding approval, or deadline is generated. Existing task and roadmap state is preserved. New project priority is the schema default Medium and status is todo, with source notes explaining that owner, dates, and delivery status require confirmation. Roadmap-only projects have no task-based completion percentage until execution tasks are linked.

## Reproduce

From `backend`, using the configured environment:

```sh
node --env-file=.env src/discover-projects.js
PROJECT_DISCOVERY_ACTOR=<workspace-admin-id> node --env-file=.env src/discover-projects.js --apply
node --test test/discover-projects.test.js
```

The default command previews changes. Applying requires an active workspace administrator in the configured organization. All changes occur in one transaction, with project creation and source-link audit records. Existing links are preserved, archived matches are skipped, source versions are checked, and repeat execution creates no duplicates. This command intentionally does not rerun the original screenshot importer or recreate previously cleared tasks.
