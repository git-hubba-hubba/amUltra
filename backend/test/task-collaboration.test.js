import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { app } from '../src/app.js';
import { hashPassword } from '../src/auth.js';
import { User, Task } from '../src/models.js';
process.env.MONGOMS_DOWNLOAD_DIR ||= join(tmpdir(), 'amethyst-mongodb-binaries');
let replica;
let users;
const clients = {};
const id = value => String(value._id || value);
before(async () => {
  replica = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(replica.getUri(), { dbName: 'task_collaboration_test' });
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
const createTask = overrides => Task.create({ organization: 'amethyst', department: 'Engineering', creator: users[0]._id, ...overrides });

test('workspace members can contribute actions and track milestones without owning the task', async () => {
  const task = await createTask({ title: 'Collaborative milestones', owner: users[0]._id });
  const taskId = id(task);
  const action = await clients.Bob.post(`/api/tasks/${taskId}/actions`).send({ title: 'Collect feedback' }).expect(201);
  assert.equal(action.body.actionItems[0].creator, id(users.find(user => user.name === 'Bob')));
  await clients.Bob.post(`/api/tasks/${taskId}/actions`).send({ title: '   ' }).expect(400);
  await clients['Foreign admin'].post(`/api/tasks/${taskId}/actions`).send({ title: 'Cross organization action' }).expect(404);
  const created = await clients.Bob.post(`/api/tasks/${taskId}/milestones`).send({ title: 'Pilot complete' }).expect(201);
  const milestoneId = created.body.milestones[0]._id;
  assert.equal(created.body.milestones[0].progress, 0);
  const path = `/api/tasks/${taskId}/milestones/${milestoneId}`;
  for (const progress of [-1, 101, 5.5, '50', null]) await clients.Bob.patch(path).send({ __v: created.body.__v, progress }).expect(400);
  const updated = await clients.Bob.patch(path).send({ __v: created.body.__v, progress: 45 }).expect(200);
  assert.equal(updated.body.milestones[0].progress, 45);
  await clients.Alice.patch(path).send({ __v: created.body.__v, progress: 10 }).expect(409);
  const complete = await clients.Alice.patch(path).send({ __v: updated.body.__v, progress: 100 }).expect(200);
  const stored = await clients.Bob.get(`/api/tasks/${taskId}`).expect(200);
  assert.equal(stored.body.milestones[0].progress, 100);
  assert.equal(stored.body.actionItems[0].title, 'Collect feedback');
  await clients.Bob.post(`/api/tasks/${taskId}/milestones`).send({ title: '' }).expect(400);
  await clients['Foreign admin'].post(`/api/tasks/${taskId}/milestones`).send({ title: 'Foreign milestone' }).expect(404);
  await clients['Foreign admin'].patch(path).send({ __v: complete.body.__v, progress: 0 }).expect(404);
  await request(app).post(`/api/tasks/${taskId}/actions`).send({ title: 'Anonymous' }).expect(401);
  await request(app).post(`/api/tasks/${taskId}/milestones`).send({ title: 'Anonymous' }).expect(401);
});
