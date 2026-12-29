// Says which names in CLAUDE.md no longer exist in the code. Run: node map-check.mjs
import { readFileSync as read, existsSync } from 'node:fs';
const code = ['app.js', 'glass.js', 'widget.js', 'sw.js', 'connector/src/data.js', 'connector/src/life.js', 'hub/claude.mjs'].map(f => read(new URL(f, import.meta.url), 'utf8')).join('\n');
const names = [...new Set([...read(new URL('CLAUDE.md', import.meta.url), 'utf8').matchAll(/`([^`\n]+)`/g)].map(m => m[1]))].filter(n => /^[\w$./-]+$/.test(n));
const gone = names.filter(n => /[./]/.test(n) ? !existsSync(new URL(n, import.meta.url)) : !new RegExp('(?<![\\w$])' + n.replace(/\$/g, '\\$') + '(?![\\w$])').test(code));
console.log(gone.length ? 'Not in the code any more: ' + gone.join(', ') : names.length + ' names checked, all there');
process.exitCode = gone.length ? 1 : 0;
