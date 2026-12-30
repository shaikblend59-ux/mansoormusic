// Page navigation, catalogue filters, the persistent player and the enquiry form.
{
  const EMBED = document.documentElement.hasAttribute('data-embed');       // inside Google Sites
  const ONEPAGE = EMBED || document.documentElement.hasAttribute('data-preview'), PREVIEW = ONEPAGE && !EMBED;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const page = $('#page'), dock = $('#dock');
  const YT = 'https://www.youtube-nocookie.com';
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let queue = [], at = -1;
  $$('link[rel=icon]').forEach(l => { l.href = l.href; }); // keep it absolute across page changes

  /* ---------- pages ---------- */
  const swap = fn => document.startViewTransition && !calm ? document.startViewTransition(fn).updateCallbackDone : Promise.resolve(fn());
  function ready() { restoreForm(); mark(); if (EMBED) $$('[data-i]').forEach(i => { i.src = IMG[i.dataset.i]; }); }

  if (ONEPAGE) {
    // Single-file preview: every page is a <template>, routed on the hash.
    const home = page.innerHTML;
    let here = 'home';
    const route = (first, want) => {
      const id = want || decodeURIComponent(location.hash.slice(1)) || 'home';
      const t = document.getElementById('p-' + id);
      const target = t || id === 'home' ? id : 'home';
      const jump = !t && id !== 'home' ? id : '';
      const draw = () => {
        if (target !== here) {
          page.innerHTML = target === 'home' ? home : t.innerHTML;
          document.title = target === 'home' ? page.dataset.title : t.dataset.title;
          here = target; ready();
        }
        const el = jump && document.getElementById(jump);
        el ? el.scrollIntoView() : first || scrollTo(0, 0);
      };
      first || target === here ? draw() : swap(draw);
    };
    addEventListener('hashchange', () => route(false));
    if (EMBED) document.addEventListener('click', e => {
      const a = e.target.closest('a[href^="#"]'); if (!a || a.dataset.play) return;
      e.preventDefault(); const id = a.getAttribute('href').slice(1) || 'home';
      if (location.hash === '#' + id) return route(false);
      try { location.hash = id; } catch { }
      if (location.hash !== '#' + id) route(false, id);
    });
    queueMicrotask(() => route(true));
  } else {
    // Full site: fetch the next page and swap it in, so music keeps playing.
    const go = async (url, push) => {
      let doc;
      try {
        const r = await fetch(url);
        if (!r.ok || !(r.headers.get('content-type') || '').includes('html')) throw 0;
        doc = new DOMParser().parseFromString(await r.text(), 'text/html');
      } catch { location.href = url; return; }
      if (push) history.pushState(null, '', url);
      await swap(() => {
        page.innerHTML = $('#page', doc).innerHTML;
        document.title = doc.title;
        for (const s of ['meta[name=description]', 'link[rel=canonical]']) {
          const a = $(s), b = $(s, doc); if (a && b) a.replaceWith(b);
        }
        ready();
        const el = location.hash && document.getElementById(location.hash.slice(1));
        el ? el.scrollIntoView() : scrollTo(0, 0);
      });
      $('main').focus({ preventScroll: true });
    };
    let path = location.pathname;
    document.addEventListener('click', e => {
      const a = e.target.closest('a[href]');
      if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || a.target || a.dataset.play) return;
      const u = new URL(a.href);
      if (u.origin !== location.origin || (u.pathname === location.pathname && u.hash)) return;
      e.preventDefault(); path = u.pathname; go(u.href, true);
    });
    addEventListener('popstate', () => { if (location.pathname !== path) { path = location.pathname; go(location.href, false); } });
  }

  /* ---------- catalogue filters ---------- */
  document.addEventListener('click', e => {
    const b = e.target.closest('.chips button'); if (!b) return;
    $$('.chips button').forEach(x => x.setAttribute('aria-pressed', x === b));
    const c = b.value; let n = 0;
    $$('.year').forEach(y => {
      let any = 0;
      $$('.card', y).forEach(k => { const on = !c || k.dataset.cats.split(' ').includes(c); k.hidden = !on; any += on; });
      y.hidden = !any; n += any;
    });
    $('#count').textContent = n + (n === 1 ? ' project' : ' projects');
  });

  /* ---------- player ---------- */
  const mark = () => $$('[data-play]').forEach(a => a.classList.toggle('on', !dock.hidden && queue[at]?.id === a.dataset.play));
  function play(i) {
    at = i; const t = queue[i]; if (!t) return close();
    dock.hidden = false;
    dock.classList.toggle('theatre', t.mode === 'film');
    const box = $('#box');
    if (t.src) {
      const a = Object.assign(document.createElement('audio'), { controls: true, autoplay: true, src: t.src });
      a.onended = () => step(1); box.replaceChildren(a);
    } else {
      const f = document.createElement('iframe');
      f.src = `${YT}/embed/${t.id}?autoplay=1&rel=0&playsinline=1&enablejsapi=1&origin=${encodeURIComponent(location.origin)}`;
      f.title = t.title; f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true;
      f.referrerPolicy = 'strict-origin-when-cross-origin';
      f.onload = () => f.contentWindow.postMessage('{"event":"listening","id":1}', YT);
      box.replaceChildren(f);
    }
    $('#now').textContent = t.title;
    $('#prev').hidden = $('#nextt').hidden = queue.length < 2;
    $('#size').textContent = dock.classList.contains('theatre') ? 'Shrink' : 'Enlarge';
    mark();
  }
  const step = d => queue.length > 1 && at + d >= 0 && at + d < queue.length ? play(at + d) : 0;
  function close() { dock.hidden = true; dock.classList.remove('theatre'); $('#box').replaceChildren(); queue = []; at = -1; mark(); }
  if (!PREVIEW) {
    document.addEventListener('click', e => {
      const a = e.target.closest('[data-play]');
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      const item = x => ({ id: x.dataset.play, src: x.dataset.src, title: x.dataset.title, mode: x.dataset.mode });
      const list = a.closest('.songs, .queue') || (a.hasAttribute('data-queue') && $('.songs, .queue'));
      const group = list ? $$('[data-play]', list) : [a];
      queue = group.map(item); play(list ? Math.max(0, group.findIndex(x => x.dataset.play === a.dataset.play)) : 0);
    });
    addEventListener('message', e => {
      if (e.origin !== YT) return;
      try { const m = JSON.parse(e.data); if ((m.event === 'onStateChange' ? m.info : m.info?.playerState) === 0) step(1); } catch { }
    });
    $('#prev').onclick = () => step(-1);
    $('#nextt').onclick = () => step(1);
    $('#shut').onclick = close;
    $('#size').onclick = () => { $('#size').textContent = dock.classList.toggle('theatre') ? 'Shrink' : 'Enlarge'; };
    addEventListener('keydown', e => { if (e.key === 'Escape' && dock.classList.contains('theatre')) $('#size').click(); });
  }

  /* ---------- Spotify covers ---------- */
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-spot]'), f = a && $('#spot');
    if (!f || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    if (!dock.hidden) close();
    // A fresh frame keeps cover choices out of the Back button's history.
    const n = f.cloneNode(); n.src = a.dataset.spot; n.title = a.dataset.name + ' on Spotify'; f.replaceWith(n);
    $$('[data-spot]').forEach(x => x === a ? x.setAttribute('aria-current', 'true') : x.removeAttribute('aria-current'));
    if (innerWidth <= 820) n.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
  });

  /* ---------- enquiry form ---------- */
  const fields = ['name', 'from', 'kind', 'message'];
  const store = { get: () => { try { return JSON.parse(sessionStorage.enquiry || '{}'); } catch { return {}; } }, set: v => { try { sessionStorage.enquiry = JSON.stringify(v); } catch { } } };
  function restoreForm() { const f = $('#enquiry'), d = store.get(); if (f) fields.forEach(k => { if (d[k]) f.elements[k].value = d[k]; }); }
  const text = f => `Name: ${f.elements.name.value}\nReply to: ${f.elements.from.value}\nProject: ${f.elements.kind.value}\n\n${f.elements.message.value}`;
  document.addEventListener('input', e => { const f = e.target.form; if (f?.id === 'enquiry') store.set(Object.fromEntries(fields.map(k => [k, f.elements[k].value]))); });
  document.addEventListener('submit', async e => {
    const f = e.target; if (f.id !== 'enquiry') return;
    e.preventDefault(); const out = $('output', f);
    if (f.dataset.endpoint) {
      out.textContent = 'Sending…';
      try {
        const r = await fetch(f.dataset.endpoint, { method: 'POST', headers: { Accept: 'application/json' }, body: new FormData(f) });
        if (!r.ok) throw 0;
        store.set({}); f.reset(); out.textContent = 'Enquiry sent.';
      } catch { out.textContent = `The enquiry did not send. Email ${f.dataset.to} instead.`; }
      return;
    }
    out.textContent = `Your email app should open with the enquiry filled in. If it does not, copy the enquiry and send it to ${f.dataset.to}.`;
    location.href = `mailto:${f.dataset.to}?subject=${encodeURIComponent('Project enquiry: ' + f.elements.kind.value)}&body=${encodeURIComponent(text(f))}`;
  });
  document.addEventListener('click', async e => {
    if (e.target.id !== 'copy') return;
    const f = e.target.form, out = $('output', f);
    try { await navigator.clipboard.writeText(text(f)); out.textContent = `Copied. Send it to ${f.dataset.to}.`; }
    catch { out.textContent = 'Copying is blocked here. Select the text and copy it by hand.'; }
  });
  ready();
}
