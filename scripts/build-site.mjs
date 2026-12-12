// Builds the guide website (GitHub Pages) from docs/*.md, so there is one copy
// of every page. Usage: node scripts/build-site.mjs [outDir]   (default: _site)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Marked } from 'marked';
import { parseChangelog } from './changelog.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const out = path.resolve(args.find((a) => !a.startsWith('--')) ?? path.join(root, '_site'));
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const REPO = 'https://github.com/TechDaddyKB/external-apps-lockdown';
const DL = `${REPO}/releases/latest/download`;

const PAGES = [
  { src: 'docs/GUIDE.md', out: 'guide.html', nav: 'Step-by-step guide' },
  { src: 'docs/WHAT-IT-DOES.md', out: 'what-it-does.html', nav: 'What it changes' },
  { src: 'docs/UNDO.md', out: 'undo.html', nav: 'Undo' },
  { src: 'docs/TROUBLESHOOTING.md', out: 'troubleshooting.html', nav: 'Help' },
  { src: 'docs/TESTING.md', out: 'testing.html', nav: null },
];
const LINKS = {
  'GUIDE.md': 'guide.html', 'WHAT-IT-DOES.md': 'what-it-does.html', 'UNDO.md': 'undo.html',
  'TROUBLESHOOTING.md': 'troubleshooting.html', 'TESTING.md': 'testing.html',
  '../examples/example-report.txt': 'example-report.html', '../README.md': REPO, '../CHANGELOG.md': 'changelog.html',
};

// GitHub-style heading anchors: keep letters, digits, "-" and "_"; spaces become "-".
const slug = (text) => text.toLowerCase().replace(/[^\w\- ]+/g, '').trim().replace(/ /g, '-');
const isExternal = (url) => {
  try { return new URL(url).hostname !== 'techdaddykb.github.io'; } catch { return false; }
};
function fixHref(href) {
  if (!href || /^(https?:|mailto:|#)/.test(href)) return href;
  const [file, hash] = href.split('#');
  if (LINKS[file]) return LINKS[file].startsWith('http') ? `${LINKS[file]}${hash ? '#' + hash : ''}` : `${LINKS[file]}${hash ? '#' + hash : ''}`;
  if (file.startsWith('images/')) return href;
  return `${REPO}/blob/main/${path.posix.normalize(path.posix.join('docs', file))}${hash ? '#' + hash : ''}`;
}

function render(md) {
  const headings = [];
  const marked = new Marked({
    gfm: true,
    renderer: {
      heading({ tokens, depth, text }) {
        const html = this.parser.parseInline(tokens);
        const id = slug(text);
        if (depth === 2) headings.push({ id, html });
        return `<h${depth} id="${id}">${html}</h${depth}>\n`;
      },
      link({ href, title, tokens }) {
        const t = title ? ` title="${title}"` : '';
        const url = fixHref(href);
        const ext = isExternal(url) ? ' rel="noopener"' : '';
        return `<a href="${url}"${t}${ext}>${this.parser.parseInline(tokens)}</a>`;
      },
      image({ href, text }) {
        // Tap or click a picture to see it full size (helps on small screens).
        return `<a href="${href}" title="Open full size"><img src="${href}" alt="${text.replace(/"/g, '&quot;')}" loading="lazy"></a>`;
      },
    },
  });
  return { html: marked.parse(md), headings };
}

function layout({ title, body, current, description }) {
  const nav = [{ out: 'index.html', nav: 'Home' }, ...PAGES.filter((p) => p.nav), { out: 'changelog.html', nav: 'Changelog' }]
    .map((p) => `<a href="${p.out}"${p.out === current ? ' aria-current="page"' : ''}>${p.nav}</a>`).join('\n');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${description}">
<link rel="stylesheet" href="style.css">
</head>
<body>
<header class="site"><div class="in">
<a class="brand" href="index.html">External Apps Lockdown</a>
<nav>${nav}</nav>
</div></header>
<main>
${body}
</main>
<footer class="site"><div class="in">
External Apps Lockdown ${pkg.version} &middot; free and open source (MIT) &middot;
<a href="${REPO}">Source code on GitHub</a> &middot; <a href="${REPO}/issues">Report a problem</a><br>
This is an independent community tool. It is not made by, or affiliated with, Discord.
</div></footer>
</body>
</html>
`;
}

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'images'), { recursive: true });
fs.copyFileSync(path.join(root, 'site', 'style.css'), path.join(out, 'style.css'));
for (const f of fs.readdirSync(path.join(root, 'docs', 'images'))) {
  fs.copyFileSync(path.join(root, 'docs', 'images', f), path.join(out, 'images', f));
}

for (const page of PAGES) {
  const md = fs.readFileSync(path.join(root, page.src), 'utf8');
  const { html, headings } = render(md);
  const title = md.match(/^# (.*)$/m)?.[1] ?? page.nav;
  let body = html;
  if (page.out === 'guide.html') {
    const toc = `<div class="toc"><b>On this page</b><ol>${headings.map((h) => `<li><a href="#${h.id}">${h.html}</a></li>`).join('')}</ol></div>`;
    body = body.replace(/(<\/p>\n)/, `$1${toc}\n`); // after the intro paragraph
  }
  fs.writeFileSync(path.join(out, page.out), layout({ title: `${title} - External Apps Lockdown`, body, current: page.out, description: 'Turn off Discord\'s "Use External Apps" permission to stop image raids.' }));
}

const report = fs.readFileSync(path.join(root, 'examples', 'example-report.txt'), 'utf8').replace(/&/g, '&amp;').replace(/</g, '&lt;');
fs.writeFileSync(path.join(out, 'example-report.html'), layout({
  title: 'Example report - External Apps Lockdown', current: 'example-report.html', description: 'An example of the report the program saves.',
  body: `<h1>Example report</h1><p>This is a real report from a test server (IDs replaced). The program saves one like it every time it runs, as a normal text file you can open with Notepad or TextEdit.</p><pre>${report}</pre>`,
}));

// Changelog page, built from CHANGELOG.md (released versions only).
const { releases } = parseChangelog(fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8'));
const longDate = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
const changelogBody = `<h1>Changelog</h1>
<p>Every version of External Apps Lockdown and what changed in it, newest first.
The <a href="index.html#download">download buttons</a> always give you the newest version.</p>
${releases.map((rel, i) => `<h2 id="v${rel.version.replace(/\./g, '-')}">Version ${rel.version}${i === 0 ? ' <small>(latest)</small>' : ''}</h2>
<p><small>Released ${longDate(rel.date)} &middot; <a href="${REPO}/releases/tag/v${rel.version}" rel="noopener">Downloads for this version</a></small></p>
${render(rel.body).html}`).join('\n')}`;
fs.writeFileSync(path.join(out, 'changelog.html'), layout({ title: 'Changelog - External Apps Lockdown', body: changelogBody, current: 'changelog.html', description: 'What changed in each version of External Apps Lockdown.' }));
const latest = releases[0];

const index = `
<section class="hero">
<h1>Stop "external app" image raids on your Discord server</h1>
<p class="lead">Discord's <b>Use External Apps</b> permission lets anyone post replies from apps on their own
account into your channels. Raiders have used it for years to flood servers with shocking images.
This free program switches it off everywhere, except for you and your moderators.</p>
</section>

<div class="download" id="download">
<h2 id="dl-title">Download</h2>
<div id="dl-main"></div>
<p class="note">Version ${pkg.version}${latest ? `, released ${longDate(latest.date)}. <a href="changelog.html">What's new</a>` : ''}. Nothing else to install. <a href="guide.html#part-2-download-and-open-the-program-about-2-minutes">How to open it</a></p>
<div class="others">Other computers:
<a href="${DL}/ExternalAppsLockdown-windows.exe">Windows</a> &middot;
<a href="${DL}/ExternalAppsLockdown-mac-apple-silicon.zip">Mac (Apple chip)</a> &middot;
<a href="${DL}/ExternalAppsLockdown-mac-intel.zip">Mac (Intel)</a> &middot;
<a href="${DL}/ExternalAppsLockdown-linux-x64">Linux</a> &middot;
<a href="${DL}/ExternalAppsLockdown-linux-arm64">Linux ARM</a> &middot;
<a href="${REPO}/releases/latest">All files</a></div>
</div>

<p><a class="btn" href="guide.html">Start the step-by-step guide</a>
<a class="btn alt" href="what-it-does.html">What exactly it changes</a></p>

<h2 id="how-it-works">How it works</h2>
<ol class="steps">
<li><b>Make a bot</b> on Discord's website and copy its password (the "token"). The guide shows every click, with pictures.</li>
<li><b>Run the program</b> and paste the token. It gives you a link to add the bot to your server.</li>
<li><b>Pick your moderator role</b>, read the list of changes, and type <code>YES</code>.</li>
<li><b>Done.</b> The bot removes itself, and you get a report of everything that changed.</li>
</ol>
<p>Never made a bot before? That's fine. <a href="guide.html">The guide</a> is written for people who have never done anything like this. It takes about 15 minutes.</p>

<h2 id="safe">Built to be safe</h2>
<div class="cards">
<div class="card"><h3>Shows you first</h3><p>Lists every change and waits for you to type YES. Or choose "Check only" to change nothing at all.</p></div>
<div class="card"><h3>One switch only</h3><p>Only "Use External Apps" changes. Every other permission, role and channel stays exactly as it was.</p></div>
<div class="card"><h3>Full undo</h3><p>Saves a backup first, so you can put everything back exactly as it was.</p></div>
<div class="card"><h3>Report of every change</h3><p>Saves a plain-English list of every role and channel it touched. <a href="example-report.html">Example</a></p></div>
<div class="card"><h3>Checks its own work</h3><p>Re-reads your whole server afterwards and tells you if anything didn't work.</p></div>
<div class="card"><h3>Leaves when done</h3><p>The bot removes itself. Your token stays on your computer and is never saved.</p></div>
</div>
<p>It handles the messy parts of older servers: booster roles, roles the bot can't reach, Administrator roles and
hundreds of channels. <a href="what-it-does.html">Read exactly what it changes</a> or
<a href="testing.html">how it's tested</a>.</p>

<script>
(function () {
  var ua = navigator.userAgent, p = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';
  var mobile = /Android|iPhone|iPad|iPod/i.test(ua) || (navigator.userAgentData && navigator.userAgentData.mobile);
  var dl = '${DL}/', box = document.getElementById('dl-main'), title = document.getElementById('dl-title');
  function btn(file, label, alt) { return '<a class="btn' + (alt ? ' alt' : '') + '" href="' + dl + file + '">' + label + '</a>'; }
  if (mobile) {
    title.textContent = 'You need a computer for this';
    box.innerHTML = '<p>This program runs on Windows, Mac or Linux, not on phones or tablets. Open this page on a computer to download it.</p>';
  } else if (/Win/i.test(p) || /Windows/i.test(ua)) {
    title.textContent = 'Download for Windows';
    box.innerHTML = btn('ExternalAppsLockdown-windows.exe', 'Download for Windows');
  } else if (/Mac/i.test(p) || /Macintosh/i.test(ua)) {
    title.textContent = 'Download for Mac';
    box.innerHTML = btn('ExternalAppsLockdown-mac-apple-silicon.zip', 'Mac with Apple chip (M1, M2, M3...)') +
      btn('ExternalAppsLockdown-mac-intel.zip', 'Mac with Intel chip', true) +
      '<p class="note">Not sure? Click the Apple logo, then <b>About This Mac</b>. It says <b>Chip: Apple...</b> or <b>Processor: Intel...</b></p>';
  } else if (/Linux/i.test(p) || /Linux/i.test(ua)) {
    title.textContent = 'Download for Linux';
    box.innerHTML = btn('ExternalAppsLockdown-linux-x64', 'Download for Linux') + btn('ExternalAppsLockdown-linux-arm64', 'Linux on ARM', true);
  } else {
    box.innerHTML = btn('ExternalAppsLockdown-windows.exe', 'Windows') + btn('ExternalAppsLockdown-mac-apple-silicon.zip', 'Mac (Apple chip)', true);
  }
})();
</script>`;
fs.writeFileSync(path.join(out, 'index.html'), layout({ title: 'External Apps Lockdown - stop Discord image raids', body: index, current: 'index.html', description: 'Free program that turns off Discord\'s "Use External Apps" permission everywhere except the owner and moderators, to stop image raids.' }));
fs.writeFileSync(path.join(out, '.nojekyll'), '');
console.log(`Built site in ${out}: ${fs.readdirSync(out).join(', ')}`);

// --check: fail if any local link, picture or #section on the site is broken.
if (args.includes('--check')) {
  const pages = fs.readdirSync(out).filter((f) => f.endsWith('.html'));
  const ids = Object.fromEntries(pages.map((f) => [f, new Set([...fs.readFileSync(path.join(out, f), 'utf8').matchAll(/id="([^"]+)"/g)].map((m) => m[1]))]));
  const broken = [];
  for (const f of pages) {
    const html = fs.readFileSync(path.join(out, f), 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
    for (const [, href] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (/^(https?:|mailto:)/.test(href)) continue;
      const [file, hash] = href.split('#');
      const target = file || f;
      if (!fs.existsSync(path.join(out, target))) broken.push(`${f}: ${href} (missing file)`);
      else if (hash && ids[target] && !ids[target].has(hash)) broken.push(`${f}: ${href} (no such section)`);
    }
  }
  if (broken.length) {
    console.error(`Website link check FAILED (${broken.length}):`);
    broken.forEach((b) => console.error(`  - ${b}`));
    process.exit(1);
  }
  console.log(`Website link check passed (${pages.length} pages).`);
}
