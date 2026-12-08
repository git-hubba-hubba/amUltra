import { api } from './api.js';

export async function loadExportTasks(request = api) {
  const tasks = [];
  for (let page = 1; ; page += 1) {
    const result = await request(`/tasks?completion=all&limit=200&sort=priority&page=${page}`);
    tasks.push(...result.items);
    if (page >= result.pages) return tasks;
    if (page >= 10000) throw new Error('There are too many tasks to export.');
  }
}

export function createTaskWorkbook(ExcelJS, tasks, members = [], projects = []) {
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet('Tasks', { views: [{ state: 'frozen', ySplit: 1 }] });
  const columns = [
    ['Task ID', 'id', 26], ['Title', 'title', 45], ['Description', 'description', 65],
    ['Status', 'status', 18], ['Priority', 'priority', 14], ['Department', 'department', 22],
    ['Team', 'team', 22], ['Project', 'project', 30], ['Owner', 'owner', 26],
    ['Assignees', 'assignees', 35], ['Difficulty', 'difficulty', 12], ['Frozen', 'frozen', 12],
    ['Start date', 'startDate', 22], ['Due date', 'dueDate', 22], ['Completed at', 'completedAt', 22],
    ['Action items', 'actions', 65], ['Blocked reason', 'blockedReason', 40],
  ];
  sheet.columns = columns.map(([header, key, width]) => ({ header, key, width }));
  const resolve = (value, records, field) => {
    if (!value) return '';
    const id = value._id || value;
    return value[field] || records.find(record => String(record._id) === String(id))?.[field] || String(id);
  };
  const date = value => value && Number.isFinite(Date.parse(value)) ? new Date(value) : null;
  for (const task of tasks) {
    sheet.addRow({
      id: String(task._id), title: task.title, description: task.description,
      status: task.status, priority: task.priority, department: task.department, team: task.team,
      project: resolve(task.project, projects, 'title'), owner: resolve(task.owner, members, 'name'),
      assignees: (task.assignees || []).map(value => resolve(value, members, 'name')).join(', '),
      difficulty: task.difficulty, frozen: task.frozen ? 'Yes' : 'No',
      startDate: date(task.startDate), dueDate: date(task.dueDate), completedAt: date(task.completedAt),
      actions: (task.actionItems || []).map(action => `${action.done ? '[x]' : '[ ]'} ${action.title}`).join('\n'),
      blockedReason: task.blockedReason,
    });
  }
  for (const key of ['startDate', 'dueDate', 'completedAt']) sheet.getColumn(key).numFmt = 'yyyy-mm-dd hh:mm';
  sheet.getRow(1).font = { bold: true };
  sheet.autoFilter = { from: 'A1', to: 'Q1' };
  sheet.eachRow(row => { row.alignment = { vertical: 'top', wrapText: true }; });
  return book;
}

export async function downloadTasks(members, projects) {
  const { default: ExcelJS } = await import('exceljs');
  const tasks = await loadExportTasks();
  const buffer = await createTaskWorkbook(ExcelJS, tasks, members, projects).xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `amethyst-tasks-${new Date().toISOString().slice(0, 10)}.xlsx`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return tasks.length;
}
