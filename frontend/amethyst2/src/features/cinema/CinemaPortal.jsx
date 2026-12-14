import { useState } from 'react';
import { useResource } from '../../lib/useResource';
import { benefitTotals, cinemaPhases, readable, money } from '../../lib/cinema';
import Feedback from '../shared/Feedback';
import Modal from '../shared/Modal';
import CinemaGuide from './CinemaGuide';
import CinemaDemo from './CinemaDemo';
import CinemaIdeaForm from './CinemaIdeaForm';
import CinemaWorkspace from './CinemaWorkspace';
import AvpDashboard from './AvpDashboard';
import './CinemaPortal.css';

export default function CinemaPortal({ user, members = [], projects = [], q = '' }) {
  const [tab, setTab] = useState('Projects');
  const [project, setProject] = useState('');
  const [status, setStatus] = useState('');
  const [selected, setSelected] = useState(null);
  const [create, setCreate] = useState(false);
  const [demo, setDemo] = useState(false);
  const cinemas = useResource(`/cinemas?${new URLSearchParams({ q, project, status, limit: '200' })}`, true);
  const items = cinemas.data?.items || [];
  const groups = new Map();
  for (const cinema of items) { const key = cinema.project || 'unlinked'; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(cinema); }
  return <section className="cinema-portal">
    <div className="workspace-page-heading"><div><span className="eyebrow">CAPITAL INNOVATION EXECUTION & MANAGEMENT</span><h1>Cinema portal</h1><p>Guide each project from idea submission to delivery and benefit realization.</p></div><div className="button-row"><button aria-pressed={demo} onClick={() => setDemo(current => !current)}>Demo mode</button><button className="primary" onClick={() => { setDemo(false); setCreate(true); }}>New idea</button></div></div>
    {demo ? <CinemaDemo onClose={() => setDemo(false)} onCreate={() => { setDemo(false); setCreate(true); }} /> : <>
    <div className="cinema-tabs" aria-label="Cinema portal views">{['Projects','AVP dashboard','Guide & video'].map(label => <button key={label} aria-pressed={tab === label} onClick={() => { setTab(label); setSelected(null); }}>{label}</button>)}</div>
    {tab === 'Guide & video' ? <CinemaGuide /> : tab === 'AVP dashboard' ? <AvpDashboard user={user} members={members} q={q} /> : selected ? <CinemaWorkspace key={selected} id={selected} user={user} members={members} projects={projects} onClose={() => setSelected(null)} onChanged={cinemas.refresh} /> : <>
      <p className="cinema-callout">Track ideas and reviews saved in Amethyst. Add the official Cinema ID and link inside each idea to cross-reference the external process.</p>
      <div className="toolbar"><label>Project<select value={project} onChange={event => setProject(event.target.value)}><option value="">All projects</option>{projects.map(item => <option key={item._id} value={item._id}>{item.title}</option>)}</select></label><label>Review status<select value={status} onChange={event => setStatus(event.target.value)}><option value="">All review statuses</option>{['draft','in_review','changes_requested','approved','rejected'].map(value => <option value={value} key={value}>{readable(value)}</option>)}</select></label><button onClick={cinemas.refresh}>Refresh</button><button onClick={() => setTab('Guide & video')}>Watch submission guide</button></div>
      <Feedback loading={cinemas.loading} error={cinemas.error} />
      {!cinemas.loading && !cinemas.error && <><div className="cinema-metrics"><article><small>Ideas</small><strong>{items.length}</strong></article><article><small>In review</small><strong>{items.filter(item => item.status === 'in_review').length}</strong></article><article><small>Approved</small><strong>{items.filter(item => item.status === 'approved').length}</strong></article><article><small>Annual planning benefit</small><strong>{money(items.reduce((sum, item) => sum + benefitTotals(item.benefits).total, 0))}</strong></article></div>
      {!groups.size && <section className="panel"><h2>Start a Cinema idea for your project</h2><p>No ideas match these filters. Create a new idea or watch the submission walkthrough to get started.</p><button onClick={() => setCreate(true)}>Create idea</button></section>}
      {[...groups].map(([key, records]) => <section key={key} className="cinema-project-group"><h2>{projects.find(item => item._id === key)?.title || 'Unlinked project / imported requests'}</h2><div className="cinema-project-cards">{records.map(cinema => {
        const stages = cinema.stages || [];
        const progress = Math.round(stages.reduce((sum, stage) => sum + stage.progress, 0) / cinemaPhases.length);
        const active = stages.find(stage => stage.status === 'in_progress' || stage.status === 'blocked') || stages.find(stage => stage.status !== 'complete');
        return <article className="panel cinema-project-card" key={cinema._id}><span className="eyebrow">{cinema.officialNumber || cinema.sourceReference?.number || cinema.number}</span><h3>{cinema.title}</h3><div className="cinema-card-status"><span className="badge">{readable(cinema.status)}</span><span className={`cinema-health health-${cinema.healthStatus}`}>{readable(cinema.healthStatus || 'not_assessed')}</span></div><p>{cinema.idea?.type || cinema.description || 'Review and complete this idea’s details.'}</p><p>{cinemaPhases.find(phase => phase.key === active?.key)?.label || (progress === 100 ? 'Lifecycle complete' : 'Submission')} · {progress}% overall</p><progress aria-label={`${cinema.title} delivery progress`} max={100} value={progress} /><small>{stages.filter(stage => stage.status === 'complete').length}/{cinemaPhases.length} phases complete · {money(benefitTotals(cinema.benefits).total)} annual estimate</small><button className="primary" onClick={() => setSelected(cinema._id)}>Open project workspace</button></article>;
      })}</div></section>)}</>}
    </>}
    </>}
    {create && <Modal title="New Cinema idea" onClose={() => setCreate(false)}><CinemaIdeaForm user={user} members={members} projects={projects} defaultProject={project} onSaved={record => { setCreate(false); setTab('Projects'); setSelected(record._id); cinemas.refresh(); }} /></Modal>}
  </section>;
}
