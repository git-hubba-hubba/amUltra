import { useState } from 'react';
import { api } from '../lib/api';

export default function MemberAdminPermissions({ user, members = [], q = '', onGranted }) {
  const [memberId, setMemberId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [granted, setGranted] = useState([]);
  if (user.role !== 'admin') return null;
  const inScope = member => user.department === '*' || user.department === member.department;
  const people = members.filter(member => member.loginEnabled !== false && inScope(member) && `${member.name} ${member.email || ''} ${member.department}`.toLowerCase().includes(q.toLowerCase())).map(member => granted.includes(member._id) ? { ...member, role: 'admin' } : member).sort((a, b) => a.name.localeCompare(b.name));
  const available = people.filter(member => member.role === 'member');
  const selected = available.find(member => member._id === memberId);
  const admins = people.filter(member => member.role === 'admin');
  async function grant(event) {
    event.preventDefault();
    if (!selected || busy) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const updated = await api(`/members/${selected._id}/admin`, { method: 'POST' });
      setGranted(current => [...current, updated._id]);
      setMemberId('');
      setMessage(`${updated.name} now has ${updated.department === '*' ? 'workspace' : `${updated.department} department`} admin permissions.`);
      onGranted?.();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return <section className="panel" aria-label="Member admin permissions">
    <h3>Member admin permissions</h3>
    <p>{user.department === '*' ? 'Choose a member to grant admin permissions for their department. Your workspace admin account can manage members across departments.' : `Grant admin permissions to members of ${user.department}. Their access applies to this department.`}</p>
    <p>Admins can manage department work, approve project admin requests, and grant admin permissions within their scope.</p>
    <form className="record-form" onSubmit={grant}>
      <label>Member<select aria-label="Member to grant admin permissions" value={selected ? memberId : ''} disabled={busy || !available.length} required onChange={event => { setMemberId(event.target.value); setError(''); setMessage(''); }}><option value="">Choose a member</option>{available.map(member => <option key={member._id} value={member._id}>{member.name} · {member.department}</option>)}</select></label>
      {selected && <p>Admin scope: <strong>{selected.department === '*' ? 'All departments (workspace admin)' : selected.department}</strong>.</p>}
      <button className="primary" disabled={busy || !selected}>{busy ? 'Granting…' : 'Grant admin permissions'}</button>
    </form>
    {!available.length && <p>No eligible members match your search in your admin scope.</p>}
    {error && <p className="error" role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}
    <details><summary>Current administrators ({admins.length})</summary><ul>{admins.map(member => <li key={member._id}>{member.name} · {member.department === '*' ? 'Workspace admin' : `${member.department} department admin`}</li>)}</ul></details>
  </section>;
}
