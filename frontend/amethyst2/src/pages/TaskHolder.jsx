import { useState } from 'react';
import Tasks from '../components/Tasks';
import WorkspaceIcon from '../components/WorkspaceIcon';
import { useResource } from '../lib/useResource';
import { RecordDetail } from '../features/workspace/Records';
import { fieldsFor } from '../features/workspace/helpers';
import Modal from '../features/shared/Modal';
import RecordForm from '../features/shared/RecordForm';
import Feedback from '../features/shared/Feedback';
import { downloadTasks } from '../lib/taskExport';

export default function TaskHolder({ user, q, members, projects, navigate }) {
  const [sort, setSort] = useState('recent');
  const [person, setPerson] = useState('');
  const [department, setDepartment] = useState('');
  const [due, setDue] = useState('');
  const [priority, setPriority] = useState('');
  const [completion, setCompletion] = useState('non-completed');
  const [page, setPage] = useState(1);
  const [create, setCreate] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const [exportMessage, setExportMessage] = useState('');
  async function exportTasks() {
    setExporting(true); setExportError(''); setExportMessage('');
    try {
      const count = await downloadTasks(members, projects);
      setExportMessage(`Exported ${count} tasks to Excel.`);
    } catch (error) { setExportError(error.message || 'Unable to export tasks. Please try again.'); }
    finally { setExporting(false); }
  }
  const [selected, setSelected] = useState(() => new URLSearchParams(window.location.search).get('task'));
  const [mode, setMode] = useState('');
  const params = new URLSearchParams({ q, department, priority, completion: 'all', page: '1', limit: '200', sort });
  if (person) params.set('person', person);
  if (due) params.set('to', new Date(`${due}T23:59:59`).toISOString());
  const tasks = useResource(`/tasks?${params}`, true);
  const refresh = tasks.refresh;
  const filteredTasks = (tasks.data?.items || [])
    .filter(task => completion === '' || (completion === 'completed' ? task.status === 'done' : task.status !== 'done'));
  const pages = Math.max(1, Math.ceil(filteredTasks.length / 24));
  const currentPage = Math.min(page, pages);
  const visibleTasks = filteredTasks.slice((currentPage - 1) * 24, currentPage * 24);
  function filter(setter) {
    return event => { setter(event.target.value); setPage(1); };
  }
  function open(record, mode = '') { setSelected(record._id); setMode(mode); }
  return <>
    <div className="workspace-page-heading"><div><h1>Tasks</h1><p>Review your work, update progress, or create a task.</p></div><div className="taskTools"><button className="task-flow-launch" onClick={() => navigate('taskFlow')}><WorkspaceIcon name="taskFlow" />Task flow</button><button disabled={exporting} onClick={exportTasks} title="Download all current tasks, including completed tasks, across all pages and filters">{exporting ? 'Exporting…' : 'Export all tasks to Excel'}</button><button className="primary" onClick={() => setCreate(true)}>New task</button></div></div>
    {exportError && <p className="error" role="alert">{exportError}</p>}
    {exportMessage && <p role="status">{exportMessage}</p>}
    <details className="workspace-filter-panel"><summary>Filter tasks{sort !== 'recent' || person || department || due || priority || completion !== 'non-completed' ? ' · Filters applied' : ' · Active tasks'}</summary>
    <div className="taskNav">
      <div className="taskSlice"><label>Sort by<select aria-label="Sort tasks" value={sort} onChange={filter(setSort)}><option value="recent">Most recent</option><option value="priority">Highest priority</option><option value="date">Due soonest</option></select></label></div>
      <div className="taskSlice"><select aria-label="Filter by person" value={person} onChange={filter(setPerson)}><option value="">All people</option>{[...members].sort((a, b) => a.name.localeCompare(b.name)).map(member => <option key={member._id} value={member._id}>{member.name}{member._id === user._id ? ' (me)' : ''} · {member.department}</option>)}</select></div>
      <div className="taskSlice"><input aria-label="Filter by department" placeholder="Department" value={department} onChange={filter(setDepartment)} /></div>
      <div className="taskSlice"><label className="dateFilter">{due || 'Due by'}<input aria-label="Filter by deadline" type="date" value={due} onChange={filter(setDue)} /></label></div>
      <div className="taskSlice"><select aria-label="Filter by priority" value={priority} onChange={filter(setPriority)}><option value="">All priorities</option>{['Critical', 'High', 'Medium', 'Low'].map(value => <option key={value}>{value}</option>)}</select></div>
      <div className="taskSlice"><select aria-label="Filter by completion" value={completion} onChange={filter(setCompletion)}><option value="">All tasks</option><option value="completed">Completed</option><option value="non-completed">Active tasks</option></select></div>
    </div>
    <div className="taskTools"><button onClick={() => { setSort('recent'); setPerson(''); setDepartment(''); setDue(''); setPriority(''); setCompletion('non-completed'); setPage(1); }}>Reset filters</button></div></details>
    <Feedback loading={tasks.loading} error={tasks.error} empty={!filteredTasks.length} />
    {visibleTasks.map(record => <Tasks key={record._id} record={record} user={user} members={members} open={open} refresh={refresh} />)}
    <div className="pagination"><span>{filteredTasks.length} tasks</span><button disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>Previous</button><span>Page {currentPage} of {pages}</span><button disabled={currentPage >= pages} onClick={() => setPage(currentPage + 1)}>Next</button></div>
    {create && <Modal title="Create task" onClose={() => setCreate(false)}><RecordForm kind="tasks" fields={fieldsFor('tasks', user, projects, members)} onSaved={() => { setCreate(false); tasks.refresh(); }} /></Modal>}
    {selected && <RecordDetail kind="tasks" id={selected} mode={mode} user={user} members={members} projects={projects} onClose={() => setSelected(null)} refresh={refresh} />}
  </>;
}
