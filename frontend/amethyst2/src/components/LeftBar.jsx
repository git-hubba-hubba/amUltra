import WorkspaceIcon from './WorkspaceIcon';

const groups = [
  { title: 'Workspace', links: [['overview', 'Overview'], ['tasks', 'Tasks'], ['projects', 'Projects'], ['calendar', 'Calendar'], ['meetings', 'Meetings']] },
  { title: 'Planning & review', links: [['tracker', 'Tracker'], ['roadmap', 'Roadmap'], ['cinemas', 'Reviews']] },
  { title: 'Tools & team', links: [['fileUploader', 'Import'], ['jade', 'Jade'], ['members', 'Team']] },
];

export default function LeftBar({ currentDisplay, setCurrentDisplay }) {
  return <nav className="workspace-navigation" aria-label="Workspace">
    {groups.map(group => <section className="workspace-nav-group" key={group.title} aria-label={group.title}>
      <h2>{group.title}</h2>
      <div className="workspace-nav-items">{group.links.map(([id, label]) => <button key={id} className="workspace-nav-link" title={label} aria-current={currentDisplay === id ? 'page' : undefined} onClick={() => setCurrentDisplay(id)}><WorkspaceIcon name={id} /><span className="workspace-nav-label">{label}</span></button>)}</div>
    </section>)}
  </nav>;
}
