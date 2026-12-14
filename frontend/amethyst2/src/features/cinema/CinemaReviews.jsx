import { useState } from 'react';
import { ActionForm, Members } from '../workspace/shared';
import { readable, submissionChecklist } from '../../lib/cinema';

export function Readiness({ cinema, files }) {
  const checklist = submissionChecklist(cinema, files);
  const complete = checklist.filter(item => item.done).length;
  return <section className="cinema-readiness"><h3>Submission readiness · {complete}/{checklist.length}</h3><progress aria-label="Submission readiness" value={complete} max={checklist.length} /><ul>{checklist.map(item => <li key={item.label}><span aria-label={item.done ? 'Complete' : 'Needed'}>{item.done ? '✓' : '○'}</span> {item.label}{item.applicable === false && ' (not required for this idea)'}</li>)}</ul></section>;
}
function ReviewerForm({ cinema, members, onSaved }) {
  const [reviewers, setReviewers] = useState(cinema.steps.length ? cinema.steps.map(step => step.reviewer) : ['']);
  return <ActionForm path={`/cinemas/${cinema._id}/reviewers`} onSaved={onSaved} submitLabel="Save review chain" transform={() => ({ reviewers })}><h3>Reviewers in approval order</h3>{reviewers.map((reviewer, index) => <label key={index}>Step {index + 1}<select required value={reviewer} onChange={event => setReviewers(current => current.map((value, i) => i === index ? event.target.value : value))}><option value="">Choose reviewer</option>{members.filter(member => member.status === 'active' && member.loginEnabled !== false).map(member => <option key={member._id} value={member._id}>{member.name}</option>)}</select></label>)}<div className="button-row"><button type="button" disabled={reviewers.length >= 20} onClick={() => setReviewers(current => [...current, ''])}>Add review step</button><button type="button" disabled={reviewers.length <= 1} onClick={() => setReviewers(current => current.slice(0, -1))}>Remove last step</button></div></ActionForm>;
}
export default function CinemaReviews({ cinema, user, members, files, canManage, onSaved }) {
  const name = id => members.find(member => member._id === id)?.name || 'Member';
  const ready = cinema.portalVersion !== 1 || submissionChecklist(cinema, files).every(item => item.done);
  const activeReviewer = cinema.steps[cinema.currentStep]?.reviewer;
  const canDecide = cinema.status === 'in_review' && (activeReviewer === user._id || (user.role === 'admin' && (user.department === '*' || user.department === cinema.department)) || user.projectAdminIds?.includes(cinema.project));
  return <section><h3>Idea review status</h3><p><strong>{readable(cinema.status)}</strong> · Round {cinema.round}</p>
    <Readiness cinema={cinema} files={files} />
    <ol className="cinema-review-chain">{cinema.steps.map((step, index) => <li key={step._id}><strong>{name(step.reviewer)}</strong> · {readable(step.status)}{cinema.status === 'in_review' && index === cinema.currentStep ? ' · Current reviewer' : ''}</li>)}</ol>
    {canManage && cinema.status === 'draft' && <ReviewerForm cinema={cinema} members={members} onSaved={onSaved} />}
    {canManage && ['draft','changes_requested'].includes(cinema.status) && (ready ? <ActionForm path={`/cinemas/${cinema._id}/submit`} onSaved={onSaved} submitLabel={cinema.status === 'changes_requested' ? 'Resubmit for review' : 'Submit for review'}><p>Submit this saved idea to the Amethyst approval chain. Earlier rounds are retained when you resubmit.</p></ActionForm> : <p className="cinema-callout">Complete the readiness checklist, save the idea, upload any required quote, and add reviewers before submitting.</p>)}
    {canDecide && <ActionForm path={`/cinemas/${cinema._id}/decision`} onSaved={onSaved} submitLabel="Save review decision"><label>Decision<select name="decision"><option value="approved">Approve current step</option><option value="changes_requested">Request changes</option><option value="rejected">Reject</option><option value="handoff">Hand off to another reviewer</option></select></label><label>Recipient (for handoff)<Members members={members.filter(member => member.loginEnabled !== false)} name="reviewer" required={false} /></label><label>Reason<textarea name="reason" required maxLength={10000} /></label></ActionForm>}
    <h3>Decision timeline</h3>{!cinema.history.length && <p>No decisions yet.</p>}<ol className="cinema-history">{cinema.history.map(entry => <li key={entry._id}><strong>{readable(entry.event)}</strong> · {name(entry.actor)}<time dateTime={entry.at}>{new Date(entry.at).toLocaleString()}</time><p>{entry.reason}</p>{entry.to && <p>Handed off to {name(entry.to)}</p>}</li>)}</ol>
    {!!cinema.previousRounds?.length && <details><summary>Previous review rounds ({cinema.previousRounds.length})</summary>{cinema.previousRounds.map(round => <article className="note" key={round.round}><h4>Round {round.round}</h4><p className="preserve">{round.rubric}</p>{round.submission && <p>{round.submission.benefits?.length || 0} benefit calculations retained in this round.</p>}</article>)}</details>}
  </section>;
}
