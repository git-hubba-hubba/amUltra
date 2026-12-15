import { useState } from 'react';
import { api } from '../../lib/api';
import { useResource } from '../../lib/useResource';
import Modal from '../shared/Modal';
import Feedback from '../shared/Feedback';
import RecordForm from '../shared/RecordForm';
import SourceReference from '../shared/SourceReference';
import { ActionForm, Comments } from './shared';
import { admin, editable, assignedIds, fieldsFor, date } from './helpers';
import { CinemaCreate } from './Reviews';
import AssigneeSelect from '../../components/AssigneeSelect';
import TaskActionItem from '../../components/TaskActionItem';
import TaskDeadline from '../../components/TaskDeadline';
import TaskFreezeSurface from '../../components/TaskFreezeSurface';
import TaskMilestones from '../../components/TaskMilestones';
import './TaskDetail.css';

function TaskSection({ title, open, onToggle, children }) {
  return <details className="task-detail-section" open={open} onToggle={event => onToggle(event.currentTarget.open)}><summary>{title}</summary><div className="task-detail-section-body">{children}</div></details>;
}

export default function TaskDetail({ id, user, members = [], projects = [], onClose, refresh, mode }) {
  const resource = useResource(`/tasks/${id}`);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [cinema, setCinema] = useState(false);
  const [error, setError] = useState('');
  const [sections, setSections] = useState({ members: mode === 'own', actions: false, milestones: false, discussion: false });
  const record = resource.data;
  function saved() { resource.refresh(); refresh(); }
  function toggle(key, value) { setSections(current => current[key] === value ? current : { ...current, [key]: value }); }
  async function remove() {
    try { await api(`/tasks/${id}`, { method: 'DELETE' }); refresh(); onClose(); }
    catch (err) { setError(err.message); }
  }
  const memberId = value => value?._id || value;
  const memberName = value => members.find(member => member._id === memberId(value))?.name || (memberId(value) === user._id ? user.name : value?.name) || 'Assigned member';
  const ids = record ? assignedIds(record) : [];
  const canEdit = record && editable(user, record, 'tasks');
  return <Modal className="task-detail-modal" title={record?.title || 'Task details'} onClose={onClose}>
    <Feedback loading={resource.loading} error={resource.error} />
    {record && <div className="task-detail-content">
      <TaskFreezeSurface id={id} frozen={record.frozen} onChanged={saved}><div className="task-detail-meta"><span className={`badge ${record.priority}`}>{record.priority}</span><span>{record.department}</span><span>{record.status === 'done' ? 'Completed' : record.status.replaceAll('_', ' ')}</span></div><small className="task-detail-freeze-hint">Triple-click this summary to freeze or resume production.</small></TaskFreezeSurface>
      <TaskDeadline task={record} />
      {editing ? <section className="task-detail-edit"><div className="section-heading"><h3>Edit task</h3><button onClick={() => setEditing(false)}>Cancel editing</button></div><RecordForm kind="tasks" fields={fieldsFor('tasks', user, projects, members)} record={record} onSaved={() => { setEditing(false); saved(); }} /></section> : <>
        <section className="task-detail-overview" aria-label="Task overview"><h3>Description</h3><p className="preserve">{record.description || 'No description yet.'}</p><dl><dt>Current owner</dt><dd>{record.owner || ids.length ? memberName(record.owner || ids[0]) : 'Unassigned'}</dd>{ids.length > 1 && <><dt>Assigned members</dt><dd>{ids.map(memberName).join(', ')}</dd></>}<dt>Start date</dt><dd>{date(record.startDate)}</dd></dl>{record.blockedReason && <p className="task-detail-blocker"><strong>Blocker:</strong> {record.blockedReason}</p>}</section>
        <div className="task-detail-actions">{canEdit && <button onClick={() => { setCinema(false); setEditing(true); }}>Edit</button>}<button aria-expanded={cinema} onClick={() => setCinema(current => !current)}>{cinema ? 'Close Cinema form' : 'Submit to Cinema'}</button>{admin(user, record, 'tasks') && <button className="danger" onClick={() => setConfirmDelete(true)}>Delete</button>}</div>
      </>}
      {confirmDelete && <section className="task-detail-confirm"><p>Delete this record from the active workspace?</p><div className="task-detail-actions"><button className="danger" onClick={remove}>Confirm delete</button><button onClick={() => setConfirmDelete(false)}>Cancel</button></div></section>}
      {error && <p role="alert" className="error">{error}</p>}
      {cinema && <section className="task-detail-cinema"><CinemaCreate user={user} members={members} projects={projects} task={record} onSaved={() => { setCinema(false); saved(); }} /></section>}
      {!editing && <div className="task-detail-sections">
        <TaskSection title={`Assigned members (${ids.length})`} open={sections.members} onToggle={open => toggle('members', open)}>
          {canEdit ? <ActionForm path={`/tasks/${id}/assign`} onSaved={saved} submitLabel="Save assigned members" transform={(_, form) => ({ assignees: new FormData(form).getAll('assignees'), __v: record.__v })}><AssigneeSelect members={members} defaultValue={ids} /></ActionForm> : <p>The task owner, creator, assigned members, or administrator can update assignments.</p>}
          {!record.owner && !['done', 'cancelled'].includes(record.status) && <ActionForm path={`/tasks/${id}/claim`} onSaved={saved} submitLabel="Take ownership"><p>Take ownership to add this task to your queue.</p></ActionForm>}
        </TaskSection>
        <TaskSection title={`Action items (${record.actionItems?.filter(action => action.done).length || 0}/${record.actionItems?.length || 0} complete)`} open={sections.actions} onToggle={open => toggle('actions', open)}>
          {!record.actionItems?.length && <p>No action items yet.</p>}
          {(record.actionItems || []).map(action => <TaskActionItem key={action._id} action={action} task={record} enabled={canEdit} refresh={saved} />)}
          <ActionForm path={`/tasks/${id}/actions`} onSaved={saved} submitLabel="Add action item"><label>Next action<input name="title" required maxLength={500} /></label></ActionForm>
        </TaskSection>
        <TaskSection title={`Milestones (${record.milestones?.length || 0})`} open={sections.milestones} onToggle={open => toggle('milestones', open)}><TaskMilestones task={record} onSaved={saved} showHeading={false} /></TaskSection>
        <TaskSection title={`Discussion (${record.comments?.length || 0})`} open={sections.discussion} onToggle={open => toggle('discussion', open)}><Comments kind="tasks" record={record} members={members} onSaved={saved} showHeading={false} /></TaskSection>
      </div>}
      <SourceReference record={record} />
    </div>}
  </Modal>;
}
