import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { app } from '../src/app.js';
import { hashPassword } from '../src/auth.js';
import { User, Audit } from '../src/models.js';
process.env.MONGOMS_DOWNLOAD_DIR ||= join(tmpdir(), 'amethyst-mongodb-binaries');
let replica;
let users;
const clients = {};
const id = value => String(value._id || value);
before(async () => {
  replica = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(replica.getUri(), { dbName: 'profile_photo_test' });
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
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jhD8AAAAASUVORK5CYII=', 'base64');

test('profile image upload persists and is available after a new login without exposing image bytes in session data', async () => {
 const saved = await clients.Alice.post('/api/auth/me/photo').attach('file', png, { filename: 'portrait.png', contentType: 'image/png' }).expect(200);
 assert.match(saved.body.profileImageUrl, /^\/api\/auth\/me\/photo\?v=\d+$/);
 assert.equal(saved.body.profileImage, undefined);
 assert.equal(saved.body.passwordHash, undefined);
 const image = await clients.Alice.get(saved.body.profileImageUrl).expect(200);
 assert.match(image.headers['content-type'], /image\/png/);
 assert.match(image.headers['cache-control'], /private, no-store/);
 assert.deepEqual(image.body, png);
 const session = await clients.Alice.get('/api/auth/me').expect(200);
 assert.equal(session.body.profileImageUrl, saved.body.profileImageUrl);
 assert.equal(session.body.profileImage, undefined);
 await clients.Alice.post('/api/auth/logout').expect(200);
 const loggedIn = await clients.Alice.post('/api/auth/login').send({ email: users[0].email, password: 'test-only-strong-password' }).expect(200);
 assert.equal(loggedIn.body.profileImageUrl, saved.body.profileImageUrl);
 assert.equal(await Audit.countDocuments({ actor: users[0]._id, action: 'profile_image_updated' }), 1);
});

test('profile images require authentication and users only read and replace their own image', async () => {
 await request(app).get('/api/auth/me/photo').expect(401);
 await request(app).post('/api/auth/me/photo').attach('file', png, 'photo.png').expect(401);
 await clients.Bob.get('/api/auth/me/photo').expect(404);
 const aliceBefore = await User.findById(users[0]._id);
 await clients.Bob.post('/api/auth/me/photo').attach('file', png, { filename: 'bob.png', contentType: 'image/png' }).expect(200);
 const aliceAfter = await User.findById(users[0]._id);
 assert.equal(aliceAfter.__v, aliceBefore.__v);
 assert.equal(aliceAfter.profileImageUpdatedAt.getTime(), aliceBefore.profileImageUpdatedAt.getTime());
 assert.ok((await User.findById(users[1]._id).select('+profileImage')).profileImage);
 await clients.Bob.post('/api/auth/me/photo').field('user', id(users[0])).attach('file', png, 'photo.png').expect(400);
 assert.equal((await User.findById(users[1]._id)).role, 'member');
});

test('uploads reject unsupported or mismatched images, excessive size and dimensions, and extra files', async () => {
 await clients.Alice.post('/api/auth/me/photo').expect(400);
 await clients.Alice.post('/api/auth/me/photo').attach('file', Buffer.from('<svg onload="alert(1)"/>'), { filename: 'photo.svg', contentType: 'image/svg+xml' }).expect(400);
 await clients.Alice.post('/api/auth/me/photo').attach('file', png, { filename: 'photo.jpg', contentType: 'image/jpeg' }).expect(400);
 await clients.Alice.post('/api/auth/me/photo').attach('file', Buffer.alloc(2 * 1024 * 1024 + 1), { filename: 'large.png', contentType: 'image/png' }).expect(413);
 const enormous = Buffer.from(png); enormous.writeUInt32BE(5000,16);
 await clients.Alice.post('/api/auth/me/photo').attach('file', enormous, { filename: 'wide.png', contentType: 'image/png' }).expect(400);
 await clients.Alice.post('/api/auth/me/photo').attach('file', png, 'one.png').attach('file', png, 'two.png').expect(400);
 const user = await clients.Alice.get('/api/auth/me').expect(200);
 assert.ok(user.body.profileImageUrl);
});
