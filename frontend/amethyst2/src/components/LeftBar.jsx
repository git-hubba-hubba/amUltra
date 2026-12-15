import WorkspaceIcon from './WorkspaceIcon';

const links = [
  ['overview', 'Overview'], ['tasks', 'Tasks'], ['taskFlow', 'Task flow'], ['projects', 'Projects'],
  ['calendar', 'Calendar'], ['meetings', 'Meetings'], ['tracker', 'Tracker'],
  ['roadmap', 'Roadmap'], ['cinemas', 'Reviews'], ['fileUploader', 'Import'],
  ['jade', 'Jade'], ['members', 'Team'],
];

export default function LeftBar({ currentDisplay, setCurrentDisplay }) {
  return <nav className="workspace-navigation" aria-label="Workspace">
    <ul className="workspace-nav-items">{links.map(([id, label]) => <li key={id}><button className="workspace-nav-link" title={label} aria-current={currentDisplay === id ? 'page' : undefined} onClick={() => setCurrentDisplay(id)}><WorkspaceIcon name={id} /><span className="workspace-nav-label">{label}</span></button></li>)}</ul>
  </nav>;
}
