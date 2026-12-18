import { useState } from 'react';
import { useResource } from '../lib/useResource';
import { flowId, flowOverdue } from '../lib/taskFlow';
import { RecordDetail } from '../features/workspace/Records';
import { fieldsFor, date } from '../features/workspace/helpers';
import RecordForm from '../features/shared/RecordForm';
import Modal from '../features/shared/Modal';
import Feedback from '../features/shared/Feedback';
import './Projects.css';

function DeadlineChart({ tasks, title }) {
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const weeks = Array.from({ length: 8 }, (_, index) => {
    const from = new Date(start); from.setDate(from.getDate() + index * 7);
    const to = new Date(from); to.setDate(to.getDate() + 7);
    return { label: from.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }), count: tasks.filter(task => !['done', 'cancelled'].includes(task.status) && task.dueDate && new Date(task.dueDate) >= from && new Date(task.dueDate) < to).length };
  });
  const max = Math.max(1, ...weeks.map(week => week.count));
  return <figure className="project-deadline-chart"><figcaption>Upcoming deadlines <span>Next 8 weeks · open tasks</span></figcaption><div className="project-bars" role="img" aria-label={`${title} upcoming deadlines: ${weeks.map(week => `${week.label}: ${week.count} tasks`).join('; ')}`}>{weeks.map(week => <div key={week.label} title={`Week of ${week.label}: ${week.count} tasks`}><strong>{week.count}</strong><i style={{ height: `${week.count / max * 48}px` }} /><small>{week.label}</small></div>)}</div></figure>;
}

export default function Projects({ user, q = '', members = [], projects = [], onChanged }) {
  const resource = useResource('/projects?limit=200&sort=priority', true);
  const tasks = useResource('/tasks?completion=all&sort=recent&limit=200', true);
  const [department, setDepartment] = useState('');
  const [priority, setPriority] = useState('');
  const [due, setDue] = useState('');
  const [selected, setSelected] = useState(null);
  const [create, setCreate] = useState(false);
  const all = resource.data?.items || [];
  const items = all.filter(project => (!department || project.department === department) && (!priority || project.priority === priority) && (!due || project.dueDate && new Date(project.dueDate) <= new Date(`${due}T23:59:59`)) && `${project.title} ${project.description || ''} ${project.department}`.toLowerCase().includes(q.toLowerCase()));
  function refresh() { resource.refresh(); tasks.refresh(); onChanged?.(); }
  return <section className="project-dashboard">
    <div className="section-heading"><div><h1>Projects</h1><p className="muted">Project progress, workload, and upcoming deadlines at a glance.</p></div><div className="button-row"><button onClick={refresh}>Refresh projects</button>{user.role === 'admin' && <button className="primary" onClick={() => setCreate(true)}>＋ Create project</button>}</div></div>
    <div className="toolbar"><label>Department<select value={department} onChange={event => setDepartment(event.target.value)}><option value="">All departments</option>{[...new Set(all.map(project => project.department))].sort().map(value => <option key={value}>{value}</option>)}</select></label><label>Priority<select aria-label="Priority" value={priority} onChange={event => setPriority(event.target.value)}><option value="">All priorities</option>{['Critical','High','Medium','Low'].map(value => <option key={value}>{value}</option>)}</select></label><label>Due by<input type="date" value={due} onChange={event => setDue(event.target.value)} /></label></div>
    <Feedback loading={resource.loading} error={resource.error} /><Feedback loading={tasks.loading} error={tasks.error} />
    {!resource.loading && !resource.error && <><p className="muted">{items.length} projects · Task metrics reflect work you can access. Cancelled tasks are excluded.</p><div className="project-dashboard-grid">{items.map(project => {
      const assigned = (tasks.data?.items || []).filter(task => flowId(task.project) === project._id && task.status !== 'cancelled');
      const completed = assigned.filter(task => task.status === 'done').length;
      const percent = assigned.length ? Math.round(completed / assigned.length * 100) : null;
      const available = !tasks.loading && !tasks.error;
      const owner = members.find(member => member._id === flowId(project.owner))?.name || project.owner?.name || 'Unassigned';
      return <article className="project-dashboard-card" key={project._id}>
        <header><span className="project-monogram" aria-hidden="true">{project.title.trim().split(/\s+/).slice(0,2).map(word => word[0]).join('')}</span><div className="project-main-metric"><strong>{available && percent !== null ? `${percent}%` : '—'}</strong><small>Task completion</small></div></header>
        <h2>{project.title}</h2><p className="project-card-description">{project.description || 'Open this project to see its details and discussion.'}</p>
        <div className="project-card-labels"><span className={`badge ${project.priority}`}>{project.priority}</span><span>{project.department}</span>{project.status && <span>{project.status.replaceAll('_', ' ')}</span>}</div>
        <div className="project-stat-grid">{[['Total tasks',assigned.length],['Completed',completed],['Active',assigned.length-completed],['Overdue',assigned.filter(task => flowOverdue(task)).length]].map(([label,value]) => <div key={label}><span>{label}</span><strong>{available ? value : '—'}</strong></div>)}</div>
        <div className="project-card-owner"><span>Owner <strong>{owner}</strong></span><span>Deadline <strong>{project.dueDate ? date(project.dueDate) : 'Not set'}</strong></span></div>
        {available ? <><DeadlineChart tasks={assigned} title={project.title} />{!assigned.length && <p className="muted project-no-tasks">No tasks linked to this project yet.</p>}</> : <p className="muted">{tasks.error ? 'Task metrics unavailable.' : 'Loading task metrics…'}</p>}
        <button className="project-open-button" onClick={() => setSelected(project._id)}>View project <span aria-hidden="true">↗</span></button>
      </article>;
    })}</div>{!items.length && <p>No projects match these filters.</p>}</>}
    {create && <Modal title="Create project" onClose={() => setCreate(false)}><RecordForm kind="projects" fields={fieldsFor('projects',user,projects,members)} onSaved={() => { setCreate(false); refresh(); }} /></Modal>}
    {selected && <RecordDetail kind="projects" id={selected} user={user} members={members} projects={projects} onClose={() => setSelected(null)} refresh={refresh} />}
  </section>;
}
