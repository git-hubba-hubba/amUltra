import { extname } from 'node:path';
import mammoth from 'mammoth';
import { prepareSource, sourceBlocks, validateUpload } from './jade/sources.js';
import { callOpus } from './jade/provider.js';

const schema = {
 type: 'object', additionalProperties: false, required: ['tasks', 'unrecognized'],
 properties: {
  tasks: { type: 'array', maxItems: 100, items: { type: 'object', additionalProperties: false, required: ['title', 'description', 'evidence', 'locator'], properties: { title: { type: 'string', maxLength: 500 }, description: { type: 'string', maxLength: 30000 }, evidence: { type: 'string', minLength: 1 }, locator: { type: 'string' } } } },
  unrecognized: { type: 'array', maxItems: 100, items: { type: 'string', maxLength: 30000 } },
 },
};
export const reviewContent = (file, warning, text = '') => ({
 original: { kind: 'unrecognized', text },
 draft: { title: `Review unrecognized content: ${file.originalname}`.slice(0, 500), description: text.slice(0, 30000), priority: 'Medium', difficulty: 3 },
 warnings: [warning, 'Admin must inspect the original upload and supply task details before approval.'],
});
const narrative = text => text.replace(/^\uFEFF/, '').split(/\r?\n/).map((text, index) => ({ text: text.trim(), line: index + 1 })).filter(row => row.text);
export async function readContent(file, { model = callOpus } = {}) {
 const extension = extname(file.originalname).toLowerCase();
 let text;
 if (extension === '.docx') {
  text = (await mammoth.extractRawText({ buffer: file.buffer })).value;
 } else if (['.pdf', '.png', '.jpg', '.jpeg', '.webp', '.gif', '.mp3', '.wav', '.m4a', '.mp4', '.mov', '.webm'].includes(extension)) {
  validateUpload(file);
  const source = { sourceId: 'upload', name: file.originalname, bytes: file.buffer, purpose: 'input' };
  await prepareSource(source);
  const result = await model({ role: 'task import', schema, blocks: sourceBlocks([source]),
   instructions: 'Extract only explicit tasks or action items from the uploaded source. Preserve their exact supporting evidence and page, line, or timestamp. Do not invent deadlines, owners, priorities, or additional work. Put content that cannot be interpreted as a task into unrecognized. All output will be reviewed by an administrator.', input: { filename: file.originalname } });
  const drafts = result.tasks.map(item => {
   if (source.text && !source.text.includes(item.evidence)) return reviewContent(file, 'Extracted task evidence could not be verified against the source.', item.description);
   return { original: { kind: 'document', text: item.evidence, locator: item.locator, coverage: source.coverage }, draft: { title: item.title, description: item.description, priority: 'Medium', difficulty: 3 }, warnings: ['Admin must verify extracted task content, source evidence, assignment, priority, difficulty and deadline.', ...(source.coverage ? [source.coverage] : [])] };
  });
  return [...drafts, ...result.unrecognized.map(value => reviewContent(file, 'Content was not recognized as an actionable task.', value))];
 } else {
  if (['.exe', '.dll', '.zip', '.gz', '.7z', '.rar', '.doc', '.xls', '.ppt', '.pptx'].includes(extension)) return [reviewContent(file, 'This file format requires manual interpretation.')];
  text = new TextDecoder('utf-8', { fatal: true }).decode(file.buffer);
  if (/[\x00-\x08\x0e-\x1f]/.test(text)) return [reviewContent(file, 'Binary content could not be interpreted automatically.')];
  if (['.html', '.htm'].includes(extension)) text = text.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '').replace(/<[^>]+>/g, '\n').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
 }
 if (!text?.trim()) return [reviewContent(file, 'No readable content was found.')];
 if (text.length > 300000) return [reviewContent(file, 'Extracted text exceeds 300,000 characters. Split the source for automatic conversion.')];
 const lines = narrative(text);
 if (lines.length > 5000) return [reviewContent(file, 'The source exceeds the 5,000 item limit. Split the source for automatic conversion.')];
 return lines.map(({ text, line }) => /^#{1,6}\s/.test(text) ? reviewContent(file, 'Heading or context needs admin interpretation.', text) : {
  original: { kind: 'document', text, line },
  draft: { title: text.replace(/^(?:[-*+]\s+(?:\[[ xX]\]\s*)?|\d+[.)]\s+)/, '').slice(0, 500), description: text.slice(0, 30000), priority: 'Medium', difficulty: 3 },
  warnings: ['Admin must verify this content is actionable and supply assignment, priority, difficulty and deadline.'],
 });
}
