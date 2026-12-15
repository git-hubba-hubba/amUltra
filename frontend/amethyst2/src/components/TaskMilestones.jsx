import { useState } from 'react';
import { api } from '../lib/api';
import { ActionForm } from '../features/workspace/shared';
import './TaskMilestones.css';

export function MilestoneProgress({ task }) {
  const milestones = task.milestones || [];
  if (!milestones.length) return null;
  const progress = Math.round(milestones.reduce((sum, milestone) => sum + milestone.progress, 0) / milestones.length);
  return <div className="milestone-overview"><span>Milestones · {milestones.filter(milestone => milestone.progress === 100).length} of {milestones.length} complete · {progress}%</span><progress aria-label="Overall milestone progress" max={100} value={progress} /></div>;
}

function Milestone({ milestone, task, onSaved }) {
  const [progress, setProgress] = useState(milestone.progress);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function save(event) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const updated = await api(`/tasks/${task._id}/milestones/${milestone._id}`, { method: 'PATCH', body: { progress: Number(progress), __v: task.__v } });
      onSaved(updated);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return <article className="task-milestone">
    <div className="section-heading"><h3>{milestone.title}</h3><span>{milestone.progress === 100 ? 'Complete · ' : ''}{milestone.progress}%</span></div>
    <progress aria-label={`${milestone.title} progress`} max={100} value={milestone.progress} />
    <form className="milestone-controls" onSubmit={save}>
      <label>Progress (%)<input type="number" min={0} max={100} step={1} required value={progress} disabled={busy} onChange={event => setProgress(event.target.value)} /></label>
      <button disabled={busy || progress === '' || Number(progress) === milestone.progress}>{busy ? 'Saving…' : 'Save progress'}</button>
    </form>
    {error && <p className="error" role="alert">{error}</p>}
  </article>;
}

export default function TaskMilestones({ task, onSaved, showHeading = true }) {
  return <section className="task-milestones" aria-label="Task milestones">
    {showHeading && <h2>Milestones</h2>}
    <p>Break this task into milestones. Workspace members can add milestones and update their progress.</p>
    <MilestoneProgress task={task} />
    {(task.milestones || []).map(milestone => <Milestone key={`${milestone._id}:${milestone.progress}`} milestone={milestone} task={task} onSaved={onSaved} />)}
    {!task.milestones?.length && <p>No milestones yet. Add the first milestone below.</p>}
    <ActionForm path={`/tasks/${task._id}/milestones`} onSaved={onSaved} submitLabel="Add milestone"><label>Milestone title<input name="title" required maxLength={500} placeholder="Describe a measurable outcome…" /></label></ActionForm>
  </section>;
}
