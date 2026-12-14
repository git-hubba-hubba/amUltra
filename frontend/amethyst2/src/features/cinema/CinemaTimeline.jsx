import { useState } from 'react';
import { ActionForm } from '../workspace/shared';
import { cinemaPhases, initialCinemaStages, progressStates, readable } from '../../lib/cinema';

export function CinemaPhaseStrip({ cinema, selected, onSelect }) {
  const stages = cinema.stages?.length ? cinema.stages : initialCinemaStages();
  return <ol className="cinema-phase-strip" aria-label="CINEMA delivery phases">{cinemaPhases.map((phase, index) => {
    const stage = stages.find(item => item.key === phase.key) || { status: 'not_started', progress: 0 };
    return <li key={phase.key} className={`phase-${stage.status}`}><button type="button" aria-pressed={selected === phase.key} onClick={() => onSelect?.(phase.key)}><span className="cinema-phase-number">{index + 1}</span><strong>{phase.label}</strong><span>{readable(stage.status)} · {stage.progress}%</span><progress aria-label={`${phase.label} progress`} value={stage.progress} max={100} /></button></li>;
  })}</ol>;
}
export default function CinemaTimeline({ cinema, canManage, onSaved, initialPhase }) {
  const [selected, setSelected] = useState(initialPhase || cinema.stages?.find(stage => stage.status !== 'complete')?.key || 'submission');
  const phase = cinemaPhases.find(item => item.key === selected);
  const stage = cinema.stages?.find(item => item.key === selected) || initialCinemaStages().find(item => item.key === selected);
  const [status, setStatus] = useState(null);
  function select(key) { setSelected(key); setStatus(null); }
  const currentStatus = status || stage.status;
  return <section>
    <h3>Delivery timeline</h3><p>Select a phase to view its steps, record progress, and set a target date. Dates and completion are entered by your team.</p>
    <CinemaPhaseStrip cinema={cinema} selected={selected} onSelect={select} />
    <section className="panel"><h3>{phase.label}</h3><ul>{phase.steps.map(step => <li key={step}>{step}</li>)}</ul>
      {canManage ? <ActionForm key={`${cinema.__v}:${selected}`} path={`/cinemas/${cinema._id}/stages/${selected}`} method="PATCH" submitLabel="Save phase progress" onSaved={onSaved} transform={values => ({ ...values, __v: cinema.__v, progress: Number(values.progress) })}>
        <div className="cinema-form-grid"><label>Phase status<select aria-label="Phase status" name="status" value={currentStatus} onChange={event => setStatus(event.target.value)}>{progressStates.map(value => <option key={value} value={value}>{readable(value)}</option>)}</select></label>
          <label>Progress (%)<input name="progress" type="number" required min={0} max={100} step={1} defaultValue={stage.progress} /></label>
          <label>Target date<input name="targetDate" type="date" defaultValue={stage.targetDate?.slice(0, 10) || ''} /></label>
          <label className="cinema-full-width">Phase notes<textarea name="notes" rows={4} maxLength={10000} defaultValue={stage.notes} /></label></div>
        <small>Complete saves 100%; not started saves 0%. Other statuses stay below 100%.</small>
      </ActionForm> : <><p>{readable(stage.status)} · {stage.progress}% · Target: {stage.targetDate ? new Date(stage.targetDate).toLocaleDateString(undefined, { timeZone: 'UTC' }) : 'Not set'}</p><p className="preserve">{stage.notes || 'No phase notes yet.'}</p></>}
      {stage.completedAt && <p>Completed {new Date(stage.completedAt).toLocaleString()}</p>}
    </section>
    <h3>Phase schedule</h3><div className="table-scroll"><table><thead><tr><th>Phase</th><th>Status</th><th>Progress</th><th>Target</th><th>Completed</th></tr></thead><tbody>{(cinema.stages?.length ? cinema.stages : initialCinemaStages()).map(item => <tr key={item.key}><td>{cinemaPhases.find(phase => phase.key === item.key)?.label}</td><td>{readable(item.status)}</td><td>{item.progress}%</td><td>{item.targetDate?.slice(0,10) || 'Not set'}</td><td>{item.completedAt ? new Date(item.completedAt).toLocaleDateString() : '—'}</td></tr>)}</tbody></table></div>
  </section>;
}
