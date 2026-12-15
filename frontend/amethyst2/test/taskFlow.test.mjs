import test from 'node:test';
import assert from 'node:assert/strict';
import { flowProgress, flowOverdue, filterFlowTasks, buildTaskFlow, flowTimestamp } from '../src/lib/taskFlow.js';

const task = (id, values = {}) => ({ _id: id, title: `Task ${id}`, priority: 'Medium', status: 'todo', ...values });

test('progress uses saved milestones or action items and does not invent a status percentage', () => {
 assert.deepEqual(flowProgress(task('a', { status: 'in_progress' })), { value: null, source: 'No progress recorded' });
 assert.deepEqual(flowProgress(task('b', { milestones: [{progress:20},{progress:80}], actionItems:[{done:true}] })), { value: 50, source: 'Milestones' });
 assert.deepEqual(flowProgress(task('c', { actionItems: [{done:true},{done:false}] })), { value: 50, source: 'Action items' });
 assert.equal(flowProgress(task('d', { status:'done', milestones:[{progress:0}] })).value, 100);
 assert.equal(flowProgress(task('e', { status:'cancelled' })).value, null);
});

test('the timeline sorts real dates across priority lanes and keeps undated tasks separate', () => {
 const tasks = [task('undated'), task('late',{priority:'Critical',dueDate:'2027-01-10'}), task('early',{priority:'Low',dueDate:'2027-01-01'}), task('invalid',{dueDate:'unknown'})];
 const layout = buildTaskFlow(tasks);
 assert.deepEqual(layout.rows.map(row=>row.task._id), ['early','late','invalid','undated']);
 assert.notEqual(layout.rows[0].x,layout.rows[1].x);
 assert.equal(layout.rows[2].timestamp,null);
 assert.equal(layout.rows[3].timestamp,null);
 const created = buildTaskFlow([task('a',{createdAt:'2027-01-03',dueDate:'2027-01-01'}),task('b',{createdAt:'2027-01-01',dueDate:'2027-01-03'})],{basis:'created'});
 assert.deepEqual(created.rows.map(row=>row.task._id), ['b','a']);
});

test('dependency links use recorded direction, avoid self and duplicate edges, and count off-view references', () => {
 const a=task('a',{priority:'Critical',dueDate:'2027-01-01'});
 const b=task('b',{priority:'High',dueDate:'2027-01-02',dependencies:['a','a','b','outside']});
 const layout=buildTaskFlow([a,b]);
 assert.equal(layout.edges.length,1);
 assert.equal(layout.edges[0].source.task._id,'a');
 assert.equal(layout.edges[0].target.task._id,'b');
 assert.equal(layout.outside,1);
 assert.equal(buildTaskFlow([b]).outside,2);
});

test('time, priority, status, person, project, and search filters combine without dropping shared assignees', () => {
 const now=new Date(2027,0,1,12).getTime();
 const tasks=[task('shared',{priority:'High',dueDate:new Date(2027,0,3).toISOString(),project:'p1',owner:'other',assignees:['other','me'],description:'launch'}),task('later',{dueDate:new Date(2027,1,1).toISOString()}),task('none')];
 assert.deepEqual(filterFlowTasks(tasks,{now,range:'week',priority:'High',status:'active',person:'me',project:'p1',q:'launch'}).map(row=>row._id),['shared']);
 assert.deepEqual(filterFlowTasks(tasks,{now,range:'undated'}).map(row=>row._id),['none']);
 assert.equal(filterFlowTasks(tasks,{now,person:'unassigned'}).length,0);
 assert.equal(flowTimestamp('not a date'),null);
});

test('completed and cancelled tasks are not marked overdue', () => {
 const now=Date.parse('2027-01-10T12:00:00Z');
 assert.equal(flowOverdue(task('a',{dueDate:'2027-01-01'}),now),true);
 assert.equal(flowOverdue(task('a',{dueDate:'2027-01-01',status:'done'}),now),false);
 assert.equal(flowOverdue(task('a',{dueDate:'2027-01-01',status:'cancelled'}),now),false);
 assert.equal(flowOverdue(task('a'),now),false);
});

test('large task sets retain every task and unknown priorities get an explicit lane', () => {
 const tasks=Array.from({length:500},(_,i)=>task(String(i),{dueDate:new Date(2027,0,1+i).toISOString()}));
 tasks.push(task('unknown',{priority:'Legacy'}));
 const layout=buildTaskFlow(tasks);
 assert.equal(layout.rows.length,501);
 assert.ok(layout.priorities.includes('Unspecified'));
 const unknown=layout.rows.find(row=>row.task._id==='unknown');
 assert.equal(unknown.lane,'Unspecified');
 assert.equal(unknown.x,layout.dateWidth+20+4*layout.laneGap);
 assert.equal(unknown.timestamp,null);
});
