export const projects = ['Sailpoint', 'Compass', 'CCAI', 'SOW', 'Coaching Dashboard', 'High Propensity to Churn'];
export const extras = [...projects, 'UFD Request', 'Compliance Use Case#', 'Date Completed'];
export const base = ['Priority', 'Status', 'Action', 'Submitter', 'Submitted', 'Owner', 'Due Date', 'Notes', 'Days Since Update', 'Use Case Needed', 'Rank'];
const normalize = value => String(value).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const aliases = {
  sailpoint: 'Sailpoint', 'sail point': 'Sailpoint', compass: 'Compass', ccai: 'CCAI',
  sow: 'SOW', 'statement of work': 'SOW', 'sow statement of work': 'SOW', 'statement of work column': 'SOW', 'sow statement of work column': 'SOW',
  'coaching dashboard': 'Coaching Dashboard', 'high propensity to churn': 'High Propensity to Churn',
  'ufd request': 'UFD Request', 'compliance use case': 'Compliance Use Case#', 'date completed': 'Date Completed',
  task: 'Action', tasks: 'Action', 'task description': 'Action', 'action item': 'Action', 'action items': 'Action',
};
export const heading = value => aliases[normalize(value)] || [...base, ...extras].find(label => normalize(label) === normalize(value)) || String(value).trim();
export function appearance(cell) {
  return { backgroundColor: cell.fill?.fgColor?.argb ? `#${cell.fill.fgColor.argb.slice(-6)}` : undefined, color: cell.font?.color?.argb ? `#${cell.font.color.argb.slice(-6)}` : undefined, fontWeight: cell.font?.bold ? 'bold' : undefined, fontStyle: cell.font?.italic ? 'italic' : undefined, textAlign: cell.alignment?.horizontal };
}
export function readTracker(sheet) {
  if (sheet.rowCount > 5000 || sheet.columnCount > 100) throw Error('The sheet exceeds the 5,000 row / 100 column limit.');
  let headerIndex = 0;
  let best = 0;
  sheet.eachRow((row, index) => {
    if (index > 50) return;
    const labels = new Set();
    row.eachCell(cell => labels.add(heading(cell.text)));
    const score = [...labels].filter(label => [...base, ...extras].includes(label)).length;
    if (score > best) { best = score; headerIndex = index; }
  });
  if (!headerIndex) throw Error('No task headings were found in the first 50 rows.');
  const columns = [];
  sheet.getRow(headerIndex).eachCell((cell, index) => {
    if (cell.text.trim()) columns.push({ key: `source${index}`, label: heading(cell.text), index, width: sheet.getColumn(index).width, hidden: sheet.getColumn(index).hidden, style: appearance(cell) });
  });
  for (const label of [...base, ...extras]) {
    if (!columns.some(col => col.label === label)) columns.push({ key: `added${columns.length}`, label });
  }
  const rows = [];
  sheet.eachRow((row, index) => {
    if (index <= headerIndex || !columns.some(col => col.index && row.getCell(col.index).text.trim())) return;
    const record = { id: `import${index}`, project: '', cells: {}, styles: {} };
    for (const col of columns.filter(col => col.index)) {
      const cell = row.getCell(col.index);
      record.cells[col.key] = cell.value instanceof Date ? cell.value.toISOString().slice(0, 10) : cell.text;
      record.styles[col.key] = appearance(cell);
    }
    const populated = columns.filter(col => projects.includes(col.label) && record.cells[col.key]?.trim());
    const explicit = columns.filter(col => ['project', 'project type', 'project name'].includes(normalize(col.label))).map(col => heading(record.cells[col.key] || '')).filter(label => projects.includes(label));
    const task = columns.filter(col => col.label === 'Action').map(col => record.cells[col.key] || '').filter(Boolean).join('\n');
    const text = ` ${normalize(task)} `;
    const mentioned = projects.filter(project => Object.entries(aliases).some(([alias, label]) => label === project && text.includes(` ${alias} `)));
    const matches = [...new Set(explicit.length ? explicit : populated.length ? populated.map(col => col.label) : mentioned)];
    if (matches.length === 1) {
      record.project = matches[0];
      const target = columns.find(col => col.label === record.project);
      if (task && !record.cells[target.key]?.trim()) record.cells[target.key] = task;
    }
    rows.push(record);
  });
  return { columns, rows };
}

export function trackerTask(row, columns, user, workspaceProjects = []) {
  const value = label => columns.filter(col => col.label === label).map(col => String(row.cells[col.key] || '').trim()).filter(Boolean).join('\n');
  const title = value('Action') || value(row.project);
  if (!title) throw Error('Each row needs an Action before it can be added.');
  if (title.length > 500) throw Error('Task actions must be 500 characters or fewer.');
  const statuses = { 'to do': 'todo', todo: 'todo', 'not started': 'todo', 'in progress': 'in_progress', in_progress: 'in_progress', blocked: 'blocked', 'in review': 'in_review', in_review: 'in_review', done: 'done', completed: 'done', complete: 'done', cancelled: 'cancelled', canceled: 'cancelled' };
  const status = statuses[value('Status').toLowerCase()] || 'todo';
  const priority = ['Critical', 'High', 'Medium', 'Low'].find(p => p.toLowerCase() === value('Priority').toLowerCase()) || 'Medium';
  const project = workspaceProjects.find(p => p.title.toLowerCase() === row.project.toLowerCase());
  const description = [row.project && `Project type: ${row.project}`, ...columns.filter(col => row.cells[col.key]).map(col => `${col.label}: ${row.cells[col.key]}`)].filter(Boolean).join('\n\n');
  if (description.length > 30000) throw Error('Task details must be 30,000 characters or fewer.');
  const due = value('Due Date');
  return { title, description, department: project?.department || (user.department === '*' ? 'General' : user.department), ...(project && { project: project._id }), priority, status, difficulty: 3, assignees: [user._id], ...(status === 'blocked' && { blockedReason: value('Notes') || value('Status') }), ...(/^\d{4}-\d{2}-\d{2}$/.test(due) && Number.isFinite(new Date(due).getTime()) && { dueDate: new Date(`${due}T23:59:59`).toISOString() }) };
}
