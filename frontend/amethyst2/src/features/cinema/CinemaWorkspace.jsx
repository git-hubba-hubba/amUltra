import { useState } from 'react';
import { useResource } from '../../lib/useResource';
import { ActionForm } from '../workspace/shared';
import Feedback from '../shared/Feedback';
import { admin } from '../workspace/helpers';
import { benefitTotals, benefitValue, cinemaPhases, ideaFields, readable, money } from '../../lib/cinema';
import CinemaIdeaForm from './CinemaIdeaForm';
import CinemaTimeline, { CinemaPhaseStrip } from './CinemaTimeline';
import CinemaReviews, { Readiness } from './CinemaReviews';

export function BenefitSummary({ benefits = [] }) {
  const totals = benefitTotals(benefits);
  return <section><h3>Benefit calculations · {totals.count}</h3><div className="cinema-metrics"><article><small>Total annual planning benefit</small><strong>{money(totals.total)}</strong></article><article><small>Estimated saved FTE</small><strong>{totals.savedFte.toLocaleString()}</strong></article></div><div className="cinema-benefit-totals">{Object.entries(totals.byType).map(([type, value]) => <div key={type}><span>{type}</span><strong>{money(value)}</strong></div>)}</div><p className="muted">Revenue estimates apply the saved margin (35% by default, as shown in the reference). Rates, allocations, and FTE are entered by your team.</p>{benefits.length > 0 && <div className="table-scroll"><table><thead><tr><th>Calculation</th><th>Savings type</th><th>VP / AVP</th><th>VP benefit</th><th>Opportunity</th><th>Annual estimate</th><th>Saved FTE</th><th>KPI source</th></tr></thead><tbody>{benefits.map((benefit, index) => <tr key={benefit._id || index}><td>{benefit.name}</td><td>{benefit.savingsType}</td><td>{benefit.vp}{benefit.avp && ` / ${benefit.avp}`}</td><td>{benefit.vpBenefitPercent}%</td><td>{benefit.opportunityPercent}%</td><td>{money(benefitValue(benefit))}</td><td>{benefit.savedFte}</td><td className="preserve">{benefit.kpiSource}</td></tr>)}</tbody></table></div>}</section>;
}
function Documents({ cinema, files, canManage, refresh }) {
  const draft = ['draft','changes_requested'].includes(cinema.status);
  return <section><h3>Documents and scope of work</h3><p>Keep maintenance quotes, scope-of-work versions, and supporting documents with this idea.</p><Feedback loading={files.loading} error={files.error} />{!files.loading && !files.data?.length && <p>No documents uploaded yet.</p>}<ul className="cinema-documents">{files.data?.map(file => <li key={file._id}><a href={`/api/files/${file._id}`}>{file.filename}</a><span>{readable(file.kind || 'sow')} · Version {file.version} · {new Date(file.createdAt).toLocaleDateString()}</span></li>)}</ul>{canManage && draft && <ActionForm path={`/cinemas/${cinema._id}/documents`} onSaved={refresh} submitLabel="Upload document" transform={(_, form) => new FormData(form)}><label>Document type<select name="kind"><option value="supporting">Supporting document</option><option value="maintenance_quote">Maintenance quote</option><option value="sow">Scope of work</option></select></label><label>PDF, DOCX, or TXT<input name="file" type="file" accept=".pdf,.docx,.txt" required /></label></ActionForm>}</section>;
}
function IdeaReadOnly({ cinema }) {
  return <><h3>Idea</h3><dl className="cinema-detail-grid"><dt>Idea type</dt><dd>{cinema.idea?.type || 'Not entered'}</dd><dt>Network impact</dt><dd>{cinema.idea?.networkImpact || 'Not entered'}</dd><dt>Capital funding</dt><dd>{cinema.idea?.fundingRequested ? 'Requested' : 'Not requested'}</dd>{ideaFields.map(([key, label]) => <div key={key}><dt>{label}</dt><dd className="preserve">{cinema.idea?.[key] || 'Not entered'}</dd></div>)}</dl><p>AI: {['agenticAI','genAI','bizOneAI'].filter(key => cinema.idea?.[key]).map(key => ({ agenticAI: 'Agentic AI', genAI: 'Gen AI', bizOneAI: 'BizOne AI' })[key]).join(', ') || 'None indicated'}</p><BenefitSummary benefits={cinema.benefits} /><h3>Review scope and success criteria</h3><p className="preserve">{cinema.rubric}</p></>;
}
function Notes({ cinema, canManage, onSaved }) {
  return <section><h3>Business, portfolio, and health tracking</h3>{canManage ? <ActionForm key={cinema.__v} path={`/cinemas/${cinema._id}/portal`} method="PATCH" onSaved={onSaved} submitLabel="Save tracking notes" transform={values => ({ ...values, __v: cinema.__v })}>
    <div className="cinema-form-grid"><label>Official Cinema ID<input name="officialNumber" maxLength={200} defaultValue={cinema.officialNumber} /></label><label>Official Cinema link<input name="officialUrl" type="url" maxLength={2000} defaultValue={cinema.officialUrl} /></label><label>Health status<select aria-label="Health status" name="healthStatus" defaultValue={cinema.healthStatus || 'not_assessed'}>{['not_assessed','green','amber','red'].map(value => <option key={value} value={value}>{readable(value)}</option>)}</select></label>
    {[['healthNotes','Health status notes'],['bsmNotes','BSM / BL review notes'],['portfolioNotes','Business, portfolio / program review notes'],['atsUfdFields','ATS UFD reference notes (manual copy)']].map(([key, label]) => <label className="cinema-full-width" key={key}>{label}<textarea name={key} rows={4} maxLength={10000} defaultValue={cinema[key]} /></label>)}</div>
  </ActionForm> : <>{[['healthNotes','Health status notes'],['bsmNotes','BSM / BL review'],['portfolioNotes','Business / portfolio review'],['atsUfdFields','ATS UFD reference notes']].map(([key, label]) => <article className="note" key={key}><h4>{label}</h4><p className="preserve">{cinema[key] || 'No notes yet.'}</p></article>)}</>}</section>;
}
export default function CinemaWorkspace({ id, user, members, projects, onClose, onChanged }) {
  const resource = useResource(`/cinemas/${id}`);
  const files = useResource(`/cinemas/${id}/files`);
  const [tab, setTab] = useState('Overview');
  const [phase, setPhase] = useState(null);
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState('');
  const cinema = resource.data;
  function saved() { setMessage('Cinema changes saved.'); setEditing(false); resource.refresh(); files.refresh(); onChanged(); }
  if (!cinema) return <><button onClick={onClose}>← All projects</button><Feedback loading={resource.loading} error={resource.error} />{resource.error && <button onClick={resource.refresh}>Reload idea</button>}</>;
  const canManage = cinema.creator === user._id || admin(user, cinema);
  const editable = canManage && ['draft','changes_requested'].includes(cinema.status);
  const project = projects.find(project => project._id === cinema.project);
  const stages = cinema.stages || [];
  const progress = Math.round(stages.reduce((sum, stage) => sum + stage.progress, 0) / cinemaPhases.length);
  return <section className="cinema-workspace">
    <button onClick={onClose}>← All projects</button>
    <div className="workspace-page-heading"><div><span className="eyebrow">{project?.title || 'Unlinked project'} · {cinema.officialNumber || cinema.sourceReference?.number || cinema.number}</span><h2>{cinema.title}</h2><p>Submitter: {members.find(member => member._id === cinema.creator)?.name || 'Member'} · {cinema.department}</p></div><div><span className={`cinema-health health-${cinema.healthStatus}`}>{readable(cinema.healthStatus || 'not_assessed')}</span><p className="badge">Review: {readable(cinema.status)}</p></div></div>
    {cinema.officialUrl && <p><a href={cinema.officialUrl} target="_blank" rel="noreferrer">Open official CINEMA record ↗</a></p>}
    {message && <p role="status">{message}</p>}
    <div className="cinema-tabs" aria-label="Cinema sections">{['Overview','Idea & benefits','Timeline','Documents','Reviews','Notes'].map(label => <button key={label} aria-pressed={tab === label} onClick={() => { setTab(label); setEditing(false); }}>{label}</button>)}</div>
    {tab === 'Overview' && <><div className="cinema-metrics"><article><small>Delivery progress</small><strong>{progress}%</strong><progress aria-label="Overall delivery progress" value={progress} max={100} /></article><article><small>Phases complete</small><strong>{stages.filter(stage => stage.status === 'complete').length} / {cinemaPhases.length}</strong></article><article><small>Annual planning benefit</small><strong>{money(benefitTotals(cinema.benefits).total)}</strong></article></div><CinemaPhaseStrip cinema={cinema} onSelect={key => { setPhase(key); setTab('Timeline'); }} /><div className="cinema-overview-grid"><Readiness cinema={cinema} files={files.data || []} /><section className="panel"><h3>Next steps</h3><p>{cinema.status === 'draft' ? 'Complete the idea, add benefits and documents, then configure reviewers and submit for review.' : cinema.status === 'in_review' ? 'Your idea is in review. Open Reviews for the current reviewer and decisions.' : cinema.status === 'changes_requested' ? 'Review the requested changes, update the saved idea, and resubmit.' : cinema.status === 'approved' ? 'Approval is complete. Update the delivery timeline and track benefits as the project progresses.' : 'Read the decision timeline for the outcome and next steps.'}</p><div className="button-row"><button onClick={() => setTab('Idea & benefits')}>Idea form</button><button onClick={() => setTab('Reviews')}>Review status</button><button onClick={() => setTab('Timeline')}>Track delivery</button></div></section></div><BenefitSummary benefits={cinema.benefits} /></>}
    {tab === 'Idea & benefits' && <>{editable && <button onClick={() => setEditing(!editing)}>{editing ? 'Cancel editing' : 'Edit idea & benefit calculations'}</button>}{editing ? <CinemaIdeaForm user={user} members={members} projects={projects} record={cinema} onSaved={saved} /> : <IdeaReadOnly cinema={cinema} />}</>}
    {tab === 'Timeline' && <CinemaTimeline initialPhase={phase} cinema={cinema} canManage={canManage} onSaved={saved} />}
    {tab === 'Documents' && <Documents cinema={cinema} files={files} canManage={canManage} refresh={() => { files.refresh(); setMessage('Document saved.'); }} />}
    {tab === 'Reviews' && <CinemaReviews cinema={cinema} user={user} members={members} files={files.data || []} canManage={canManage} onSaved={saved} />}
    {tab === 'Notes' && <Notes cinema={cinema} canManage={canManage} onSaved={saved} />}
  </section>;
}
