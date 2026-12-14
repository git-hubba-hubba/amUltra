import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { app } from '../src/app.js';
import { hashPassword } from '../src/auth.js';
import { User, Task, Project, Cinema, File } from '../src/models.js';
process.env.MONGOMS_DOWNLOAD_DIR ||= join(tmpdir(), 'amethyst-mongodb-binaries');
let replica;
let users;
const clients = {};
const id = value => String(value._id || value);
before(async () => {
  replica = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(replica.getUri(), { dbName: 'cinema_portal_test' });
  users = await User.create([
    { name: 'Alice', email: 'alice@collaboration.test', organization: 'amethyst' },
    { name: 'Bob', email: 'bob@collaboration.test', organization: 'amethyst' },
    { name: 'Foreign admin', email: 'foreign@collaboration.test', organization: 'other-org', role: 'admin' },
  ].map(user => ({ ...user, department: 'Engineering', passwordHash: hashPassword('test-only-strong-password') })));
  for (const user of users) {
    const client = request.agent(app);
    await client.post('/api/auth/login').send({ email: user.email, password: 'test-only-strong-password' }).expect(200);
    clients[user.name] = client;
  }
}, { timeout: 180000 });
after(async () => { await mongoose.disconnect(); if (replica) await replica.stop(); });

import { ideaFields, initialCinemaStages } from '../../shared/cinema.js';
let project;
const completeIdea = type => ({ ...Object.fromEntries(ideaFields.filter(field => field[2]).map(([key]) => [key, 'Documented business detail'])), type, networkImpact: 'Both', fundingRequested: false });
const benefit = { name: 'Productivity estimate', savingsType: 'Productivity Savings', vp: 'VP', kpiSource: 'Team baseline', volumePerMonth: 100, minutesSaved: 10, hourlyRate: 50 };
async function createIdea(overrides = {}) {
  project ||= await Project.create({ organization: 'amethyst', department: 'Engineering', creator: users[0]._id, title: 'Portal project' });
  return (await clients.Alice.post('/api/cinemas').send({ portalVersion: 1, title: 'Structured idea', department: 'Engineering', project: id(project), reviewers: [], ...overrides }).expect(201)).body;
}

test('guided ideas save incomplete drafts and gate submission on required forms and benefits', async () => {
 const draft = await createIdea();
 assert.equal(draft.stages.length, 10);
 assert.equal(draft.status, 'draft');
 const url = `/api/cinemas/${draft._id}`;
 await clients.Alice.post(`${url}/submit`).send({}).expect(400);
 await clients.Bob.patch(`${url}/portal`).send({ __v: draft.__v, idea: completeIdea('Process Only') }).expect(403);
 const saved = await clients.Alice.patch(`${url}/portal`).send({ __v: draft.__v, idea: completeIdea('Automation - New Enhancement') }).expect(200);
 await clients.Alice.patch(`${url}/portal`).send({ __v: draft.__v, healthNotes: 'Stale edit' }).expect(409);
 await clients.Alice.post(`${url}/reviewers`).send({ reviewers: [id(users[1])] }).expect(200);
 await clients.Alice.post(`${url}/submit`).send({}).expect(400);
 const latest = (await clients.Alice.get(url).expect(200)).body;
 const ready = await clients.Alice.patch(`${url}/portal`).send({ __v: latest.__v, benefits: [benefit] }).expect(200);
 assert.equal(ready.body.benefits[0].name, benefit.name);
 const submitted = await clients.Alice.post(`${url}/submit`).send({}).expect(200);
 assert.equal(submitted.body.status, 'in_review');
 assert.equal(submitted.body.submissionSnapshot.benefits.length, 1);
 await clients.Alice.patch(`${url}/portal`).send({ __v: submitted.body.__v, benefits: [] }).expect(409);
 const decision = await clients.Bob.post(`${url}/decision`).send({ decision: 'changes_requested', reason: 'Add scope' }).expect(200);
 await clients.Alice.patch(`${url}/portal`).send({ __v: decision.body.__v, rubric: 'Expanded scope' }).expect(200);
 const resubmitted = await clients.Alice.post(`${url}/submit`).send({}).expect(200);
 assert.equal(resubmitted.body.round, 2);
 assert.equal(resubmitted.body.previousRounds[0].submission.benefits[0].name, benefit.name);
});

test('maintenance capital requires risk and benefits plus a typed quote, retaining document versions', async () => {
 const draft = await createIdea({ idea: { ...completeIdea('Maintenance - PC Only'), fundingRequested: true, riskBenefits: 'Without replacement, downtime. Benefit: continuity.' }, benefits: [{ name: 'Avoid downtime', savingsType: 'Cost Avoidance', vp: 'VP', kpiSource: 'Quote', annualGross: 1000 }], reviewers: [id(users[1])] });
 const url = `/api/cinemas/${draft._id}`;
 await clients.Alice.post(`${url}/submit`).send({}).expect(400);
 await clients.Bob.post(`${url}/documents`).field('kind','maintenance_quote').attach('file',Buffer.from('quote'),'quote.txt').expect(403);
 await clients.Alice.post(`${url}/documents`).field('kind','supporting').attach('file',Buffer.from('support'),'support.txt').expect(201);
 await clients.Alice.post(`${url}/submit`).send({}).expect(400);
 const quote = await clients.Alice.post(`${url}/documents`).field('kind','maintenance_quote').attach('file',Buffer.from('capital quote'),'quote.txt').expect(201);
 assert.equal(quote.body.version, 2);
 const files = await clients.Alice.get(`${url}/files`).expect(200);
 assert.equal(files.body.length, 2);
 assert.equal(files.body[0].bytes, undefined);
 await clients.Alice.post(`${url}/submit`).send({}).expect(200);
 await clients.Alice.post(`${url}/documents`).field('kind','maintenance_quote').attach('file',Buffer.from('changed'),'changed.txt').expect(409);
 await clients['Foreign admin'].get(`/api/files/${quote.body._id}`).expect(404);
});

test('phase schedules and progress persist with validation, stale-write protection, and scoped access', async () => {
 const draft = await createIdea();
 const url = `/api/cinemas/${draft._id}`;
 const body = { __v: draft.__v, status: 'complete', progress: 100, targetDate: '2027-01-15', notes: 'Evaluation completed' };
 await clients.Bob.patch(`${url}/stages/evaluation`).send(body).expect(403);
 await clients['Foreign admin'].patch(`${url}/stages/evaluation`).send(body).expect(404);
 await clients.Alice.patch(`${url}/stages/evaluation`).send({ ...body, progress: 101 }).expect(400);
 await clients.Alice.patch(`${url}/stages/evaluation`).send({ ...body, targetDate: '2027-02-31' }).expect(400);
 const saved = await clients.Alice.patch(`${url}/stages/evaluation`).send(body).expect(200);
 const stage = saved.body.stages.find(stage => stage.key === 'evaluation');
 assert.equal(stage.progress, 100);
 assert.ok(stage.completedAt);
 assert.equal(stage.targetDate.slice(0,10), '2027-01-15');
 await clients.Alice.patch(`${url}/stages/evaluation`).send(body).expect(409);
 const reopened = await clients.Alice.patch(`${url}/stages/evaluation`).send({ ...body, __v: saved.body.__v, status: 'blocked', progress: 40 }).expect(200);
 assert.equal(reopened.body.stages.find(stage => stage.key === 'evaluation').completedAt, null);
 assert.equal(reopened.body.stages.find(stage => stage.key === 'evaluation').progress, 40);
 assert.equal(reopened.body.status, 'draft');
 const fetched = await clients.Alice.get(url).expect(200);
 assert.equal(fetched.body.stages.find(stage => stage.key === 'evaluation').notes, body.notes);
});

test('benefits and official reference links are validated, and guide media is authenticated and seekable', async () => {
 await createIdea({ officialUrl: 'https://example.test/idea' });
 const invalid = { portalVersion: 1, title: 'Invalid benefit', department: 'Engineering', project: id(project), benefits: [{ ...benefit, opportunityPercent: 200 }] };
 await clients.Alice.post('/api/cinemas').send(invalid).expect(400);
 await clients.Alice.post('/api/cinemas').send({ ...invalid, benefits: [], officialUrl: 'javascript:alert(1)' }).expect(400);
 await request(app).get('/api/cinema-guide/walkthrough.mp4').expect(401);
 const video = await clients.Alice.get('/api/cinema-guide/walkthrough.mp4').set('Range','bytes=0-31').expect(206);
 assert.match(video.headers['content-type'], /video\/mp4/);
 assert.match(video.headers['content-range'], /bytes 0-31\//);
 assert.match(video.headers['cache-control'], /private/);
 await clients.Alice.get('/api/cinema-guide/submission-guide.docx').expect(200);
 await clients.Alice.get('/api/cinema-guide/idea-reference.jpg').expect(200);
 await clients.Alice.get('/api/cinema-guide/walkthrough-poster.jpg').expect(200);
 await clients.Alice.get('/api/cinema-guide/unknown').expect(404);
});
