// Starts a new project from a YouTube link:  node add.mjs https://youtu.be/XXXXXXXXXXX "Film Title"
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const [link = '', given] = process.argv.slice(2);
const id = link.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/)?.[1];
if (!id) { console.error('Usage: node add.mjs https://youtu.be/XXXXXXXXXXX "Film Title"'); process.exit(1); }
let info = {};
try { info = await (await fetch(`https://www.youtube.com/oembed?format=json&url=https://youtu.be/${id}`)).json(); } catch { console.log('Could not reach YouTube, so fill in the title yourself.'); }
const title = given || (info.title || 'New project').split('|')[0].trim();
const slug = title.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'project-' + id.toLowerCase();
const file = path.join(path.dirname(fileURLToPath(import.meta.url)), 'src/content/projects', slug + '.json');
if (fs.existsSync(file)) { console.error(`${slug}.json already exists. Edit that file instead.`); process.exit(1); }
const now = new Date(), date = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('-');
fs.writeFileSync(file, JSON.stringify({ title, date, format: 'Short film', categories: ['short-films', 'background-scores'], studio: info.author_name || '', roles: ['Composer'], summary: 'TO WRITE: one or two sentences about the film.', scoreNote: '', video: id, credits: [['Directed by', ''], ['Music', 'Shaik Mansoor']], draft: true }, null, 2) + '\n');
console.log(`Created src/content/projects/${slug}.json\nFill it in, delete the "draft" line, then run: node build.mjs`);
