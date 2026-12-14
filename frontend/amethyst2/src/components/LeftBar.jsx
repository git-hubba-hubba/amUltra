const groups = [
  { title: 'Workspace', links: [['overview', 'Overview', '◈'], ['tasks', 'Tasks', '✓'], ['projects', 'Projects', '▦'], ['calendar', 'Calendar', '◷']] },
  { title: 'Planning & review', links: [['tracker', 'Tracker', '▤'], ['roadmap', 'Roadmap', '↗'], ['cinemas', 'Reviews & approvals', '☑']] },
  { title: 'Tools & team', links: [['fileUploader', 'Import tasks', '↑'], ['jade', 'Jade analysis', '◇'], ['members', 'Team', '♙']] },
];

export default function LeftBar({ currentDisplay, setCurrentDisplay }) {
  return <nav className="workspace-navigation" aria-label="Workspace">
    {groups.map(group => <section className="workspace-nav-group" key={group.title} aria-label={group.title}>
      <h2>{group.title}</h2>
      {group.links.map(([id, label, icon]) => <button key={id} className="workspace-nav-link" aria-current={currentDisplay === id ? 'page' : undefined} onClick={() => setCurrentDisplay(id)}><span aria-hidden="true">{icon}</span>{label}</button>)}
    </section>)}
  </nav>;
}
