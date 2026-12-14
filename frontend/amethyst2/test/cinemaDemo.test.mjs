import test from 'node:test';
import assert from 'node:assert/strict';
import { cinemaDemoSteps, cinemaDemoFrame } from '../src/lib/cinemaDemo.js';
import { cinemaPhases, submissionChecklist } from '../src/lib/cinema.js';

test('walkthrough advances through every source phase and reaches complete delivery', () => {
  const visited = [...new Set(cinemaDemoSteps.map(step => step.phase))];
  assert.deepEqual(visited, cinemaPhases.map(phase => phase.key));
  const frames = cinemaDemoSteps.map((_, index) => cinemaDemoFrame(index));
  for (let i = 1; i < frames.length; i++) assert.ok(frames[i].overallProgress >= frames[i - 1].overallProgress);
  for (const frame of frames) {
    assert.ok(frame.cinema.stages.slice(0, frame.phaseIndex).every(stage => stage.status === 'complete' && stage.progress === 100));
    assert.ok(frame.cinema.stages.slice(frame.phaseIndex + 1).every(stage => stage.status === 'not_started' && stage.progress === 0));
  }
  const complete = frames.at(-1);
  assert.equal(complete.overallProgress, 100);
  assert.equal(complete.complete, true);
  assert.equal(complete.cinema.stages.filter(stage => stage.status === 'complete').length, 10);
});

test('demo teaches readiness before submission and keeps review separate from delivery completion', () => {
  const draft = cinemaDemoFrame(0);
  assert.equal(draft.cinema.status, 'draft');
  assert.ok(submissionChecklist(draft.cinema, draft.files).some(item => !item.done));
  const submitted = cinemaDemoFrame(cinemaDemoSteps.findIndex(step => step.key === 'submitted'));
  assert.ok(submissionChecklist(submitted.cinema, submitted.files).every(item => item.done));
  assert.equal(submitted.cinema.status, 'in_review');
  const estimated = cinemaDemoFrame(cinemaDemoSteps.findIndex(step => step.key === 'estimation'));
  assert.equal(estimated.cinema.status, 'approved');
  assert.ok(estimated.overallProgress < 100);
  assert.equal(estimated.complete, false);
});

test('restarting creates fresh sample state without task identities, dates, or persisted records', () => {
  const changed = cinemaDemoFrame(0);
  changed.cinema.stages[0].progress = 99;
  const restarted = cinemaDemoFrame(0);
  assert.equal(restarted.cinema.stages[0].progress, 10);
  assert.equal(restarted.cinema._id, undefined);
  assert.ok(restarted.cinema.stages.every(stage => !stage.targetDate && !stage.completedAt));
  assert.equal(cinemaDemoFrame(-1).index, 0);
  assert.equal(cinemaDemoFrame(1000).complete, true);
});
