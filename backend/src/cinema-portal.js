import { Router } from 'express';
import { fileURLToPath } from 'node:url';
import { Cinema, File, Project } from './models.js';
import { getItem, scope, audit } from './resources.js';
import { requireValue, isAdmin } from './policy.js';
import { upload } from './intake.js';
import { cinemaPhases, cinemaSavingsTypes, initialCinemaStages, progressStates, submissionChecklist } from '../../shared/cinema.js';

export const cinemaPortal = Router();
export const managesCinema = (req, cinema) => String(cinema.creator) === String(req.user._id) || isAdmin(req.user, cinema.department, cinema.project);
export const portalKeys = ['idea','benefits','officialNumber','officialUrl','healthStatus','healthNotes','bsmNotes','portfolioNotes','atsUfdFields'];
export function validatePortal(body) {
 if (body.officialUrl) { let url; try { url = new URL(body.officialUrl); } catch {} requireValue(url && ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password, 'Use an HTTP or HTTPS Cinema link'); }
 if (body.benefits !== undefined) {
  requireValue(Array.isArray(body.benefits) && body.benefits.length <= 100, 'Use at most 100 benefit calculations');
  for (const benefit of body.benefits) {
   requireValue(benefit && typeof benefit === 'object' && cinemaSavingsTypes.includes(benefit.savingsType), 'Choose a valid savings type');
   for (const key of ['name','vp','kpiSource']) requireValue(typeof benefit[key] === 'string' && benefit[key].trim(), `Benefit ${key} is required`);
   const keys = benefit.savingsType === 'Productivity Savings' ? ['volumePerMonth','minutesSaved','hourlyRate'] : ['annualGross'];
   for (const key of keys) requireValue(typeof benefit[key] === 'number' && Number.isFinite(benefit[key]) && benefit[key] >= 0, `Benefit ${key} must be a non-negative number`);
   for (const key of ['vpBenefitPercent','opportunityPercent','resourcePercent','marginPercent']) if (benefit[key] !== undefined) requireValue(typeof benefit[key] === 'number' && Number.isFinite(benefit[key]) && benefit[key] >= 0 && benefit[key] <= 100, `Benefit ${key} must be between 0 and 100`);
  }
 }
}
export async function validateSubmission(cinema) {
 if (cinema.portalVersion !== 1) return;
 const files = await File.find({ cinema: cinema._id, organization: cinema.organization, archived: false }).select('kind');
 const missing = submissionChecklist(cinema, files).filter(item => !item.done);
 requireValue(!missing.length, `Complete before submitting: ${missing.map(item => item.label).join('; ')}`);
}
const guideFiles = new Set(['walkthrough.mp4','walkthrough-poster.jpg','submission-guide.docx','benefits-reference.jpg','process-reference.jpg','idea-reference.jpg']);
cinemaPortal.get('/cinema-guide/:asset', (req, res, next) => {
 requireValue(guideFiles.has(req.params.asset), 'Guide file not found', 404);
 res.set('Cache-Control', 'private, max-age=3600');
 if (req.params.asset.endsWith('.docx')) res.attachment('CINEMA_New_Idea_Submission.docx');
 res.sendFile(fileURLToPath(new URL(`../assets/cinema/${req.params.asset}`, import.meta.url)), error => { if (error) next(error); });
});
cinemaPortal.patch('/cinemas/:id/portal', async (req, res) => {
 const cinema = await getItem(req, Cinema, req.params.id);
 requireValue(managesCinema(req, cinema), 'Only submitter or project administrator can edit this idea', 403);
 requireValue(Number.isInteger(req.body.__v) && req.body.__v === cinema.__v, 'Idea changed; reload before saving', 409);
 const data = Object.fromEntries([...portalKeys, 'title', 'description', 'rubric', 'project'].filter(key => Object.hasOwn(req.body, key)).map(key => [key, req.body[key]]));
 const ideaChanged = ['idea', 'benefits', 'title', 'description', 'rubric', 'project'].some(key => Object.hasOwn(data, key));
 if (ideaChanged) requireValue(['draft', 'changes_requested'].includes(cinema.status), 'Idea and benefits can only change in draft or changes-requested status', 409);
 if (Object.hasOwn(data, 'title')) requireValue(typeof data.title === 'string' && data.title.trim(), 'Idea name required');
 if (Object.hasOwn(data, 'project') && String(data.project || '') !== String(cinema.project || '')) {
  requireValue(!cinema.project || isAdmin(req.user, cinema.department, cinema.project), 'Only administrators can move an existing idea to another project', 403);
  const project = await getItem(req, Project, data.project);
  requireValue(project.department === cinema.department, 'Project department must match the idea');
 }
 validatePortal(data);
 Object.assign(cinema, data);
 if (ideaChanged) cinema.portalVersion = 1;
 await cinema.save();
 await audit(req, 'cinemas', cinema._id, 'portal_updated', { fields: Object.keys(data) });
 res.json(cinema);
});
cinemaPortal.patch('/cinemas/:id/stages/:stage', async (req, res) => {
 const cinema = await getItem(req, Cinema, req.params.id);
 requireValue(managesCinema(req, cinema), 'Only submitter or project administrator can update the timeline', 403);
 requireValue(Number.isInteger(req.body.__v) && req.body.__v === cinema.__v, 'Idea changed; reload before saving', 409);
 requireValue(cinemaPhases.some(phase => phase.key === req.params.stage), 'Unknown process phase', 404);
 requireValue(progressStates.includes(req.body.status), 'Invalid phase status');
 requireValue(Number.isInteger(req.body.progress) && req.body.progress >= 0 && req.body.progress <= 100, 'Progress must be a whole number from 0 to 100');
 requireValue(!req.body.targetDate || /^\d{4}-\d{2}-\d{2}$/.test(req.body.targetDate) && Number.isFinite(Date.parse(req.body.targetDate)) && new Date(req.body.targetDate).toISOString().slice(0,10) === req.body.targetDate, 'Invalid target date');
 requireValue(req.body.notes === undefined || typeof req.body.notes === 'string', 'Notes must be text');
 if (!cinema.stages?.length) cinema.stages = initialCinemaStages();
 const stage = cinema.stages.find(item => item.key === req.params.stage);
 requireValue(stage, 'Phase not found', 404);
 Object.assign(stage, { status: req.body.status, progress: req.body.status === 'complete' ? 100 : req.body.status === 'not_started' ? 0 : Math.min(req.body.progress, 99), targetDate: req.body.targetDate || null, notes: req.body.notes || '', updatedBy: req.user._id });
 stage.completedAt = stage.status === 'complete' ? stage.completedAt || new Date() : null;
 await cinema.save();
 await audit(req, 'cinemas', cinema._id, 'phase_updated', { phase: stage.key, progress: stage.progress, status: stage.status });
 res.json(cinema);
});
cinemaPortal.post('/cinemas/:id/documents', upload.single('file'), async (req, res) => {
 const cinema = await getItem(req, Cinema, req.params.id);
 requireValue(managesCinema(req, cinema), 'Only submitter or project administrator can upload documents', 403);
 requireValue(['draft','changes_requested'].includes(cinema.status), 'Documents can only be added in draft or changes-requested status', 409);
 requireValue(['sow','maintenance_quote','supporting'].includes(req.body.kind), 'Choose a document type');
 requireValue(req.file && /\.(pdf|docx|txt)$/i.test(req.file.originalname), 'Upload a PDF, DOCX, or TXT document');
 const file = await File.create({ ...scope(req), uploader: req.user._id, cinema: cinema._id, kind: req.body.kind, filename: req.file.originalname, contentType: 'application/octet-stream', bytes: req.file.buffer, version: await File.countDocuments({cinema: cinema._id}) + 1 });
 await audit(req, 'cinemas', cinema._id, 'document_added', { file: file._id, kind: file.kind });
 res.status(201).json({ _id: file._id, kind: file.kind, filename: file.filename, version: file.version });
});
