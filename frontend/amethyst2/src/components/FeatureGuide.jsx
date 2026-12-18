import { useId } from 'react';
import './FeatureGuide.css';

const guides = {
  overview: {
    title: 'A clear view of your workspace', icon: 'overview',
    description: 'Home brings together unfinished work, upcoming deadlines, and project progress so you can decide where to focus.',
    steps: ['Narrow the overview by department, team, or project.', 'Switch between weekly and monthly summaries.', 'Open a suggested task to review its details and next steps.'],
  },
  meetings: {
    title: 'Keep a record of every meeting', icon: 'meetings',
    description: 'Save notes and summaries with each meeting, organized by meeting date.',
    steps: ['Create a meeting with a title and date.', 'Type notes and a summary, or upload TXT, Markdown, VTT, or SRT files.', 'Save the meeting, then open it any time to review or update its notes.'],
  },
  tracker: {
    title: 'Track tasks from your documents', icon: 'tracker',
    description: 'Doc Tracker lets you upload a workbook, review and edit its task rows, organize them by project, and save them as primary tasks using Add All. Workbooks must include an AVP Governance worksheet.',
    steps: ['Open an .xlsx file containing an AVP Governance sheet.', 'Choose a project and edit the relevant cells.', 'Use Add All to save all rows to Tasks. Leaving this tab clears unsaved edits.'],
  },
  taskFlow: {
    title: 'Follow your tasks through time', icon: 'tasks',
    description: 'Task flow places all tasks on colored priority rails, ordered by deadline, creation, or last update. Nodes show saved progress and arrows connect recorded dependencies.',
    steps: ['Filter by priority, date range, status, person, or project.', 'Select a node or task row to open its details and update progress.', 'Use Go to today, row spacing, or List view to explore larger timelines.'],
  },
  tasks: {
    title: 'Turn priorities into completed work', icon: 'tasks',
    description: 'Tasks is your shared work list. Review deadlines, take ownership of unassigned work, and break each task into manageable action items.',
    steps: ['Tasks start with the most recently created first. Choose Most recent, Highest priority, or Due soonest in the filters.', 'Use Assign members to select multiple people and a primary owner. Open Action items or Milestones to track the work.', 'Create a task with New task, or download the full list with Export all tasks to Excel.'],
  },
  projects: {
    title: 'Give related work a shared direction', icon: 'projects',
    description: 'Projects group related work around a common goal, department, and timeline. Use them to understand the purpose behind individual tasks.',
    steps: ['Compare project completion, task counts, and upcoming deadlines, or filter by department and priority.', 'Open a project card to review its owner, dates, and description.', 'Workspace administrators can create projects; authorized administrators can edit them.'],
  },
  calendar: {
    title: 'Plan around your shared schedule', icon: 'calendar',
    description: 'Calendar places workspace events in a monthly view so you can see what is coming up and coordinate your time.',
    steps: ['Move between months or choose Today to return to the current month.', 'Use the department filter to focus the schedule.', 'Open an event for details, or use Create event to add one.'],
  },
  profile: {
    title: 'Your work, access, and activity', icon: 'profile',
    description: 'My account brings together your assigned work, shared task notifications, review activity, and requests for project administration access.',
    steps: ['Open My Tasks to see your priority queue and shared notifications.', 'Use Requests to review or request project admin access.', 'Authorized reviewers can use Admin Dashboard to manage permissions and review imported tasks.'],
  },
  fileUploader: {
    title: 'Convert source material into task drafts', icon: 'import',
    description: 'Upload any file to extract task drafts. Complete spreadsheet rows become tasks automatically; uncertain content and unreadable files go to the Admin Dashboard with their original upload.',
    steps: ['Choose a file up to 10 MB.', 'Supply the source and project or department details requested.', 'Review the resulting drafts and warnings; an authorized manager can correct, assign, and approve them.'],
  },
  members: {
    title: 'Find the right people and responsibilities', icon: 'team',
    description: 'Member cards show department, task completion, assigned work, and administration scope. Completion counts finished tasks; individual bars use saved milestones or action items.',
    steps: ['Search for a member using the search field above.', 'Filter by department or role to narrow the directory.', 'Select an assigned task to view or update its progress. Include directory entries to see people without login accounts.'],
  },
  roadmap: {
    title: 'See how work fits into the bigger plan', icon: 'roadmap',
    description: 'Roadmap maps workstreams and milestones across project phases and months, connecting ownership with start dates and deadlines.',
    steps: ['Filter by department to focus the roadmap.', 'Scroll the timeline horizontally to compare scheduled months.', 'Use Add Roadmap from File to import a roadmap for a project you manage.'],
  },
  jade: {
    title: 'Explore source-backed analysis', icon: 'analysis',
    description: 'Jade uses source material and specialist analysis stages to develop recommendations, with human review and approval along the way.',
    steps: ['Enter the Jade access password to open the analysis workspace.', 'Select an analysis, or use New analysis if you are an administrator.', 'Inspect sources and outputs, respond to review requests, and download the executive PDF when complete.'],
  },
  cinemas: {
    title: 'Guide each project through CINEMA', icon: 'reviews',
    description: 'The Cinema portal brings together idea forms, benefit calculations, approvals, documents, and the ten-phase project timeline.',
    steps: ['Choose Demo mode for an interactive submission-to-completion walkthrough, or Guide & video for the supplied job aid.', 'Create a project idea, complete its benefit calculations and documents, then submit it for review.', 'Track each phase, target date, review decision, and benefit estimate in the project workspace.'],
  },
};

const symbols = {
  overview: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  tracker: 'M3 4h18v16H3z M3 9h18 M3 14h18 M9 4v16 M15 4v16',
  tasks: 'M9 5h12 M9 12h12 M9 19h12 M2 5l2 2 3-4 M2 12l2 2 3-4 M2 19l2 2 3-4',
  projects: 'M3 6h7l2 3h9v12H3z M3 6V3h7l2 3h9v3',
  calendar: 'M3 5h18v16H3z M7 2v6 M17 2v6 M3 10h18 M7 14h3 M14 14h3 M7 18h3',
  profile: 'M8 7a4 4 0 1 0 8 0a4 4 0 1 0-8 0 M4 22v-3a8 8 0 0 1 16 0v3',
  import: 'M5 3h9l5 5v13H5z M14 3v6h5 M12 18v-7 M9 14l3-3 3 3',
  meetings: 'M3 4h18v13H9l-6 4z M7 8h10 M7 12h7',
  team: 'M8 7a4 4 0 1 0 8 0a4 4 0 1 0-8 0 M6 22v-3a6 6 0 0 1 12 0v3 M2 10a3 3 0 0 1 3-3 M22 10a3 3 0 0 0-3-3 M2 21v-4l2-2 M22 21v-4l-2-2',
  roadmap: 'M3 5h18 M3 12h18 M3 19h18 M6 3v4 M12 10v4 M18 17v4',
  ideas: 'M9 18h6 M9 22h6 M8 15a7 7 0 1 1 8 0l-1 3H9z M12 1V0 M2 5l-2-1 M22 5l2-1',
  analysis: 'M4 4h6v6H4z M14 14h6v6h-6z M4 14h6v6H4z M14 4h6v6h-6z M10 7h4 M7 10v4 M17 10v4 M10 17h4',
  reviews: 'M4 3h16v18H4z M8 3V1h8v2 M7 12l3 3 7-7 M8 18h8',
};

function FeatureImage({ icon, title }) {
  const id = useId();
  return <svg className="feature-guide-image" viewBox="0 0 200 140" role="img" aria-labelledby={id}>
    <title id={id}>{title} — workspace illustration</title>
    <rect className="guide-image-back" x="8" y="12" width="184" height="116" rx="14" />
    <rect className="guide-image-window" x="22" y="24" width="156" height="92" rx="8" />
    <path className="guide-image-lines" d="M22 42h156 M94 56h66 M94 66h48 M94 88h66 M94 98h39" />
    <circle className="guide-image-dot" cx="34" cy="33" r="2" />
    <circle className="guide-image-muted-dot" cx="42" cy="33" r="2" />
    <circle className="guide-image-muted-dot" cx="50" cy="33" r="2" />
    <rect className="guide-image-tile" x="34" y="54" width="48" height="48" rx="10" />
    <path className="guide-image-symbol" d={symbols[icon]} transform="translate(46 66)" />
    <path className="guide-image-check" d="m151 110 5 5 10-12" />
  </svg>;
}

export default function FeatureGuide({ feature }) {
  const guide = guides[feature];
  const titleId = useId();
  if (!guide) return null;
  return <details className="workspace-guide"><summary>Page guide</summary><section className="feature-guide" aria-labelledby={titleId}>
    <FeatureImage icon={guide.icon} title={guide.title} />
    <div className="feature-guide-copy">
      <span className="feature-guide-label">GETTING STARTED</span>
      <h2 id={titleId}>{guide.title}</h2>
      <p>{guide.description}</p>
      <details className="feature-guide-steps">
        <summary>How to use this feature</summary>
        <ol>{guide.steps.map(step => <li key={step}>{step}</li>)}</ol>
      </details>
    </div>
  </section></details>;
}

const sectionHelp = {
  'Admin Dashboard': 'Grant members admin permissions within your department scope, and review imported task drafts. Workspace admins can grant permissions across departments.',
  'My Tasks': 'Your queue contains owned and assigned tasks. Open a shared notification to see the task, or use its action checklist and milestones to track your next steps.',
  Requests: 'Request project admin access here. Approval allows you to manage that project and its linked work; administrators can also review incoming requests.',
  cinemas: 'Create a project idea, complete its required forms and benefits, attach documents, and submit for review. Use the timeline to track delivery, or open Guide & video for the walkthrough.',
  avp: 'AVP tracks task workflow status, use-case needs, and dated notes. Choose Track task to add an eligible task, then View tracking to inspect or update it.',
  Ecosystem: 'Select an analysis from the list, then choose a specialist in the diagram to inspect its output and current stage.',
  Approvals: 'Select an analysis that needs review. Read its questions and supporting context, then use the available response or approval controls for your role.',
  'Workers & Verification': 'Inspect specialist outputs and verification records for the selected analysis. Check the evidence and unresolved issues before using the recommendations.',
  'Board & Directives': 'Review board-level conclusions and directives for the selected analysis, alongside the source material and review history.',
};

export function SectionHelp({ section }) {
  if (!sectionHelp[section]) return null;
  const icon = ({ 'My Tasks': 'tasks', Requests: 'profile', Ecosystem: 'analysis', Approvals: 'reviews', cinemas: 'reviews', avp: 'tracker' })[section] || 'analysis';
  return <aside className="feature-section-help" aria-label="Section guide"><FeatureImage icon={icon} title={section} /><p>{sectionHelp[section]}</p></aside>;
}
