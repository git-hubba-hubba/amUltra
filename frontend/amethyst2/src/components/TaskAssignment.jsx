import AssigneeSelect from './AssigneeSelect';
import { ActionForm } from '../features/workspace/shared';
import { assignedIds } from '../features/workspace/helpers';

export default function TaskAssignment({ task, members, onSaved }) {
  return <ActionForm path={`/tasks/${task._id}/assign`} onSaved={onSaved} submitLabel="Save assigned members" transform={(_, form) => ({ assignees: new FormData(form).getAll('assignees'), __v: task.__v })}>
    <AssigneeSelect members={members} defaultValue={assignedIds(task)} />
  </ActionForm>;
}
