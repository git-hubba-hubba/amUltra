import { test } from 'node:test';
import assert from 'node:assert/strict';
import { overviewFocus } from '../src/overview-focus.js';
const tasks = [{ _id:'t1', title:'Ship integration',project:'p1',status:'blocked',dueDate:'2027-01-01' },{ _id:'t2',title:'Test connection',project:'p1',status:'todo' }];
const projects = [{_id:'p1',title:'Compass',description:'Connect saved calls.\n\nSource metadata'},{_id:'unrelated',title:'Unrelated project'}];
test('weekly goals reference real tasks, blockers and deadlines without fabricated dates', () => {
  const focus=overviewFocus(tasks,projects,7);
  assert.match(focus.mission,/7 days/);assert.match(focus.mission,/Compass/);assert.doesNotMatch(focus.mission,/Unrelated/);
  assert.equal(focus.goals[0].taskId,'t1');assert.match(focus.goals[0].detail,/blocker/);assert.equal(focus.goals[0].dueDate,'2027-01-01');
  assert.match(focus.goals[1].detail,/Agree on a deadline/);
});
test('monthly goals summarize only matching project work and retain its saved objective', () => {
  const focus=overviewFocus(tasks,projects,30);assert.match(focus.mission,/30 days/);assert.equal(focus.goals.length,1);
  assert.equal(focus.goals[0].objective,'Connect saved calls.');assert.match(focus.goals[0].detail,/2 unfinished tasks/);
});
test('empty and unlinked work have useful focus without claiming delivery commitments', () => {
  assert.equal(overviewFocus([],projects,7).goals.length,0);
  assert.match(overviewFocus([],[],30).mission,/No unfinished tasks/);
  assert.equal(overviewFocus([{_id:'t',title:'Unlinked work',status:'todo'}],projects,30).goals[0].taskId,'t');
});
