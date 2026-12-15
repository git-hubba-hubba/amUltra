import { useState } from 'react';
import { api } from '../../lib/api';
import { useResource } from '../../lib/useResource';
import Modal from '../shared/Modal';
import RecordForm from '../shared/RecordForm';
import Feedback from '../shared/Feedback';
import SourceReference from '../shared/SourceReference';
import { Comments, Upload } from './shared';
import { admin, editable, fieldsFor, date } from './helpers';
import Tasks from '../../components/Tasks';
import TaskDetail from './TaskDetail';
import RoadmapUpload from '../../components/RoadmapUpload';

export function RecordDetail(props) {
 return props.kind === 'tasks' ? <TaskDetail {...props}/> : <GeneralRecordDetail {...props}/>;
}
function GeneralRecordDetail({kind,id,user,members,projects,onClose,refresh}) {
 const resource=useResource(`/${kind}/${id}`),[editing,setEditing]=useState(false),[confirmDelete,setConfirmDelete]=useState(false),[error,setError]=useState('');
 const record=resource.data;
 function saved(){resource.refresh();refresh()}
 async function remove(){try{await api(`/${kind}/${id}`,{method:'DELETE'});refresh();onClose()}catch(e){setError(e.message)}}
 return <Modal title={record?.title||'Record details'} onClose={onClose}>
  <Feedback loading={resource.loading} error={resource.error}/>
  {record&&<>
   {editing?<RecordForm kind={kind} fields={fieldsFor(kind,user,projects,members)} record={record} onSaved={()=>{setEditing(false);saved()}}/>:<>
    <div className="card-meta"><span className={`badge ${record.priority}`}>{record.priority||record.phase||record.category}</span><span>{record.department} · {record.status==='done'?'Completed':record.status}</span></div>
    <p className="preserve">{record.description||'No description yet.'}</p>
    <dl><dt>Owner</dt><dd>{members.find(m=>m._id===record.owner)?.name||record.sourceReference?.ownerLabel||'Unassigned'}</dd><dt>Start</dt><dd>{date(record.startDate||record.heldAt)}</dd><dt>{kind==='events'?'End':'Deadline'}</dt><dd>{date(record.endDate||record.dueDate)}</dd>{record.location&&<><dt>Location</dt><dd>{record.location}</dd></>}{record.blockedReason&&<><dt>Blocker</dt><dd>{record.blockedReason}</dd></>}</dl>
    <div className="button-row">{editable(user,record,kind)&&(!['projects','roadmap'].includes(kind)||admin(user,record,kind))&&<button onClick={()=>setEditing(true)}>Edit</button>}{(admin(user,record,kind)||(['events','topics','meetings'].includes(kind)&&record.creator===user._id))&&<button onClick={()=>setConfirmDelete(true)}>Delete</button>}</div>
   </>}
   {confirmDelete&&<section className="note"><p>Delete this record from the active workspace?</p><button className="danger" onClick={remove}>Confirm delete</button> <button onClick={()=>setConfirmDelete(false)}>Cancel</button></section>}
   {error&&<p role="alert" className="error">{error}</p>}
   {kind==='meetings'&&<><h3>Meeting notes</h3><p className="preserve">{record.notes||'No notes yet.'}</p><h3>Transcript summary</h3><p className="preserve">{record.summary||'Upload a transcript to extract notes and suggested tasks.'}</p><small>{record.generationMethod}</small>{editable(user,record,kind)&&<Upload path={`/meetings/${id}/transcript`} accept=".txt,.vtt,.srt" label="Meeting transcript" members={members} onSaved={saved}/>}<details><summary>Original transcript</summary><p className="preserve">{record.transcript}</p></details><p>Review suggested tasks in your profile’s Admin Dashboard.</p></>}
   <SourceReference record={record}/><Comments kind={kind} record={record} members={members} onSaved={saved}/>
  </>}
 </Modal>;
}
export default function Records({kind,user,q,members,projects,onChanged}) {
 const [department,setDepartment]=useState(''),[priority,setPriority]=useState(''),[difficulty,setDifficulty]=useState(''),[due,setDue]=useState(''),[page,setPage]=useState(1),[selected,setSelected]=useState(()=>kind==='tasks'?new URLSearchParams(window.location.search).get('task'):null),[mode,setMode]=useState(''),[create,setCreate]=useState(false),[slide,setSlide]=useState(0),[month,setMonth]=useState(0);
 const today=new Date();
 const monthStart=new Date(today.getFullYear(),today.getMonth()+month,1);
 const start=new Date(monthStart);start.setDate(start.getDate()-(start.getDay()+6)%7);
 const end=new Date(monthStart.getFullYear(),monthStart.getMonth()+1,1);
 end.setDate(end.getDate()+(7-(end.getDay()+6)%7)%7);
 const days=[];for(let day=new Date(start);day<end;day.setDate(day.getDate()+1))days.push(new Date(day));
 const params=new URLSearchParams({q,department,priority,difficulty,page:String(page),sort:['tasks','projects'].includes(kind)?'priority':'date',limit:kind==='events'?'200':'24'});
 if(due)params.set('to',new Date(`${due}T23:59:59`).toISOString());
 if(kind==='events'){params.set('from',start.toISOString());params.set('to',end.toISOString())}
 const resource=useResource(`/${kind}?${params}`,kind==='roadmap'||kind==='events'),items=resource.data?.items||[];
 const featured=[...projects].sort((a,b)=>(a.featured||9)-(b.featured||9)||['Critical','High','Medium','Low'].indexOf(a.priority)-['Critical','High','Medium','Low'].indexOf(b.priority)).filter(p=>!q||`${p.title} ${p.description}`.toLowerCase().includes(q.toLowerCase())).slice(0,3);
 const refresh=()=>{resource.refresh();if(kind==='projects')onChanged?.()};
 const open=(r,m='')=>{setSelected(r._id);setMode(m)};
 const filters=(setter)=>e=>{setter(e.target.value);setPage(1)};
 return <><div className="toolbar">{kind==='roadmap'&&<RoadmapUpload user={user} projects={projects} onSaved={refresh}/>}<label>Department<input value={department} onChange={filters(setDepartment)} placeholder="All departments"/></label>{['tasks','projects'].includes(kind)&&<><label>Priority<select value={priority} onChange={filters(setPriority)}><option value="">All priorities</option>{['Critical','High','Medium','Low'].map(p=><option key={p}>{p}</option>)}</select></label>{kind==='tasks'&&<label>Difficulty<select value={difficulty} onChange={filters(setDifficulty)}><option value="">All tiers</option>{[1,2,3,4,5].map(d=><option key={d}>{d}</option>)}</select></label>}<label>Due by<input type="date" value={due} onChange={filters(setDue)}/></label></>}{(kind!=='roadmap'&&(kind!=='projects'||user.role==='admin'))&&<button className="primary" onClick={()=>setCreate(true)}>{`＋ Create ${kind==='topics'?'topic':kind.slice(0,-1)}`}</button>}</div><Feedback loading={resource.loading} error={resource.error} empty={!items.length}/>{kind==='projects'&&featured.length>0&&<section className="featured"><div><span className="eyebrow">TOP 3 · PROJECT SPOTLIGHT</span><h2>{featured[slide%featured.length].title}</h2><p>{featured[slide%featured.length].description}</p><button onClick={()=>open(featured[slide%featured.length])}>Explore project ↗</button></div><div className="carousel-controls"><button aria-label="Previous featured project" onClick={()=>setSlide((slide+featured.length-1)%featured.length)}>←</button><span>{slide%featured.length+1} / {featured.length}</span><button aria-label="Next featured project" onClick={()=>setSlide(slide+1)}>→</button></div></section>}{kind==='tasks'?<div className="card-grid">{items.map(r=><Tasks key={r._id} record={r} user={user} members={members} open={open} refresh={refresh}/>)}</div>:kind==='roadmap'?<Roadmap items={items} open={open} members={members}/>:kind==='events'?<><div className="section-heading"><button onClick={()=>{setMonth(month-1);setPage(1)}}>← Previous month</button><h3 aria-live="polite">{monthStart.toLocaleDateString(undefined,{month:'long',year:'numeric'})}</h3><button onClick={()=>{setMonth(month+1);setPage(1)}}>Next month →</button><button onClick={()=>{setMonth(0);setPage(1)}}>Today</button></div><div className="calendar-scroll"><div className="month-grid" aria-label="Monthly calendar">{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(day=><div className="weekday" key={day}>{day}</div>)}{days.map(day=>{const next=new Date(day);next.setDate(next.getDate()+1);return <section key={day.toISOString()} className={`${day.getMonth()!==monthStart.getMonth()?'outside-month':''} ${day.toDateString()===today.toDateString()?'calendar-today':''}`} aria-label={day.toLocaleDateString(undefined,{dateStyle:'full'})}><h3><time dateTime={`${day.getFullYear()}-${String(day.getMonth()+1).padStart(2,'0')}-${String(day.getDate()).padStart(2,'0')}`}>{day.getDate()}</time></h3>{items.filter(r=>new Date(r.startDate)<next&&new Date(r.endDate)>day).map(r=><button className="event" key={r._id} onClick={()=>open(r)}><strong>{r.title}</strong><small>{r.allDay?'All day':new Date(r.startDate)<day?'Continues':new Date(r.startDate).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}{r.location&&` · ${r.location}`}</small></button>)}</section>})}</div></div></>:<div className={kind==='topics'?'topic-list':'card-grid'}>{items.map(r=><button className="record-card" key={r._id} onClick={()=>open(r)}><span className={`badge ${r.priority}`}>{kind==='topics'?r.category:r.priority}</span><h3>{r.title}</h3><p className="excerpt">{r.description||r.notes||'Open for details and discussion.'}</p><div className="card-meta"><span>{r.department}</span><span>{kind==='topics'?`${r.comments.length} comments`:date(r.heldAt||r.dueDate)}</span></div></button>)}</div>}{kind!=='events'&&<div className="pagination"><span>{resource.data?.total||0} records</span><button disabled={page<=1} onClick={()=>setPage(page-1)}>Previous</button><span>Page {page} of {resource.data?.pages||1}</span><button disabled={page>=(resource.data?.pages||1)} onClick={()=>setPage(page+1)}>Next</button></div>}{create&&<Modal title={`Create ${kind}`} onClose={()=>setCreate(false)}><RecordForm kind={kind} fields={fieldsFor(kind,user,projects,members)} onSaved={()=>{setCreate(false);refresh()}}/></Modal>}{selected&&<RecordDetail kind={kind} id={selected} mode={mode} user={user} members={members} projects={projects} onClose={()=>setSelected(null)} refresh={refresh}/>}</>;
}
function Roadmap({items,open,members}) {
 const year=new Date().getFullYear();const first=items.length?Math.min(...items.map(r=>new Date(r.startDate).getFullYear())):year;const last=items.length?Math.max(...items.map(r=>new Date(r.dueDate).getFullYear())):year+2;
 const months=Array.from({length:(last-first+1)*12},(_,i)=>new Date(first,i,1));
 return <><p className="muted">EP 1.0 · Foundation & launch ·  EP 2.0 · Expansion ·  EP 3.0 · Scale ·  ◆ Milestone</p><div className="table-scroll"><table className="roadmap"><thead><tr><th>Phase</th><th>Workstream / milestone</th><th>Owner</th><th>Start</th><th>Target</th><th>Status</th>{months.map(m=><th key={m.toISOString()}>{m.toLocaleDateString(undefined,{month:'short',year:'2-digit'})}</th>)}</tr></thead><tbody>{[...items].sort((a,b)=>a.phase.localeCompare(b.phase)||new Date(a.startDate)-new Date(b.startDate)).map(r=><tr key={r._id}><td className={`phase phase-${r.phase.at(-3)}`}>{r.phase}</td><td><button onClick={()=>open(r)}>{r.title}</button></td><td>{members.find(m=>m._id===r.owner)?.name||r.sourceReference?.ownerLabel||'Unassigned'}</td><td>{date(r.startDate)}</td><td>{date(r.dueDate)}</td><td>{r.status}</td>{months.map(m=>{const next=new Date(m.getFullYear(),m.getMonth()+1,1);const active=new Date(r.startDate)<next&&new Date(r.dueDate)>=m;return <td key={m.toISOString()} className={active?`gantt phase-${r.phase.at(-3)} ${r.kind==='milestone'?'milestone':''}`:''}>{active&&r.kind==='milestone'?'◆':''}</td>})}</tr>)}</tbody></table></div></>;
}
