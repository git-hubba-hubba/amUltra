import { useId, useRef, useState } from 'react';
import { flowId, flowDateLabels, flowLaneClass } from '../lib/taskFlow';
import './TaskFlowMap.css';

export default function TaskFlowMap({ layout, basis, members, user, onOpen, now }) {
  const viewport = useRef(null);
  const arrowId = useId().replaceAll(':', '');
  const [scroll, setScroll] = useState({ top: 0, height: 600 });
  const [highlight, setHighlight] = useState(null);
  const { rows, edges, headerHeight, rowHeight, dateWidth, graphEnd, width, height } = layout;
  const start = Math.max(0, Math.floor((scroll.top - headerHeight) / rowHeight) - 6);
  const end = Math.min(rows.length, Math.ceil((scroll.top + scroll.height - headerHeight) / rowHeight) + 6);
  const visible = rows.slice(start, end);
  const visibleEdges = edges.filter(edge => Math.max(edge.source.index, edge.target.index) >= start && Math.min(edge.source.index, edge.target.index) < end);
  const memberName = value => members.find(member => member._id === flowId(value))?.name || (flowId(value) === user._id ? user.name : value?.name) || 'Assigned member';
  const today = new Date(now); today.setHours(0, 0, 0, 0);
  const todayIndex = rows.findIndex(row => row.timestamp !== null && row.timestamp >= today.getTime());
  function focusToday() {
    const index = todayIndex >= 0 ? todayIndex : Math.max(0, rows.findLastIndex(row => row.timestamp !== null));
    viewport.current?.scrollTo({ top: Math.max(0, headerHeight + index * rowHeight - 100), behavior: 'auto' });
  }
  return <section className="task-flow-map" aria-label="Task priority timeline">
    <div className="flow-map-caption"><span>Chronological rows · colored rails group priorities · arrows show saved dependencies</span><button onClick={focusToday} disabled={!rows.some(row => row.timestamp !== null)}>Go to today</button></div>
    <div className="flow-map-viewport" ref={viewport} tabIndex={0} aria-label="Scrollable task flow map" onScroll={event => setScroll({ top: event.currentTarget.scrollTop, height: event.currentTarget.clientHeight })}>
      <div className="flow-map-canvas" style={{ minWidth: width, height }}>
        <div className="flow-map-header" style={{ gridTemplateColumns: `${dateWidth}px ${graphEnd - dateWidth}px minmax(0, 1fr)` }}><span>{flowDateLabels[basis]}</span><div className="flow-lane-headings">{layout.priorities.map(priority => <span key={priority} className={flowLaneClass(priority)} style={{ left: 20 + layout.priorities.indexOf(priority) * layout.laneGap }}>{priority}</span>)}</div><span>Task / owner / progress</span></div>
        <svg className="flow-map-lines" width={graphEnd} height={height} aria-hidden="true" focusable="false">
          <defs><marker id={arrowId} markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0 0 L6 3 L0 6 Z" fill="currentColor" /></marker></defs>
          {layout.priorities.map((priority, index) => <line key={priority} className={`flow-priority-rail ${flowLaneClass(priority)}`} x1={dateWidth + 20 + index * layout.laneGap} x2={dateWidth + 20 + index * layout.laneGap} y1={headerHeight} y2={height - 24} />)}
          {visibleEdges.map(edge => {
            const direction = edge.target.y >= edge.source.y ? 1 : -1;
            const control = Math.max(edge.source.x, edge.target.x) + 28;
            const active = highlight === String(edge.source.task._id) || highlight === String(edge.target.task._id);
            return <path key={edge.key} className={`flow-dependency ${active ? 'is-highlighted' : ''}`} opacity={highlight && !active ? .15 : undefined} markerEnd={`url(#${arrowId})`} d={`M ${edge.source.x} ${edge.source.y + direction * 15} C ${control} ${edge.source.y + direction * 28}, ${control} ${edge.target.y - direction * 28}, ${edge.target.x} ${edge.target.y - direction * 17}`} />;
          })}
        </svg>
        {todayIndex >= 0 && <div className="flow-today-line" style={{ top: headerHeight + todayIndex * rowHeight }}><span>Today</span></div>}
        {visible.map(row => {
          const task = row.task;
          const owner = task.owner || task.assignees?.[0];
          const name = owner ? memberName(owner) : 'Unassigned';
          const initials = owner ? name.split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase() : '—';
          const date = row.timestamp === null ? null : new Date(row.timestamp);
          const selected = highlight === String(task._id);
          return <div key={task._id} className={`flow-map-row ${flowLaneClass(task.priority)} ${selected ? 'is-highlighted' : ''}`} style={{ top: row.y - rowHeight / 2, height: rowHeight, gridTemplateColumns: `${dateWidth}px ${graphEnd - dateWidth}px minmax(0, 1fr)` }}>
            <div className="flow-date">{date ? <><time dateTime={date.toISOString()}>{date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</time><small>{date.getFullYear()}</small></> : <span>No {basis === 'due' ? 'deadline' : 'date'}</span>}</div>
            <div className="flow-node-space"><span className="flow-row-connector" style={{ left: row.x - dateWidth + 15 }} /></div>
            <button className="flow-node" style={{ left: row.x, top: rowHeight / 2 }} aria-label={`Open ${task.title} · ${task.priority || 'Unspecified'} · ${task.status.replaceAll('_', ' ')}`} title={`${task.title} · ${name}`} onMouseEnter={() => setHighlight(String(task._id))} onMouseLeave={() => setHighlight(null)} onFocus={() => setHighlight(String(task._id))} onBlur={() => setHighlight(null)} onClick={() => onOpen(task)}>{task.status === 'done' ? '✓' : task.status === 'blocked' ? '!' : initials}</button>
            <button className="flow-task-row" onMouseEnter={() => setHighlight(String(task._id))} onMouseLeave={() => setHighlight(null)} onFocus={() => setHighlight(String(task._id))} onBlur={() => setHighlight(null)} onClick={() => onOpen(task)} aria-label={`View task: ${task.title}`}>
              <span className="flow-task-copy"><strong>{task.title}</strong><span>{name}{task.assignees?.length > 1 && ` +${task.assignees.length - 1}`} · {task.department}</span><small>{task.dependencies?.length ? `${task.dependencies.length} dependencies` : 'No dependencies'}{task.frozen && ' · ❄ Frozen'}{row.overdue && ' · Overdue'}</small></span>
              <span className="flow-task-state"><span className={`flow-status status-${task.status}`}>{task.status === 'done' ? 'Completed' : task.status.replaceAll('_', ' ')}</span>{row.progress.value === null ? <small>No progress recorded</small> : <><span className="flow-progress-label">{row.progress.source} · {row.progress.value}%</span><progress value={row.progress.value} max={100} aria-label={`${task.title} progress`} /></>}</span>
            </button>
          </div>;
        })}
      </div>
    </div>
    <p className="flow-map-help">Scroll to follow the timeline. Select a node or task to view and update it.{layout.outside > 0 && ` ${layout.outside} saved dependencies are outside the current view.`}</p>
  </section>;
}
