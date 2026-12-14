import { useState } from 'react';
import { api } from '../../lib/api';
import { cinemaIdeaTypes, cinemaSavingsTypes, ideaFields, benefitValue, isMaintenance, needsBenefit, money } from '../../lib/cinema';

const numberFields = ['vpBenefitPercent','opportunityPercent','marginPercent','resourcePercent','volumePerMonth','minutesSaved','hourlyRate','annualGross','savedFte'];
const newBenefit = () => ({ name: '', vp: '', avp: '', kpiSource: '', savingsType: 'Productivity Savings', vpBenefitPercent: 100, opportunityPercent: 100, marginPercent: 35, resourcePercent: 100, volumePerMonth: '', minutesSaved: '', hourlyRate: '', annualGross: '', savedFte: 0, workCountry: '', laborRateLevel: '' });

function BenefitFields({ benefit, onChange, onRemove, index }) {
  const update = (key, value) => onChange({ ...benefit, [key]: value });
  const input = (key, label, type = 'text', extra = {}) => <label key={key}>{label}<input type={type} value={benefit[key] ?? ''} onChange={event => update(key, event.target.value)} {...extra} /></label>;
  const numeric = (key, label, max) => input(key, label, 'number', { min: 0, ...(max !== undefined && { max }), step: 'any', required: true });
  return <fieldset className="cinema-benefit-editor"><legend>Benefit calculation {index + 1}</legend>
    <div className="cinema-form-grid">
      {input('name', 'Calculation name *', 'text', { required: true, maxLength: 500 })}
      <label>Savings type *<select value={benefit.savingsType} onChange={event => update('savingsType', event.target.value)}>{cinemaSavingsTypes.map(type => <option key={type}>{type}</option>)}</select></label>
      {input('vp', 'VP *', 'text', { required: true, maxLength: 500 })}{input('avp', 'AVP', 'text', { maxLength: 500 })}
      {numeric('vpBenefitPercent', 'VP benefit share (%)', 100)}{numeric('opportunityPercent', 'Opportunity in scope (%)', 100)}
      {benefit.savingsType === 'Productivity Savings' ? <>
        {numeric('volumePerMonth', 'Monthly volume')}{numeric('minutesSaved', 'Minutes saved per unit')}{numeric('resourcePercent', 'Resource allocation (%)', 100)}{numeric('hourlyRate', 'Loaded hourly labor rate ($)')}
        {input('workCountry', 'Work country', 'text', { maxLength: 200 })}{input('laborRateLevel', 'Loaded labor rate level / source', 'text', { maxLength: 200 })}
      </> : <>{numeric('annualGross', 'Gross annual benefit ($)')}{benefit.savingsType.startsWith('Revenue ') && numeric('marginPercent', 'Revenue margin applied (%)', 100)}</>}
      {numeric('savedFte', 'Estimated saved FTE (manual input)')}
      <label className="cinema-full-width">Benefits detail / KPI source *<textarea required rows={3} maxLength={10000} value={benefit.kpiSource} onChange={event => update('kpiSource', event.target.value)} /></label>
    </div>
    <p><strong>Annual planning estimate: {money(benefitValue(benefit))}</strong></p>
    <small>{benefit.savingsType === 'Productivity Savings' ? 'Monthly volume × 12 × minutes saved ÷ 60 × resource share × hourly rate × opportunity × VP share.' : 'Gross annual benefit × opportunity × VP share; revenue categories also apply the entered margin.'} These are planning estimates for review.</small>
    <button type="button" onClick={onRemove}>Remove benefit calculation</button>
  </fieldset>;
}

export default function CinemaIdeaForm({ user, members = [], projects = [], task, record, defaultProject = '', onSaved }) {
  const [title, setTitle] = useState(record?.title || task?.title || '');
  const [project, setProject] = useState(record?.project || task?.project || defaultProject);
  const [department, setDepartment] = useState(record?.department || task?.department || projects.find(item => item._id === defaultProject)?.department || (user.department === '*' ? 'General' : user.department));
  const [idea, setIdea] = useState(record?.idea || { type: '', networkImpact: '', fundingRequested: false, problem: task?.description || '' });
  const [benefits, setBenefits] = useState(record?.benefits || []);
  const [rubric, setRubric] = useState(record?.rubric || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const change = (key, value) => setIdea(current => ({ ...current, [key]: value }));
  async function save(event) {
    event.preventDefault(); setBusy(true); setError('');
    const body = { title: title.trim(), idea, benefits: benefits.map(benefit => Object.fromEntries(Object.entries(benefit).map(([key, value]) => [key, numberFields.includes(key) ? Number(value || 0) : value]))), rubric: rubric.trim() || 'See idea details and benefit calculations.', ...(record ? { __v: record.__v, ...(!record.project && { project }) } : { project, department: department.trim(), task: task?._id, portalVersion: 1, reviewers: [] }) };
    try { onSaved(await api(`/cinemas${record ? `/${record._id}/portal` : ''}`, { method: record ? 'PATCH' : 'POST', body })); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return <form className="record-form cinema-idea-form" onSubmit={save}>
    <p>Save a draft at any time. Fields marked * must be complete before submitting for review. Benefit records require their own calculation details when saved.</p>
    <fieldset disabled={busy} className="cinema-form-fieldset">
      <h3>Idea submission</h3>
      <div className="cinema-form-grid">
        <label>Idea name *<input required maxLength={500} value={title} onChange={event => setTitle(event.target.value)} /></label>
        <label>Project *<select aria-label="Project *" value={project} disabled={!!record?.project || !!task?.project} required={!record} onChange={event => { setProject(event.target.value); const selected = projects.find(item => item._id === event.target.value); if (selected) setDepartment(selected.department); }}><option value="">Choose project</option>{projects.map(item => <option key={item._id} value={item._id}>{item.title}</option>)}</select></label>
        <label>Submitter<input readOnly value={record ? members.find(member => member._id === record.creator)?.name || 'Member' : user.name} /></label>
        <label>Department<input value={department} readOnly={!!record || !!project} required onChange={event => setDepartment(event.target.value)} /></label>
        {ideaFields.map(([key, label, required, multiline]) => <label key={key} className={multiline ? 'cinema-full-width' : ''}>{label}{required ? ' *' : ''}{multiline ? <textarea rows={3} maxLength={10000} value={idea[key] || ''} onChange={event => change(key, event.target.value)} /> : <input maxLength={10000} value={idea[key] || ''} onChange={event => change(key, event.target.value)} />}</label>)}
        <label>Wireline / wireless impact *<select value={idea.networkImpact || ''} onChange={event => change('networkImpact', event.target.value)}><option value="">Choose impact</option>{['Wireline','Wireless','Both'].map(value => <option key={value}>{value}</option>)}</select></label>
        <label>Idea type *<select value={idea.type || ''} onChange={event => change('type', event.target.value)}><option value="">Choose idea type</option>{cinemaIdeaTypes.map(value => <option key={value}>{value}</option>)}</select></label>
      </div>
      <div className="toolbar">{[['fundingRequested','Capital funding requested'],['agenticAI','Agentic AI'],['genAI','Gen AI'],['bizOneAI','BizOne AI']].map(([key, label]) => <label className="check" key={key}><input type="checkbox" checked={!!idea[key]} onChange={event => change(key, event.target.checked)} />{label}</label>)}</div>
      {isMaintenance(idea) && <p className="cinema-callout">Maintenance requests require capital funding, specific risks and business benefits, and a maintenance quote uploaded under Documents.</p>}
      <h3>Benefit calculations</h3>
      {needsBenefit(idea) && <p className="cinema-callout">At least one saved benefit calculation is required before submitting this idea.</p>}
      {benefits.map((benefit, index) => <BenefitFields key={index} index={index} benefit={benefit} onChange={value => setBenefits(current => current.map((item, i) => i === index ? value : item))} onRemove={() => setBenefits(current => current.filter((_, i) => i !== index))} />)}
      <button type="button" disabled={benefits.length >= 100} onClick={() => setBenefits(current => [...current, newBenefit()])}>Add benefit calculation</button>
      <label>Review summary / scope and success criteria<textarea rows={4} maxLength={30000} value={rubric} onChange={event => setRubric(event.target.value)} /></label>
    </fieldset>
    {error && <p role="alert" className="error">{error}</p>}
    <button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save draft'}</button>
  </form>;
}
