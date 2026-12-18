import { useRef, useState } from 'react';
import { api } from '../lib/api';
import { useResource } from '../lib/useResource';
import { editable } from '../features/workspace/helpers';
import Modal from '../features/shared/Modal';
import Feedback from '../features/shared/Feedback';

function MeetingEditor({ record = {}, user, onSaved }) {
  const [notes, setNotes] = useState(record.notes || '');
  const [summary, setSummary] = useState(record.summary || '');
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const uploadVersion = useRef(0);
  const canEdit = !record._id || editable(user, record, 'meetings');
  const held = record.heldAt ? new Date(record.heldAt) : null;
  const localDate = held ? new Date(held.getTime() - held.getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '';
  async function upload(event, setter) {
    const file = event.target.files?.[0];
    if (!file) return;
    const version = ++uploadVersion.current;
    setError(''); setMessage(''); setReading(true);
    try {
      if (!/\.(txt|md|vtt|srt)$/i.test(file.name) || file.size > 200000) throw Error('Choose a TXT, Markdown, VTT, or SRT file up to 200 KB.');
      const text = await file.text();
      if (text.length > 100000) throw Error('File text must be 100,000 characters or fewer.');
      if (version !== uploadVersion.current) return;
      setter(current => current ? `${current}\n\n${text}` : text);
      setMessage(`${file.name} loaded. Save meeting to keep these changes.`);
    } catch (err) { if (version === uploadVersion.current) setError(err.message); }
    finally { if (version === uploadVersion.current) setReading(false); event.target.value = ''; }
  }
  async function save(event) {
    event.preventDefault(); setBusy(true); setError('');
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const body = { title: values.title.trim(), heldAt: new Date(values.heldAt).toISOString(), notes, summary, ...(record._id ? { __v: record.__v } : { department: values.department.trim() }) };
    try {
      await api(`/meetings${record._id ? `/${record._id}` : ''}`, { method: record._id ? 'PATCH' : 'POST', body });
      onSaved();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return <form className="record-form" onSubmit={save}>
    <fieldset disabled={!canEdit || busy || reading} style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
      <label>Meeting title<input name="title" defaultValue={record.title || ''} required maxLength={500} /></label>
      <label>Meeting date and time<input name="heldAt" type="datetime-local" defaultValue={localDate} required /></label>
      {!record._id && <label>Department<input name="department" defaultValue={user.department === '*' ? 'General' : user.department} required /></label>}
      <label>Meeting notes<textarea rows={10} value={notes} onChange={event => setNotes(event.target.value)} maxLength={100000} /></label>
      {canEdit && <label>Upload notes (appends to existing notes)<input type="file" accept=".txt,.md,.vtt,.srt" onChange={event => upload(event, setNotes)} /></label>}
      <label>Meeting summary<textarea rows={6} value={summary} onChange={event => setSummary(event.target.value)} maxLength={100000} /></label>
      {canEdit && <label>Upload summary (appends to existing summary)<input type="file" accept=".txt,.md,.vtt,.srt" onChange={event => upload(event, setSummary)} /></label>}
    </fieldset>
    {reading && <p role="status">Reading file…</p>}
    {message && <p role="status">{message}</p>}
    {error && <p className="error" role="alert">{error}</p>}
    {canEdit && <button className="primary" disabled={busy || reading}>{busy ? 'Saving…' : 'Save meeting'}</button>}
  </form>;
}

export default function Meetings({ user, q = '' }) {
  const [date, setDate] = useState('');
  const [selected, setSelected] = useState(null);
  const [message, setMessage] = useState('');
  const params = new URLSearchParams({ q, sort: 'date', limit: '200' });
  if (date) {
    params.set('from', new Date(`${date}T00:00:00`).toISOString());
    params.set('to', new Date(`${date}T23:59:59.999`).toISOString());
  }
  const meetings = useResource(`/meetings?${params}`, true);
  const groups = new Map();
  for (const meeting of [...(meetings.data?.items || [])].sort((a, b) => new Date(b.heldAt) - new Date(a.heldAt))) {
    const label = new Date(meeting.heldAt).toLocaleDateString(undefined, { dateStyle: 'full' });
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label).push(meeting);
  }
  return <>
    <div className="workspace-page-heading"><div><h1>Meetings</h1><p>Keep notes and summaries together by meeting date.</p></div><button className="primary" onClick={() => setSelected({})}>Upload Meeting Transcript</button></div>
    <div className="toolbar"><label>Meeting date<input type="date" value={date} onChange={event => setDate(event.target.value)} /></label>{date && <button onClick={() => setDate('')}>All dates</button>}</div>
    {message && <p role="status">{message}</p>}
    <Feedback loading={meetings.loading} error={meetings.error} empty={!meetings.data?.items.length} />
    {[...groups].map(([label, records]) => <section key={label}><h2>{label}</h2><div className="card-grid">{records.map(meeting => <button key={meeting._id} className="record-card" onClick={() => setSelected(meeting)}><h3>{meeting.title}</h3><p className="excerpt">{meeting.summary || meeting.notes || 'Add notes or a summary.'}</p><div className="card-meta"><span>{new Date(meeting.heldAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</span><span>{meeting.department}</span></div></button>)}</div></section>)}
    {selected && <Modal title={selected.title || 'New meeting'} onClose={() => setSelected(null)}><MeetingEditor record={selected} user={user} onSaved={() => { setSelected(null); setMessage('Meeting notes and summary saved.'); meetings.refresh(); }} /></Modal>}
  </>;
}
