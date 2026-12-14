import { useRef, useState } from 'react';

const chapters = [[0, 'Introduction'], [18, 'Idea submission fields'], [50, 'Choose an idea type'], [75, 'Benefit calculations'], [100, 'Savings types'], [175, 'Productivity estimates'], [225, 'Maintenance risks & benefits'], [250, 'Submit for review']];
export default function CinemaGuide() {
  const player = useRef(null);
  const [error, setError] = useState(false);
  function seek(seconds) { if (player.current) { player.current.currentTime = seconds; player.current.focus(); } }
  return <section className="cinema-guide">
    <div className="section-heading"><div><h2>CINEMA submission guide</h2><p>Capital Innovation Execution & Management · new idea intake and delivery tracking.</p></div><a href="/api/cinema-guide/submission-guide.docx" download>Download job aid · v3.0</a></div>
    <video ref={player} poster="/api/cinema-guide/walkthrough-poster.jpg" controls playsInline preload="metadata" aria-label="CINEMA New Idea Submission walkthrough" onError={() => setError(true)}><source src="/api/cinema-guide/walkthrough.mp4" type="video/mp4" />Your browser does not support this video. <a href="/api/cinema-guide/walkthrough.mp4">Open the video</a>.</video>
    {error && <p role="alert">The video could not be loaded. <a href="/api/cinema-guide/walkthrough.mp4">Open the guide video directly</a> or use the job aid.</p>}
    <div className="cinema-chapters" aria-label="Video chapters">{chapters.map(([time, label]) => <button key={time} onClick={() => seek(time)}>{Math.floor(time / 60)}:{String(time % 60).padStart(2, '0')} · {label}</button>)}</div>
    <details className="panel"><summary>Quick start and submission requirements</summary><ol><li>Create an idea for the related project and complete the required idea fields.</li><li>Choose the idea type. Automation / ASET ideas and capital funding requests need a benefit calculation.</li><li>Maintenance capital requests need specific risks, business benefits, and an attached maintenance quote.</li><li>Add the review chain, check readiness, then choose Submit for review.</li><li>Track review decisions and update project phase progress, notes, and target dates.</li></ol><p>The job aid describes the external CINEMA confirmation email. This portal saves and routes requests within Amethyst. Record the official Cinema ID and link to track an external submission.</p></details>
    <details className="panel"><summary>Source screenshots: forms, process diagram, and benefit totals</summary><div className="cinema-reference-grid">{[['idea','Idea form'],['process','Process timeline'],['benefits','Benefit calculations']].map(([key, label]) => <figure key={key}><a href={`/api/cinema-guide/${key}-reference.jpg`} target="_blank" rel="noreferrer"><img src={`/api/cinema-guide/${key}-reference.jpg`} alt={`Supplied CINEMA ${label.toLowerCase()} reference`} loading="lazy" /></a><figcaption>{label} · open to view full size</figcaption></figure>)}</div></details>
  </section>;
}
