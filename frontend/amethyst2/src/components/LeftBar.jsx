const primary = [
  ['overview', 'Home'], ['tracker', 'Tracker'], ['tasks', 'Tasks'],
  ['projects', 'Projects'], ['calendar', 'Calendar'],
];
const tools = [
  ['fileUploader', 'Import tasks'], ['meetings', 'Meetings'], ['members', 'Team'],
  ['roadmap', 'Roadmap'], ['concept', 'Ideas'], ['jade', 'Jade analysis'], ['cinemas', 'Reviews & approvals'],
];
export default function LeftBar({ currentDisplay, setCurrentDisplay }) {
  const link = ([id, label]) => <button key={id} className="workspace-link" aria-current={currentDisplay === id ? 'page' : undefined} onClick={() => setCurrentDisplay(id)}>{label}</button>;
  return <nav className="workspace-navigation" aria-label="Workspace">
    <p className="navigation-caption">Your workspace</p>
    {primary.map(link)}
    <details className="workspace-tools" open={tools.some(([id]) => id === currentDisplay) || undefined}>
      <summary>More tools</summary>
      {tools.map(link)}
    </details>
  </nav>;
}
