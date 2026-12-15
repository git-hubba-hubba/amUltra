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

test('Most recent orders by creation time across completion states and pagination', async () => {
 const oldest = await createTask({ title: 'Sort sample oldest', priority: 'Critical', createdAt: new Date('2026-01-01T00:00:00Z'), dueDate: new Date('2027-03-01T00:00:00Z') });
 const middle = await createTask({ title: 'Sort sample middle', priority: 'Low', createdAt: new Date('2026-01-02T00:00:00Z'), dueDate: new Date('2027-01-01T00:00:00Z') });
 const newest = await createTask({ title: 'Sort sample newest completed', status: 'done', createdAt: new Date('2026-01-03T00:00:00Z'), dueDate: new Date('2026-12-01T00:00:00Z') });
 const path = '/api/tasks?q=Sort%20sample&sort=recent&completion=all&limit=2';
 const first = await clients.Alice.get(path).expect(200);
 assert.deepEqual(first.body.items.map(task => task._id), [id(newest), id(middle)]);
 assert.equal(first.body.pages, 2);
 const second = await clients.Alice.get(`${path}&page=2`).expect(200);
 assert.deepEqual(second.body.items.map(task => task._id), [id(oldest)]);
 const active = await clients.Alice.get('/api/tasks?q=Sort%20sample&sort=recent').expect(200);
 assert.deepEqual(active.body.items.map(task => task._id), [id(middle), id(oldest)]);
 const priority = await clients.Alice.get('/api/tasks?q=Sort%20sample&sort=priority&completion=all').expect(200);
 assert.deepEqual(priority.body.items.map(task => task._id), [id(oldest), id(middle), id(newest)]);
 const due = await clients.Alice.get('/api/tasks?q=Sort%20sample&sort=date&completion=all').expect(200);
 assert.deepEqual(due.body.items.map(task => task._id), [id(middle), id(oldest), id(newest)]);
});

test('task collaborators can assign several members, choose an owner, and retain scoped access checks', async () => {
 const task = await createTask({ title: 'Collaborative assignment', owner: users[0]._id });
 const url = `/api/tasks/${id(task)}`;
 await clients.Bob.post(`${url}/assign`).send({ assignees: [id(users[1])], __v: task.__v }).expect(403);
 const assigned = await clients.Alice.post(`${url}/assign`).send({ assignees: [id(users[0]), id(users[1]), id(users[1])], __v: task.__v }).expect(200);
 assert.deepEqual(assigned.body.assignees, [id(users[0]), id(users[1])]);
 assert.equal(assigned.body.owner, id(users[0]));
 for (const name of ['Alice', 'Bob']) {
  const queue = await clients[name].get('/api/queue').expect(200);
  assert.ok(queue.body.some(item => item._id === id(task)));
 }
 await clients.Alice.post(`${url}/assign`).send({ assignees: [id(users[0])], __v: task.__v }).expect(409);
 await clients.Bob.post(`${url}/assign`).send({ assignees: [], __v: assigned.body.__v }).expect(400);
 await clients.Bob.post(`${url}/assign`).send({ assignees: [id(users[2])], __v: assigned.body.__v }).expect(400);
 await clients['Foreign admin'].post(`${url}/assign`).send({ assignees: [id(users[2])] }).expect(404);
 const ownerChanged = await clients.Bob.post(`${url}/assign`).send({ assignees: [id(users[1]), id(users[0])], __v: assigned.body.__v }).expect(200);
 assert.equal(ownerChanged.body.owner, id(users[1]));
 assert.deepEqual(ownerChanged.body.assignees, [id(users[1]), id(users[0])]);
 await clients.Bob.patch(url).send({ __v: ownerChanged.body.__v, priority: 'Critical', assignees: ownerChanged.body.assignees }).expect(403);
 const edited = await clients.Bob.patch(url).send({ __v: ownerChanged.body.__v, assignees: [id(users[0]), id(users[1])] }).expect(200);
 assert.equal(edited.body.owner, id(users[0]));
 assert.equal(edited.body.assignmentHistory.length, 3);
});
