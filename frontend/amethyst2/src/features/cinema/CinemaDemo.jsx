import { useEffect, useRef, useState } from 'react';
import { cinemaDemoSteps, cinemaDemoFrame } from '../../lib/cinemaDemo';
import { cinemaPhases, readable } from '../../lib/cinema';
import { CinemaPhaseStrip } from './CinemaTimeline';
import { BenefitSummary } from './CinemaWorkspace';
import { Readiness } from './CinemaReviews';
import './CinemaDemo.css';

export default function CinemaDemo({ onClose, onCreate }) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const strip = useRef(null);
  const frame = cinemaDemoFrame(index);
  const { step, cinema, complete, overallProgress, files } = frame;
  const isPlaying = playing && !complete;
  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setTimeout(() => setIndex(current => Math.min(current + 1, cinemaDemoSteps.length - 1)), 6000);
    return () => window.clearTimeout(timer);
  }, [isPlaying, index]);
  useEffect(() => {
    const track = strip.current?.querySelector('.cinema-phase-strip');
    const active = track?.querySelector('[aria-pressed="true"]');
    if (!track || !active) return;
    const left = active.offsetLeft - track.offsetLeft - (track.clientWidth - active.clientWidth) / 2;
    track.scrollTo({ left: Math.max(0, left), behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }, [step.phase]);
  function go(position) { setPlaying(false); setIndex(position); }
  function play() { if (complete) setIndex(0); setPlaying(!isPlaying); }
  return <section className="cinema-demo" aria-label="Cinema demo walkthrough">
    <div className="section-heading"><div><span className="badge">DEMO · SAMPLE PROJECT</span><h2>From idea to completion</h2><p>Follow a sample Cinema submission and its delivery timeline. All demo changes stay in this walkthrough.</p></div><button onClick={onClose}>Exit demo</button></div>
    <div className="cinema-demo-controls" aria-label="Demo playback controls"><button className="primary" onClick={play}>{isPlaying ? 'Pause demo' : complete ? 'Replay demo' : 'Play demo'}</button><button disabled={index === 0} onClick={() => go(index - 1)}>Previous step</button><button disabled={complete} onClick={() => go(index + 1)}>Next step</button><button disabled={index === 0 && !playing} onClick={() => go(0)}>Restart demo</button><span>Step {index + 1} of {cinemaDemoSteps.length}{isPlaying ? ' · Advances every 6 seconds' : ' · Manual navigation'}</span></div>
    <div className="cinema-metrics"><article><small>Sample delivery progress</small><strong>{overallProgress}%</strong><progress aria-label="Demo overall delivery progress" value={overallProgress} max={100} /></article><article><small>Phases complete</small><strong>{cinema.stages.filter(stage => stage.status === 'complete').length} / {cinemaPhases.length}</strong></article><article><small>Sample review status</small><strong>{readable(cinema.status)}</strong></article></div>
    <div ref={strip}><CinemaPhaseStrip cinema={cinema} selected={step.phase} onSelect={key => go(cinemaDemoSteps.findIndex(item => item.phase === key))} /></div>
    <div className="cinema-demo-layout">
      <nav className="cinema-demo-steps" aria-label="Walkthrough steps"><ol>{cinemaDemoSteps.map((item, position) => <li key={item.key}><button aria-current={index === position ? 'step' : undefined} onClick={() => go(position)}><span aria-hidden="true">{position < index ? '✓' : position + 1}</span>{item.title}</button></li>)}</ol></nav>
      <div className="cinema-demo-content">
        <section className={`panel cinema-demo-instruction ${complete ? 'cinema-demo-complete' : ''}`} aria-live="polite" aria-atomic="true"><span className="eyebrow">{cinemaPhases[frame.phaseIndex].label} · Demo step {index + 1}</span><h3>{step.title}</h3><p>{step.action}</p><ul>{step.details.map(detail => <li key={detail}>{detail}</li>)}</ul>{complete && <div className="button-row"><button className="primary" onClick={onCreate}>Create a real idea</button><button onClick={() => { setIndex(0); setPlaying(true); }}>Replay walkthrough</button></div>}</section>
        {step.view === 'idea' && <section className="panel"><h3>Sample idea form</h3><div className="cinema-form-grid">{[['Project','Sample customer care project'],['Idea name',cinema.title],['Idea type',cinema.idea.type],['Line of business',cinema.idea.lineOfBusiness],['Problem',cinema.idea.problem],['Proposed solution',cinema.idea.solution],['Systems impacted',cinema.idea.systems],['Network impact',cinema.idea.networkImpact]].map(([label, value]) => <label key={label}>{label}<input readOnly value={value} /></label>)}</div><p>In a real submission, complete all required idea fields and save a draft.</p></section>}
        {step.view === 'benefits' && <BenefitSummary benefits={cinema.benefits} />}
        {step.view === 'documents' && <section className="panel"><h3>Sample documents and review chain</h3><p>Document attached in demo: <strong>{files[0].filename}</strong></p><ol>{cinema.steps.map(review => <li key={review.reviewer}>{review.label} · {review.reviewer}</li>)}</ol><p>The sample is an automation idea. A maintenance idea would also need its capital risks, benefits, and maintenance quote.</p></section>}
        {step.view === 'review' && <section className="panel"><h3>Sample approval chain</h3><ol className="cinema-review-chain">{cinema.steps.map((review, position) => <li key={review.reviewer}><strong>{review.label}</strong> · {readable(review.status)}{review.status === 'pending' && (position === 0 || cinema.steps[position - 1].status === 'approved') ? ' · Current reviewer in demo' : ''}</li>)}</ol><p>Approval decisions and delivery phase progress are recorded separately.</p></section>}
        {step.view === 'phase' && <section className="panel"><h3>{cinemaPhases[frame.phaseIndex].label} in the real portal</h3><ul>{cinemaPhases[frame.phaseIndex].steps.map(item => <li key={item}>{item}</li>)}</ul><div className="cinema-demo-phase-preview"><span>Sample phase progress · {step.progress}%</span><progress aria-label="Current demo phase progress" value={step.progress} max={100} /></div><p>Open Timeline, select this phase, enter its status, progress, target date, and notes, then choose Save phase progress. Dates and progress come from your team.</p></section>}
        {!complete && <Readiness cinema={cinema} files={files} />}
        <details className="panel"><summary>Sample progression history ({index + 1} steps)</summary><ol className="cinema-history">{cinemaDemoSteps.slice(0, index + 1).map(item => <li key={item.key}><strong>{item.title}</strong><p>{item.action}</p></li>)}</ol></details>
      </div>
    </div>
    <div className="cinema-demo-footer"><span>{complete ? 'Sample project complete · all phases at 100%.' : `${step.title} · Step ${index + 1} of ${cinemaDemoSteps.length}`}</span><button disabled={index === 0} onClick={() => go(index - 1)}>Back</button>{complete ? <button onClick={onClose}>Finish demo</button> : <button className="primary" onClick={() => go(index + 1)}>Continue demo</button>}</div>
  </section>;
}
