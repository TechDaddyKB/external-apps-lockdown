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

const SITE_URL = 'https://techdaddykb.github.io/external-apps-lockdown/';
const BRAND_URL = 'https://techdaddydigital.com/';
const PAGES = [
  { src: 'docs/GUIDE.md', out: 'guide.html', nav: 'Step-by-step guide', sub: 'Every click, with pictures. No experience needed.' },
  { src: 'docs/WHAT-IT-DOES.md', out: 'what-it-does.html', nav: 'What it changes', sub: 'Exactly what the program changes on your server, and what it leaves alone.' },
  { src: 'docs/UNDO.md', out: 'undo.html', nav: 'Undo', sub: 'Put every role and channel back exactly as it was.' },
  { src: 'docs/TROUBLESHOOTING.md', out: 'troubleshooting.html', nav: 'Help', sub: 'Answers to common problems and questions.' },
  { src: 'docs/TESTING.md', out: 'testing.html', nav: null, sub: 'How every version is checked before you download it.' },
];

// The brand's circuit-trace art, as on techdaddydigital.com.
const TRACES = `<svg class="traces" viewBox="0 0 600 300" fill="none" stroke="#fff" stroke-width="2.4" aria-hidden="true">
<path d="M70 300 230 180h44l150-112h70"/><circle cx="70" cy="300" r="7" fill="#fff"/><circle cx="494" cy="68" r="7" fill="#fff"/>
<path d="M190 300 330 196h52l128-96"/><circle cx="510" cy="100" r="7" fill="#fff"/>
<path d="M300 40 430 -56"/><circle cx="300" cy="40" r="7" fill="#fff"/>
<path d="M380 300 520 196v-60l100-74"/><circle cx="380" cy="300" r="7" fill="#fff"/>
<path d="M140 120 260 32"/><circle cx="140" cy="120" r="7" fill="#fff"/></svg>`;
const slimBand = (title, sub) => `<div class="band slim"><div class="wrap">${TRACES}
<div class="hero"><div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div></div></div></div>`;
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

function layout({ title, body, current, description, band = '', path: pagePath = current }) {
  const nav = [{ out: 'index.html', nav: 'Home' }, ...PAGES.filter((p) => p.nav), { out: 'changelog.html', nav: 'Changelog' }]
    .map((p) => `<a href="${p.out}"${p.out === current ? ' aria-current="page"' : ''}>${p.nav}</a>`).join('\n');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${title}</title>
<meta name="description" content="${description}">
<link rel="canonical" href="${SITE_URL}${pagePath === 'index.html' ? '' : pagePath}">
<link rel="icon" href="icon.svg" type="image/svg+xml">
<link rel="icon" href="favicon-32.png" sizes="32x32" type="image/png">
<link rel="icon" href="favicon-64.png" sizes="64x64" type="image/png">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<meta name="theme-color" content="#0B1120">
<meta property="og:type" content="website">
<meta property="og:site_name" content="External Apps Lockdown · Tech Daddy Digital">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${SITE_URL}${pagePath === 'index.html' ? '' : pagePath}">
<meta property="og:image" content="${SITE_URL}social.png">
<meta property="og:image:width" content="1280">
<meta property="og:image:height" content="640">
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="style.css">
</head>
<body>
<header class="site"><div class="wrap">
<a class="brand" href="index.html"><img src="icon.svg" alt="" width="34" height="34">External Apps Lockdown</a>
<nav aria-label="Main">${nav}</nav>
</div></header>
${band}
<main><div class="wrap">
${body}
</div></main>
<footer class="site"><div class="wrap">
<a class="by" href="${BRAND_URL}"><img src="tdd-head.png" alt="" width="27" height="30">A Tech Daddy Digital tool</a>
<nav aria-label="Footer"><a href="${REPO}">Source code on GitHub</a><a href="${REPO}/issues">Report a problem</a><a href="changelog.html">Version ${pkg.version}</a><a href="mailto:support@techdaddydigital.com">support@techdaddydigital.com</a></nav>
<p>Free and open source (MIT). An independent community tool, not made by or affiliated with Discord.</p>
</div></footer>
</body>
</html>
`;
}

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'images'), { recursive: true });
// site/ holds the stylesheet and the icons made by scripts/build-brand.sh.
for (const f of fs.readdirSync(path.join(root, 'site'))) fs.copyFileSync(path.join(root, 'site', f), path.join(out, f));
fs.copyFileSync(path.join(root, 'brand', 'tdd-head.png'), path.join(out, 'tdd-head.png'));
for (const f of fs.readdirSync(path.join(root, 'docs', 'images'))) {
  fs.copyFileSync(path.join(root, 'docs', 'images', f), path.join(out, 'images', f));
}

for (const page of PAGES) {
  const md = fs.readFileSync(path.join(root, page.src), 'utf8');
  const { html, headings } = render(md);
  const title = md.match(/^# (.*)$/m)?.[1] ?? page.nav;
  let body = html.replace(/<h1[^>]*>[\s\S]*?<\/h1>\n?/, ''); // the title goes in the band instead
  if (page.out === 'guide.html') {
    const toc = `<div class="toc"><b>On this page</b><ol>${headings.map((h) => `<li><a href="#${h.id}">${h.html}</a></li>`).join('')}</ol></div>`;
    body = body.replace(/(<\/p>\n)/, `$1${toc}\n`); // after the intro paragraph
  }
  fs.writeFileSync(path.join(out, page.out), layout({ title: `${title} · External Apps Lockdown`, band: slimBand(title, page.sub), body, current: page.out, description: 'Turn off Discord\'s "Use External Apps" permission to stop image raids.' }));
}

const report = fs.readFileSync(path.join(root, 'examples', 'example-report.txt'), 'utf8').replace(/&/g, '&amp;').replace(/</g, '&lt;');
fs.writeFileSync(path.join(out, 'example-report.html'), layout({
  title: 'Example report · External Apps Lockdown', current: 'example-report.html', description: 'An example of the report the program saves.',
  band: slimBand('Example report', 'What the program saves after every run.'),
  body: `<p>This is a real report from a test server (IDs replaced). The program saves one like it every time it runs, as a normal text file you can open with Notepad or TextEdit.</p><pre>${report}</pre>`,
}));

// Changelog page, built from CHANGELOG.md (released versions only).
const { releases } = parseChangelog(fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8'));
const longDate = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
const changelogBody = `<p>Every version of External Apps Lockdown and what changed in it, newest first.
The <a href="index.html#download">download buttons</a> always give you the newest version.</p>
${releases.map((rel, i) => `<h2 id="v${rel.version.replace(/\./g, '-')}">Version ${rel.version}${i === 0 ? ' <small>(latest)</small>' : ''}</h2>
<p><small>Released ${longDate(rel.date)} &middot; <a href="${REPO}/releases/tag/v${rel.version}" rel="noopener">Downloads for this version</a></small></p>
${render(rel.body).html}`).join('\n')}`;
fs.writeFileSync(path.join(out, 'changelog.html'), layout({ title: 'Changelog · External Apps Lockdown', band: slimBand('Changelog', 'Every version and what changed in it.'), body: changelogBody, current: 'changelog.html', description: 'What changed in each version of External Apps Lockdown.' }));
const latest = releases[0];

const index = `
<p class="lede" style="margin-top:32px">Discord's <b>Use External Apps</b> permission lets anyone post replies from apps on their own
account into your channels. Raiders have used it for years to flood servers with shocking images.
This free program switches it off everywhere, except for you and your moderators.</p>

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
const heroBand = `<div class="band"><div class="wrap">${TRACES}
<div class="hero"><img class="mark" src="icon.svg" alt="External Apps Lockdown icon" width="168" height="168">
<div><h1>External Apps<br>Lockdown</h1><p>Stop "external app" image raids on your Discord server. Free, step by step, no experience needed.</p></div>
</div></div></div>`;
fs.writeFileSync(path.join(out, 'index.html'), layout({ title: 'External Apps Lockdown · Stop Discord image raids', band: heroBand, body: index, current: 'index.html', description: 'Free program that turns off Discord\'s "Use External Apps" permission everywhere except the owner and moderators, to stop image raids.' }));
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
