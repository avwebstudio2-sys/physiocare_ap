/* Physio Care — admin panel (demo, bez servera) */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const G = window.gsap;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const anim = (fn) => { if (G && !reduce) fn(G); };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const STATUS = { pending: 'Čeka potvrdu', confirmed: 'Potvrđen', done: 'Završen', cancelled: 'Otkazan' };
  const hue = (name) => { let h = 0; for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
  const initials = (n) => n.split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  const av = (n) => `<span class="av" style="--h:${hue(n)}" aria-hidden="true">${esc(initials(n))}</span>`;
  const tName = (id) => (id === 'savjet' ? 'Savjetovanje' : PC.treatment(id).name);
  const todayISO = () => PC.iso(new Date());
  const shortDate = (iso) => { const d = PC.parseISO(iso); return `${PC.DAYS_SHORT[d.getDay()]} ${d.getDate()}. ${PC.MONTHS[d.getMonth()].slice(0, 3)}`; };
  const relTime = (isoStr) => {
    const d = new Date(isoStr); const diff = (Date.now() - d) / 864e5;
    if (diff < 1 && d.getDate() === new Date().getDate()) return `danas ${PC.pad(d.getHours())}:${PC.pad(d.getMinutes())}`;
    if (diff < 2) return 'jučer';
    return `${d.getDate()}. ${PC.MONTHS[d.getMonth()].slice(0, 3)}`;
  };

  /* ---------- toast ---------- */
  let toastTl;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg;
    if (!G || reduce) { t.style.transform = 'translate(-50%,0)'; t.style.opacity = 1; setTimeout(() => { t.style.transform = ''; t.style.opacity = 0; }, 2200); return; }
    if (toastTl) toastTl.kill();
    toastTl = G.timeline().to(t, { yPercent: -140, opacity: 1, duration: .45, ease: 'back.out(1.8)' }).to(t, { yPercent: 0, opacity: 0, duration: .35, ease: 'power2.in' }, '+=2');
  }

  /* ---------- prijava ---------- */
  const SESSION = 'pc_admin_session';
  function enter(first) {
    $('#login').hidden = true; $('#app').hidden = false;
    route();
    if (first) anim((g) => {
      g.from('.side', { x: -40, opacity: 0, duration: .6, ease: 'power3.out' });
      g.from('.side__nav a', { x: -12, opacity: 0, duration: .4, stagger: .05, delay: .15, ease: 'power3.out' });
    });
  }
  $('#loginForm').addEventListener('submit', (e) => {
    e.preventDefault();
    try { sessionStorage.setItem(SESSION, '1'); } catch { /* */ }
    if (G && !reduce) G.to('.login__card', { y: -20, opacity: 0, duration: .35, ease: 'power2.in', onComplete: () => enter(true) });
    else enter(true);
  });
  $('#logout').addEventListener('click', () => {
    try { sessionStorage.removeItem(SESSION); } catch { /* */ }
    $('#app').hidden = true; $('#login').hidden = false;
    if (G) G.set('.login__card', { clearProps: 'all' });
  });
  anim((g) => g.from('.login__card > *', { y: 16, opacity: 0, duration: .5, stagger: .05, ease: 'power3.out' }));

  /* ---------- router ---------- */
  const VIEWS = ['pregled', 'rezervacije', 'kalendar', 'poruke', 'postavke'];
  let currentView = null;
  function route() {
    const v = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'pregled';
    $$('.side__nav a').forEach((a) => a.classList.toggle('is-on', a.dataset.view === v));
    $$('.view').forEach((s) => (s.hidden = s.dataset.view !== v));
    render(v);
    if (v !== currentView) {
      anim((g) => {
        const view = $(`.view[data-view="${v}"]`);
        g.from(view.querySelectorAll('.vhead, .kpis, .panel, .toolbar, .cal-legend'), { y: 14, opacity: 0, duration: .45, stagger: .05, ease: 'power3.out', clearProps: 'transform,opacity' });
      });
      currentView = v;
    }
    updateBadges();
  }
  window.addEventListener('hashchange', route);
  document.addEventListener('click', (e) => {
    const f = e.target.closest('[data-filter]');
    if (f) filter = f.dataset.filter;
  });

  function render(v) {
    ({ pregled: renderOverview, rezervacije: renderTable, kalendar: renderCal, poruke: renderInbox, postavke: renderSettings })[v]();
  }
  function rerender() { if (currentView) render(currentView); updateBadges(); }
  window.addEventListener('storage', rerender);

  function updateBadges() {
    const p = PC.bookings().filter((b) => b.status === 'pending').length;
    const u = PC.messages().filter((m) => !m.read).length;
    $('#navPending').textContent = p || '';
    $('#navUnread').textContent = u || '';
    document.title = (p ? `(${p}) ` : '') + 'Admin · Physio Care';
  }

  /* ---------- akcije nad rezervacijom ---------- */
  function setStatus(id, status) {
    PC.updateBooking(id, { status });
    const b = PC.bookings().find((x) => x.id === id);
    toast({ confirmed: `Potvrđeno: ${b.name}, ${shortDate(b.date)} u ${b.time}`, cancelled: `Otkazano: ${b.name}`, done: `Označeno kao završeno: ${b.name}` }[status]);
    rerender();
  }
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const row = btn.closest('[data-id]');
    const id = row.dataset.id;
    const act = btn.dataset.act;
    const go = () => setStatus(id, act);
    if (G && !reduce && row.matches('.queue li')) G.to(row, { x: act === 'confirmed' ? 40 : -40, opacity: 0, duration: .3, ease: 'power2.in', onComplete: go });
    else go();
  });

  /* ---------- PREGLED ---------- */
  function renderOverview() {
    const all = PC.bookings();
    const t = todayISO();
    const now = new Date();
    $('#todayLabel').textContent = PC.longDate(t);

    const today = all.filter((b) => b.date === t && b.status !== 'cancelled');
    const pending = all.filter((b) => b.status === 'pending').sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    const monday = PC.addDays(now, -((now.getDay() + 6) % 7));
    const weekDays = [...Array(6)].map((_, i) => PC.iso(PC.addDays(monday, i)));
    const week = all.filter((b) => weekDays.includes(b.date) && b.status !== 'cancelled');
    const unread = PC.messages().filter((m) => !m.read);
    const next = today.filter((b) => b.time >= `${PC.pad(now.getHours())}:00`).sort((a, b) => a.time.localeCompare(b.time))[0];

    $('#kpis').innerHTML = `
      <div class="kpi"><span>Termini danas</span><b data-count="${today.length}">${today.length}</b><small>${next ? `sljedeći u ${next.time}, ${esc(next.name.split(' ')[0])}` : 'nema više termina danas'}</small></div>
      <div class="kpi ${pending.length ? 'kpi--wait' : ''}"><span>Čeka potvrdu</span><b data-count="${pending.length}">${pending.length}</b><small>${pending.length ? 'odgovorite pacijentima' : 'sve je potvrđeno'}</small></div>
      <div class="kpi"><span>Ova sedmica</span><b data-count="${week.length}">${week.length}</b><small>pon–sub, bez otkazanih</small></div>
      <div class="kpi"><span>Nepročitane poruke</span><b data-count="${unread.length}">${unread.length}</b><small>sa kontakt forme</small></div>`;
    anim((g) => $$('#kpis [data-count]').forEach((el) => {
      const o = { v: 0 }; g.to(o, { v: +el.dataset.count, duration: .8, ease: 'power2.out', onUpdate: () => (el.textContent = Math.round(o.v)) });
    }));

    // Kičma dana
    const s = PC.settings();
    const h = s.hours[now.getDay()];
    const spine = $('#spine');
    if (!h) spine.innerHTML = '<li class="empty">Danas je neradni dan.</li>';
    else {
      let html = '';
      for (let m = h[0] * 60; m + s.slotMinutes <= h[1] * 60; m += s.slotMinutes) {
        const time = `${PC.pad(Math.floor(m / 60))}:${PC.pad(m % 60)}`;
        const b = today.find((x) => x.time === time);
        const isNow = now.getHours() * 60 + now.getMinutes() >= m && now.getHours() * 60 + now.getMinutes() < m + s.slotMinutes;
        const cls = b ? ({ confirmed: 'ok', pending: 'wait', done: 'done' }[b.status] || 'ok') : 'free';
        html += `<li class="vert vert--${cls} ${isNow ? 'vert--now' : ''}" ${b ? `data-id="${b.id}"` : ''}>
          <span class="vert__t">${time}</span><span class="vert__d" aria-hidden="true"></span>
          ${b ? `<span class="vert__who"><b>${esc(b.name)}</b><small>${esc(tName(b.treatment))}</small></span>
            ${b.status === 'pending' ? '<button class="b b--sm b--ok" data-act="confirmed">Potvrdi</button>' : b.status === 'confirmed' && b.time < `${PC.pad(now.getHours())}:00` ? '<button class="b b--sm" data-act="done">Završeno</button>' : `<span class="muted">${STATUS[b.status]}</span>`}`
            : '<span class="vert__free">slobodno</span><span></span>'}
          ${isNow ? `<span class="vert__now" style="top:${Math.round(((now.getHours() * 60 + now.getMinutes() - m) / s.slotMinutes) * 100)}%"></span>` : ''}
        </li>`;
      }
      spine.innerHTML = html;
      anim((g) => g.from('#spine .vert__d', { scale: 0, duration: .45, stagger: .035, ease: 'back.out(3)' }));
    }

    // red čekanja
    $('#queue').innerHTML = pending.length ? pending.slice(0, 5).map((b) => `
      <li data-id="${b.id}">
        ${av(b.name)}
        <div><p><b>${esc(b.name)}</b></p><p class="q__meta">${esc(tName(b.treatment))} · ${shortDate(b.date)} u ${b.time} · ${esc(b.phone)}</p></div>
        <div class="q__act"><button class="b b--sm b--ok" data-act="confirmed">Potvrdi</button><button class="b b--sm" data-act="cancelled">Odbij</button></div>
        ${b.note ? `<p class="q__note">${esc(b.note)}</p>` : ''}
      </li>`).join('') : '<li class="empty">Nema zahtjeva koji čekaju. Novi zahtjevi sa stranice pojavit će se ovdje.</li>';

    // sedmica
    const counts = weekDays.map((d) => week.filter((b) => b.date === d).length);
    const max = Math.max(4, ...counts);
    $('#weekTotal').textContent = `${week.length} termina`;
    $('#weekChart').innerHTML = weekDays.map((d, i) => {
      const dd = PC.parseISO(d);
      return `<div class="wk ${d === t ? 'wk--today' : ''}"><span class="wk__n">${counts[i]}</span><span class="wk__bar" style="height:${(counts[i] / max) * 100}%"></span><span class="wk__d">${PC.DAYS_SHORT[dd.getDay()]} ${dd.getDate()}.</span></div>`;
    }).join('');
    anim((g) => g.from('#weekChart .wk__bar', { scaleY: 0, duration: .7, stagger: .06, ease: 'power3.out' }));

    // poruke
    const msgs = PC.messages().slice(0, 3);
    $('#miniMsgs').innerHTML = msgs.length ? msgs.map((m) => `
      <li><b>${m.read ? '' : '<span class="dot" aria-label="nepročitano"></span>'}${esc(m.name)}</b> <span class="muted">· ${relTime(m.created)}</span><p>${esc(m.text)}</p></li>`).join('')
      : '<li class="empty">Nema poruka.</li>';
  }

  /* ---------- REZERVACIJE ---------- */
  let filter = 'all';
  let query = '';
  $$('#statusTabs button').forEach((b) => b.addEventListener('click', () => { filter = b.dataset.s; renderTable(); }));
  $('#search').addEventListener('input', (e) => { query = e.target.value.toLowerCase(); renderTable(); });

  function renderTable() {
    $$('#statusTabs button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.s === filter)));
    const rows = PC.bookings()
      .filter((b) => filter === 'all' || b.status === filter)
      .filter((b) => !query || [b.name, b.phone, tName(b.treatment), b.note].join(' ').toLowerCase().includes(query))
      .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
    const tbody = $('#tbl tbody');
    tbody.innerHTML = rows.map((b) => `
      <tr data-id="${b.id}">
        <td><div class="who">${av(b.name)}<div><b>${esc(b.name)}</b><small>${esc(b.phone)}${b.email ? ' · ' + esc(b.email) : ''}</small></div></div></td>
        <td>${esc(tName(b.treatment))}${b.note ? `<br><small class="muted">${esc(b.note)}</small>` : ''}</td>
        <td class="r num">${shortDate(b.date)}, ${b.time}</td>
        <td>${esc(b.source || 'Web')}</td>
        <td><span class="pill pill--${b.status}">${STATUS[b.status]}</span></td>
        <td class="r"><div class="acts">
          ${b.status === 'pending' ? '<button class="b b--sm b--ok" data-act="confirmed">Potvrdi</button>' : ''}
          ${b.status === 'confirmed' ? '<button class="b b--sm" data-act="done">Završeno</button>' : ''}
          ${b.status === 'pending' || b.status === 'confirmed' ? '<button class="b b--sm b--ghost" data-act="cancelled">Otkaži</button>' : ''}
        </div></td>
      </tr>`).join('');
    $('#tblEmpty').hidden = rows.length > 0;
    anim((g) => g.from('#tbl tbody tr', { opacity: 0, y: 8, duration: .35, stagger: .025, ease: 'power2.out', clearProps: 'all' }));
  }

  /* ---------- KALENDAR ---------- */
  let weekOffset = 0;
  $('#calPrev').addEventListener('click', () => { weekOffset--; renderCal(); });
  $('#calNext').addEventListener('click', () => { weekOffset++; renderCal(); });
  $('#calToday').addEventListener('click', () => { weekOffset = 0; renderCal(); });

  function renderCal() {
    const now = new Date();
    const monday = PC.addDays(now, -((now.getDay() + 6) % 7) + weekOffset * 7);
    const days = [...Array(6)].map((_, i) => PC.addDays(monday, i));
    const s = PC.settings();
    const first = 8, last = 20;
    const t = todayISO();
    $('#calRange').textContent = `${days[0].getDate()}. ${PC.MONTHS[days[0].getMonth()]} – ${days[5].getDate()}. ${PC.MONTHS[days[5].getMonth()]} ${days[5].getFullYear()}`;
    const all = PC.bookings().filter((b) => b.status !== 'cancelled');
    let html = '<div class="cal__h"></div>' + days.map((d) => `<div class="cal__h ${PC.iso(d) === t ? 'cal__h--today' : ''}">${PC.DAYS[d.getDay()]}<small>${d.getDate()}. ${PC.MONTHS[d.getMonth()]}</small></div>`).join('');
    for (let hh = first; hh < last; hh++) {
      html += `<div class="cal__time">${PC.pad(hh)}:00</div>`;
      days.forEach((d) => {
        const iso = PC.iso(d);
        const r = s.hours[d.getDay()];
        const closed = !r || hh < r[0] || hh >= r[1];
        const evs = all.filter((b) => b.date === iso && parseInt(b.time, 10) === hh);
        html += `<div class="cal__cell ${closed ? 'cal__cell--closed' : ''} ${d.getDay() === 6 ? 'cal__cell--sat' : ''} ${iso === t ? 'cal__cell--today' : ''}">
          ${evs.map((b) => `<button class="ev ev--${b.status}" data-goto="${b.id}" title="${esc(b.name)}, ${esc(tName(b.treatment))}, ${STATUS[b.status]}"><b>${esc(b.name)}</b>${b.time} · ${esc(tName(b.treatment))}</button>`).join('')}
        </div>`;
      });
    }
    $('#cal').innerHTML = html;
    anim((g) => g.from('#cal .ev', { scale: .85, opacity: 0, duration: .4, stagger: .03, ease: 'back.out(2)' }));
  }
  document.addEventListener('click', (e) => {
    const ev = e.target.closest('[data-goto]');
    if (!ev) return;
    const b = PC.bookings().find((x) => x.id === ev.dataset.goto);
    filter = 'all'; query = b.name.toLowerCase(); $('#search').value = b.name;
    location.hash = '#rezervacije';
  });

  /* ---------- PORUKE ---------- */
  let openMsg = null;
  function renderInbox() {
    const msgs = PC.messages();
    $('#inboxList').innerHTML = msgs.map((m) => `
      <li><button type="button" data-msg="${m.id}" class="${m.read ? '' : 'unread'} ${m.id === openMsg ? 'is-on' : ''}">
        <span class="row1"><b>${esc(m.name)}</b><time>${relTime(m.created)}</time></span><p>${esc(m.text)}</p>
      </button></li>`).join('') || '<li class="empty">Nema poruka.</li>';
    const m = msgs.find((x) => x.id === openMsg);
    const read = $('#inboxRead');
    if (!m) { read.innerHTML = '<p class="empty">Odaberite poruku s lijeve strane.</p>'; return; }
    const isMail = /@/.test(m.contact);
    read.innerHTML = `
      <h3>${esc(m.name)}</h3>
      <p class="meta">${esc(m.contact)} · ${relTime(m.created)}</p>
      <p class="body">${esc(m.text)}</p>
      <div class="acts">
        <a class="b b--primary" href="${isMail ? `mailto:${encodeURIComponent(m.contact)}?subject=${encodeURIComponent('Physio Care: odgovor')}` : `tel:${m.contact.replace(/\s/g, '')}`}">${isMail ? 'Odgovori emailom' : 'Pozovi'}</a>
        <button class="b" type="button" data-unread="${m.id}">Označi kao nepročitano</button>
      </div>`;
    anim((g) => g.from(read.children, { y: 10, opacity: 0, duration: .35, stagger: .05, ease: 'power2.out' }));
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-msg]');
    if (b) {
      openMsg = b.dataset.msg;
      PC.saveMessages(PC.messages().map((m) => (m.id === openMsg ? { ...m, read: true } : m)));
      renderInbox(); updateBadges();
      return;
    }
    const u = e.target.closest('[data-unread]');
    if (u) {
      PC.saveMessages(PC.messages().map((m) => (m.id === u.dataset.unread ? { ...m, read: false } : m)));
      openMsg = null; renderInbox(); updateBadges(); toast('Poruka označena kao nepročitana');
    }
  });

  /* ---------- POSTAVKE ---------- */
  function renderSettings() {
    const s = PC.settings();
    const opts = (sel) => [...Array(17)].map((_, i) => i + 6).map((h) => `<option value="${h}" ${h === sel ? 'selected' : ''}>${PC.pad(h)}:00</option>`).join('');
    $('#hoursRows').innerHTML = [1, 2, 3, 4, 5, 6, 0].map((d) => {
      const r = s.hours[d];
      return `<div class="hrow ${r ? '' : 'is-closed'}" data-day="${d}">
        <strong>${PC.DAYS[d]}</strong>
        <label><input type="checkbox" ${r ? 'checked' : ''} data-open> Radi</label>
        <span class="range"><select data-from aria-label="${PC.DAYS[d]} od">${opts(r ? r[0] : 9)}</select> do <select data-to aria-label="${PC.DAYS[d]} do">${opts(r ? r[1] : 17)}</select></span>
      </div>`;
    }).join('');
    $$('#hoursRows [data-open]').forEach((c) => c.addEventListener('change', () => c.closest('.hrow').classList.toggle('is-closed', !c.checked)));
    const f = $('#settingsForm');
    f.acceptOnline.checked = !!s.acceptOnline;
    f.slotMinutes.value = String(s.slotMinutes);
  }
  $('#settingsForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const hours = {};
    let bad = false;
    $$('#hoursRows .hrow').forEach((r) => {
      const open = $('[data-open]', r).checked;
      const from = +$('[data-from]', r).value, to = +$('[data-to]', r).value;
      if (open && to <= from) bad = true;
      hours[r.dataset.day] = open ? [from, to] : null;
    });
    if (bad) { toast('Kraj radnog vremena mora biti poslije početka'); return; }
    const f = e.target;
    PC.saveSettings({ hours, acceptOnline: f.acceptOnline.checked, slotMinutes: +f.slotMinutes.value });
    toast('Postavke sačuvane. Stranica već prikazuje novo radno vrijeme.');
  });
  $('#resetDemo').addEventListener('click', () => {
    if (!confirm('Vratiti demo podatke? Vaše probne rezervacije i poruke bit će obrisane iz ovog preglednika.')) return;
    PC.reset(); renderSettings(); updateBadges(); toast('Demo podaci su vraćeni');
  });

  /* ---------- novi termin ---------- */
  const dlg = $('#dlgNew');
  $('#newTreat').innerHTML = PC.TREATMENTS.map((t) => `<option value="${t.id}">${t.name}</option>`).join('');
  document.addEventListener('click', (e) => {
    if (!e.target.closest('[data-new]')) return;
    $('#newForm').reset(); $('#newForm').date.value = todayISO();
    dlg.showModal();
    anim((g) => g.from(dlg, { y: 24, opacity: 0, duration: .35, ease: 'power3.out' }));
  });
  dlg.addEventListener('close', () => {
    if (dlg.returnValue !== 'ok') return;
    const f = $('#newForm');
    const b = PC.addBooking({ name: f.name.value.trim(), phone: f.phone.value.trim(), email: '', treatment: f.treatment.value, date: f.date.value, time: f.time.value, note: f.note.value.trim(), status: 'confirmed', source: 'Telefon' });
    toast(`Dodan termin: ${b.name}, ${shortDate(b.date)} u ${b.time}`);
    rerender();
  });

  /* ---------- start ---------- */
  let logged = false;
  try { logged = sessionStorage.getItem(SESSION) === '1'; } catch { /* */ }
  if (logged) enter(false);
})();
