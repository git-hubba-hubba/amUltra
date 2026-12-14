// Source: CINEMA New Idea Submission job aid v3.0, walkthrough, and supplied screenshots.
export const cinemaPhases = [
  { key: 'submission', label: 'Submission', steps: ['Draft / idea not submitted', 'Idea submitted / Front Door review', 'Pending BSM routing'] },
  { key: 'evaluation', label: 'Evaluation', steps: ['BSM evaluation', 'Business Lead approval', 'Portfolio Lead approval'] },
  { key: 'estimation', label: 'Estimation', steps: ['ICE estimate pending', 'ICE estimate complete'] },
  { key: 'funding', label: 'Funding', steps: ['Decision to pursue funding', 'Capital requested', 'Capital approved'] },
  { key: 'solution', label: 'Solution', steps: ['Track solution planning and design'] },
  { key: 'development', label: 'Development', steps: ['Track delivery and build'] },
  { key: 'testing', label: 'Testing', steps: ['Track testing and acceptance'] },
  { key: 'production', label: 'Deploy to Production', steps: ['Track production deployment'] },
  { key: 'benefits', label: 'Benefit Realization', steps: ['Change & adoption', 'KPI tracking after production (6 months)'] },
  { key: 'lifecycle', label: 'Lifecycle Management', steps: ['Track ongoing lifecycle management'] },
];
export const cinemaIdeaTypes = ['ASET / Self-Serve', 'Automation - New Enhancement', 'Maintenance - Contractual', 'Maintenance - Hardware/Equip/End of Life', 'Maintenance - PC Only', 'Maintenance - Platform Support', 'Maintenance - Software/Licenses', 'Mandate', 'Process Only'];
export const cinemaSavingsTypes = ['Productivity Savings', 'Cost Avoidance', 'Revenue Acceleration', 'Revenue Growth', 'Revenue Protection', 'Operational Expense Savings', 'Benefits Outside CSO'];
export const ideaFields = [
  ['contact', 'Contact for this idea'], ['lineOfBusiness', 'Line of business', true], ['vpOrg', 'LOB / VP organization'], ['vp', 'VP'], ['vpDirector', 'VP director'], ['portfolioLead', 'Portfolio lead'],
  ['problem', 'Define the problem', true, true], ['solution', 'Propose a solution', true, true], ['systems', 'Systems impacted', true, true], ['processes', 'Processes impacted', true, true], ['roles', 'Who does the work today (function / job title)?', true], ['organizations', 'Organizations impacted', true], ['products', 'Products impacted', true],
  ['strategicReview', 'Strategic review / alignment', false, true], ['riskBenefits', 'Risks if not done and benefits to the corporation', false, true],
];
export const progressStates = ['not_started', 'in_progress', 'blocked', 'complete'];
export const readable = value => String(value || '').replaceAll('_', ' ');
export const initialCinemaStages = () => cinemaPhases.map(phase => ({ key: phase.key, status: 'not_started', progress: 0, notes: '' }));
export const needsBenefit = idea => !!idea && (idea.fundingRequested || ['Automation - New Enhancement', 'ASET / Self-Serve'].includes(idea.type));
export const isMaintenance = idea => !!idea?.type?.startsWith('Maintenance -');
export function benefitValue(benefit) {
  const vp = Number(benefit.vpBenefitPercent ?? 100) / 100;
  const opportunity = Number(benefit.opportunityPercent ?? 100) / 100;
  if (benefit.savingsType === 'Productivity Savings') return Number(benefit.volumePerMonth || 0) * 12 * Number(benefit.minutesSaved || 0) / 60 * Number(benefit.resourcePercent ?? 100) / 100 * Number(benefit.hourlyRate || 0) * vp * opportunity;
  return Number(benefit.annualGross || 0) * (benefit.savingsType?.startsWith('Revenue ') ? Number(benefit.marginPercent ?? 35) / 100 : 1) * vp * opportunity;
}
export function benefitTotals(benefits = []) {
  const totals = Object.fromEntries(cinemaSavingsTypes.map(type => [type, 0]));
  for (const benefit of benefits) if (Object.hasOwn(totals, benefit.savingsType)) totals[benefit.savingsType] += benefitValue(benefit);
  return { byType: totals, total: Object.values(totals).reduce((sum, value) => sum + value, 0), count: benefits.length, savedFte: benefits.reduce((sum, benefit) => sum + Number(benefit.savedFte || 0), 0) };
}
export function submissionChecklist(cinema, files = []) {
  const idea = cinema.idea || {};
  return [
    { label: 'Idea name and project', done: !!cinema.title?.trim() && !!cinema.project },
    { label: 'Required idea fields', done: !!idea.type && !!idea.networkImpact && ideaFields.filter(field => field[2]).every(([key]) => !!idea[key]?.trim()) },
    { label: 'Benefit calculation', applicable: needsBenefit(idea), done: !needsBenefit(idea) || !!cinema.benefits?.length },
    { label: 'Maintenance capital, risks, and quote', applicable: isMaintenance(idea), done: !isMaintenance(idea) || (!!idea.fundingRequested && !!idea.riskBenefits?.trim() && files.some(file => file.kind === 'maintenance_quote')) },
    { label: 'Approval reviewers', done: !!cinema.steps?.length },
  ];
}

export const money = value => Number(value || 0).toLocaleString(undefined, { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });
