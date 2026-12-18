import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { User, Task, Project, Roadmap, Audit } from '../src/models.js';
import { discoverProjects, projectCatalog } from '../src/discover-projects.js';
process.env.MONGOMS_DOWNLOAD_DIR ||= join(tmpdir(), 'amethyst-mongodb-binaries');
let replica, actor, task, roadmap;
before(async () => {
  replica = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(replica.getUri(), { dbName: 'discovered_projects_test' });
  actor = await User.create({ organization: 'test', name: 'Admin', email: 'admin@discovery.test', passwordHash: 'test-only', role: 'admin', department: '*' });
  task = await Task.create({ organization: 'test', department: 'General', creator: actor._id, title: projectCatalog.find(spec => spec.key === 'compass').taskTitles[0], owner: actor._id, status: 'blocked', blockedReason: 'Waiting', dueDate: new Date('2027-01-01') });
  roadmap = await Roadmap.create({ organization: 'test', department: 'Sales', creator: actor._id, title: 'Launch', phase: 'EP 1.0', status: 'Complete' });
});
after(async () => { await mongoose.disconnect(); if (replica) await replica.stop(); });
test('preview is read only and rejects foreign actors before mutations', async () => {
  const preview = await discoverProjects('test');
  assert.equal(preview.created, 2); assert.equal(preview.linkedTasks, 1); assert.equal(preview.linkedRoadmap, 1);
  assert.equal(await Project.countDocuments(), 0);
  await assert.rejects(discoverProjects('other', { apply: true, actorId: actor._id }), /administrator/);
  assert.equal(await Project.countDocuments(), 0);
});
test('apply links actual records with provenance and audit while preserving task state; reruns are idempotent', async () => {
  const result = await discoverProjects('test', { apply: true, actorId: actor._id });
  assert.equal(result.created, 2);
  const updated = await Task.findById(task._id);
  assert(updated.project); assert.equal(updated.__v, task.__v + 1);
  assert.equal(updated.status, 'blocked'); assert.equal(String(updated.owner), String(task.owner)); assert.equal(updated.dueDate.getTime(), task.dueDate.getTime());
  assert((await Roadmap.findById(roadmap._id)).project);
  const project = await Project.findById(updated.project); assert.equal(project.department, 'General'); assert.equal(project.owner, undefined); assert.equal(project.dueDate, undefined);
  assert(project.sourceReference.warnings.length); assert.equal(await Audit.countDocuments(), 4);
  assert.equal((await discoverProjects('test', { apply: true, actorId: actor._id })).created, 0);
  assert.equal(await Project.countDocuments(), 2); assert.equal(await Audit.countDocuments(), 4);
});
test('existing links and archived projects are respected; unrelated tasks remain unlinked', async () => {
  const existing = await Project.findOne({ organization: 'test', department: 'General' });
  const title = projectCatalog.find(spec => spec.key === 'fiber').taskTitles[0];
  await Task.create({ organization: 'test', department: 'General', creator: actor._id, title, project: existing._id });
  const testTask = await Task.create({ organization: 'test', department: 'General', creator: actor._id, title: 'Test Task - Not for Implementation' });
  const spec = projectCatalog.find(item => item.key === 'billing');
  await Project.create({ organization: 'test', title: spec.title, department: 'General', creator: actor._id, archived: true });
  const billing = await Task.create({ organization: 'test', department: 'General', creator: actor._id, title: spec.taskTitles[0] });
  const result = await discoverProjects('test', { apply: true, actorId: actor._id });
  assert.equal(result.created, 0); assert.equal(result.projects[0].action, 'skip');
  assert.equal((await Task.findById(billing._id)).project, undefined); assert.equal((await Task.findById(testTask._id)).project, undefined);
});
