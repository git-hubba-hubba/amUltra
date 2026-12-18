export function overviewFocus(tasks, projects, days) {
  const monthly = days === 30;
  const related = projects.filter(project => tasks.some(task => String(task.project) === String(project._id)));
  const names = related.slice(0, 3).map(project => project.title);
  const scope = names.length ? names.join('; ') + (related.length > 3 ? '; and other active projects' : '') : 'the current workspace priorities';
  const mission = tasks.length
    ? monthly ? `Over the next 30 days, advance ${scope} by delivering planned work, clearing dependencies, and reviewing progress against project objectives.` : `Over the next 7 days, move ${scope} forward by executing priority tasks and resolving immediate delivery obstacles.`
    : `Review ${projects.length ? 'the saved project objectives' : 'workspace priorities'} and define ${monthly ? 'the next month’s delivery outcomes' : 'the next week’s actionable work'}. No unfinished tasks currently match this period.`;
  const goals = monthly && related.length ? related.slice(0, 3).map(project => {
    const work = tasks.filter(task => String(task.project) === String(project._id));
    return {
      title: `Advance ${project.title}`,
      detail: `Review and execute ${work.length} unfinished ${work.length === 1 ? 'task' : 'tasks'} in this period. Confirm delivery outcomes with the project team.`,
      objective: project.description?.split('\n\n')[0] || '',
      taskId: String(work[0]._id),
    };
  }) : tasks.slice(0, 3).map(task => ({
    title: task.title,
    detail: `${task.status === 'blocked' ? 'Resolve the recorded blocker and confirm the next execution step.' : 'Complete the defined work and update its milestones or action items.'} ${task.dueDate ? 'Work toward the recorded deadline.' : 'Agree on a deadline before committing to delivery.'}`,
    dueDate: task.dueDate || null,
    taskId: String(task._id),
  }));
  return { mission, goals, method: 'Suggested from saved projects and unfinished tasks; confirm goals with the team.' };
}
