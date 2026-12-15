import { useEffect, useState } from 'react';
import Nav from './Nav';
import MembersDashboard from './MembersDashboard';
import LeftBar from './LeftBar';
import Projects from '../pages/Projects';
import Roadmap from '../pages/Roadmap';
import Overview from '../pages/Overview';
import Tracker from '../pages/Tracker';
import Meetings from '../pages/Meetings';
import Calendar from './Calendar';
import Profile from './Profile';
import TaskHolder from '../pages/TaskHolder';
import TaskFlow from '../pages/TaskFlow';
import FileUploader from './FileUploader';
import Cinemas from './Cinemas';
import Jade from '../pages/Jade';
import FeatureGuide from './FeatureGuide';
import { useResource } from '../lib/useResource';

export default function Dashboard({ user: initialUser, logout }) {
  const [currentDisplay, setCurrentDisplay] = useState(() => new URLSearchParams(window.location.search).has('task') ? 'tasks' : 'overview');
  const [search, setSearch] = useState('');
  const session = useResource('/auth/me');
  const notifications = useResource('/notifications');
  const refreshNotifications = notifications.refresh;
  useEffect(() => {
    const timer = setInterval(refreshNotifications, 30000);
    window.addEventListener('focus', refreshNotifications);
    return () => { clearInterval(timer); window.removeEventListener('focus', refreshNotifications); };
  }, [refreshNotifications]);
  const alerts = useResource('/intake-alerts');
  const refreshAlerts = alerts.refresh;
  useEffect(() => {
    const timer = setInterval(refreshAlerts, 30000);
    window.addEventListener('focus', refreshAlerts);
    return () => { clearInterval(timer); window.removeEventListener('focus', refreshAlerts); };
  }, [refreshAlerts]);
  const members = useResource('/members');
  const projects = useResource('/projects?limit=200&sort=priority', true);
  const refreshAccess = session.refresh;
  useEffect(() => {
    window.addEventListener('focus', refreshAccess);
    return () => window.removeEventListener('focus', refreshAccess);
  }, [refreshAccess]);
  function navigate(page) {
    setCurrentDisplay(page);
    setSearch('');
  }
  const context = {
    navigate,
    user: session.data || initialUser,
    q: search,
    members: members.data || [],
    projects: projects.data?.items || [],
    onChanged: projects.refresh,
    onIntakeChanged: refreshAlerts,
    onAccessChanged: session.refresh,
    onMembersChanged: members.refresh,
    notifications,
    logout,
  };
  const pages = {
    overview: Overview, projects: Projects,
    meetings: Meetings, tracker: Tracker, roadmap: Roadmap, tasks: TaskHolder, taskFlow: TaskFlow, calendar: Calendar, profile: Profile,
    fileUploader: FileUploader, cinemas: Cinemas, members: MembersDashboard, jade: Jade,
  };
  const Page = pages[currentDisplay] || TaskHolder;
  return (
    <div className="dashboard workspace-shell" data-ecosystem={currentDisplay === 'jade' ? 'jade' : 'amethyst'}>
      <a className="skip-to-content" href="#workspace-content">Skip to content</a>
      <Nav user={context.user} currentDisplay={currentDisplay} setCurrentDisplay={navigate} search={search} setSearch={setSearch} reviewCount={alerts.data?.count || 0} notificationCount={notifications.data?.unread || 0} />
      <div className="ghadbhadi">
        <aside className="gbLeft">
          <LeftBar currentDisplay={currentDisplay} setCurrentDisplay={navigate} />
        </aside>
        <main className="gbMid" id="workspace-content" tabIndex={-1}>
          {session.error && <p className="error" role="alert">Access: {session.error}</p>}
          {members.error && <p className="error" role="alert">Members: {members.error}</p>}
          {projects.error && <p className="error" role="alert">Projects: {projects.error}</p>}
          <FeatureGuide key={`guide-${currentDisplay}`} feature={currentDisplay} />
          <Page key={currentDisplay} {...context} />
        </main>
        <div className="gbRight" />
      </div>
    </div>
  );
}
