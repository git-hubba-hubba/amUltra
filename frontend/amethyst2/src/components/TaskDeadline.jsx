import './TaskDeadline.css';

export default function TaskDeadline({ task }) {
  const deadline = task.dueDate ? new Date(task.dueDate) : null;
  const valid = deadline && Number.isFinite(deadline.getTime());
  return <section className="task-deadline" aria-label="Task deadline">
    <h3>Deadline</h3>
    {valid ? <time dateTime={deadline.toISOString()}>{deadline.toLocaleString(undefined, { month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit', timeZoneName: 'short' })}</time> : <p>{task.dueDate ? 'Invalid deadline. Edit this task to update it.' : 'No deadline set.'}</p>}
    {task.sourceReference?.dueLabel && <small>Source date: {task.sourceReference.dueLabel}</small>}
  </section>;
}
