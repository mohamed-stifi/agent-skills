// Fill templates/post.txt (yours to edit) from episode.json "post". No free writing: a missing field is an error.
// Every {{field}} of the template is read from "post"; hashtags already written in the template are not repeated.
// usage: node scripts/post.mjs <slug>
import fs from 'node:fs';
const slug = process.argv[2];
const post = JSON.parse(fs.readFileSync(`src/episodes/${slug}/episode.json`, 'utf8')).post ?? {};
const template = fs.readFileSync('templates/post.txt', 'utf8');
const fixed = new Set(template.match(/#\w+/g) ?? []);
const values = {...post, hashtags: (post.hashtags ?? []).filter((h) => !fixed.has(h)).join(' '), sources: (post.sources ?? []).map((s) => `- ${s}`).join('\n')};
const missing = new Set();
const text = template.replace(/\{\{(\w+)\}\}/g, (_, k) => values[k] || (missing.add(k), ''));
if (missing.size) { console.error(`post: missing in episode.json "post": ${[...missing].join(', ')}`); process.exit(1); }
fs.mkdirSync(`out/${slug}`, {recursive: true});
fs.writeFileSync(`out/${slug}/post.txt`, text);
