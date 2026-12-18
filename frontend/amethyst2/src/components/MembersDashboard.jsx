import { useState } from 'react';
import { useResource } from '../lib/useResource';
import Feedback from '../features/shared/Feedback';
import { RecordDetail } from '../features/workspace/Records';
import { flowId, flowProgress, flowOverdue } from '../lib/taskFlow';
import './MembersDashboard.css';

export default function MembersDashboard({ user, q = '', projects = [] }) {
  const members = useResource('/members');
  const access = useResource('/project-access');
  const tasks = useResource('/tasks?completion=all&sort=recent&limit=200', true);
  const [selected, setSelected] = useState(null);
  const [role, setRole] = useState('all');
  const [department, setDepartment] = useState('');
  const [showDirectory, setShowDirectory] = useState(true);
  const people = (members.data || []).map(member => ({
    ...member,
    email: member.loginEnabled === false || /@directory\.invalid$/i.test((member.email || '').trim()) ? '' : member.email,
  }));
  const grantsFor = member => (access.data || []).filter(grant => grant.status === 'approved' && grant.user?._id === member._id).map(grant => grant.project);
  const rows = people.filter(member => showDirectory || member.loginEnabled !== false).map(member => ({ ...member, projects: grantsFor(member) })).filter(member => {
    const isAdmin = member.loginEnabled !== false && (member.role === 'admin' || member.projects.length > 0);
    return (!department || member.department === department) && (role === 'all' || (role === 'admin' ? isAdmin : !isAdmin)) && `${member.name} ${member.email} ${member.department} ${member.projects.map(project => project.title).join(' ')}`.toLowerCase().includes(q.toLowerCase());
  }).sort((a, b) => a.name.localeCompare(b.name));
  return <section className="member-directory">
    <div className="section-heading"><div><h1>Members</h1><p className="muted">See each member’s assigned work, completion, and current priorities.</p></div><button onClick={() => { members.refresh(); access.refresh(); tasks.refresh(); }}>Refresh</button></div>
    <div className="toolbar"><label>Department<select value={department} onChange={event => setDepartment(event.target.value)}><option value="">All departments</option>{[...new Set(people.map(member => member.department))].sort().map(name => <option key={name} value={name}>{name === '*' ? 'All departments' : name}</option>)}</select></label><label>Role<select value={role} onChange={event => setRole(event.target.value)}><option value="all">All roles</option><option value="admin">Administrators</option><option value="member">Members</option></select></label><label className="check"><input type="checkbox" checked={showDirectory} onChange={event => setShowDirectory(event.target.checked)} />Include imported directory entries</label></div>
    <Feedback loading={members.loading || access.loading} error={members.error || access.error} />
    <Feedback loading={tasks.loading} error={tasks.error} />
    {!members.loading && !access.loading && !members.error && !access.error && <><p className="muted">{rows.length} {rows.length === 1 ? 'member' : 'members'} matching your filters · Task totals reflect work you can access.</p><div className="member-card-grid">{rows.map(member => {
      const assigned = (tasks.data?.items || []).filter(task => task.status !== 'cancelled' && [task.owner, ...(task.assignees || [])].some(value => flowId(value) === member._id));
      const completed = assigned.filter(task => task.status === 'done').length;
      const percent = assigned.length ? Math.round(completed / assigned.length * 100) : null;
      const active = assigned.filter(task => task.status !== 'done');
      const blocked = active.filter(task => task.status === 'blocked').length;
      const overdue = active.filter(task => flowOverdue(task)).length;
      const status = !assigned.length ? 'No assigned tasks' : completed === assigned.length ? 'Completed' : blocked ? 'Blocked' : overdue ? 'Overdue' : 'In progress';
      const ordered = [...assigned].sort((a, b) => Number(a.status === 'done') - Number(b.status === 'done') || Number(flowOverdue(b)) - Number(flowOverdue(a)) || ['Critical','High','Medium','Low'].indexOf(a.priority) - ['Critical','High','Medium','Low'].indexOf(b.priority));
      const photo = member._id === user._id ? user.profileImageUrl : member.profileImageUrl;
      return <article className="member-progress-card" key={member._id}>
        <header><div className="member-avatar">{photo ? <img src={photo} alt="" onError={event => { event.currentTarget.style.display = 'none'; }} /> : null}<span>{member.name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('')}</span></div><div className="member-identity"><h2>{member.name}{member._id === user._id ? ' (you)' : ''}</h2><p>{member.loginEnabled !== false && member.role === 'admin' ? 'Administrator' : 'Member'}{member.projects.length > 0 && ' · Project admin'}</p></div><span className="member-department">{member.department === '*' ? 'All departments' : member.department}</span></header>
        <div className="member-work-heading"><h3>Assigned task completion</h3><span className={`member-work-status ${blocked || overdue ? 'needs-attention' : ''}`}>{tasks.error ? 'Unavailable' : tasks.loading ? 'Loading tasks…' : status}</span></div>
        {!tasks.loading && !tasks.error && <><div className="member-completion">{percent === null ? <span className="muted">No task progress yet</span> : <><progress max="100" value={percent} aria-label={`${member.name} task completion`} /><strong>{percent}%</strong></>}</div><div className="member-work-counts"><span><strong>{completed} / {assigned.length}</strong> completed</span><span>{active.length} active</span>{blocked > 0 && <span>{blocked} blocked</span>}{overdue > 0 && <span>{overdue} overdue</span>}</div>
        <details className="member-assigned-work" open><summary>Assigned work ({assigned.length})</summary><div className="member-task-list">{ordered.map(task => { const progress = flowProgress(task); return <button key={task._id} className="member-task-item" onClick={() => setSelected(task._id)}><span><strong>{task.title}</strong><small>{task.priority} · {task.status.replaceAll('_', ' ')} · {task.dueDate ? `Due ${new Date(task.dueDate).toLocaleDateString()}` : 'No deadline'}</small></span><span className="member-task-progress">{progress.value === null ? <small>No progress recorded</small> : <><progress value={progress.value} max="100" aria-label={`${task.title} progress for ${member.name}`} /><small>{progress.value}% · {progress.source}</small></>}</span></button>; })}{!assigned.length && <p className="muted">No tasks assigned to this member.</p>}</div></details></>}
        <footer>{member.email && <span>{member.email}</span>}<span>{member.loginEnabled === false ? 'Directory entry · No login account' : member.status === 'active' ? 'Active account' : 'Pending account'}</span>{member.role === 'admin' && member.loginEnabled !== false && <span>{member.department === '*' ? 'Workspace admin' : `Department admin · ${member.department}`}</span>}{member.projects.length > 0 && <span>Project admin: {member.projects.map(project => project.title).join(', ')}</span>}</footer>
      </article>;
    })}</div>{rows.length === 0 && <p>No members match these filters.</p>}</>}
    {selected && <RecordDetail kind="tasks" id={selected} user={user} members={people} projects={projects} onClose={() => setSelected(null)} refresh={tasks.refresh} />}
  </section>;
}
