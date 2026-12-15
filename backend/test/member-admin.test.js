import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { app } from '../src/app.js';
import { hashPassword } from '../src/auth.js';
import { User, Project, ProjectAccess, Audit } from '../src/models.js';

process.env.MONGOMS_DOWNLOAD_DIR ||= join(tmpdir(), 'amethyst-mongodb-binaries');
let replica;
let users;
const clients = {};
const id = user => String(user._id);
before(async () => {
 replica = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
 await mongoose.connect(replica.getUri(), { dbName: 'member_admin_test' });
 users = await User.create([
  { name: 'Workspace admin', role: 'admin', department: '*' },
  { name: 'Department admin', role: 'admin' },
  { name: 'Alice' }, { name: 'Bob' },
  { name: 'Finance member', department: 'Finance' },
  { name: 'Directory member', loginEnabled: false },
  { name: 'Foreign admin', organization: 'other-org', role: 'admin', department: '*' },
 ].map((user, index) => ({ organization: 'amethyst', department: 'Engineering', email: `member-admin-${index}@example.test`, passwordHash: hashPassword('member-admin-test-password'), ...user })));
 for (const user of users.filter(user => user.loginEnabled !== false)) {
  const client = request.agent(app);
  await client.post('/api/auth/login').send({ email: user.email, password: 'member-admin-test-password' }).expect(200);
  clients[user.name] = client;
 }
}, { timeout: 180000 });
after(async () => { await mongoose.disconnect(); if (replica) await replica.stop(); });
const person = name => users.find(user => user.name === name);
const endpoint = name => `/api/members/${id(person(name))}/admin`;

test('members, anonymous callers, and project administrators cannot grant department admin permissions', async () => {
 await request(app).post(endpoint('Alice')).expect(401);
 await clients.Alice.post(endpoint('Alice')).expect(403);
 await clients.Alice.post(endpoint('Bob')).expect(403);
 const project = await Project.create({ title: 'Managed project', organization: 'amethyst', department: 'Engineering', creator: person('Workspace admin')._id });
 await ProjectAccess.create({ organization: 'amethyst', project: project._id, user: person('Alice')._id, reviewer: person('Workspace admin')._id, status: 'approved' });
 await clients.Alice.post(endpoint('Bob')).expect(403);
 assert.equal((await User.findById(person('Bob')._id)).role, 'member');
});

test('department administrators can grant scoped rights which apply to existing sessions immediately', async () => {
 const result = await clients['Department admin'].post(endpoint('Bob')).send({ department: '*', role: 'admin' }).expect(200);
 assert.equal(result.body.role, 'admin');
 assert.equal(result.body.department, 'Engineering');
 assert.equal(result.body.passwordHash, undefined);
 const session = await clients.Bob.get('/api/auth/me').expect(200);
 assert.equal(session.body.role, 'admin');
 assert.equal(session.body.department, 'Engineering');
 await clients.Bob.post('/api/projects').send({ title: 'Allowed scoped project', department: 'Engineering' }).expect(201);
 await clients.Bob.post('/api/projects').send({ title: 'Outside scope', department: 'Finance' }).expect(403);
 const log = await Audit.find({ resource: 'members', resourceId: person('Bob')._id, action: 'admin_granted' });
 assert.equal(log.length, 1);
 assert.equal(String(log[0].actor), id(person('Department admin')));
 assert.equal(log[0].detail.previousRole, 'member');
 assert.equal(log[0].detail.department, 'Engineering');
 await clients['Department admin'].post(endpoint('Bob')).expect(409);
 assert.equal(await Audit.countDocuments({ resourceId: person('Bob')._id, action: 'admin_granted' }), 1);
});

test('grants respect department, organization, valid identity, and login eligibility boundaries', async () => {
 await clients['Department admin'].post(endpoint('Finance member')).expect(403);
 await clients['Department admin'].post(endpoint('Workspace admin')).expect(403);
 await clients['Foreign admin'].post(endpoint('Alice')).expect(404);
 await clients['Workspace admin'].post(endpoint('Directory member')).expect(400);
 await clients['Workspace admin'].post('/api/members/invalid/admin').expect(400);
 assert.equal((await User.findById(person('Alice')._id)).role, 'member');
 assert.equal((await User.findById(person('Directory member')._id)).role, 'member');
});

test('workspace administrators grant rights across departments without changing member affiliation', async () => {
 const result = await clients['Workspace admin'].post(endpoint('Finance member')).expect(200);
 assert.equal(result.body.role, 'admin');
 assert.equal(result.body.department, 'Finance');
 const session = await clients['Finance member'].get('/api/auth/me').expect(200);
 assert.equal(session.body.role, 'admin');
 assert.equal(session.body.department, 'Finance');
});

test('concurrent grants create one permission change and one audit event', async () => {
 const responses = await Promise.all([
  clients['Workspace admin'].post(endpoint('Alice')),
  clients['Department admin'].post(endpoint('Alice')),
 ]);
 assert.deepEqual(responses.map(response => response.status).sort(), [200,409]);
 assert.equal((await User.findById(person('Alice')._id)).role, 'admin');
 assert.equal(await Audit.countDocuments({ resource: 'members', resourceId: person('Alice')._id, action: 'admin_granted' }), 1);
});
