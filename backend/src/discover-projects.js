import mongoose from 'mongoose';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { Project, Task, Roadmap, User, Audit } from './models.js';

export const projectCatalog = JSON.parse(await readFile(new URL('../data/discovered-projects.json', import.meta.url), 'utf8'));
const normalize = value => value.trim().toLowerCase().replace(/\s+/g, ' ');
export function planProjects({ projects, tasks, roadmap }, catalog = projectCatalog) {
  return catalog.map(spec => {
    const existing = projects.find(project => project.sourceReference?.key === `content-project:${spec.key}` || normalize(project.title) === normalize(spec.title));
    const titles = new Set((spec.taskTitles || []).map(normalize));
    const matches = tasks.filter(task => !task.archived && !task.project && titles.has(normalize(task.title)));
    const phases = roadmap.filter(item => !item.archived && !item.project && spec.phase && item.phase === spec.phase);
    const departments = [...new Set([...matches, ...phases].map(item => item.department))];
    return { spec, existing, tasks: matches, roadmap: phases, department: departments.length === 1 ? departments[0] : null };
  }).filter(plan => plan.tasks.length || plan.roadmap.length);
}

export async function discoverProjects(organization, { apply = false, actorId } = {}) {
  if (!organization) throw Error('Organization is required');
  const summary = [];
  async function run(session) {
    summary.length = 0;
    const scope = { organization };
    const projects = await Project.find(scope).session(session).lean();
    const tasks = await Task.find({ ...scope, archived: false }).session(session).lean();
    const roadmap = await Roadmap.find({ ...scope, archived: false }).session(session).lean();
    const plans = planProjects({ projects, tasks, roadmap });
    const actor = apply ? await User.findOne({ ...scope, _id: actorId, role: 'admin', department: '*', loginEnabled: { $ne: false }, status: 'active' }).session(session) : null;
    if (apply && !actor) throw Error('An active workspace administrator in this organization is required');
    for (const plan of plans) {
      const { spec, existing, department } = plan;
      const skipped = existing?.archived ? 'Matching project is archived' : !department ? 'Source departments differ' : existing && existing.department !== department ? 'Existing project department differs' : null;
      const entry = { title: spec.title, action: skipped ? 'skip' : existing ? 'link existing' : 'create', department, tasks: plan.tasks.length, roadmap: plan.roadmap.length, ...(skipped ? { reason: skipped } : {}) };
      summary.push(entry);
      if (!apply || skipped) continue;
      let project = existing;
      if (!project) {
        const _id = new mongoose.Types.ObjectId(createHash('sha256').update(`amethyst-content-project-v1:${organization}:${spec.key}`).digest('hex').slice(0, 24));
        [project] = await Project.create([{
          _id, organization, title: spec.title, department, description: `${spec.description}\n\nOrganized from existing application content. Sources: ${plan.tasks.map(task => `Task: ${task.title}`).concat(plan.roadmap.map(item => `Roadmap: ${item.title}`)).join('; ')}`,
          creator: actor._id, priority: 'Medium', status: 'todo',
          sourceReference: { key: `content-project:${spec.key}`, file: 'Application content scan', warnings: ['Project grouping is inferred from saved task titles, descriptions, and roadmap phases. Medium is a default priority. Project owner, dates, and delivery status require confirmation; task state is unchanged.'] },
        }], { session });
        await Audit.create([{ organization, actor: actor._id, resource: 'projects', resourceId: project._id, action: 'content_discovery_create', detail: { catalogKey: spec.key, sourceTaskIds: plan.tasks.map(task => task._id), sourceRoadmapIds: plan.roadmap.map(item => item._id) } }], { session });
      }
      for (const [Model, records, resource] of [[Task, plan.tasks, 'tasks'], [Roadmap, plan.roadmap, 'roadmap']]) {
        for (const record of records) {
          const result = await Model.updateOne({ _id: record._id, organization, archived: false, project: null, __v: record.__v }, { $set: { project: project._id }, $inc: { __v: 1 } }, { session, runValidators: true });
          if (result.modifiedCount !== 1) throw Error('Source record changed during discovery; retry');
          await Audit.create([{ organization, actor: actor._id, resource, resourceId: record._id, action: 'content_discovery_link', detail: { previousProject: null, project: project._id, catalogKey: spec.key } }], { session });
        }
      }
    }
  }
  if (apply) await mongoose.connection.transaction(run); else await run(null);
  return { organization, mode: apply ? 'applied' : 'preview', projects: summary, created: summary.filter(item => item.action === 'create').length, linkedTasks: summary.filter(item => item.action !== 'skip').reduce((sum, item) => sum + item.tasks, 0), linkedRoadmap: summary.filter(item => item.action !== 'skip').reduce((sum, item) => sum + item.roadmap, 0) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (!process.env.MONGODB_URI || !process.env.ORGANIZATION) throw Error('MONGODB_URI and ORGANIZATION are required');
    await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
    console.log(JSON.stringify(await discoverProjects(process.env.ORGANIZATION, { apply: process.argv.includes('--apply'), actorId: process.env.PROJECT_DISCOVERY_ACTOR }), null, 2));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
  finally { await mongoose.disconnect(); }
}
