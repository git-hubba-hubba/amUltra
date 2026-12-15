import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { GeneratedTask } from './FileUploader';
import { useResource } from '../lib/useResource';
import { admin } from '../features/workspace/helpers';
import Feedback from '../features/shared/Feedback';
import MemberAdminPermissions from './MemberAdminPermissions';

export default function AdminDashboard({ user, members, q = '', onChanged, onMembersChanged }) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [clearError, setClearError] = useState('');
  const [clearMessage, setClearMessage] = useState('');
  const proposals = useResource('/proposals?status=pending');
  const refreshProposals = proposals.refresh;
  useEffect(() => {
    const timer = setInterval(refreshProposals, 30000);
    window.addEventListener('focus', refreshProposals);
    return () => { clearInterval(timer); window.removeEventListener('focus', refreshProposals); };
  }, [refreshProposals]);
  const pending = (proposals.data || []).filter(item => admin(user, item));
  const matching = pending.filter(item => `${item.draft.title} ${item.draft.description || ''} ${item.source} ${item.department}`.toLowerCase().includes(q.toLowerCase()));
  function refresh() { proposals.refresh(); onChanged?.(); }
  async function clearAll() {
    setClearing(true); setClearError(''); setClearMessage('');
    try {
      const result = await api('/proposals/clear', { method: 'POST' });
      setClearMessage(`${result.cleared} pending ${result.cleared === 1 ? 'item cleared' : 'items cleared'}. Approved tasks were kept.`);
      setConfirmClear(false); refresh();
    } catch (error) { setClearError(error.message); }
    finally { setClearing(false); }
  }
  return <section aria-label="Admin Dashboard">
    <div className="section-heading"><h2>Admin Dashboard</h2><button disabled={proposals.loading || clearing || !pending.length} onClick={() => { setConfirmClear(true); setClearError(''); setClearMessage(''); }}>Clear all tasks</button></div>
    <MemberAdminPermissions user={user} members={members} q={q} onGranted={onMembersChanged} />
    {confirmClear && <section className="panel" aria-label="Confirm clear pending tasks">
      <p>Clear all pending review items you manage, including items outside the current search? Approved tasks will be kept.</p>
      <div className="button-row"><button className="danger" disabled={clearing} onClick={clearAll}>{clearing ? 'Clearing…' : 'Confirm clear all'}</button><button disabled={clearing} onClick={() => { setConfirmClear(false); setClearError(''); }}>Cancel</button></div>
    </section>}
    {clearMessage && <p role="status">{clearMessage}</p>}
    <Feedback error={clearError} />
    <p>Review extracted task drafts and unrecognized uploads. Download the original source, resolve missing details, then approve to create a task or dismiss the item.</p>
    <Feedback loading={proposals.loading} error={proposals.error} />
    {proposals.data && <p role="status">{pending.length} items awaiting your review.</p>}
    {proposals.data && !matching.length && <p>{pending.length ? 'No pending tasks match your search.' : 'No tasks awaiting approval.'}</p>}
    {matching.map(item => <GeneratedTask key={`${item._id}:${item.__v}`} item={item} user={user} members={members} refresh={refresh} />)}
  </section>;
}
