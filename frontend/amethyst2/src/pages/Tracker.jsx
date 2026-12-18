import { useEffect, useRef, useState } from 'react';
import './Tracker.css';
import { base, extras, projects, heading, readTracker, trackerTask } from '../lib/tracker';
import { api } from '../lib/api';
const blank = () => ({ id: crypto.randomUUID(), project: '', cells: {} });
export default function Tracker({ q = '', user, projects: workspaceProjects = [] }) {
  const [columns, setColumns] = useState([...base, ...extras].map((label, i) => ({ key: `c${i}`, label })));
  const [rows, setRows] = useState([]);
  const [scopes, setScopes] = useState({});
  const [column, setColumn] = useState('');
  const [project, setProject] = useState('');
  const [filter, setFilter] = useState('');
  const [sort, setSort] = useState('source');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(new Set());
  const [message, setMessage] = useState('');
  const savingRef = useRef(false);
  const input = useRef(null);
  const token = useRef(0);
  useEffect(() => () => { token.current += 1; }, []);
  function clear() {
    if (savingRef.current) return;
    token.current += 1;
    setSaved(new Set()); setMessage('');
    setRows([]); setColumns([...base, ...extras].map((label, i) => ({ key: `c${i}`, label })));
    setScopes({}); setColumn(''); setProject(''); setName(''); setError(''); setBusy(false); setShowAll(false); setFilter(''); setSort('source');
    if (input.current) input.current.value = '';
  }
  async function load(event) {
    const file = event.target.files?.[0]; if (!file) return;
    clear(); const version = token.current; setBusy(true);
    try {
      if (!file.name.toLowerCase().endsWith('.xlsx') || file.size > 10485760) throw Error('Choose an .xlsx file smaller than 10 MB.');
      const { default: ExcelJS } = await import('exceljs');
      const book = new ExcelJS.Workbook(); await book.xlsx.load(await file.arrayBuffer());
      if (version !== token.current) return;
      const sheet = book.worksheets.find(s => s.name.toLowerCase() === 'avp governance');
      if (!sheet) throw Error('The workbook must contain the AVP Governance worksheet.');
      const imported = readTracker(sheet);
      setColumns(imported.columns); setRows(imported.rows); setScopes({});
    } catch (err) { if (version === token.current) setError(err.message || 'Unable to read workbook.'); }
    finally { if (version === token.current) setBusy(false); }
  }
  async function addAll() {
    if (savingRef.current) return;
    savingRef.current = true; setSaving(true); setError(''); setMessage('');
    let added = 0;
    try {
      const pending = rows.filter(row => !saved.has(row.id));
      const tasks = pending.map(row => ({ row, body: trackerTask(row, columns, user, workspaceProjects) }));
      for (const { row, body } of tasks) {
        await api('/tasks', { method: 'POST', body });
        added += 1;
        setSaved(current => new Set([...current, row.id]));
        setMessage(`${added} task${added === 1 ? '' : 's'} saved to Tasks.`);
      }
    } catch (err) { setError(`${err.message} Any rows already saved will be skipped when you retry.`); }
    finally { savingRef.current = false; setSaving(false); }
  }
  function edit(id, key, value) { setRows(current => current.map(row => row.id === id ? { ...row, cells: { ...row.cells, [key]: value } } : row)); }
  const due = columns.find(col => col.label === 'Due Date')?.key;
  const shown = rows.filter(row => (!filter || (filter === 'unassigned' ? !row.project : row.project === filter)) && `${row.project} ${Object.values(row.cells).join(' ')}`.toLowerCase().includes(q.toLowerCase())).sort((a, b) => sort === 'source' ? 0 : (sort === 'project' ? a.project || '\uffff' : a.cells[due] || '\uffff').localeCompare(sort === 'project' ? b.project || '\uffff' : b.cells[due] || '\uffff'));
  const essentials = ['Action', 'Status', 'Owner', 'Due Date', 'Notes'];
  const visibleColumns = columns.filter(col => !col.hidden && (showAll || essentials.includes(col.label)));
  return <section className="tracker">
    <div className="section-heading"><div><h1>Doc Tracker</h1><p>Review tasks from an uploaded workbook, organize them by project, edit their details, and use Add All to save them to Tasks.</p></div><button onClick={clear} disabled={saving || (!rows.length && !busy)}>Clear session</button></div>
    <p className="tracker-notice">Click Add All to save every row as a primary task in Tasks, including rows hidden by filters. Tasks are initially assigned to you; workbook owner labels are kept in the description. Unsaved workbook edits are cleared when you leave or reload.</p>
    <section className="panel"><h2>Document task workbook</h2><p>Choose an .xlsx file with an AVP Governance sheet. Tasks are organized under your project headings; uncertain matches stay unassigned for review.</p><label><input ref={input} type="file" accept=".xlsx" disabled={busy || saving} onChange={load}/></label>{busy && <p role="status">Reading workbook locally…</p>}{error && <p role="alert" className="error">{error}</p>}</section>
    {rows.length > 0 && <div className="toolbar"><button className="primary" onClick={addAll} disabled={busy || saving || !rows.some(row => !saved.has(row.id))}>{saving ? 'Adding…' : 'Add All'}</button><span role="status">{saved.size} rows saved to Tasks</span></div>}
    {message && <p role="status">{message}</p>}
    <fieldset disabled={saving} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
    <details className="panel tracker-settings"><summary>Manage columns</summary><h2>Assign columns to projects</h2><p>Select a column and project, then click Assign column. Existing values are retained. Assign rows using Project type below; leave uncertain items unassigned.</p><div className="toolbar"><label>Column<select value={column} onChange={e => setColumn(e.target.value)}><option value="">Choose column</option>{columns.map(col => <option value={col.key} key={col.key}>{col.label}</option>)}</select></label><label>Project<select value={project} onChange={e => setProject(e.target.value)}><option value="">All projects</option>{projects.map(p => <option key={p}>{p}</option>)}</select></label><button disabled={!column} onClick={() => setScopes({ ...scopes, [column]: project })}>Assign column</button></div><form className="toolbar" onSubmit={e => { e.preventDefault(); if (name.trim() && !columns.some(c => c.label.toLowerCase() === heading(name).toLowerCase())) { setColumns([...columns, { key: crypto.randomUUID(), label: heading(name) }]); setName(''); } }}><label>Additional column<input value={name} onChange={e => setName(e.target.value)} maxLength={100}/></label><button disabled={!name.trim() || columns.some(c => c.label.toLowerCase() === heading(name).toLowerCase())}>Add column</button></form></details>
    <div className="toolbar"><label>Project type<select value={filter} onChange={e => setFilter(e.target.value)}><option value="">All projects</option><option value="unassigned">Unassigned / needs review</option>{projects.map(p => <option key={p}>{p}</option>)}</select></label><label>Organize by<select value={sort} onChange={e => setSort(e.target.value)}><option value="source">Workbook order</option><option value="project">Project type</option><option value="due">Due date</option></select></label><button aria-pressed={showAll} onClick={() => setShowAll(!showAll)}>{showAll ? 'Show task essentials' : 'Show all columns'}</button><button className="primary" onClick={() => setRows([...rows, blank()])}>Add task</button><span role="status">{shown.length} of {rows.length} rows · {rows.filter(r => !r.project).length} unassigned</span></div>
    <div className="tracker-grid"><table><thead><tr><th>Project type</th>{visibleColumns.map(col => <th key={col.key} style={{ ...col.style, minWidth: Math.max(140, (col.width || 22) * 7) }}>{col.label}{scopes[col.key] && <small>{scopes[col.key]}</small>}</th>)}<th>Actions</th></tr></thead><tbody>{shown.map(row => <tr key={row.id}><td><select aria-label="Project type" value={row.project} onChange={e => setRows(rows.map(r => r.id === row.id ? { ...r, project: e.target.value } : r))}><option value="">Unassigned</option>{projects.map(p => <option key={p}>{p}</option>)}</select></td>{visibleColumns.map(col => <td key={col.key} style={row.styles?.[col.key]}>{scopes[col.key] && scopes[col.key] !== row.project ? <small>Assigned to {scopes[col.key]}</small> : /^(Due Date|Submitted|Date Completed)$/.test(col.label) && (!row.cells[col.key] || /^\d{4}-\d{2}-\d{2}$/.test(row.cells[col.key])) ? <input aria-label={col.label} type="date" value={row.cells[col.key] || ''} onChange={e => edit(row.id, col.key, e.target.value)}/> : <textarea aria-label={col.label} rows={col.label === 'Notes' ? 5 : 2} value={row.cells[col.key] || ''} onChange={e => edit(row.id, col.key, e.target.value)}/>}</td>)}<td><button onClick={() => setRows(rows.filter(r => r.id !== row.id))}>Remove row</button></td></tr>)}</tbody></table></div>{!shown.length && <p>No tasks to show. Open a workbook, add a task, or choose a different project.</p>}
    </fieldset>
  </section>;
}
