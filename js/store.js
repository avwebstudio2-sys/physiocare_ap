/* Physio Care — demo store.
   Sve se čuva u localStorage ovog preglednika. Nema servera ni baze:
   stranica i admin panel dijele iste ključeve, pa se rezervacija poslana
   sa stranice odmah vidi u adminu. */
(function () {
  const KEY_B = 'pc_bookings_v1';
  const KEY_M = 'pc_messages_v1';
  const KEY_S = 'pc_settings_v1';

  const TREATMENTS = [
    { id: 'masaza', name: 'Masaža', dur: '30–60 min', group: 'Ruke', note: 'Terapijska i sportska masaža za napete mišiće i bolna leđa.' },
    { id: 'manualna', name: 'Manualna terapija i manipulacija', dur: '30 min', group: 'Ruke', note: 'HVLA tehnike za vratni, grudni i slabinski dio kičme.' },
    { id: 'dry-needling', name: 'Dry needling', dur: '20–30 min', group: 'Igla i struja', note: 'Tanka igla u okidačku tačku, da popusti mišićni spazam.' },
    { id: 'elektropunkcija', name: 'Elektropunkcija', dur: '20 min', group: 'Igla i struja', note: 'Igla uz blagu struju, za bol i bolju cirkulaciju.' },
    { id: 'kinezi', name: 'Kineziterapija', dur: '45 min', group: 'Pokret', note: 'Vježbe vođene rukom terapeuta, pa plan za kući.' },
    { id: 'fizikalna', name: 'Fizikalna terapija', dur: '30–45 min', group: 'Pokret', note: 'Elektroterapija, ultrazvuk i ostali aparati uz plan oporavka.' },
    { id: 'cupping', name: 'Cupping', dur: '20–30 min', group: 'Čašice', note: 'Vakuum čašice za ukočena leđa, vrat i ramena.' },
    { id: 'hidzama', name: 'Hidžama', dur: '40 min', group: 'Čašice', note: 'Tradicionalna mokra kupica, uz higijenu jednokratnog pribora.' }
  ];

  const DEFAULT_SETTINGS = {
    // dan u sedmici (0 = nedjelja) -> [od, do] u satima ili null
    hours: { 1: [8, 20], 2: [8, 20], 3: [8, 20], 4: [8, 20], 5: [8, 20], 6: [9, 14], 0: null },
    slotMinutes: 60,
    acceptOnline: true
  };

  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const parseISO = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };

  const DAYS = ['Nedjelja', 'Ponedjeljak', 'Utorak', 'Srijeda', 'Četvrtak', 'Petak', 'Subota'];
  const DAYS_SHORT = ['Ned', 'Pon', 'Uto', 'Sri', 'Čet', 'Pet', 'Sub'];
  const MONTHS = ['januar', 'februar', 'mart', 'april', 'maj', 'juni', 'juli', 'august', 'septembar', 'oktobar', 'novembar', 'decembar'];

  function read(key, fallback) {
    try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; } catch { return fallback; }
  }
  function write(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch { /* privatni način rada */ }
    window.dispatchEvent(new CustomEvent('pc:change', { detail: { key } }));
  }

  /* Uzorak podataka za demo, raspoređen oko današnjeg dana. */
  function seed() {
    if (localStorage.getItem(KEY_B)) return;
    const t = new Date();
    const names = [
      ['Amra Hodžić', '061 234 118', 'masaza', 0, 9, 'confirmed', 'Ukočen vrat nakon dugog rada za računarom.'],
      ['Kenan Mujić', '062 551 090', 'dry-needling', 0, 11, 'confirmed', 'Bol u desnom ramenu, igram odbojku.'],
      ['Selma Kovač', '061 778 402', 'manualna', 0, 15, 'pending', 'Lumbalni bol, sjedeći posao.'],
      ['Edin Pašić', '063 112 845', 'kinezi', 1, 10, 'pending', 'Oporavak nakon operacije koljena (ACL).'],
      ['Lejla Čolić', '061 905 337', 'cupping', 1, 17, 'confirmed', ''],
      ['Haris Delić', '062 300 761', 'hidzama', 2, 9, 'pending', 'Prvi put dolazim na hidžamu.'],
      ['Mirza Bašić', '061 440 219', 'fizikalna', 2, 13, 'confirmed', 'Teniski lakat, desna ruka.'],
      ['Ajla Spahić', '063 687 004', 'elektropunkcija', 3, 16, 'confirmed', ''],
      ['Dženan Tanović', '061 219 553', 'masaza', -1, 12, 'done', 'Sportska masaža nakon utakmice.'],
      ['Emina Vranić', '062 874 120', 'kinezi', -2, 10, 'done', 'Vježbe nakon moždanog udara, prati kćerka.'],
      ['Adnan Kurt', '061 663 870', 'manualna', -3, 18, 'cancelled', 'Otkazao zbog puta.'],
      ['Nermina Alić', '063 401 662', 'dry-needling', 4, 11, 'pending', 'Glavobolja koja kreće iz vrata.']
    ];
    const bookings = names.map((n, i) => {
      let d = addDays(t, n[3]);
      if (d.getDay() === 0) d = addDays(d, 1);
      const hour = d.getDay() === 6 ? Math.min(n[4], 13) : n[4];
      return {
        id: 'b' + (1000 + i), name: n[0], phone: n[1], email: '', treatment: n[2],
        date: iso(d), time: `${pad(hour)}:00`, status: n[5], note: n[6], region: '',
        created: addDays(t, Math.min(n[3], 0) - 2).toISOString(), source: i % 3 === 0 ? 'Instagram' : 'Web'
      };
    });
    write(KEY_B, bookings);
    write(KEY_M, [
      { id: 'm1', name: 'Belma Hadžić', contact: 'belma.h@mail.ba', text: 'Poštovani, da li radite tretmane za trudnice? Imam bolove u križima od petog mjeseca.', created: addDays(t, 0).toISOString(), read: false },
      { id: 'm2', name: 'Samir Omerović', contact: '061 552 019', text: 'Koliko otprilike košta paket od deset dolazaka kineziterapije nakon loma skočnog zgloba?', created: addDays(t, -1).toISOString(), read: false },
      { id: 'm3', name: 'Dino Mehmedović', contact: 'dino.m@mail.com', text: 'Treniram fudbal u lokalnom klubu, zanima me saradnja za cijelu ekipu prije sezone.', created: addDays(t, -3).toISOString(), read: true },
      { id: 'm4', name: 'Azra Begić', contact: '062 019 447', text: 'Hvala na jučerašnjem tretmanu, vrat je puno bolje. Kada da dođem opet?', created: addDays(t, -4).toISOString(), read: true }
    ]);
  }

  const PC = {
    TREATMENTS, DAYS, DAYS_SHORT, MONTHS, iso, addDays, parseISO, pad,
    treatment: (id) => TREATMENTS.find((t) => t.id === id) || { id, name: 'Savjetovanje', dur: '30 min' },
    settings: () => Object.assign({}, DEFAULT_SETTINGS, read(KEY_S, {})),
    saveSettings: (s) => write(KEY_S, s),
    bookings: () => read(KEY_B, []),
    saveBookings: (b) => write(KEY_B, b),
    messages: () => read(KEY_M, []),
    saveMessages: (m) => write(KEY_M, m),

    addBooking(data) {
      const list = PC.bookings();
      const b = Object.assign({ id: 'b' + Date.now(), status: 'pending', created: new Date().toISOString(), source: 'Web' }, data);
      list.push(b); PC.saveBookings(list); return b;
    },
    addMessage(data) {
      const list = PC.messages();
      const m = Object.assign({ id: 'm' + Date.now(), created: new Date().toISOString(), read: false }, data);
      list.unshift(m); PC.saveMessages(list); return m;
    },
    updateBooking(id, patch) {
      PC.saveBookings(PC.bookings().map((b) => (b.id === id ? Object.assign({}, b, patch) : b)));
    },

    /* Slobodni termini za dan: radno vrijeme minus zauzeti (osim otkazanih). */
    slots(dateStr) {
      const s = PC.settings();
      const d = parseISO(dateStr);
      const h = s.hours[d.getDay()];
      if (!h) return [];
      const taken = new Set(PC.bookings().filter((b) => b.date === dateStr && b.status !== 'cancelled').map((b) => b.time));
      const now = new Date();
      const out = [];
      for (let m = h[0] * 60; m + s.slotMinutes <= h[1] * 60; m += s.slotMinutes) {
        const time = `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
        const past = iso(now) === dateStr && (Math.floor(m / 60) < now.getHours() + 1);
        out.push({ time, free: !taken.has(time) && !past });
      }
      return out;
    },

    longDate(dateStr) {
      const d = parseISO(dateStr);
      return `${DAYS[d.getDay()]}, ${d.getDate()}. ${MONTHS[d.getMonth()]}`;
    },

    hoursRows() {
      const h = PC.settings().hours;
      const f = (r) => (r ? `${pad(r[0])}:00–${pad(r[1])}:00` : 'Zatvoreno');
      const same = [1, 2, 3, 4, 5].every((d) => JSON.stringify(h[d]) === JSON.stringify(h[1]));
      const rows = same ? [['Ponedjeljak–petak', f(h[1])]] : [1, 2, 3, 4, 5].map((d) => [DAYS[d], f(h[d])]);
      rows.push(['Subota', f(h[6])], ['Nedjelja', f(h[0])]);
      return rows;
    },

    reset() { localStorage.removeItem(KEY_B); localStorage.removeItem(KEY_M); localStorage.removeItem(KEY_S); seed(); write(KEY_B, PC.bookings()); }
  };

  seed();
  window.PC = PC;
})();
