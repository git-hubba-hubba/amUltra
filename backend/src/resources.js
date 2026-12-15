import { Router } from 'express';
import mongoose from 'mongoose';
import { models, User, Task, Project, Audit, Cinema, Avp, Notification } from './models.js';
import { requireValue, isAdmin, canEdit, validateDates, rankTasks, recordProject } from './policy.js';
import { listRecords } from './queries.js';
import { getOverview } from './overview.js';
export const resources = Router();
export const scope = req => ({ organization: req.user.organization, archived: false });
export async function audit(req, resource, id, action, detail) { await Audit.create({organization:req.user.organization,actor:req.user._id,resource,resourceId:id,action,detail}); }
export async function getItem(req, Model, id) { requireValue(mongoose.isValidObjectId(id),'Invalid record ID'); const item=await Model.findOne({...scope(req),_id:id}); requireValue(item,'Record not found',404); return item; }
export async function validateUser(req, id) { requireValue(mongoose.isValidObjectId(id),'Invalid member'); const user=await User.findOne({_id:id,organization:req.user.organization,status:{$in:['active','pending']}}); requireValue(user,'Active member not found'); return user; }
export async function validateAssignees(req, values) {
 if (typeof values === 'string') values = [values];
 requireValue(Array.isArray(values) && values.length > 0, 'Assign at least one member');
 requireValue(values.length <= 500 && values.every(id => typeof id === 'string' || id instanceof mongoose.Types.ObjectId), 'Invalid assignees');
 const ids = [...new Set(values.map(String))];
 await Promise.all(ids.map(id => validateUser(req, id)));
 return ids;
}
const fields = {
 tasks: ['frozen','title','description','department','team','priority','difficulty','status','startDate','dueDate','project','blockedReason'],
 projects: ['title','description','department','team','priority','status','startDate','dueDate','featured'],
 events: ['title','description','department','startDate','endDate','timezone','location','allDay','project'],
 topics: ['title','description','department','category','project'],
 meetings: ['title','description','department','heldAt','notes','summary','project'],
 roadmap: ['title','description','department','project','phase','kind','startDate','dueDate','status'],
};
const adminOnly = new Set(['projects','roadmap']);
function pick(body, kind) { const result={}; for(const key of fields[kind]) if(Object.hasOwn(body,key)) result[key]=body[key]==='' && ['startDate','dueDate','endDate','project','featured'].includes(key) ? null : body[key]; return result; }
resources.get('/members',async(req,res)=> { const users=await User.find({organization:req.user.organization}).select('name email role department status loginEnabled sourceReference'); res.json(users.map(user=>({...user.toObject(),email:user.loginEnabled===false?'':user.email,status:user.status==='pending'?'active':user.status}))); });
resources.post('/members/:id/admin', async (req, res) => {
 requireValue(req.user.role === 'admin', 'A workspace or department administrator must grant admin permissions', 403);
 requireValue(mongoose.isValidObjectId(req.params.id), 'Invalid member ID');
 const updated = await mongoose.connection.transaction(async session => {
  const member = await User.findOne({ _id: req.params.id, organization: req.user.organization }).session(session);
  requireValue(member, 'Member not found', 404);
  requireValue(isAdmin(req.user, member.department), 'You can only grant admin permissions in your department', 403);
  requireValue(member.loginEnabled !== false, 'Administrator must have a login account');
  requireValue(member.role === 'member', 'This member already has admin permissions', 409);
  const result = await User.findOneAndUpdate({ _id: member._id, organization: req.user.organization, department: member.department, role: 'member', __v: member.__v }, { $set: { role: 'admin' }, $inc: { __v: 1 } }, { returnDocument: 'after', session }).select('name email role department status loginEnabled');
  requireValue(result, 'Member changed; refresh before granting permissions', 409);
  await Audit.create([{ organization: req.user.organization, actor: req.user._id, resource: 'members', resourceId: member._id, action: 'admin_granted', detail: { previousRole: member.role, role: 'admin', department: member.department } }], { session });
  return result;
 });
 res.json(updated);
});
resources.get('/notifications', async (req, res) => {
 const filter = { organization: req.user.organization, recipient: req.user._id };
 const [items, unread] = await Promise.all([Notification.find(filter).sort({createdAt:-1}).limit(100).populate('sender','name'), Notification.countDocuments({...filter, readAt:null})]);
 res.json({items, unread});
});
resources.patch('/notifications/:id/read', async (req, res) => {
 requireValue(mongoose.isValidObjectId(req.params.id), 'Invalid notification ID');
 const item = await Notification.findOneAndUpdate({_id:req.params.id, organization:req.user.organization, recipient:req.user._id}, {$set:{readAt:new Date()}}, {new:true});
 requireValue(item, 'Notification not found', 404);
 res.json(item);
});
resources.post('/tasks/:id/share', async (req, res) => {
 const task = await getItem(req, Task, req.params.id);
 const recipient = await validateUser(req, req.body.recipient);
 requireValue(recipient.loginEnabled !== false && recipient.status === 'active', 'Choose a member with an active login');
 requireValue(String(recipient._id) !== String(req.user._id), 'Choose another member');
 const notification = await Notification.create({organization:req.user.organization, recipient:recipient._id, sender:req.user._id, task:task._id, title:task.title});
 res.status(201).json(notification);
});
resources.get('/queue', async (req, res) => {
 requireValue(!req.query.completion || ['active', 'all'].includes(req.query.completion), 'Invalid completion filter');
 const tasks = await Task.find({...scope(req), $or:[{assignees:req.user._id},{owner:req.user._id}]}).lean();
 const active = rankTasks(tasks);
 const closed = req.query.completion === 'all' ? tasks.filter(task => ['done', 'cancelled'].includes(task.status)).sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)) : [];
 res.json([...active, ...closed]);
});
resources.get('/overview', getOverview);
resources.get('/audit/:kind/:id',async(req,res)=> { requireValue(models[req.params.kind],'Unknown resource'); await getItem(req,models[req.params.kind],req.params.id); res.json(await Audit.find({organization:req.user.organization,resource:req.params.kind,resourceId:req.params.id}).sort({createdAt:-1}).limit(100)); });
resources.post('/tasks/:id/claim',async(req,res)=> { const task=await getItem(req,Task,req.params.id); requireValue(!['done','cancelled'].includes(task.status),'Task is closed',409); const claimed=await Task.findOneAndUpdate({...scope(req),_id:task._id,owner:null,assignees:{$in:[null,[]]},status:{$nin:['done','cancelled']}},{$set:{owner:req.user._id,assignees:[req.user._id]},$inc:{__v:1},$push:{assignmentHistory:{actor:req.user._id,next:req.user._id,at:new Date()}}},{new:true}); requireValue(claimed,'This task is already owned',409); await audit(req,'tasks',task._id,'claim'); res.json(claimed); });
resources.post('/tasks/:id/assign',async(req,res)=> {
 const task=await getItem(req,Task,req.params.id);
 requireValue(canEdit(req.user,task),'Only the task owner, creator, assignees, or administrator can assign members',403);
 if (Object.hasOwn(req.body, '__v')) requireValue(Number.isInteger(req.body.__v) && req.body.__v === task.__v, 'Task changed; refresh before assigning members', 409);
 const assignees=await validateAssignees(req,req.body.assignees ?? (req.body.owner ? [req.body.owner] : []));
 task.assignmentHistory.push({actor:req.user._id,previous:task.owner,next:assignees[0],at:new Date()});
 task.assignees=assignees; task.owner=assignees[0]; await task.save();
 await audit(req,'tasks',task._id,'assign',{assignees}); res.json(task);
});
resources.post('/tasks/:id/actions',async(req,res)=> { const task=await getItem(req,Task,req.params.id); requireValue(typeof req.body.title==='string' && req.body.title.trim() && req.body.title.trim().length <= 500,'Action title required (maximum 500 characters)'); task.actionItems.push({title:req.body.title.trim(),creator:req.user._id}); await task.save(); res.status(201).json(task); });
resources.patch('/tasks/:id/actions/:action',async(req,res)=> { const task=await getItem(req,Task,req.params.id); requireValue(canEdit(req.user,task),'Not permitted',403); const item=task.actionItems.id(req.params.action); requireValue(item,'Action item not found',404); requireValue(typeof req.body.done==='boolean','Done must be a boolean'); item.done=req.body.done; await task.save(); res.json(task); });
resources.post('/tasks/:id/milestones', async (req, res) => {
 const task = await getItem(req, Task, req.params.id);
 requireValue(typeof req.body.title === 'string' && req.body.title.trim() && req.body.title.trim().length <= 500, 'Milestone title required (maximum 500 characters)');
 task.milestones.push({ title: req.body.title.trim(), creator: req.user._id });
 await task.save();
 await audit(req, 'tasks', task._id, 'add_milestone', { milestone: task.milestones.at(-1)._id });
 res.status(201).json(task);
});
resources.patch('/tasks/:id/milestones/:milestone', async (req, res) => {
 const task = await getItem(req, Task, req.params.id);
 requireValue(Number.isInteger(req.body.progress) && req.body.progress >= 0 && req.body.progress <= 100, 'Progress must be a whole number from 0 to 100');
 requireValue(Number.isInteger(req.body.__v) && req.body.__v === task.__v, 'Task changed; refresh before saving milestone progress', 409);
 const milestone = task.milestones.id(req.params.milestone);
 requireValue(milestone, 'Milestone not found', 404);
 milestone.progress = req.body.progress;
 await task.save();
 await audit(req, 'tasks', task._id, 'milestone_progress', { milestone: milestone._id, progress: milestone.progress });
 res.json(task);
});
resources.post('/:kind/:id/comments',async(req,res)=> { const Model=models[req.params.kind]; requireValue(Model,'Unknown resource',404); const item=await getItem(req,Model,req.params.id); requireValue(typeof req.body.body==='string' && req.body.body.trim(),'Comment required'); if(req.body.parent) requireValue(item.comments.id(req.body.parent),'Parent comment not found'); item.comments.push({author:req.user._id,body:req.body.body.trim(),parent:req.body.parent || undefined}); await item.save(); res.status(201).json(item); });
resources.get('/:kind',async(req,res,next)=> { const Model=models[req.params.kind]; if(!Model) return next(); res.json(await listRecords(req,Model,req.params.kind)); });
resources.get('/:kind/:id',async(req,res,next)=> { const Model=models[req.params.kind]; if(!Model) return next(); res.json(await getItem(req,Model,req.params.id)); });
async function validateProjectLink(req, data) {
 if (!data.project) return;
 const project = await getItem(req, Project, data.project);
 requireValue(project.department === data.department, 'Department must match the linked project');
}
resources.post('/:kind', async (req, res, next) => {
 const kind = req.params.kind;
 if (!fields[kind]) return next();
 const data = pick(req.body, kind);
 if (kind === 'tasks' && Object.hasOwn(data, 'frozen')) requireValue(typeof data.frozen === 'boolean', 'Frozen must be a boolean');
 requireValue(typeof data.department === 'string' && data.department.trim() && data.department !== '*', 'Department required');
 await validateProjectLink(req, data);
 requireValue(isAdmin(req.user, data.department, data.project) || (req.user.department === data.department && !adminOnly.has(kind)), 'Project or department permission required', 403);
 requireValue(!Object.hasOwn(req.body, 'owner') || ['projects', 'roadmap'].includes(kind), 'Use the task assignment controls', 403);
 if (Object.hasOwn(req.body, 'owner') && ['projects', 'roadmap'].includes(kind)) {
  requireValue(isAdmin(req.user, data.department, data.project), 'Admin assignment required', 403);
  if (req.body.owner) await validateUser(req, req.body.owner);
  data.owner = req.body.owner || null;
 }
 if (kind === 'tasks') {
  data.assignees = await validateAssignees(req, req.body.assignees);
  data.owner = data.assignees[0];
 }
 validateDates({ ...data, status: data.status || 'todo' }, kind);
 const item = await models[kind].create({ ...data, organization: req.user.organization, creator: req.user._id });
 await audit(req, kind, item._id, 'create');
 res.status(201).json(item);
});
resources.patch('/:kind/:id', async (req, res, next) => {
 const kind = req.params.kind;
 if (!fields[kind]) return next();
 const item = await getItem(req, models[kind], req.params.id);
 const managesItem = isAdmin(req.user, item.department, recordProject(item, kind));
 const freezeOnly = kind === 'tasks' && Object.hasOwn(req.body, 'frozen') && Object.keys(req.body).every(key => ['frozen', '__v'].includes(key));
 requireValue(freezeOnly || (canEdit(req.user, item, kind) && (!adminOnly.has(kind) || managesItem)), 'Not permitted', 403);
 requireValue(Number.isInteger(req.body.__v) && req.body.__v === item.__v, 'Record changed; refresh before saving', 409);
 requireValue(!Object.hasOwn(req.body, 'owner') || ['projects', 'roadmap'].includes(kind), 'Use the task assignment controls', 403);
 const data = pick(req.body, kind);
 if (kind === 'tasks' && Object.hasOwn(data, 'frozen')) requireValue(typeof data.frozen === 'boolean', 'Frozen must be a boolean');
 if (Object.hasOwn(req.body, 'owner') && ['projects', 'roadmap'].includes(kind)) {
  requireValue(managesItem, 'Admin assignment required', 403);
  if (req.body.owner) await validateUser(req, req.body.owner);
  data.owner = req.body.owner || null;
 }
 if (Object.hasOwn(data, 'department')) requireValue(typeof data.department === 'string' && data.department.trim() && data.department !== '*', 'Department required');
 if (data.department && data.department !== item.department) {
  requireValue(isAdmin(req.user, item.department) && isAdmin(req.user, data.department), 'Admin access to both departments required', 403);
 }
 // Reparenting a record must not expand a project manager's authority.
 if (Object.hasOwn(data, 'project') && String(data.project || '') !== String(item.project || '')) {
  requireValue(isAdmin(req.user, item.department, item.project) && isAdmin(req.user, data.department || item.department, data.project), 'Admin access to both projects required to move work', 403);
 }
 if (kind === 'tasks' && !managesItem) {
  for (const key of ['priority', 'difficulty']) requireValue(data[key] === undefined || data[key] === item[key], 'Admin required to change tier', 403);
 }
 if (kind === 'tasks' && Object.hasOwn(req.body, 'assignees')) {
  const ids = await validateAssignees(req, req.body.assignees);
  const previous = (item.assignees?.length ? item.assignees : item.owner ? [item.owner] : []).map(String);
  if (ids.length !== previous.length || ids.some((id, index) => id !== previous[index])) item.assignmentHistory.push({ actor: req.user._id, previous: item.owner, next: ids[0], at: new Date() });
  data.assignees = ids; data.owner = ids[0];
 }
 const combined = { ...item.toObject(), ...data };
 if (Object.hasOwn(data, 'project') || Object.hasOwn(data, 'department')) await validateProjectLink(req, combined);
 validateDates(combined, kind);
 if (kind === 'tasks' && data.status) data.completedAt = data.status === 'done' ? new Date() : null;
 Object.assign(item, data);
 await item.save();
 if (kind === 'tasks') await Avp.updateOne({ task: item._id }, { $set: { updatedAt: new Date() } });
 await audit(req, kind, item._id, 'update', data);
 res.json(item);
});
resources.delete('/:kind/:id', async (req, res, next) => {
 const kind = req.params.kind;
 if (!fields[kind]) return next();
 const item = await getItem(req, models[kind], req.params.id);
 requireValue(isAdmin(req.user, item.department, recordProject(item, kind)) || (['events', 'topics', 'meetings'].includes(kind) && String(item.creator) === String(req.user._id)), 'Admin required to archive', 403);
 item.archived = true;
 await item.save();
 await audit(req, kind, item._id, 'archive');
 res.json({ ok: true });
});
