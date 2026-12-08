import { useEffect, useRef, useState } from 'react';
import './Tracker.css';
import { base, extras, projects, heading, readTracker } from '../lib/tracker';
const blank = () => ({ id: crypto.randomUUID(), project: '', cells: {} });
export default function Tracker({ q = '' }) {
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
  const input = useRef(null);
  const token = useRef(0);
  useEffect(() => () => { token.current += 1; }, []);
  function clear() {
    token.current += 1;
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
  function edit(id, key, value) { setRows(current => current.map(row => row.id === id ? { ...row, cells: { ...row.cells, [key]: value } } : row)); }
  const due = columns.find(col => col.label === 'Due Date')?.key;
  const shown = rows.filter(row => (!filter || (filter === 'unassigned' ? !row.project : row.project === filter)) && `${row.project} ${Object.values(row.cells).join(' ')}`.toLowerCase().includes(q.toLowerCase())).sort((a, b) => sort === 'source' ? 0 : (sort === 'project' ? a.project || '\uffff' : a.cells[due] || '\uffff').localeCompare(sort === 'project' ? b.project || '\uffff' : b.cells[due] || '\uffff'));
  const essentials = ['Action', 'Status', 'Owner', 'Due Date', 'Notes'];
  const visibleColumns = columns.filter(col => !col.hidden && (showAll || essentials.includes(col.label)));
  return <section className="tracker">
    <div className="section-heading"><div><h1>Tracker</h1><p>Import your workbook, choose a project, and update its tasks.</p></div><button onClick={clear} disabled={!rows.length && !busy}>Clear session</button></div>
    <p className="tracker-notice">Workbook changes stay in this tab only. Leaving Tracker or reloading clears them.</p>
    <section className="panel"><h2>AVP Governance workbook</h2><p>Choose an .xlsx file with an AVP Governance sheet. Tasks are organized under your project headings; uncertain matches stay unassigned for review.</p><label>Open .xlsx<input ref={input} type="file" accept=".xlsx" disabled={busy} onChange={load}/></label>{busy && <p role="status">Reading workbook locally…</p>}{error && <p role="alert" className="error">{error}</p>}</section>
    <details className="panel tracker-settings"><summary>Manage columns</summary><h2>Assign columns to projects</h2><p>Select a column and project, then click Assign column. Existing values are retained. Assign rows using Project type below; leave uncertain items unassigned.</p><div className="toolbar"><label>Column<select value={column} onChange={e => setColumn(e.target.value)}><option value="">Choose column</option>{columns.map(col => <option value={col.key} key={col.key}>{col.label}</option>)}</select></label><label>Project<select value={project} onChange={e => setProject(e.target.value)}><option value="">All projects</option>{projects.map(p => <option key={p}>{p}</option>)}</select></label><button disabled={!column} onClick={() => setScopes({ ...scopes, [column]: project })}>Assign column</button></div><form className="toolbar" onSubmit={e => { e.preventDefault(); if (name.trim() && !columns.some(c => c.label.toLowerCase() === heading(name).toLowerCase())) { setColumns([...columns, { key: crypto.randomUUID(), label: heading(name) }]); setName(''); } }}><label>Additional column<input value={name} onChange={e => setName(e.target.value)} maxLength={100}/></label><button disabled={!name.trim() || columns.some(c => c.label.toLowerCase() === heading(name).toLowerCase())}>Add column</button></form></details>
    <div className="toolbar"><label>Project type<select value={filter} onChange={e => setFilter(e.target.value)}><option value="">All projects</option><option value="unassigned">Unassigned / needs review</option>{projects.map(p => <option key={p}>{p}</option>)}</select></label><label>Organize by<select value={sort} onChange={e => setSort(e.target.value)}><option value="source">Workbook order</option><option value="project">Project type</option><option value="due">Due date</option></select></label><button aria-pressed={showAll} onClick={() => setShowAll(!showAll)}>{showAll ? 'Show task essentials' : 'Show all columns'}</button><button className="primary" onClick={() => setRows([...rows, blank()])}>Add task</button><span role="status">{shown.length} of {rows.length} rows · {rows.filter(r => !r.project).length} unassigned</span></div>
    <div className="tracker-grid"><table><thead><tr><th>Project type</th>{visibleColumns.map(col => <th key={col.key} style={{ ...col.style, minWidth: Math.max(140, (col.width || 22) * 7) }}>{col.label}{scopes[col.key] && <small>{scopes[col.key]}</small>}</th>)}<th>Actions</th></tr></thead><tbody>{shown.map(row => <tr key={row.id}><td><select aria-label="Project type" value={row.project} onChange={e => setRows(rows.map(r => r.id === row.id ? { ...r, project: e.target.value } : r))}><option value="">Unassigned</option>{projects.map(p => <option key={p}>{p}</option>)}</select></td>{visibleColumns.map(col => <td key={col.key} style={row.styles?.[col.key]}>{scopes[col.key] && scopes[col.key] !== row.project ? <small>Assigned to {scopes[col.key]}</small> : /^(Due Date|Submitted|Date Completed)$/.test(col.label) && (!row.cells[col.key] || /^\d{4}-\d{2}-\d{2}$/.test(row.cells[col.key])) ? <input aria-label={col.label} type="date" value={row.cells[col.key] || ''} onChange={e => edit(row.id, col.key, e.target.value)}/> : <textarea aria-label={col.label} rows={col.label === 'Notes' ? 5 : 2} value={row.cells[col.key] || ''} onChange={e => edit(row.id, col.key, e.target.value)}/>}</td>)}<td><button onClick={() => setRows(rows.filter(r => r.id !== row.id))}>Remove row</button></td></tr>)}</tbody></table></div>{!shown.length && <p>No tasks to show. Open a workbook, add a task, or choose a different project.</p>}
  </section>;
}
