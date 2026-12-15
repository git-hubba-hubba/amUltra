export const flowPriorities = ['Critical', 'High', 'Medium', 'Low'];
export const flowDateFields = { due: 'dueDate', created: 'createdAt', updated: 'updatedAt' };
export const flowDateLabels = { due: 'Deadline', created: 'Created', updated: 'Updated' };
export const flowId = value => value?._id || value;
export function flowTimestamp(value) {
  if (value === undefined || value === null || value === '') return null;
  const result = new Date(value).getTime();
  return Number.isFinite(result) ? result : null;
}
export function flowProgress(task) {
  if (task.status === 'done') return { value: 100, source: 'Completed' };
  const milestones = (task.milestones || []).filter(item => typeof item.progress === 'number' && Number.isFinite(item.progress));
  if (milestones.length) return { value: Math.round(milestones.reduce((sum, item) => sum + Math.min(100, Math.max(0, item.progress)), 0) / milestones.length), source: 'Milestones' };
  if (task.actionItems?.length) return { value: Math.round(task.actionItems.filter(item => item.done === true).length / task.actionItems.length * 100), source: 'Action items' };
  return { value: null, source: 'No progress recorded' };
}
export function flowOverdue(task, now = Date.now()) {
  const due = flowTimestamp(task.dueDate);
  return due !== null && due < now && !['done', 'cancelled'].includes(task.status);
}
export function filterFlowTasks(tasks, { q = '', priority = '', status = '', person = '', project = '', range = '', basis = 'due', now = Date.now() } = {}) {
  const today = new Date(now); today.setHours(0, 0, 0, 0);
  const limit = new Date(today); limit.setDate(limit.getDate() + (range === 'week' ? 7 : 30));
  const query = q.toLowerCase();
  return tasks.filter(task => {
    if (priority && (task.priority || 'Unspecified') !== priority) return false;
    if (status === 'active' ? ['done', 'cancelled'].includes(task.status) : status && task.status !== status) return false;
    if (person && ![task.owner, ...(task.assignees || [])].some(value => flowId(value) === person)) return false;
    if (project && flowId(task.project) !== project) return false;
    if (query && !`${task.title} ${task.description || ''} ${task.department || ''}`.toLowerCase().includes(query)) return false;
    const time = flowTimestamp(task[flowDateFields[basis] || 'dueDate']);
    if (range === 'undated') return time === null;
    if (range && time === null) return false;
    if (range === 'past') return time < today.getTime();
    if (range === 'week' || range === 'month') return time >= today.getTime() && time < limit.getTime();
    return true;
  });
}
export function buildTaskFlow(tasks, { basis = 'due', rowHeight = 88, now = Date.now() } = {}) {
  const priorities = [...flowPriorities];
  if (tasks.some(task => !flowPriorities.includes(task.priority))) priorities.push('Unspecified');
  const dateWidth = 112, laneGap = 48, headerHeight = 60;
  const graphEnd = dateWidth + priorities.length * laneGap + 40;
  const rows = tasks.map(task => ({ task, lane: flowPriorities.includes(task.priority) ? task.priority : 'Unspecified', timestamp: flowTimestamp(task[flowDateFields[basis] || 'dueDate']), progress: flowProgress(task), overdue: flowOverdue(task, now) }))
    .sort((a, b) => (a.timestamp ?? Infinity) - (b.timestamp ?? Infinity) || priorities.indexOf(a.lane) - priorities.indexOf(b.lane) || String(a.task._id).localeCompare(String(b.task._id)))
    .map((row, index) => ({ ...row, index, x: dateWidth + 20 + priorities.indexOf(row.lane) * laneGap, y: headerHeight + index * rowHeight + rowHeight / 2 }));
  const byId = new Map(rows.map(row => [String(row.task._id), row]));
  const edges = [], seen = new Set();
  let outside = 0;
  for (const target of rows) for (const reference of target.task.dependencies || []) {
    const sourceId = String(flowId(reference));
    const key = `${sourceId}:${target.task._id}`;
    if (sourceId === String(target.task._id) || seen.has(key)) continue;
    seen.add(key);
    const source = byId.get(sourceId);
    if (source) edges.push({ key, source, target }); else outside++;
  }
  return { rows, edges, outside, priorities, rowHeight, headerHeight, dateWidth, laneGap, graphEnd, width: Math.max(920, graphEnd + 560), height: headerHeight + rows.length * rowHeight + 24 };
}

export const flowLaneClass = priority => `flow-${flowPriorities.includes(priority) ? priority.toLowerCase() : 'unspecified'}`;
