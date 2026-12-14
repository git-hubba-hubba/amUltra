import { useState } from 'react';
import { useResource } from '../../lib/useResource';
import { ActionForm } from '../workspace/shared';
import { admin, editable, date } from '../workspace/helpers';
import Feedback from '../shared/Feedback';
import Modal from '../shared/Modal';
import TaskFreezeSurface from '../../components/TaskFreezeSurface';

export default function AvpDashboard({ user, members, q = '' }) {
  const resource = useResource('/avp');
  const tasks = useResource('/tasks?limit=200', true);
  const [selected, setSelected] = useState(null);
  const [create, setCreate] = useState(false);
  const [now] = useState(() => Date.now());
  const name = value => members.find(member => member._id === (value?._id || value))?.name || value?.name || 'Unassigned';
  const rows = (resource.data || []).filter(row => `${row.task.title} ${row.task.description} ${row.workflowStatus}`.toLowerCase().includes(q.toLowerCase()));
  return <><div className="section-heading"><h2>AVP dashboard</h2><button className="primary" onClick={() => setCreate(true)}>Track task</button></div><Feedback loading={resource.loading} error={resource.error} /><div className="table-scroll"><table><thead><tr>{['Priority','Status','Action','Submitter','Submitted','Owner','Due date','Notes','Days since update','Use case needed'].map(label => <th key={label}>{label}</th>)}</tr></thead><tbody>{rows.map(row => <tr key={row._id}><td>{row.task.priority}</td><td>{row.workflowStatus}</td><td><TaskFreezeSurface id={row.task._id} frozen={row.task.frozen} onChanged={resource.refresh}><strong>{row.task.title}</strong><button onClick={() => setSelected(row)}>View tracking</button></TaskFreezeSurface></td><td>{name(row.task.creator)}</td><td>{row.sourceReference?.submittedLabel || date(row.createdAt)}</td><td>{row.task.assignees?.length ? row.task.assignees.map(name).join(', ') : name(row.task.owner)}</td><td>{date(row.task.dueDate)}</td><td>{row.notes.map(note => <p key={note._id}>{!row.sourceReference && `${date(note.createdAt)} · `}{note.body}</p>)}</td><td>{row.sourceReference ? `${row.sourceReference.daysSinceUpdate} (source)` : Math.floor((now - new Date(row.updatedAt)) / 86400000)}</td><td>{row.useCaseNeeded}</td></tr>)}</tbody></table></div>{!rows.length && !resource.loading && <p>No tracked tasks match this search.</p>}
    {create && <Modal title="Track a task in AVP" onClose={() => setCreate(false)}><Feedback loading={tasks.loading} error={tasks.error} /><ActionForm path="/avp" onSaved={() => { setCreate(false); resource.refresh(); }}><p>Project administrators can add their project’s tasks.</p><label>Task<select name="task" required><option value="">Select task</option>{tasks.data?.items.filter(task => admin(user, task)).map(task => <option key={task._id} value={task._id}>{task.title}</option>)}</select></label></ActionForm></Modal>}
    {selected && <Modal title={selected.task.title} onClose={() => setSelected(null)}>{admin(user, selected.task) || editable(user, selected.task) ? <ActionForm path={`/avp/${selected._id}`} method="PATCH" onSaved={() => { setSelected(null); resource.refresh(); }}><label>Status<input name="workflowStatus" required defaultValue={selected.workflowStatus} /></label><label>Use case needed<select name="useCaseNeeded" defaultValue={selected.useCaseNeeded}>{['Unknown','Yes','No'].map(value => <option key={value}>{value}</option>)}</select></label><label>Add dated note<textarea name="note" /></label></ActionForm> : <p>{selected.workflowStatus} · {selected.task.description}</p>}</Modal>}
  </>;
}
