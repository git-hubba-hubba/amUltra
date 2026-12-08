const labels = { overview: 'Home', tracker: 'Tracker', tasks: 'Tasks', projects: 'Projects', calendar: 'Calendar', profile: 'My account', fileUploader: 'Import tasks', meetings: 'Meetings', members: 'Team', roadmap: 'Roadmap', concept: 'Ideas', jade: 'Jade analysis', cinemas: 'Reviews & approvals' };
export default function Nav({ currentDisplay, setCurrentDisplay, search, setSearch, reviewCount = 0, notificationCount = 0 }) {
  const label = labels[currentDisplay] || 'Workspace';
  return <header className="navContainer workspace-header">
    <button className="workspace-brand" onClick={() => setCurrentDisplay('overview')} aria-label="Amethyst home">◇ <strong>Amethyst</strong></button>
    <label className="workspace-search"><span className="visuallyHidden">Search {label}</span><input type="search" placeholder={`Search ${label.toLowerCase()}…`} value={search} onChange={event => setSearch(event.target.value)} maxLength={200} /></label>
    <button className="workspace-account" onClick={() => setCurrentDisplay('profile')} aria-current={currentDisplay === 'profile' ? 'page' : undefined}>My account{reviewCount + notificationCount > 0 && <span className="workspace-count" aria-label={`${reviewCount} tasks need approval, ${notificationCount} unread notifications`}>{reviewCount + notificationCount}</span>}</button>
  </header>;
}
