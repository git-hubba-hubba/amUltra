import { useEffect, useMemo, useState } from 'react';
import { useResource } from '../lib/useResource';
import { flowPriorities, flowProgress, flowOverdue, filterFlowTasks, buildTaskFlow, flowDateLabels } from '../lib/taskFlow';
import TaskFlowMap from '../components/TaskFlowMap';
import WorkspaceIcon from '../components/WorkspaceIcon';
import { RecordDetail } from '../features/workspace/Records';
import Feedback from '../features/shared/Feedback';

export default function TaskFlow({ user, members = [], projects = [], q = '', navigate }) {
  const resource = useResource('/tasks?completion=all&sort=recent&limit=200', true, true);
  const [basis, setBasis] = useState('due');
  const [priority, setPriority] = useState('');
  const [status, setStatus] = useState('');
  const [person, setPerson] = useState('');
  const [project, setProject] = useState('');
  const [range, setRange] = useState('');
  const [rowHeight, setRowHeight] = useState(88);
  const [view, setView] = useState('map');
  const [selected, setSelected] = useState(null);
  const [now, setNow] = useState(Date.now);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 60000); return () => clearInterval(timer); }, []);
  const all = useMemo(() => resource.data?.items || [], [resource.data]);
  const tasks = useMemo(() => filterFlowTasks(all, { q, basis, priority, status, person, project, range, now }), [all, q, basis, priority, status, person, project, range, now]);
  const layout = useMemo(() => buildTaskFlow(tasks, { basis, rowHeight, now }), [tasks, basis, rowHeight, now]);
  function reset() { setBasis('due'); setPriority(''); setStatus(''); setPerson(''); setProject(''); setRange(''); }
  return <section className="task-flow-page">
    <div className="workspace-page-heading"><div><span className="eyebrow">PRIORITY · TIME · PROGRESSION</span><h1>Task flow</h1><p>Follow every task along its priority rail and timeline.</p></div><div className="flow-page-actions"><button onClick={resource.refresh}>Refresh flow</button><button onClick={() => navigate('tasks')}><WorkspaceIcon name="tasks" /> Task list</button></div></div>
    <div className="flow-summary"><span><strong>{tasks.length}</strong> of {all.length} tasks</span><span><strong>{tasks.filter(task => flowOverdue(task, now)).length}</strong> overdue</span><span><strong>{tasks.filter(task => task.status === 'done').length}</strong> completed</span><span><strong>{tasks.filter(task => flowProgress(task).value !== null).length}</strong> with recorded progress</span></div>
    <details className="workspace-filter-panel" open><summary>Organize task flow</summary><div className="flow-filters">
      <label>Timeline by<select aria-label="Timeline date" value={basis} onChange={event => setBasis(event.target.value)}><option value="due">Deadline</option><option value="created">Created date</option><option value="updated">Last updated</option></select></label>
      <label>Priority<select aria-label="Flow priority" value={priority} onChange={event => setPriority(event.target.value)}><option value="">All priorities</option>{flowPriorities.map(value => <option key={value}>{value}</option>)}</select></label>
      <label>Status<select aria-label="Flow status" value={status} onChange={event => setStatus(event.target.value)}><option value="">All statuses</option><option value="active">Active tasks</option>{['todo','in_progress','blocked','in_review','done','cancelled'].map(value => <option key={value} value={value}>{value === 'done' ? 'Completed' : value.replaceAll('_', ' ')}</option>)}</select></label>
      <label>Time range<select aria-label="Flow time range" value={range} onChange={event => setRange(event.target.value)}><option value="">All dates</option><option value="past">Past dates</option><option value="week">Next 7 days</option><option value="month">Next 30 days</option><option value="undated">No {basis === 'due' ? 'deadline' : 'date'}</option></select></label>
      <label>Person<select aria-label="Flow person" value={person} onChange={event => setPerson(event.target.value)}><option value="">All people</option>{[...members].sort((a, b) => a.name.localeCompare(b.name)).map(member => <option key={member._id} value={member._id}>{member.name}</option>)}</select></label>
      <label>Project<select aria-label="Flow project" value={project} onChange={event => setProject(event.target.value)}><option value="">All projects</option>{projects.map(item => <option key={item._id} value={item._id}>{item.title}</option>)}</select></label>
    </div><div className="flow-view-controls"><button onClick={reset}>Reset flow filters</button><label>Row spacing<select aria-label="Flow row spacing" value={rowHeight} onChange={event => setRowHeight(Number(event.target.value))}><option value={72}>Compact</option><option value={88}>Comfortable</option><option value={112}>Expanded</option></select></label><div className="flow-view-switch"><button aria-pressed={view === 'map'} onClick={() => setView('map')}><WorkspaceIcon name="taskFlow" /> Map</button><button aria-pressed={view === 'list'} onClick={() => setView('list')}><WorkspaceIcon name="tasks" /> List</button></div></div></details>
    <div className="flow-priority-legend" aria-label="Priority lanes">{flowPriorities.map(value => <span key={value} className={`flow-${value.toLowerCase()}`}><i aria-hidden="true" />{value}<strong>{tasks.filter(task => task.priority === value).length}</strong></span>)}</div>
    <Feedback loading={resource.loading} error={resource.error} />
    {(!resource.loading || all.length > 0) && !resource.error && (tasks.length ? view === 'map' ? <TaskFlowMap key={`${basis}:${priority}:${status}:${person}:${project}:${range}:${q}:${rowHeight}`} layout={layout} basis={basis} members={members} user={user} now={now} onOpen={task => setSelected(task._id)} /> : <div className="flow-accessible-list">{layout.rows.map(row => <button key={row.task._id} onClick={() => setSelected(row.task._id)}><strong>{row.task.title}</strong><span>{row.task.priority} · {row.task.status.replaceAll('_', ' ')} · {row.progress.value === null ? 'No progress recorded' : `${row.progress.value}% ${row.progress.source.toLowerCase()}`}</span><small>{flowDateLabels[basis]}: {row.timestamp === null ? 'Not set' : new Date(row.timestamp).toLocaleString()}</small></button>)}</div> : <p className="empty">No tasks match these filters. Change the filters or search to see more tasks.</p>)}
    {selected && <RecordDetail kind="tasks" id={selected} user={user} members={members} projects={projects} onClose={() => setSelected(null)} refresh={resource.refresh} />}
  </section>;
}
