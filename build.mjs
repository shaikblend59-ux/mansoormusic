// Builds the site from src/content into dist/. No dependencies: needs Node 18 or newer.
//   node build.mjs            the live site
//   node build.mjs --draft    the same, with "To complete" notes showing
//   node build.mjs --embed    one block of code for a Google Sites full page embed, in embed/code.txt
//   node build.mjs --preview  one self-contained page in preview/ (videos open on YouTube)
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), src = path.join(here, 'src');
const EMBED = process.argv.includes('--embed'), PREVIEW = EMBED || process.argv.includes('--preview'), DRAFT = (PREVIEW && !EMBED) || process.argv.includes('--draft');
const out = path.join(here, EMBED ? 'embed' : PREVIEW ? 'preview' : 'dist');
const json = f => { try { return JSON.parse(fs.readFileSync(path.join(src, 'content', f), 'utf8')); } catch (e) { console.error(`\nProblem in src/content/${f}: ${e.message}\n`); process.exit(1); } };

const site = json('site.json'), cats = json('categories.json');
const url = (process.env.SITE_URL || site.url).replace(/\/$/, '');
const LIVE = !url.includes('example.com');       // no web address yet: leave out tags that would point to the wrong place
const all = fs.readdirSync(path.join(src, 'content/projects')).filter(f => f.endsWith('.json') && !f.startsWith('_')).map(f => ({ slug: f.slice(0, -5), ...json('projects/' + f) }));
for (const p of all) for (const k of ['title', 'date', 'format', 'categories', 'summary'])
  if (!p[k]) { console.error(`\n${p.slug}.json is missing "${k}".\n`); process.exit(1); }
for (const p of all) for (const c of p.categories) if (!cats.some(x => x.id === c)) { console.error(`\n${p.slug}.json uses the category "${c}", which is not in categories.json.\n`); process.exit(1); }
const projects = all.filter(p => !p.draft).sort((a, b) => b.date.localeCompare(a.date));
const featured = projects.filter(p => p.featured).sort((a, b) => a.featured - b.featured);
const songs = projects.flatMap(p => (p.songs || []).map(s => ({ ...s, project: p })));

/* ---------- helpers ---------- */
const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const year = p => p.date.slice(0, 4);
const time = s => { const H = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, '0'); return H ? `${H} h ${m} min` : `${m}:${x}`; };
const length = s => s >= 3600 ? time(s) : s >= 600 ? `${Math.round(s / 60)} min` : time(s);
const todo = t => DRAFT ? `<p class="todo"><b>To complete:</b> ${h(t)}</p>` : '';
const has = f => f && fs.existsSync(path.join(src, 'assets/img', f));
const yt = id => `https://youtu.be/${id}`;
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);
const cap = s => s[0].toUpperCase() + s.slice(1);

// The styles are written into every page. A separate file could arrive from an older version right after publishing and break the layout.
const styles = () => fs.readFileSync(path.join(src, 'assets', 'site.css'), 'utf8').replace(/\/\*.*?\*\//gs, '').replaceAll('url(fonts/', `url(${root()}assets/fonts/`).trim();
const tag = f => PREVIEW ? '' : '?v=' + createHash('sha1').update(fs.readFileSync(path.join(src, 'assets', f))).digest('hex').slice(0, 8); // new address when the file changes, so browsers fetch it
let depth = 0;                                   // folders below the site root
const root = () => '../'.repeat(depth);
const to = (id, hash = '') => PREVIEW ? '#' + (hash || id || 'home') : (root() + ({ '': '', work: 'work/', music: 'music/', about: 'about/', contact: 'contact/', 'kuku-tv': 'kuku-tv/' }[id] ?? `work/${id}/`) || './') + (hash ? '#' + hash : '');
const pic = f => root() + 'assets/img/' + f;

// A project image: a local file if there is one, otherwise the YouTube thumbnail.
function art(p, { file = p.image, big, eager } = {}) {
  if (p.image === null) return '';
  const remote = (!PREVIEW || EMBED) && p.video && `https://i.ytimg.com/vi/${p.video}/maxresdefault.jpg`;
  const local = has(file) && !(EMBED && file === p.video + '.jpg'), s = local ? pic(file) : remote;
  if (!s) return '';
  const set = big && local && remote && file === p.video + '.jpg' ? ` srcset="${pic(file)} 640w, ${remote} 1280w" sizes="100vw"` : '';
  return `<img src="${s}"${set} alt="${h(p.title)}, ${h(p.format.toLowerCase())} artwork" width="1280" height="720" ${eager ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"'}>`;
}
const still = (p, o) => { const i = art(p, o); return `<span class="still${i ? '' : ' type'}">${i || h(p.title)}</span>`; };
const card = (p, o) => `<a class="card" href="${to(p.slug)}" data-cats="${p.categories.join(' ')}">${still(p, o)}<h3>${h(p.title)}</h3><p>${h(p.format)}, ${year(p)}</p></a>`;
const song = s => `<li><a class="song" href="${s.youtube ? yt(s.youtube) : to(s.project?.slug)}" data-play="${h(s.youtube || s.src)}"${s.src ? ` data-src="${root()}assets/audio/${h(s.src)}"` : ''} data-title="${h(s.title)}, ${h(s.artists)}">
${has(s.cover) ? `<img src="${pic(s.cover)}" alt="" width="76" height="76" loading="lazy">` : '<span class="ph"></span>'}<strong>${h(s.title)}</strong><span class="who">${h(s.artists)}${s.project ? `<br>From ${h(s.project.title)}` : ''}</span><span class="time">${s.runtime ? time(s.runtime) : ''}</span><i class="tri"></i></a></li>`;
// Spotify: a player, and the release covers that switch it. In the preview, where players are blocked, the covers are links.
const releases = projects.filter(p => p.spotify);
const spotUrl = id => 'https://open.spotify.com/' + id, spotFrame = id => `https://open.spotify.com/embed/${id}?theme=0`;
const spotPlayer = (r, tall = true) => PREVIEW && !EMBED ? `<p class="foot"><a class="btn line" href="${spotUrl(r.id)}">Play ${h(r.title)} on Spotify</a></p>` : `<iframe class="spot${tall ? '' : ' slim'}" id="spot" loading="lazy" title="${h(r.title)} on Spotify" src="${spotFrame(r.id)}" allow="autoplay; encrypted-media; clipboard-write; fullscreen; picture-in-picture"></iframe>`;
// YouTube and Spotify share one section, side by side at every width. On a phone the Spotify player drops below both lists.
const row = (href, attrs, cover, title, sub) => `<a href="${href}"${attrs}>${cover ? `<img src="${pic(cover)}" alt="" width="480" height="480" loading="lazy">` : ''}<span><strong>${h(title)}</strong>${sub}</span>${attrs.includes('data-play') ? '<i class="tri"></i>' : ''}</a>`;
const spotifyHalf = () => `<h2 class="a-h" id="spotify">Spotify</h2><p class="lead a-p">Tap a cover to load it</p><div class="a-play">${spotPlayer(releases[0].spotify)}</div><div class="rows a-rows">${releases.map((p, i) => row(spotUrl(p.spotify.id), ` data-spot="${spotFrame(p.spotify.id)}" data-name="${h(p.spotify.title)}"${i ? '' : ' aria-current="true"'}`, p.spotify.cover, p.spotify.title, p.spotify.title === p.title ? `${p.songs?.length || 0} songs` : h(p.title))).join('')}</div>${linkTo('Spotify') ? `<p class="foot a-f"><a class="btn" href="${linkTo('Spotify')}">Follow</a></p>` : ''}`;
const youTubeHalf = () => `<h2 class="b-h">YouTube</h2><p class="lead b-p">Tap a song to play it</p><div class="rows queue b-rows">${songs.filter(s => s.youtube).map(s => row(yt(s.youtube), ` data-play="${h(s.youtube)}" data-title="${h(s.title)}, ${h(s.artists)}"`, has(s.cover) && s.cover, s.title, h(s.project.title))).join('')}</div><p class="foot b-f">${linkTo('YouTube') ? `<a class="btn" href="${linkTo('YouTube')}">Subscribe</a>` : ''}</p>`;
// Where to listen: YouTube beside Spotify, with YouTube Music as a button.
const linkTo = l => site.links.find(x => x.label === l)?.url;
// "stores" on a release is its DistroKid page, which lists Apple Music, iTunes and Amazon.
const stores = () => { const r = releases.filter(p => p.spotify.stores), ym = linkTo('YouTube Music'); return r.length || ym ? `<div class="stores">${ym ? `<div><h3>YouTube Music</h3><p><a class="btn line" href="${ym}">Open artist page</a></p></div>` : ''}${r.length ? `<div><h3>Apple Music, iTunes and Amazon</h3><p>${r.map(p => `<a class="btn line" href="${h(p.spotify.stores)}">${h(p.spotify.title)}</a>`).join('')}</p></div>` : ''}</div>` : ''; };
const listen = () => { const sp = releases.length > 0, y = songs.some(s => s.youtube); return !sp && !y ? '' : `<section class="band crimson" id="listen"><div class="wrap"><div class="pair${sp && y ? '' : ' solo'}" id="apps">${y ? youTubeHalf() : ''}${sp ? spotifyHalf() : ''}</div>${stores()}</div></section>`; };
// Series with a poster, shown together on the home page.
const poster = p => has(p.poster) ? `<img src="${pic(p.poster)}" alt="${h(p.title)} poster" width="640" height="937" loading="lazy">` : '';
const kuku = projects.filter(p => p.categories.includes('kuku-tv')).sort((a, b) => (b.roles?.length || 0) - (a.roles?.length || 0));
const posters = ps => `<div class="posters">${ps.map(p => `<a href="${to(p.slug)}">${poster(p)}<strong>${h(p.title)}</strong><span>${h(p.roles?.length ? list(p.roles.map((r, i) => i ? r.toLowerCase() : r)) : p.language + ' series')}</span></a>`).join('')}</div>`;
const kukuLead = 'Short series in Telugu, Tamil and Kannada, told in episodes of about two minutes.';
const shorts = () => !kuku.length ? '' : `<section class="band pale" id="kuku-tv"><div class="wrap shorts"><div><h2 class="main">Kuku TV</h2><p class="lead">${kukuLead}</p></div>${posters(kuku.slice(0, 12))}<p><a class="btn" href="${to('kuku-tv')}">All ${kuku.length} Kuku TV series</a></p></div></section>`;
const kukuPage = () => body('kuku-tv', `<div class="pagehead"><div class="wrap"><h1>Kuku TV</h1><p class="lead">${kukuLead}</p></div></div>
${[...new Set(kuku.map(p => p.language))].sort((a, b) => kuku.filter(p => p.language === b).length - kuku.filter(p => p.language === a).length).map((l, i) => `<section class="band${i % 2 ? '' : ' pale'}"><div class="wrap shorts"><h2>${h(l)}</h2>${posters(kuku.filter(p => p.language === l))}</div></section>`).join('')}`);
const roll = c => `<dl class="roll">${c.map(([k, v]) => `<dt>${h(k)}</dt><dd${v.includes(site.name) ? ' class="me"' : ''}>${h(v)}</dd>`).join('')}</dl>`;
const ld = o => PREVIEW ? '' : `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...o }).replace(/</g, '\\u003c')}</script>`;
const person = { '@type': 'Person', '@id': url + '/#person', name: site.name, url: url + '/', image: url + '/assets/img/studio.jpg', email: 'mailto:' + site.email, jobTitle: ['Film composer', 'Music producer', 'Sound designer'], address: { '@type': 'PostalAddress', addressLocality: 'Hyderabad', addressCountry: 'IN' }, sameAs: site.links.map(l => l.url) };

/* ---------- pages ---------- */
const nav = id => `<header class="top"><a class="me" href="${to('')}">${h(site.name)}</a><nav aria-label="Main">${['work', 'kuku-tv', 'music', 'about', 'contact'].map(k => `<a href="${to(k)}"${k === id ? ' aria-current="page"' : ''}>${k === 'kuku-tv' ? 'Kuku TV' : cap(k)}</a>`).join('')}</nav></header>`;
const foot = id => `<footer>${id === 'contact' ? '' : `<a class="big" href="${to('contact')}">Bring me your film</a>`}<div><a href="mailto:${site.email}">${site.email}</a>${site.links.map(l => `<a href="${l.url}">${h(l.label)}</a>`).join('')}<span>${h(site.city)}</span></div></footer>`;
const body = (id, main) => `${nav(id)}<main id="main" tabindex="-1">${main}</main>${foot(id)}`;

const reel = () => site.showreel?.youtube ? `<section class="film" id="showreel"><a class="screen" href="${yt(site.showreel.youtube)}" data-play="${site.showreel.youtube}" data-mode="film" data-title="${h(site.showreel.title)}">${art({ title: 'Showreel', format: 'Showreel', video: site.showreel.youtube }) || `<img src="${pic('studio.jpg')}" alt="">`}<span class="btn"><i class="tri"></i>Play the showreel</span></a></section>` : '';

const glyph = { YouTube: '<path d="M7 5v14l12-7z"/>', Spotify: '<path d="M4 9h2v6H4zM9 5h2v14H9zM14 8h2v8h-2zM19 10h2v4h-2z"/>', 'YouTube Music': '<path d="M9 4v10.2a3.4 3.4 0 1 0 2 3.1V8h6V4z"/>' };
const apps = () => `<ul class="apps">${Object.keys(glyph).filter(linkTo).map(l => `<li><a href="${linkTo(l)}"><svg viewBox="0 0 24 24" aria-hidden="true">${glyph[l]}</svg>${l}</a></li>`).join('')}</ul>`;
const home = () => {
  const [a, ...rest] = featured;
  return body('', `
<section class="hero"><picture><source media="(max-width:820px)" srcset="${pic('studio-m.jpg')}"><img src="${pic('studio.jpg')}" alt="Shaik Mansoor in profile at a mixing desk, lit by the studio monitors" width="2048" height="1364" fetchpriority="high"></picture>
<div><h1>Shaik Mansoor</h1><p class="role">Film Composer, Music Producer and Sound Designer</p><p>Background scores and songs for Indian cinema, web series and independent film, written and produced in Hyderabad.</p>
<div class="acts"><a class="btn" ${site.showreel?.youtube ? `href="${yt(site.showreel.youtube)}" data-play="${site.showreel.youtube}" data-mode="film" data-title="Showreel"><i class="tri"></i>Play showreel` : releases.length ? `href="#listen"><i class="tri"></i>Listen` : `href="${to('work')}">See the work`}</a><a class="btn line" href="${to('contact')}">Work with me</a></div>${apps()}</div></section>
${reel()}
<section class="band" id="films"><div class="wrap"><h2>Films on YouTube</h2><p class="lead" style="margin-top:14px">Feature films, short films and web series he has scored.</p>
${a ? `<div class="lede"><a class="card" href="${to(a.slug)}">${still(a, { file: a.still || a.image })}<div>${a.titleTelugu ? `<p class="te" lang="te">${h(a.titleTelugu)}</p>` : ''}<h3>${h(a.title)}</h3><p class="mute">${h(a.format)}, ${year(a)}</p><p style="color:inherit;font-size:1rem;margin-top:14px">${h(a.summary)}</p></div></a></div>` : ''}
<div class="duo">${rest.map(p => card(p, { file: p.still || p.image })).join('')}</div>
<p class="foot"><a class="btn line" href="${to('work')}">All films and series</a></p></div></section>
${shorts()}
${listen()}
<section class="band pale"><div class="wrap split"><img src="${pic('console.jpg')}" alt="A lit mixing console and two screens in a dark mixing room" width="1100" height="1336" loading="lazy"><div><h2>A composer who starts with the scene</h2>
<p class="lead">Mansoor scores films first and makes independent music alongside them. Both come from Hyderabad, and both carry the city’s mix: Carnatic melody, Indian film song, jazz harmony and electronic production.</p>
<p>His screen work covers romance, comedy and family drama, from ten-minute shorts to full-length features.</p><p><a class="btn" href="${to('about')}">About Mansoor</a></p></div></div></section>
<section class="band center"><div class="wrap"><h2>Directors he has scored for</h2>${roll(directors())}</div></section>`);
};
function directors() {
  const m = new Map();
  for (const p of projects) for (const [k, v] of p.credits || []) if (/direct/i.test(k) && !/assistant|associate|co-dir|creative|art |video|music/i.test(k)) m.set(v, [...(m.get(v) || []), p.title]);
  return [...m].sort((a, b) => b[1].length - a[1].length).map(([k, v]) => [k, v.join(', ')]);
}

const work = () => {
  const kk = p => p.categories.includes('kuku-tv'), own = p => p.categories.includes('independent-music'), films = projects.filter(p => !kk(p) && !own(p)), years = [...new Set(films.map(year))];
  const part = (name, ps) => !ps.length ? '' : `<section class="year"><h2>${name}</h2><div class="grid">${ps.map(p => card(p)).join('')}</div></section>`;
  const used = cats.filter(c => projects.some(p => p.categories.includes(c.id)));
  return body('work', `<div class="pagehead"><div class="wrap"><h1>Work</h1><p class="lead">Films, series and independent releases since ${year(projects.at(-1))}.</p>
<div class="chips" role="group" aria-label="Filter projects"><button aria-pressed="true" value="">Everything</button>${used.map(c => `<button aria-pressed="false" value="${c.id}">${h(c.name)}</button>`).join('')}</div><p id="count" class="mute" aria-live="polite">${projects.length} projects</p></div></div>
${years.map(y => part(y, films.filter(p => year(p) === y))).join('')}${part('Kuku TV', kuku)}${part('Music', projects.filter(own))}`);
};

const people = p => new Set((p.credits || []).flatMap(([, v]) => v.split(', ')).filter(n => n !== site.name));
function related(p) {
  const mine = people(p);
  return projects.filter(q => q !== p).map(q => [q, [...people(q)].filter(n => mine.has(n)).length + 2 * q.categories.filter(c => p.categories.includes(c)).length + (q.featured ? 1 : 0)]).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]);
}
const project = p => {
  const what = p.videoLabel || ({ 'Feature film': 'film', Film: 'film', 'Short film': 'film', 'Web series': 'series' }[p.format] || 'track');
  const i = art(p, { file: p.still || p.image, big: true, eager: true });
  return body(p.categories.includes('kuku-tv') ? 'kuku-tv' : 'work', `<article><${p.video ? `a href="${yt(p.video)}" data-play="${p.video}" data-mode="film" data-title="${h(p.title)}"` : 'div'} class="screen${i ? '' : ' type'}">${i}${p.video ? `<span class="btn"><i class="tri"></i>${what === 'track' ? 'Play' : 'Watch'} the ${what}</span></a>` : '</div>'}
<div class="title wrap"><div><h1>${h(p.title)}</h1>${p.titleTelugu ? `<p class="te" lang="te">${h(p.titleTelugu)}</p>` : ''}</div>
<div><p class="lead">${h(p.summary)}</p><dl class="facts">${p.roles?.length ? `<dt>Role</dt><dd>${h(list(p.roles.map((r, i) => i ? r.toLowerCase() : r)))}</dd>` : ''}${p.language ? `<dt>Language</dt><dd>${h(p.language)}</dd>` : ''}<dt>Format</dt><dd>${h(p.format)}</dd><dt>Released</dt><dd>${year(p)}</dd>${p.runtime ? `<dt>${p.videoLabel ? cap(p.videoLabel) : 'Length'}</dt><dd>${length(p.runtime)}</dd>` : ''}${p.studio ? `<dt>${/independent/.test(p.categories) ? 'Released as' : 'Channel'}</dt><dd>${h(p.studio)}</dd>` : ''}</dl>
${p.links?.length ? `<div class="acts">${p.links.map(l => `<a class="btn line" href="${h(l.url)}">${h(l.label)}</a>`).join('')}</div>` : ''}
${p.scoreNote ? `<p style="margin-top:22px">${h(p.scoreNote)}</p>` : todo('a few lines on the music itself (themes, instruments, how it serves the story). Add it as "scoreNote".')}</div></div></article>
${p.songs?.length ? `<section class="band crimson"><div class="wrap"><h2>${p.songs.length > 1 ? 'Songs from the film' : 'The song'}</h2><ul class="songs">${p.songs.map(song).join('')}</ul>${p.spotify ? spotPlayer(p.spotify, false) : ''}</div></section>` : ''}
${p.videos?.length ? `<section class="band"><div class="wrap"><h2>Also watch</h2><div class="next">${p.videos.map(v => `<a class="card" href="${yt(v.youtube)}" data-play="${v.youtube}" data-mode="film" data-title="${h(p.title)}, ${h(v.label)}">${still({ title: v.label, format: p.title, video: v.youtube, image: v.image })}<h3>${h(v.label)}</h3>${v.runtime ? `<p>${length(v.runtime)}</p>` : ''}</a>`).join('')}</div></div></section>` : ''}
${p.credits?.length ? `<section class="band center"><div class="wrap${has(p.poster) ? ' withposter' : ''}">${poster(p)}<div><h2>Credits</h2>${roll(p.credits)}</div></div></section>` : ''}
<section class="band" style="padding-top:0"><div class="wrap"><h2>More like this</h2><div class="next">${related(p).map(q => card(q)).join('')}</div></div></section>`);
};

const music = () => {
  const own = projects.filter(p => p.categories.includes('independent-music'));
  return body('music', `<div class="pagehead"><div class="wrap"><h1>Music</h1><p class="lead">Songs written for films, and the independent releases that came before them.</p></div></div>
${listen()}
<section class="band"><div class="wrap"><h2>The Zomb Music</h2><p class="lead" style="margin:18px 0 40px">Before film, Mansoor released hip-hop, remixes and fusion as The Zomb Music, working with vocalists and rappers including Zuriel, Moulik and Gunzilla.</p><div class="grid">${own.map(p => card(p)).join('')}</div></div></section>`);
};

const about = () => body('about', `<div class="pagehead"><div class="wrap"><h1>About</h1></div></div>
<section class="band pale"><div class="wrap split"><img src="${pic('session.jpg')}" alt="Two people working on a recording session in a studio with yellow and grey acoustic panels" width="1100" height="1359"><div class="prose">
<p class="lead">Shaik Mansoor is a music composer from Hyderabad who mostly scores films and makes his own independent music.</p>
<p>He began by producing for rappers and vocalists as The Zomb Music, and has worked as a freelance composer and audio specialist since 2021, the year he completed a degree in mass communication. The earliest film scores collected here were released in 2022. Since then he has scored features, short films and web series for South Indian Logic, Sainma Creations, Sira Studios and others. He also works on Telugu, Tamil and Kannada short series for <a href="${to('kuku-tv')}">Kuku TV</a>.</p>
<p>On many projects he handles the music from first sketch to final delivery: composing, producing and mixing it himself.</p></div></div></section>
<img class="wide" src="${pic('theatre.jpg')}" alt="Four people in a mixing theatre, in front of the title card of the film Gayatri Vasantham" width="2016" height="1134" loading="lazy">
<section class="band"><div class="wrap cols"><div class="prose"><h2>Telling the story in music</h2><p>A cue is written for one scene, not for a genre. What the characters know, what they are hiding and how the scene hands over to the next one decide the tempo and the instruments.</p><p>That can mean a solo violin over low strings for grief, a pulsing bass for tension, or a full song when the story has earned one.</p></div>
<div class="prose"><h2>What he draws on</h2><p>Indian film song and South Indian melody come first, with Carnatic phrasing and violin close behind. Telangana folk rhythm and Hyderabadi Marfa drums sit beside jazz harmony, indie fusion and electronic production.</p>${todo('two or three composers or records that shaped you. Names make this section yours, so I have not guessed them.')}</div></div></section>
<div class="photos">${[['room', 'A music studio with keyboards, two screens of music software and a film playing on the wall'], ['keys', 'Mansoor playing a keyboard'], ['desk', 'A keyboard and laptop running a music session beside a second screen showing a film'], ['reading', 'Mansoor sitting beside his keyboard in blue light']].map(([f, a]) => `<img src="${pic(f + '.jpg')}" alt="${a}" width="558" height="558" loading="lazy">`).join('')}</div>
<section class="band center"><div class="wrap"><h2>What he does</h2>${roll([['Composition', 'Themes, background score, songs, orchestration'], ['Songwriting', 'Lyrics and melody'], ['Production', 'Arrangement, MIDI programming, electronic production'], ['Sound design', 'Textures, atmospheres, Foley'], ['Dialogue', 'Editing and clean-up'], ['Finishing', 'Mixing, mastering, stems for delivery'], ['Works across', 'Film, web series, advertising, podcasts, animation, games']])}<p class="foot"><a class="btn" href="${to('contact')}">Start a project</a></p></div></section>`);

const contact = () => body('contact', `<div class="pagehead"><div class="wrap"><h1>Contact</h1><p class="lead">For directors, producers, production houses, agencies, music supervisors and artists, in India and abroad.</p></div></div>
<section class="band crimson"><div class="wrap cols"><div><p>Email</p><p><a class="mail" href="mailto:${site.email}">${site.email}</a></p><p style="margin-top:22px">Phone</p><p><a class="mail" href="tel:${site.phone.replace(/ /g, '')}">${site.phone}</a></p>
<ul class="plain">${site.links.map(l => `<li><a href="${l.url}">${h(l.label)}</a></li>`).join('')}</ul></div>
<form id="enquiry" data-to="${site.email}" data-endpoint="${h(site.formEndpoint)}"><h2>Project enquiry</h2><label for="name">Your name<input id="name" name="name" autocomplete="name" required></label><label for="from">Your email<input id="from" name="from" type="email" autocomplete="email" required></label>
<label for="kind">What are you making?<select id="kind" name="kind">${['Feature film', 'Short film', 'Web series', 'Advertisement', 'Music supervision or licensing', 'Song or artist collaboration', 'Something else'].map(o => `<option>${o}</option>`).join('')}</select></label>
<label for="message">Tell me about it<textarea id="message" name="message" placeholder="Story, length, stage of production, deadline" required></textarea></label>
<div class="acts" style="margin:0"><button class="btn">${site.formEndpoint ? 'Send enquiry' : 'Email this enquiry'}</button><button class="btn line" type="button" id="copy">Copy enquiry</button></div><output></output></form></div></section>`);

/* ---------- write ---------- */
const dockHtml = `<div id="dock" role="region" aria-label="Player" hidden><div id="box" style="display:block;padding:0"></div><div><b id="now"></b><button id="prev">Back</button><button id="nextt">Next</button><button id="size">Enlarge</button><button id="shut">Close</button></div></div>`;
const T = {
  '': [`${site.name} | Film Composer, Music Producer and Sound Designer`, 'Shaik Mansoor is an Indian film composer, music producer and sound designer in Hyderabad, writing background scores and original songs for Indian films, web series and independent cinema.', home],
  work: [`Work | ${site.name}, Indian film music composer`, `Films, short films, web series and independent music scored or produced by ${site.name}, with credits and full films to watch.`, work],
  'kuku-tv': [`Kuku TV series | ${site.name}`, `Telugu, Tamil and Kannada short series on Kuku TV with music and audio work by ${site.name}.`, kukuPage],
  music: [`Music and soundtracks | ${site.name}`, 'Original film songs and independent releases by Shaik Mansoor: Nuvve Nuvve, Cheliye, Sagiponi, Maruvanu and The Zomb Music catalogue.', music],
  about: [`About | ${site.name}, film composer`, 'Shaik Mansoor is a freelance film composer from Hyderabad working in Indian cinema, Carnatic-inspired melody, jazz and electronic production.', about],
  contact: [`Contact | ${site.name}`, 'Hire Shaik Mansoor for a background score, original song or sound design. Email, phone and project enquiry form.', contact],
};
const pages = [...Object.entries(T).map(([id, [title, desc, fn]]) => ({ id, dir: id ? id + '/' : '', title, desc, fn, img: 'og.jpg', ld: id ? { '@type': id === 'about' ? 'AboutPage' : id === 'contact' ? 'ContactPage' : 'CollectionPage', name: title, url: `${url}/${id}/`, about: { '@id': person['@id'] } } : person })),
...projects.map(p => ({ id: p.slug, dir: `work/${p.slug}/`, title: `${p.title} (${year(p)}) | ${/compos|music|producer|song/i.test((p.roles || []).join()) ? 'Music by ' : p.roles?.[0] ? p.roles[0] + ' by ' : ''}${site.name}`, desc: p.summary.length > 158 ? p.summary.slice(0, 155).replace(/\s\S*$/, '') + '…' : p.summary, fn: () => project(p), img: has(p.image) ? p.image : 'og.jpg',
  ld: p.video ? { '@type': 'VideoObject', name: p.title, description: p.summary, uploadDate: p.date, thumbnailUrl: `https://i.ytimg.com/vi/${p.video}/hqdefault.jpg`, embedUrl: `https://www.youtube.com/embed/${p.video}`, contentUrl: yt(p.video), ...(p.runtime && { duration: `PT${p.runtime}S` }), contributor: { ...person } } : { '@type': 'CreativeWork', name: p.title, description: p.summary, datePublished: p.date } }))];

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
fs.cpSync(path.join(src, 'assets'), path.join(out, 'assets'), { recursive: true });
const common = `<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#000000">`;

if (PREVIEW) {
  const S = `<meta name="claude:search" content="Portfolio website for Shaik Mansoor, a film composer, music producer and sound designer. Browse films, series and independent music by year and category, open project pages with credits, read about the composer and write a project enquiry. Black, crimson and pale blue cinematic design.">`;
  fs.writeFileSync(path.join(out, 'index.html'), `<!DOCTYPE html>\n<html lang="en" data-preview><head><meta charset="utf-8"><title>Shaik Mansoor</title>${S}${common}<link rel="icon" href="assets/img/icon.jpg"><link rel="stylesheet" href="assets/site.css"></head><body>
<a class="skip" href="#main">Skip to content</a><div id="page" data-title="Shaik Mansoor">${home()}</div>${dockHtml}
${pages.slice(1).map(p => `<template id="p-${p.id}" data-title="${h(p.title)}">${p.fn()}</template>`).join('\n')}
<script src="assets/site.js"></script></body></html>`);
} else {
  const write = p => {
    depth = p.dir.split('/').length - 1;
    const u = `${url}/${p.dir}`;
    fs.mkdirSync(path.join(out, p.dir), { recursive: true });
    fs.writeFileSync(path.join(out, p.dir, p.file || 'index.html'), `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>${h(p.title)}</title>${common}
<meta name="description" content="${h(p.desc)}">${p.file ? '<meta name="robots" content="noindex">' : LIVE ? `<link rel="canonical" href="${u}">` : ''}
<meta property="og:type" content="website"><meta property="og:site_name" content="${h(site.name)}"><meta property="og:title" content="${h(p.title)}"><meta property="og:description" content="${h(p.desc)}">${LIVE ? `<meta property="og:url" content="${u}"><meta property="og:image" content="${url}/assets/img/${p.img}">` : ''}<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${root()}assets/img/icon.jpg"><link rel="preload" href="${root()}assets/fonts/anek-latin.woff2" as="font" type="font/woff2" crossorigin><style>${styles()}</style>${p.ld && LIVE ? ld(p.ld) : ''}</head><body>
<a class="skip" href="#main">Skip to content</a><div id="page">${p.fn()}</div>${dockHtml}<script src="${root()}assets/site.js${tag('site.js')}" defer></script></body></html>`);
  };
  pages.forEach(write);
  // 404 can be served at any depth, so it carries absolute addresses.
  write({ dir: '', file: '404.html', title: `Page not found | ${site.name}`, desc: 'Page not found.', img: 'og.jpg', fn: () => body('', `<div class="pagehead"><h1>This page is not here</h1><p class="lead">It may have moved. The full list of films and music is on the work page.</p><p class="foot"><a class="btn" href="work/">See the work</a></p></div>`) });
  const f404 = path.join(out, '404.html');
  fs.writeFileSync(f404, fs.readFileSync(f404, 'utf8').replace('<meta charset="utf-8">', `<meta charset="utf-8"><base href="${LIVE ? url : ''}/">`));
  if (LIVE) fs.writeFileSync(path.join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map(p => `<url><loc>${url}/${p.dir}</loc></url>`).join('\n')}\n</urlset>\n`);
  fs.writeFileSync(path.join(out, 'robots.txt'), `User-agent: *\nAllow: /\n${LIVE ? `\nSitemap: ${url}/sitemap.xml\n` : ''}`);
  fs.writeFileSync(path.join(out, '.nojekyll'), '');
}
if (EMBED) {
  // Everything in one file: styles, script and photos inline, thumbnails from YouTube, type from Google Fonts.
  const read = f => fs.readFileSync(path.join(out, f), 'utf8'), used = {};
  let t = read('index.html').replace('data-preview', 'data-embed').replace(/<meta name="claude:search"[^>]*>/, '').replace(/<link rel="icon"[^>]*>/, '').replace(/<source [^>]*>/g, '')
    .replace(/src="assets\/img\/([^"]+)"/g, (_, f) => { used[f] = 1; return `data-i="${f}"`; })
    .replace(/<a ([^>]*)href="(https?:|mailto:|tel:)/g, '<a target="_blank" rel="noopener" $1href="$2').replace(/>\s*\n\s*</g, '><');
  const small = fs.existsSync(path.join(here, 'embed-img')) ? path.join(here, 'embed-img') : path.join(out, 'assets/img');
  const img = Object.fromEntries(Object.keys(used).map(f => [f, 'data:image/jpeg;base64,' + fs.readFileSync(path.join(small, f)).toString('base64')]));
  const css = read('assets/site.css').replace(/@font-face\{.*\}\n/g, '').replace('font:400 17px/1.55 Anek,', 'font:400 17px/1.55 "Anek Telugu",').replace(/\/\*.*?\*\//gs, '');
  t = t.replace('<link rel="stylesheet" href="assets/site.css">', () => `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Anek+Telugu:wdth,wght@75..125,100..800&display=swap"><style>${css}</style>`)
    .replace('<script src="assets/site.js"></script>', () => `<script>const IMG=${JSON.stringify(img)}</script><script>${read('assets/site.js')}</script>`);
  fs.rmSync(out, { recursive: true }); fs.mkdirSync(out); fs.writeFileSync(path.join(out, 'code.txt'), t);
  console.log('Code size: ' + Math.round(t.length / 1024) + ' KB, photos inside: ' + Object.keys(used).join(' '));
}
console.log(`Built ${pages.length} pages into ${path.basename(out)}/${all.length - projects.length ? ` (${all.length - projects.length} draft left out)` : ''}`);
// --release also puts the finished site at the top of the folder, where GitHub's "Deploy from a branch" mode looks for it.
if (process.argv.includes('--release') && !PREVIEW) {
  for (const d of ['assets', 'work', 'kuku-tv', 'music', 'about', 'contact']) fs.rmSync(path.join(here, d), { recursive: true, force: true });
  fs.cpSync(out, here, { recursive: true });
}
if (!PREVIEW && !LIVE) console.log('Note: set "url" in src/content/site.json to your real address, then build again. The sitemap, canonical links, share images and structured data need it.');
