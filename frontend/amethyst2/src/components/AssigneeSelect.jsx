import { useEffect, useRef, useState } from 'react';
import './AssigneeSelect.css';

export default function AssigneeSelect({ members = [], defaultValue = [], name = 'assignees' }) {
  const [selected, setSelected] = useState(() => [...new Set(defaultValue.map(value => value?._id || value))]);
  const initial = useRef(selected);
  const group = useRef(null);
  useEffect(() => {
    const form = group.current?.closest('form');
    const reset = () => setSelected([...initial.current]);
    form?.addEventListener('reset', reset);
    return () => form?.removeEventListener('reset', reset);
  }, []);
  const memberName = id => members.find(member => member._id === id)?.name || 'Assigned member';
  function toggle(id, checked) { setSelected(current => checked ? [...current, id] : current.filter(value => value !== id)); }
  return <fieldset ref={group} className="assignee-picker">
    <legend>Assign members (required)</legend>
    <p>Choose one or more members. Each selected member will see this task in My Tasks.</p>
    {selected.map(id => <input key={id} type="hidden" name={name} value={id} />)}
    <div className="assignee-options">{members.map(member => <label className="assignee-choice" key={member._id}><input type="checkbox" checked={selected.includes(member._id)} required={!selected.length} onChange={event => toggle(member._id, event.target.checked)} /><span>{member.name}<small>{member.department === '*' ? 'All departments' : member.department}</small></span></label>)}</div>
    {!members.length && <p>No members available.</p>}
    <small role="status">{selected.length} {selected.length === 1 ? 'member' : 'members'} selected</small>
    {selected.length > 1 && <label>Primary owner<select aria-label="Primary task owner" value={selected[0]} onChange={event => setSelected(current => [event.target.value, ...current.filter(id => id !== event.target.value)])}>{selected.map(id => <option key={id} value={id}>{memberName(id)}</option>)}</select></label>}
  </fieldset>;
}
