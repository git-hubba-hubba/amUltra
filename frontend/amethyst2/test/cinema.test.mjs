import test from 'node:test';
import assert from 'node:assert/strict';
import { cinemaPhases, initialCinemaStages, benefitValue, benefitTotals, submissionChecklist, ideaFields } from '../src/lib/cinema.js';

test('Cinema phases match the supplied ten-phase process without inventing dates', () => {
  assert.equal(cinemaPhases.length, 10);
  assert.deepEqual(cinemaPhases.slice(0, 4).map(phase => phase.key), ['submission','evaluation','estimation','funding']);
  const stages = initialCinemaStages();
  assert.equal(stages.length, 10);
  assert.ok(stages.every(stage => stage.progress === 0 && stage.status === 'not_started' && !stage.targetDate));
});
test('benefit planning uses entered allocations and a configurable revenue margin', () => {
  const productivity = { savingsType: 'Productivity Savings', volumePerMonth: 100, minutesSaved: 60, hourlyRate: 10, resourcePercent: 50, opportunityPercent: 50, vpBenefitPercent: 50, savedFte: 0.5 };
  assert.equal(benefitValue(productivity), 1500);
  const revenue = { savingsType: 'Revenue Growth', annualGross: 10000 };
  assert.equal(benefitValue(revenue), 3500);
  assert.equal(benefitValue({ ...revenue, marginPercent: 20 }), 2000);
  const totals = benefitTotals([productivity, revenue]);
  assert.equal(totals.total, 5000);
  assert.equal(totals.count, 2);
  assert.equal(totals.savedFte, 0.5);
  assert.equal(totals.byType['Cost Avoidance'], 0);
});
test('submission checklist requires idea details, benefits, and maintenance quote as applicable', () => {
  const idea = { ...Object.fromEntries(ideaFields.filter(field => field[2]).map(([key]) => [key, 'Details'])), networkImpact: 'Both', type: 'Process Only' };
  const cinema = { title: 'Idea', project: 'project', idea, steps: [{ reviewer: 'person' }], benefits: [] };
  assert.ok(submissionChecklist(cinema).every(item => item.done));
  const automation = { ...cinema, idea: { ...idea, type: 'Automation - New Enhancement' } };
  assert.ok(submissionChecklist(automation).some(item => item.label === 'Benefit calculation' && !item.done));
  const maintenance = { ...cinema, idea: { ...idea, type: 'Maintenance - PC Only', fundingRequested: true, riskBenefits: 'Capital risk and benefits' }, benefits: [{}] };
  assert.ok(submissionChecklist(maintenance).some(item => !item.done));
  assert.ok(submissionChecklist(maintenance, [{ kind: 'maintenance_quote' }]).every(item => item.done));
});
