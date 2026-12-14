import WorkspaceIcon from './WorkspaceIcon';
import navbarLogo from '../assets/expert-path-logo.png';

const labels = { meetings: 'Meetings', overview: 'Overview', tasks: 'Tasks', projects: 'Projects', calendar: 'Calendar', tracker: 'Tracker', roadmap: 'Roadmap', cinemas: 'Reviews & approvals', fileUploader: 'Import tasks', jade: 'Jade analysis', members: 'Team', profile: 'My account' };

export default function Nav({ currentDisplay, setCurrentDisplay, search, setSearch, reviewCount = 0, notificationCount = 0 }) {
  const label = labels[currentDisplay] || 'Workspace';
  const count = reviewCount + notificationCount;
  return <header className="workspace-topbar">
    <button className="workspace-logo" onClick={() => setCurrentDisplay('overview')} aria-label="Amethyst home"><img className="workspace-brand-image" src={navbarLogo} alt="" width="48" height="44" /> Amethyst</button>
    <span className="workspace-location">{label}</span>
    <label className="workspace-search"><span className="visuallyHidden">Search {label}</span><WorkspaceIcon name="search" /><input type="search" placeholder={`Search ${label.toLowerCase()}…`} value={search} onChange={event => setSearch(event.target.value)} maxLength={200} /></label>
    <button className="workspace-account" onClick={() => setCurrentDisplay('profile')} aria-current={currentDisplay === 'profile' ? 'page' : undefined}><WorkspaceIcon name="profile" /><span>My account</span>{count > 0 && <span className="workspace-badge" aria-label={`${reviewCount} items need review, ${notificationCount} unread notifications`}>{count}</span>}</button>
  </header>;
}
