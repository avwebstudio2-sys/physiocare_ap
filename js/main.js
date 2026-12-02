/* Physio Care — interakcije i GSAP animacije */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const hasGSAP = typeof window.gsap !== 'undefined';
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia('(pointer: fine)').matches;

  /* ---------------------------------------------------------
     Sadržaj iz store-a (tretmani, radno vrijeme)
     --------------------------------------------------------- */
  function renderTreatments() {
    const wrap = $('#tlist');
    const groups = {};
    PC.TREATMENTS.forEach((t) => (groups[t.group] = groups[t.group] || []).push(t));
    wrap.innerHTML = Object.entries(groups).map(([g, items]) => `
      <div class="tlist__block">
        <p class="tlist__label">${g}</p>
        <ul class="tlist__group">
          ${items.map((t) => `
            <li class="trow" data-id="${t.id}">
              <span class="trow__dot" aria-hidden="true"></span>
              <span class="trow__name">${t.name}</span>
              <span class="trow__dur">${t.dur}</span>
              <span class="trow__note">${t.note}</span>
            </li>`).join('')}
        </ul>
      </div>`).join('');
  }

  function renderHours() {
    const rows = PC.hoursRows();
    $('#contactHours').innerHTML = rows.map(([d, h]) => `<div><dt>${d}</dt><dd>${h}</dd></div>`).join('');
    const h = PC.settings().hours;
    const short = (r) => (r ? `${PC.pad(r[0])}–${PC.pad(r[1])}` : 'zatvoreno');
    $('#stageHours').textContent = `Pon–Pet ${short(h[1])} · Sub ${short(h[6])}`;
    $('#faqHours').textContent = `Ponedjeljak–petak ${short(h[1])}, subota ${short(h[6])}`;
  }

  /* ---------------------------------------------------------
     Živa stvar: "Gdje vas boli?"
     --------------------------------------------------------- */
  const REGIONS = {
    vrat: { label: 'Vratni dio', t: ['manualna', 'dry-needling', 'masaza', 'kinezi'], text: 'Kod ukočenog vrata i glavobolje koja kreće iz vrata najčešće kombinujemo manualnu terapiju i dry needling, pa vježbe za držanje.' },
    rame: { label: 'Rame', t: ['dry-needling', 'kinezi', 'fizikalna', 'cupping'], text: 'Bolno rame i sindrom sraza tretiramo iglom u okidačke tačke i vježbama koje vraćaju pun opseg pokreta.' },
    ledja: { label: 'Grudni dio', t: ['masaza', 'cupping', 'manualna', 'hidzama'], text: 'Napetost između lopatica popušta uz masažu i čašice, a manipulacija oslobađa ukočene pršljenove.' },
    krize: { label: 'Slabinski dio', t: ['manualna', 'kinezi', 'fizikalna', 'dry-needling'], text: 'Kod lumbalnog bola, protruzije ili prolapsa diska plan počinje pregledom, pa ide manualna terapija i vježbe stabilizacije.' },
    lakat: { label: 'Lakat i šaka', t: ['dry-needling', 'elektropunkcija', 'fizikalna', 'kinezi'], text: 'Teniski i golferski lakat dobro reaguju na iglu i elektropunkciju, uz vježbe opterećenja tetive.' },
    koljeno: { label: 'Koljeno', t: ['kinezi', 'fizikalna', 'elektropunkcija', 'masaza'], text: 'Nakon povrede ili operacije koljena oporavak vodi kineziterapija, uz aparate protiv otoka i bola.' },
    zglob: { label: 'Skočni zglob', t: ['kinezi', 'fizikalna', 'masaza'], text: 'Uganuće skočnog zgloba traži vježbe ravnoteže i postepeno opterećenje, da se ne ponovi.' }
  };
  let prefillRegion = null;

  function setupPain() {
    const chips = $$('.chip[data-region]');
    const list = $('#tlist');
    const answer = $('#painAnswer');
    const dots = $$('.stage__dots circle');
    const label = $('#stageRegion');
    chips.forEach((c) => c.setAttribute('aria-pressed', 'false'));

    chips.forEach((chip) => chip.addEventListener('click', () => {
      const key = chip.dataset.region;
      const on = chip.getAttribute('aria-pressed') !== 'true';
      chips.forEach((c) => c.setAttribute('aria-pressed', 'false'));
      dots.forEach((d) => d.classList.remove('is-hit'));
      $$('.trow', list).forEach((r) => r.classList.remove('is-hit'));
      if (!on) {
        list.classList.remove('is-filter'); label.textContent = '';
        answer.innerHTML = '<p>Odaberite mjesto, pa ćemo označiti tretmane koje tu najčešće koristimo.</p>';
        return;
      }
      const r = REGIONS[key];
      chip.setAttribute('aria-pressed', 'true');
      list.classList.add('is-filter');
      r.t.forEach((id) => { const row = $(`.trow[data-id="${id}"]`, list); if (row) row.classList.add('is-hit'); });
      dots.forEach((d) => { if ((d.dataset.r || '').split(' ').includes(key)) d.classList.add('is-hit'); });
      label.textContent = r.label;
      answer.innerHTML = `<p>${r.text}</p><a class="tlink" href="#rezervacija" data-prefill="${key}">Rezerviši termin: ${r.label.toLowerCase()}</a>`;
      if (hasGSAP && !reduce) {
        gsap.fromTo(answer.children, { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: .5, stagger: .06, ease: 'power3.out' });
        gsap.fromTo('.trow.is-hit .trow__dot', { scale: 0 }, { scale: 1, duration: .6, stagger: .06, ease: 'back.out(3)' });
        gsap.fromTo(label, { yPercent: 100, opacity: 0 }, { yPercent: 0, opacity: 1, duration: .5, ease: 'power3.out' });
      }
    }));

    answer.addEventListener('click', (e) => {
      const a = e.target.closest('[data-prefill]');
      if (!a) return;
      prefillRegion = a.dataset.prefill;
      const r = REGIONS[prefillRegion];
      const note = $('#bookForm [name="note"]');
      if (!note.value) note.value = `Bol: ${r.label.toLowerCase()}. `;
      Booking.pick('treatment', r.t[0]);
    });
  }

  /* ---------------------------------------------------------
     Rezervacija termina
     --------------------------------------------------------- */
  const Booking = (() => {
    const state = { treatment: null, date: null, time: null };
    const form = $('#bookForm');
    const sum = (k) => $(`[data-sum="${k}"]`);

    function renderTreat() {
      const opts = PC.TREATMENTS.map((t) => [t.id, t.name]).concat([['savjet', 'Ne znam, savjetujte me']]);
      $('#optTreat').innerHTML = opts.map(([id, name]) => `
        <label class="opt"><input type="radio" name="treatment" value="${id}"><span>${name}</span></label>`).join('');
      $$('#optTreat input').forEach((i) => i.addEventListener('change', () => set('treatment', i.value)));
    }

    function renderDays() {
      const s = PC.settings();
      const today = new Date();
      let html = '';
      for (let i = 0; i < 14; i++) {
        const d = PC.addDays(today, i);
        const iso = PC.iso(d);
        const open = !!s.hours[d.getDay()];
        const label = i === 0 ? 'Danas' : i === 1 ? 'Sutra' : PC.DAYS_SHORT[d.getDay()];
        html += `<button type="button" class="day" data-date="${iso}" aria-pressed="false" ${open ? '' : 'disabled'} aria-label="${PC.longDate(iso)}${open ? '' : ', zatvoreno'}">
          <small>${label}</small><b>${d.getDate()}</b><small>${PC.MONTHS[d.getMonth()].slice(0, 3)}</small></button>`;
      }
      $('#optDays').innerHTML = html;
      $$('#optDays .day').forEach((b) => b.addEventListener('click', () => set('date', b.dataset.date)));
    }

    function renderSlots() {
      const box = $('#optSlots');
      const hint = $('#slotHint');
      if (!state.date) { box.innerHTML = ''; hint.textContent = 'prvo odaberite dan'; return; }
      const slots = PC.slots(state.date);
      const free = slots.filter((x) => x.free).length;
      hint.textContent = free ? `${free} slobodnih` : '';
      box.innerHTML = slots.length && free
        ? slots.map((x) => `<button type="button" class="slot" data-time="${x.time}" aria-pressed="${x.time === state.time}" ${x.free ? '' : 'disabled aria-label="' + x.time + ', zauzeto"'}>${x.time}</button>`).join('')
        : '<p class="slots__empty">Za ovaj dan nema slobodnih termina. Odaberite drugi dan.</p>';
      $$('.slot', box).forEach((b) => b.addEventListener('click', () => set('time', b.dataset.time)));
      if (hasGSAP && !reduce) gsap.from($$('.slot', box), { y: 10, opacity: 0, duration: .4, stagger: .025, ease: 'power2.out' });
    }

    function set(k, v) {
      state[k] = v;
      if (k === 'date') { state.time = null; renderSlots(); }
      $$('#optDays .day').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.date === state.date)));
      $$('#optSlots .slot').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.time === state.time)));
      updateSum(k);
    }

    function updateSum(changed) {
      const t = state.treatment ? (state.treatment === 'savjet' ? 'Savjetovanje' : PC.treatment(state.treatment).name) : 'nije odabran';
      const vals = {
        treatment: t,
        date: state.date ? PC.longDate(state.date) : 'nije odabran',
        time: state.time || 'nije odabrano'
      };
      Object.entries(vals).forEach(([k, v]) => {
        const el = sum(k);
        el.textContent = v;
        el.classList.toggle('is-set', !!state[k]);
      });
      if (changed && hasGSAP && !reduce && sum(changed)) gsap.fromTo(sum(changed), { y: 8, opacity: 0 }, { y: 0, opacity: 1, duration: .45, ease: 'power3.out' });
    }

    function pick(k, v) {
      const input = $(`#optTreat input[value="${v}"]`);
      if (input) { input.checked = true; set(k, v); }
    }

    function validate() {
      const err = [];
      const f = form.elements;
      $$('.field', form).forEach((x) => x.classList.remove('is-bad'));
      if (!state.treatment) err.push('tretman');
      if (!state.date) err.push('dan');
      if (!state.time) err.push('vrijeme');
      if (f.name.value.trim().length < 3) { err.push('ime'); f.name.closest('.field').classList.add('is-bad'); }
      if ((f.phone.value.match(/\d/g) || []).length < 6) { err.push('telefon'); f.phone.closest('.field').classList.add('is-bad'); }
      if (f.email.value && !/^\S+@\S+\.\S+$/.test(f.email.value)) { err.push('ispravan email'); f.email.closest('.field').classList.add('is-bad'); }
      return err;
    }

    function init() {
      renderTreat(); renderDays(); renderSlots(); updateSum();
      if (!PC.settings().acceptOnline) {
        form.innerHTML = '<p class="book__lead">Online rezervacije su trenutno pauzirane. Pošaljite poruku na Instagramu <a class="tlink" href="https://www.instagram.com/physiocare_ap/">@physiocare_ap</a>.</p>';
        return;
      }
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const err = validate();
        const box = $('#bookErr');
        if (err.length) {
          box.textContent = `Nedostaje: ${err.join(', ')}.`;
          if (hasGSAP && !reduce) gsap.fromTo(box, { x: -8 }, { x: 0, duration: .5, ease: 'elastic.out(1, .3)' });
          return;
        }
        box.textContent = '';
        const f = form.elements;
        const b = PC.addBooking({
          name: f.name.value.trim(), phone: f.phone.value.trim(), email: f.email.value.trim(), note: f.note.value.trim(),
          treatment: state.treatment, date: state.date, time: state.time, region: prefillRegion || ''
        });
        const tName = b.treatment === 'savjet' ? 'Savjetovanje' : PC.treatment(b.treatment).name;
        $('#bookDoneText').textContent = `${b.name.split(' ')[0]}, vaš zahtjev je zaprimljen: ${tName}, ${PC.longDate(b.date).toLowerCase()} u ${b.time}. Almir će termin potvrditi porukom ili pozivom na ${b.phone}.`;
        const done = $('#bookDone');
        const show = () => { form.hidden = true; done.hidden = false; done.focus({ preventScroll: true }); };
        if (hasGSAP && !reduce) {
          gsap.to(form, { opacity: 0, y: -16, duration: .35, ease: 'power2.in', onComplete: () => {
            show();
            gsap.timeline()
              .from(done, { opacity: 0, y: 24, duration: .6, ease: 'power3.out' })
              .from('.book__doneMark', { scale: .4, rotate: -12, opacity: 0, duration: .8, ease: 'back.out(2)' }, '<')
              .from(done.children, { y: 16, opacity: 0, stagger: .08, duration: .5, ease: 'power3.out' }, '-=.5');
            ScrollTrigger.refresh();
          } });
        } else show();
      });

      $('#bookAgain').addEventListener('click', () => {
        form.reset(); state.treatment = state.date = state.time = null; prefillRegion = null;
        renderDays(); renderSlots(); updateSum();
        $('#bookDone').hidden = true; form.hidden = false;
        if (hasGSAP) gsap.set(form, { clearProps: 'all' });
      });
    }
    return { init, pick, refresh: () => { renderDays(); renderSlots(); } };
  })();

  /* ---------------------------------------------------------
     Kontakt forma
     --------------------------------------------------------- */
  function setupContact() {
    const form = $('#contactForm');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const f = form.elements;
      const bad = [];
      $$('.field', form).forEach((x) => x.classList.remove('is-bad'));
      [['name', 2], ['contact', 5], ['text', 5]].forEach(([n, min]) => {
        if (f[n].value.trim().length < min) { bad.push(n); f[n].closest('.field').classList.add('is-bad'); }
      });
      if (bad.length) { $('#contactErr').textContent = 'Popunite ime, kontakt i poruku.'; return; }
      $('#contactErr').textContent = '';
      PC.addMessage({ name: f.name.value.trim(), contact: f.contact.value.trim(), text: f.text.value.trim() });
      const ok = $('#contactOk');
      form.hidden = true; ok.hidden = false;
      if (hasGSAP && !reduce) gsap.from(ok, { yPercent: 40, opacity: 0, duration: .6, ease: 'power3.out' });
    });
  }

  /* ---------------------------------------------------------
     Navigacija
     --------------------------------------------------------- */
  let lenis = null;
  function setupNav() {
    const btn = $('#menuBtn');
    const nav = $('#mobileNav');
    btn.addEventListener('click', () => {
      const open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(open));
      nav.hidden = !open;
      btn.textContent = open ? 'Zatvori' : 'Meni';
      if (open && hasGSAP && !reduce) gsap.from(nav.children, { y: 24, opacity: 0, stagger: .05, duration: .5, ease: 'power3.out' });
      if (lenis) open ? lenis.stop() : lenis.start();
    });
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[href^="#"]');
      if (!a) return;
      const id = a.getAttribute('href');
      const target = id === '#top' ? document.body : $(id);
      if (!target) return;
      e.preventDefault();
      if (!nav.hidden) { nav.hidden = true; btn.setAttribute('aria-expanded', 'false'); btn.textContent = 'Meni'; if (lenis) lenis.start(); }
      if (lenis) lenis.scrollTo(id === '#top' ? 0 : target, { offset: -64, duration: 1.4 });
      else target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
      history.replaceState(null, '', id);
    });
  }

  /* ---------------------------------------------------------
     GSAP
     --------------------------------------------------------- */
  function hideLoaderNow() { const l = $('#loader'); if (l) l.remove(); }

  function animate() {
    gsap.registerPlugin(ScrollTrigger, SplitText);

    if (reduce) {
      gsap.to('#loader', { opacity: 0, duration: .3, delay: .2, onComplete: hideLoaderNow });
      setupBar();
      setupStage(true);
      return;
    }

    /* Smooth scroll */
    if (window.Lenis) {
      lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 1 });
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add((t) => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
      lenis.stop();
    }

    /* ---- Loader + ulaz ---- */
    const heroSplit = SplitText.create('.hero__title', { type: 'lines', mask: 'lines', linesClass: 'line' });
    gsap.set(heroSplit.lines, { yPercent: 110 });
    gsap.set(['.hero__top', '.hero__lead', '.hero__actions'], { opacity: 0, y: 24 });
    gsap.set('.stage__img.is-on img', { scale: 1.18 });
    gsap.set('.stage__dots circle', { scale: 0 });
    gsap.set('.stage__foot', { yPercent: 100 });

    // ?skip preskače loader (za testiranje); u istoj sesiji loader je kraći
    const skip = /[?&]skip\b/.test(location.search);
    let quick = false;
    try { quick = sessionStorage.getItem('pc_seen') === '1'; sessionStorage.setItem('pc_seen', '1'); } catch { /* */ }
    if (skip) {
      hideLoaderNow(); if (lenis) lenis.start();
      heroIn(heroSplit).timeScale(2.5);
      setupBar(); setupStage(false); setupReveals(); setupScenes(); setupMagnetic();
      window.addEventListener('load', () => ScrollTrigger.refresh());
      return;
    }

    const count = { v: 0 };
    const countEl = $('#loaderCount');
    const intro = gsap.timeline({ defaults: { ease: 'power3.out' } })
      .from('.ld circle', { scale: 0, opacity: 0, transformOrigin: '50% 50%', duration: .6, stagger: .07, ease: 'back.out(2.4)' })
      .from('.lh--l', { x: -70, y: 30, rotate: -10, opacity: 0, transformOrigin: '50% 100%', duration: .9 }, .25)
      .from('.lh--r', { x: 70, y: -30, rotate: 10, opacity: 0, transformOrigin: '50% 100%', duration: .9 }, .35)
      .from('.loader__word span', { yPercent: 110, duration: .8 }, .6)
      .from('.loader__by span', { yPercent: 110, duration: .7 }, .75)
      .to(count, { v: 88, duration: 1.4, ease: 'power2.inOut', onUpdate: () => (countEl.textContent = Math.round(count.v)) }, 0);
    if (quick) intro.timeScale(2.6);

    const loaded = new Promise((res) => {
      if (document.readyState === 'complete') res(); else window.addEventListener('load', res, { once: true });
      setTimeout(res, 4000);
    });
    const introDone = new Promise((res) => intro.eventCallback('onComplete', res));
    const fonts = document.fonts ? document.fonts.ready : Promise.resolve();

    Promise.all([loaded, introDone, fonts]).then(() => {
      gsap.timeline()
        .to(count, { v: 100, duration: .45, ease: 'power2.out', onUpdate: () => (countEl.textContent = Math.round(count.v)) })
        .to('.ld circle', { scale: 1.25, duration: .25, stagger: { each: .03, from: 'end' }, yoyo: true, repeat: 1, transformOrigin: '50% 50%', ease: 'sine.inOut' }, '<')
        .to('.loader__center', { y: -40, opacity: 0, duration: .5, ease: 'power2.in' }, '+=.1')
        .to('.loader__count, .loader__place', { opacity: 0, duration: .3 }, '<')
        .to('#loader', { yPercent: -100, duration: 1, ease: 'expo.inOut', onComplete: () => { hideLoaderNow(); if (lenis) lenis.start(); } }, '-=.15')
        .add(heroIn(heroSplit), '-=.55');
    });

    setupBar();
    setupStage(false);
    setupReveals();
    setupScenes();
    setupMagnetic();
    window.addEventListener('load', () => ScrollTrigger.refresh());
  }

  function heroIn(split) {
    return gsap.timeline({ defaults: { ease: 'expo.out' } })
      .to('.stage__img.is-on img', { scale: 1, duration: 2.2, ease: 'power3.out' }, 0)
      .to(split.lines, { yPercent: 0, duration: 1.2, stagger: .1 }, .1)
      .to('.hero__top', { opacity: 1, y: 0, duration: 1 }, .25)
      .to('.hero__lead', { opacity: 1, y: 0, duration: 1 }, .4)
      .to('.hero__actions', { opacity: 1, y: 0, duration: 1 }, .5)
      .to('.stage__dots circle', { scale: 1, duration: .7, stagger: .06, ease: 'back.out(2.5)' }, .5)
      .to('.stage__foot', { yPercent: 0, duration: .9 }, .6);
  }

  /* Gornja traka: pojavljuje se ispod hero sekcije, skriva se pri skrolanju dolje */
  function setupBar() {
    const bar = $('#bar');
    const mobile = window.matchMedia('(max-width: 860px)');
    let shown = false;
    const show = (v) => {
      if (mobile.matches) v = true;
      if (v === shown) return; shown = v;
      if (reduce) bar.style.transform = v ? 'none' : '';
      else gsap.to(bar, { yPercent: v ? 101 : 0, duration: .5, ease: 'power3.out' });
    };
    ScrollTrigger.create({
      start: () => window.innerHeight * .9, end: 'max',
      onUpdate: (self) => show(self.direction < 0 || self.progress > .995),
      onLeaveBack: () => show(false)
    });
    show(mobile.matches);
    mobile.addEventListener('change', () => show(mobile.matches));
    // označi trenutnu sekciju
    $$('.bar__nav a').forEach((a) => {
      const sec = $(a.getAttribute('href'));
      if (!sec) return;
      ScrollTrigger.create({ trigger: sec, start: 'top 50%', end: 'bottom 50%', onToggle: (s) => a.classList.toggle('is-current', s.isActive) });
    });
  }

  /* Pozornica: crossfade slike prema sekciji + tačke koje "putuju" niz kičmu */
  function setupStage(still) {
    const frames = $$('.stage__img');
    const dotsSvg = $('.stage__dots');
    let current = 'hero';
    const setFrame = (name) => {
      if (name === current) return;
      current = name;
      frames.forEach((f) => {
        const on = f.dataset.frame === name;
        f.classList.toggle('is-on', on);
        const vid = f.querySelector('video');
        if (vid) { if (on && !still) { vid.preload = 'auto'; vid.play().catch(() => {}); } else vid.pause(); }
        if (still) { f.style.opacity = on ? 1 : 0; return; }
        gsap.to(f, { opacity: on ? 1 : 0, duration: 1.6, ease: 'power2.inOut', overwrite: true });
        const media = f.querySelector('img, video');
        if (on) gsap.fromTo(media, { scale: 1.08 }, { scale: 1, duration: 2.4, ease: 'power2.out' });
      });
      const showDots = name !== 'uvod';
      if (still) dotsSvg.style.opacity = showDots ? 1 : 0;
      else gsap.to(dotsSvg, { opacity: showDots ? 1 : 0, duration: .8 });
    };
    [['.hero', 'hero'], ['#uvod', 'uvod'], ['#tretmani', 'tretmani']].forEach(([sel, name]) => {
      ScrollTrigger.create({ trigger: sel, start: 'top 55%', end: 'bottom 55%', onToggle: (s) => s.isActive && setFrame(name) });
    });
    if (still) return;
    // potpis: svjetlo putuje niz pršljenove dok čitate
    const dots = $$('.stage__dots circle');
    const tl = gsap.timeline({ scrollTrigger: { trigger: '.read', start: 'top top', end: 'bottom bottom', scrub: .8 } });
    dots.forEach((d, i) => {
      tl.to(d, { scale: 1.7, duration: .5, ease: 'sine.inOut' }, i * .45)
        .to(d, { scale: 1, duration: .5, ease: 'sine.inOut' }, i * .45 + .5);
    });
  }

  /* Ulazak dijelova svake sekcije */
  function setupReveals() {
    const from = { y: 28, opacity: 0 };
    $$('.reveal').forEach((el) => {
      gsap.from(el, { ...from, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 96%', once: true } });
    });
    $$('.reveal-group').forEach((g) => {
      gsap.from(g.children, { ...from, duration: .7, stagger: .06, ease: 'power3.out', scrollTrigger: { trigger: g, start: 'top 96%', once: true } });
    });
    $$('.split-lines').forEach((el) => {
      SplitText.create(el, {
        type: 'lines', mask: 'lines', linesClass: 'line', autoSplit: true,
        onSplit: (self) => gsap.from(self.lines, { yPercent: 110, duration: 1.1, stagger: .09, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 96%', once: true } })
      });
    });
    // tretmani: redovi
    ScrollTrigger.batch('.trow', {
      start: 'top 92%', once: true,
      onEnter: (els) => gsap.from(els, { y: 18, opacity: 0, duration: .7, stagger: .07, ease: 'power3.out', clearProps: 'opacity,transform' })
    });
    // blokovi "Šta liječimo"
    $$('.cblock').forEach((b) => {
      gsap.timeline({ scrollTrigger: { trigger: b, start: 'top 96%', once: true }, defaults: { ease: 'power3.out' } })
        .from(b.querySelector('h3'), { y: 24, opacity: 0, duration: .8 })
        .from(b.querySelector('.cblock__img'), { clipPath: 'inset(100% 0 0 0)', duration: 1.1, ease: 'expo.out' }, '-=.6')
        .from(b.querySelectorAll('li'), { y: 16, opacity: 0, duration: .6, stagger: .07 }, '-=.8');
    });
    // listić
    gsap.timeline({ scrollTrigger: { trigger: '.slip', start: 'top 96%', once: true }, defaults: { ease: 'power3.out' } })
      .from('.slip', { y: 60, rotate: 1.5, opacity: 0, duration: 1 })
      .from('.slip__title, .slip__h', { opacity: 0, y: 10, duration: .5, stagger: .1 }, '-=.5')
      .from('.slip__row', { opacity: 0, y: 10, duration: .5, stagger: .07 }, '<')
      .from('.slip__row i', { scaleX: 0, duration: .7, stagger: .07, ease: 'power2.inOut' }, '<.1')
      .from('.slip__total', { scaleX: 0, transformOrigin: 'left', duration: .8, ease: 'expo.out' }, '-=.4');
    // videi iz ordinacije
    gsap.from('.reel', { y: 60, opacity: 0, duration: 1, stagger: .12, ease: 'power3.out', scrollTrigger: { trigger: '.reels', start: 'top 96%', once: true } });
    // Mirza, certifikat, prije/poslije
    gsap.from('.about__guest', { y: 60, opacity: 0, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: '.about__guest', start: 'top 96%', once: true } });
    $$('.proof figure').forEach((f) => gsap.from(f, { y: 48, opacity: 0, duration: .9, ease: 'power3.out', scrollTrigger: { trigger: f, start: 'top 96%', once: true } }));
    // pismo
    gsap.from('.letter', { y: 80, opacity: 0, duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: '.letter', start: 'top 96%', once: true } });
    gsap.from('.letter__sign, .letter__role, .letter__strip', { y: 20, opacity: 0, duration: .8, stagger: .1, ease: 'power3.out', scrollTrigger: { trigger: '.letter__sign', start: 'top 92%', once: true } });
    // FAQ
    gsap.from('.faq details', { y: 20, opacity: 0, duration: .6, stagger: .05, ease: 'power3.out', scrollTrigger: { trigger: '.faq__list', start: 'top 96%', once: true } });
    gsap.from('.faq__tall', { y: 60, opacity: 0, duration: 1.2, ease: 'power3.out', scrollTrigger: { trigger: '.faq__media', start: 'top 96%', once: true } });
    gsap.from('.faq__sq', { y: 60, opacity: 0, duration: 1, ease: 'power3.out', delay: .4, scrollTrigger: { trigger: '.faq__media', start: 'top 96%', once: true } });
    // rezervacija
    gsap.from('.book__sum > div', { x: -20, opacity: 0, duration: .7, stagger: .08, ease: 'power3.out', scrollTrigger: { trigger: '.book__sum', start: 'top 96%', once: true } });
    gsap.from('.book__form .fs, .book__form > .btn', { y: 32, opacity: 0, duration: .7, stagger: .05, ease: 'power3.out', scrollTrigger: { trigger: '.book__form', start: 'top 96%', once: true } });
    // kontakt
    gsap.from('.contact__card', { y: 80, opacity: 0, duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: '.contact', start: 'top 96%', once: true } });
    // footer
    gsap.from('.foot__menu a', { yPercent: 60, opacity: 0, duration: .9, stagger: .06, ease: 'expo.out', scrollTrigger: { trigger: '.foot', start: 'top 96%', once: true } });
  }

  /* Pokretne slike vezane za scroll */
  function setupScenes() {
    const mm = gsap.matchMedia();
    mm.add('(min-width: 861px)', () => {
      $$('.cblock__img img').forEach((img) => {
        gsap.fromTo(img, { yPercent: -12 }, { yPercent: 0, ease: 'none', scrollTrigger: { trigger: img.parentNode, start: 'top bottom', end: 'bottom top', scrub: true } });
      });
      gsap.fromTo('.faq__tall img', { scale: 1.15 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '.faq__media', start: 'top bottom', end: 'bottom top', scrub: true } });
    });
    gsap.fromTo('.contact__photo img', { scale: 1.2 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '.contact', start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.fromTo('.foot__photo img', { yPercent: -6, scale: 1.12 }, { yPercent: 0, scale: 1.02, ease: 'none', scrollTrigger: { trigger: '.foot', start: 'top bottom', end: 'bottom bottom', scrub: true } });
  }

  /* Magnetna dugmad */
  function setupMagnetic() {
    if (!fine) return;
    $$('.magnetic').forEach((el) => {
      const xTo = gsap.quickTo(el, 'x', { duration: .5, ease: 'power3.out' });
      const yTo = gsap.quickTo(el, 'y', { duration: .5, ease: 'power3.out' });
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        xTo((e.clientX - r.left - r.width / 2) * .25);
        yTo((e.clientY - r.top - r.height / 2) * .35);
      });
      el.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
    });
  }

  /* ---------------------------------------------------------
     Start
     --------------------------------------------------------- */
  renderTreatments();
  renderHours();
  setupPain();
  Booking.init();
  setupContact();
  setupNav();
  const y = $('#year'); if (y) y.textContent = new Date().getFullYear();
  window.addEventListener('pc:change', () => { renderHours(); Booking.refresh(); });
  window.addEventListener('storage', () => { renderHours(); Booking.refresh(); });

  /* Videi: puštaju se bez zvuka kad su na ekranu, pauziraju kad nisu */
  const autoVids = $$('.reel video, .cblock__img video');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      const v = e.target;
      if (e.isIntersecting) { if (!reduce || !v.muted) { v.preload = 'auto'; v.play().catch(() => {}); } }
      else v.pause();
    }), { threshold: .35 });
    autoVids.forEach((v) => io.observe(v));
  }
  $$('.reel__sound').forEach((btn) => btn.addEventListener('click', () => {
    const v = btn.parentNode.querySelector('video');
    const on = v.muted;
    $$('.reel video').forEach((o) => { o.muted = true; });
    $$('.reel__sound').forEach((b) => { b.setAttribute('aria-pressed', 'false'); b.textContent = 'Zvuk'; });
    if (on) {
      v.muted = false; v.preload = 'auto'; v.play().catch(() => {});
      btn.setAttribute('aria-pressed', 'true'); btn.textContent = 'Bez zvuka';
    }
  }));

  if (hasGSAP && window.ScrollTrigger && window.SplitText) animate();
  else hideLoaderNow();
})();
