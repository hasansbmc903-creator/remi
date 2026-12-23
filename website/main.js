// Remi website. Everything here is small, local and works without any server.
(function () {
  // ---- settings ----
  const REPO = 'hasansbmc903-creator/remi'; // GitHub "owner/name" where releases are published
  const VERSION = '1.0.1'; // shown until GitHub says which version is newest
  const STORE_URL = 'https://apps.microsoft.com/detail/9N2Z539SGPGM'; // Windows downloads go here

  const latest = `https://github.com/${REPO}/releases/latest/download/`;
  const LINKS = { win: STORE_URL, mac: `${latest}Remi.dmg`, releases: `https://github.com/${REPO}/releases`, repo: `https://github.com/${REPO}` };
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const store = {
    get: (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
    sget: (k) => { try { return sessionStorage.getItem(k); } catch { return null; } },
    sset: (k, v) => { try { sessionStorage.setItem(k, v); } catch { /* private mode */ } },
  };

  // ---- downloads ----
  // GitHub's fixed "latest release" links always lead to the newest file without using the API,
  // which allows only 60 lookups an hour per internet connection.
  const isMac = /Mac/.test(navigator.platform || navigator.userAgent) && !/iPhone|iPad/.test(navigator.userAgent);
  if (isMac) {
    $$('.cta').forEach((cta) => {
      const win = $('[data-dl="win"]', cta);
      const mac = $('[data-dl="mac"]', cta);
      if (!win || !mac) return;
      cta.insertBefore(mac, win);
      mac.classList.replace('btn-line', 'btn-ink');
      win.classList.replace('btn-ink', 'btn-line');
    });
    const heroMac = $('.hero [data-dl="mac"]');
    heroMac.lastChild.textContent = 'Download for Mac';
    $('.hero [data-dl="win"]').lastChild.textContent = 'Windows';
    $('#byeDl').dataset.dl = 'mac';
  }
  // the Store opens in its own tab, so this page (and the happy pet) stays open
  function setLink(a, os) {
    a.dataset.dl = os;
    a.href = LINKS[os];
    if (os === 'win') { a.target = '_blank'; a.rel = 'noopener'; }
    else { a.removeAttribute('target'); a.removeAttribute('rel'); }
  }
  $$('[data-dl]').forEach((a) => {
    setLink(a, a.dataset.dl);
    a.addEventListener('click', () => {
      if (a.hasAttribute('data-quiet')) return;
      downloaded(a.dataset.dl);
    });
  });
  $$('[data-releases]').forEach((a) => (a.href = LINKS.releases));
  $$('[data-repo]').forEach((a) => (a.href = LINKS.repo));
  $$('[data-version]').forEach((el) => (el.textContent = VERSION));
  fetch(`https://api.github.com/repos/${REPO}/releases/latest`)
    .then((r) => (r.ok ? r.json() : null))
    .then((rel) => {
      const v = rel && String(rel.tag_name || '').replace(/^v/, '');
      if (v) $$('[data-version]').forEach((el) => (el.textContent = v));
    })
    .catch(() => {});
  $('#year').textContent = new Date().getFullYear();

  // phones can't install Remi: offer to send the page to a computer instead
  $$('[data-share]').forEach((b) =>
    b.addEventListener('click', async () => {
      const url = 'https://getremiapp.web.app/';
      try {
        if (navigator.share) await navigator.share({ title: 'Remi — a tiny pet that reminds you', text: 'Install this on my computer:', url });
        else {
          await navigator.clipboard.writeText(url);
          b.textContent = 'Link copied. Open it on your computer';
        }
      } catch { /* the visitor closed the share sheet */ }
    })
  );

  // ---- icons (same line icons as the app) ----
  const ICONS = {
    fajr: '<path d="M3.5 18.5h17"/><path d="M7.5 18.5a4.5 4.5 0 0 1 9 0"/><path d="M12 4.5v6"/><path d="M9.3 7.2 12 4.5l2.7 2.7"/>',
    zuhr: '<circle cx="12" cy="12" r="3.6"/><path d="M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2M6 6l1.4 1.4M16.6 16.6 18 18M6 18l1.4-1.4M16.6 7.4 18 6"/>',
    asr: '<circle cx="9" cy="9.5" r="3"/><path d="M9 3.5v1.3M3 9.5h1.3M4.8 5.3l.9.9M13.2 5.3l-.9.9"/><path d="M9.5 19.5h7.5a3.2 3.2 0 0 0 .2-6.4 4.3 4.3 0 0 0-8.1 1.3 2.6 2.6 0 0 0 .4 5.1z"/>',
    maghrib: '<path d="M3.5 18.5h17"/><path d="M7.5 18.5a4.5 4.5 0 0 1 9 0"/><path d="M12 10.5v-6"/><path d="M9.3 7.8 12 10.5l2.7-2.7"/>',
    isha: '<path d="M19.5 14.6A7.8 7.8 0 0 1 9.4 4.5a7.8 7.8 0 1 0 10.1 10.1z"/>',
    drop: '<path d="M12 3.5c3 3.7 6 7.1 6 10.5a6 6 0 0 1-12 0c0-3.4 3-6.8 6-10.5z"/><path d="M9.2 14.5a2.8 2.8 0 0 0 2.3 2.6"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
    pill: '<rect x="3.2" y="8.6" width="17.6" height="6.8" rx="3.4" transform="rotate(-38 12 12)"/><path d="M9.6 9.1l4.8 5.8"/>',
    walk: '<circle cx="13.5" cy="4.6" r="1.8"/><path d="M10.5 20.5l1.8-5.6 2.7 2.4v3.2M8.6 12.6l1.8-4.2 3.2 1.1 2.4 3M10.4 8.4 7.4 10.8M12.3 14.9l1-4.9"/>',
    shield: '<path d="M12 3.5 5 6.5v5c0 4.5 3 7.6 7 9 4-1.4 7-4.5 7-9v-5z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
    moon: '<path d="M19.5 14.6A7.8 7.8 0 0 1 9.4 4.5a7.8 7.8 0 1 0 10.1 10.1z"/>',
  };
  const icon = (el, name) => {
    if (name) el.dataset.icon = name;
    el.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[el.dataset.icon] || ''}</svg>`;
  };
  $$('[data-icon]').forEach((el) => icon(el));

  // ---- pets ----
  const draw = (el, mood, kind) => {
    if (kind) el.dataset.pet = kind;
    if (mood) el.dataset.mood = mood;
    el.innerHTML = Pets.render(el.dataset.pet, el.dataset.mood || 'normal');
  };
  const LINES = {
    cat: 'I’ll wave at you until you get up. Then I’ll be very proud.',
    bunny: 'I hop in, you drink some water. Deal?',
    bird: 'Small bird. Very loud about prayer times.',
    panda: 'Lazy about everything, except reminding you.',
    cloud: 'If you skip, I rain a little. Please don’t skip.',
  };
  let chosen = Pets.byId(store.get('remi-pet', 'cat'));
  function choose(id, announce) {
    chosen = Pets.byId(id);
    store.set('remi-pet', chosen.id);
    $$('[data-pet-chosen]').forEach((el) => draw(el, null, chosen.id));
    $('#dlName').textContent = chosen.name;
    $('#adoptName').textContent = chosen.name;
    $('#adoptType').textContent = `the ${chosen.type.toLowerCase()}`;
    $('#moodsH').textContent = `${chosen.name}’s seven moods`;
    $('#byeMsg').textContent = `I’m ${chosen.name}. I’d remind you of every prayer, for free. I don’t even eat much.`;
    const say = $('#adoptSay');
    say.textContent = LINES[chosen.id];
    $$('#pick button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.id === chosen.id)));
    const ap = $('#adoptPet');
    draw(ap, announce ? 'celebrate' : 'wave', chosen.id);
    if (announce) {
      say.classList.remove('pop-in');
      void say.offsetWidth;
      say.classList.add('pop-in');
      ap.classList.remove('hop');
      void ap.offsetWidth;
      ap.classList.add('hop');
      setTimeout(() => draw(ap, 'wave'), 1600);
    }
    $('#moods').innerHTML = Pets.MOODS.map((m) => `<li><span>${Pets.render(chosen.id, m)}</span>${m}</li>`).join('');
  }
  $('#pick').innerHTML = Pets.LIST.map((p) => `<button type="button" role="radio" aria-checked="false" data-id="${p.id}"><span>${Pets.render(p.id, 'normal')}</span>${p.name}</button>`).join('');
  $$('#pick button').forEach((b) =>
    b.addEventListener('click', () => {
      choose(b.dataset.id, true);
      Sfx.hello();
    })
  );
  $('#pick').addEventListener('keydown', (e) => {
    const keys = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
    if (!keys[e.key]) return;
    const all = $$('#pick button');
    const i = all.indexOf(document.activeElement);
    if (i < 0) return;
    e.preventDefault();
    const next = all[(i + keys[e.key] + all.length) % all.length];
    next.focus();
    next.click();
  });
  $$('[data-pet]').forEach((el) => draw(el));
  choose(chosen.id, false);
  // a pet you click on is always happy to see you
  $('#adoptPet').addEventListener('click', () => {
    draw($('#adoptPet'), 'happy');
    setTimeout(() => draw($('#adoptPet'), 'wave'), 1400);
  });

  // ---- the visitor's own clock ----
  const fmt = (min) => {
    const h24 = Math.floor(min / 60) % 24;
    const m = Math.floor(min % 60);
    const h = h24 % 12 || 12;
    return `${h}:${String(m).padStart(2, '0')} ${h24 < 12 ? 'AM' : 'PM'}`;
  };
  const barClock = $('#barClock');
  const tickBar = () => {
    const d = new Date();
    barClock.textContent = fmt(d.getHours() * 60 + d.getMinutes());
  };
  tickBar();
  setInterval(tickBar, 15000);

  // ---- hero: the rotating word ----
  const WORDS = [
    ['a prayer', '#ffd98a'],
    ['a water break', '#bfe3ff'],
    ['an eye break', '#d9cffe'],
    ['your medicine', '#c8f0cf'],
    ['Jummah', '#ffc9b5'],
  ];
  let wi = 0;
  const swapEl = $('#swap .swap-word');
  if (!reduced) {
    setInterval(() => {
      if (document.hidden) return;
      swapEl.classList.remove('in');
      swapEl.classList.add('out');
      setTimeout(() => {
        wi = (wi + 1) % WORDS.length;
        swapEl.textContent = WORDS[wi][0];
        swapEl.style.setProperty('--hl', WORDS[wi][1]);
        swapEl.classList.remove('out');
        swapEl.classList.add('in');
      }, 320);
    }, 2600);
  }

  // ---- hero: Remi on a computer screen ----
  const screen = $('#screen');
  const scrPop = $('#scrPop');
  const scrPet = $('#scrPet');
  const cursor = $('#cursor');
  const SCENES = [
    { before: '3:44 PM', now: '3:45 PM', time: '3:45 PM', label: 'Asr', icon: 'asr', pet: () => chosen.id, title: 'It’s time for Asr', msg: 'Take a short break and pray.', main: 'Prayed', tint: 'rgba(255,149,0,.17)', done: ['MashaAllah!', 'May Allah accept it.'] },
    { before: '4:59 PM', now: '5:00 PM', time: 'Every 1 hr', label: 'Drink water', icon: 'drop', pet: () => 'bunny', title: 'Drink water', msg: 'A glass now, then back to it.', main: 'Done', tint: 'rgba(10,132,255,.15)', done: ['Well done!', 'See you in an hour.'] },
    { before: '5:19 PM', now: '5:20 PM', time: 'Every 20 min', label: 'Eye break', icon: 'eye', pet: () => 'bird', title: 'Rest your eyes', msg: 'Look at something far away for 20 seconds.', main: 'Done', tint: 'rgba(175,82,222,.15)', done: ['Nice!', 'Your eyes thank you.'] },
  ];
  let scene = SCENES[0];
  let run = 0; // bumps to cancel the running loop
  let heroVisible = true;
  function setScene(s) {
    scene = s;
    $('#scrClock').textContent = s.before;
    icon($('#scrIcon'), s.icon);
    $('#scrLabel').textContent = s.label;
    $('#scrTime').textContent = s.time;
    $('#scrTitle').textContent = s.title;
    $('#scrMsg').textContent = s.msg;
    $('#scrMain span').textContent = s.main;
    scrPop.style.setProperty('--tint', s.tint);
    scrPop.classList.remove('done');
    draw(scrPet, 'wave', s.pet());
  }
  function finishScene(kind) {
    scrPop.classList.add('done');
    if (kind === 'main') {
      $('#scrTitle').textContent = scene.done[0];
      $('#scrMsg').textContent = scene.done[1];
      draw(scrPet, 'celebrate');
      const r = scrPop.getBoundingClientRect();
      const s = screen.getBoundingClientRect();
      confetti($('#scrConfetti'), r.left - s.left + r.width / 2, r.top - s.top + r.height / 2, 46);
    } else {
      $('#scrTitle').textContent = 'Okay!';
      $('#scrMsg').textContent = 'I’ll be back in 5 minutes.';
      draw(scrPet, 'happy');
    }
    scrPop.classList.remove('bump');
    void scrPop.offsetWidth;
    scrPop.classList.add('bump');
  }
  function moveCursorTo(el) {
    const r = el.getBoundingClientRect();
    const s = screen.getBoundingClientRect();
    cursor.style.left = `${((r.left - s.left + r.width * 0.42) / s.width) * 100}%`;
    cursor.style.top = `${((r.top - s.top + r.height * 0.45) / s.height) * 100}%`;
  }
  async function heroLoop(id, startAt = 0) {
    let i = startAt;
    while (id === run) {
      while (id === run && (!heroVisible || document.hidden)) await sleep(400);
      if (id !== run) return;
      setScene(SCENES[i % SCENES.length]);
      screen.classList.remove('show');
      const typing = $('#typing');
      typing.classList.remove('on');
      void typing.offsetWidth;
      typing.classList.add('on');
      cursor.style.left = '38%';
      cursor.style.top = '72%';
      await sleep(2000);
      if (id !== run) return;
      $('#scrClock').textContent = scene.now;
      $('#scrClock').classList.remove('tick');
      void $('#scrClock').offsetWidth;
      $('#scrClock').classList.add('tick');
      screen.classList.add('show');
      await sleep(2100);
      if (id !== run) return;
      moveCursorTo($('#scrMain'));
      await sleep(1300);
      if (id !== run) return;
      cursor.classList.remove('click');
      void cursor.offsetWidth;
      cursor.classList.add('click');
      $('#scrMain').classList.add('press');
      setTimeout(() => $('#scrMain').classList.remove('press'), 160);
      finishScene('main');
      await sleep(2800);
      if (id !== run) return;
      screen.classList.remove('show');
      await sleep(1100);
      i++;
    }
  }
  function userAnswer(kind) {
    run++;
    screen.classList.add('user');
    finishScene(kind);
    if (kind === 'main') Sfx.yay();
    else Sfx.pop();
    const id = run;
    setTimeout(() => {
      if (id !== run) return;
      screen.classList.remove('show', 'user');
      setTimeout(() => {
        if (id !== run) return;
        heroLoop(id, SCENES.indexOf(scene) + 1);
      }, 1000);
    }, 3800);
  }
  $('#scrMain').addEventListener('click', () => userAnswer('main'));
  $('#scrSnooze').addEventListener('click', () => userAnswer('snooze'));
  new IntersectionObserver((e) => (heroVisible = e[0].isIntersecting), { threshold: 0.2 }).observe(screen);
  if (reduced) {
    setScene(SCENES[0]);
    $('#scrClock').textContent = '3:45 PM';
    screen.classList.add('show');
    cursor.hidden = true;
  } else heroLoop(run);

  // ---- the "then" paragraph lights up as you read ----
  const thenText = $('#thenText');
  thenText.innerHTML = thenText.textContent
    .split(' ')
    .map((w) => `<span class="w${/^Then/.test(w) ? ' then-w' : ''}">${w}</span>`)
    .join(' ');
  const words = $$('.w', thenText);
  function paintThen() {
    const r = thenText.getBoundingClientRect();
    const vh = innerHeight;
    const p = Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (r.height + vh * 0.35)));
    const n = reduced ? words.length : Math.round(p * words.length);
    words.forEach((w, i) => w.classList.toggle('on', i < n));
  }

  // ---- a day with Remi, driven by scrolling ----
  const EVENTS = [
    { t: 312, kind: 'pray', icon: 'fajr', label: 'Fajr', title: 'It’s time for Fajr', msg: 'Prayer is better than sleep.' },
    { t: 540, kind: 'water', icon: 'drop', label: 'Drink water', pet: 'bunny', title: 'Drink water', msg: 'First glass of the day.' },
    { t: 680, kind: 'eyes', icon: 'eye', label: 'Eye break', pet: 'bird', title: 'Rest your eyes', msg: 'Look far away for 20 seconds.' },
    { t: 795, kind: 'pray', icon: 'zuhr', label: 'Zuhr', title: 'It’s time for Zuhr', msg: 'Lunch can wait five minutes.' },
    { t: 945, kind: 'pray', icon: 'asr', label: 'Asr', title: 'It’s time for Asr', msg: 'Take a short break and pray.' },
    { t: 990, kind: 'walk', icon: 'walk', label: 'Short walk', pet: 'panda', title: 'Take a short walk', msg: 'Stretch those legs. I’ll wait.' },
    { t: 1040, kind: 'pray', icon: 'maghrib', label: 'Maghrib', title: 'It’s time for Maghrib', msg: 'The sun is setting. Let’s go.' },
    { t: 1130, kind: 'pray', icon: 'isha', label: 'Isha', title: 'It’s time for Isha', msg: 'Last one of the day.' },
    { t: 1320, kind: 'pill', icon: 'pill', label: 'Medicine', pet: 'cloud', title: 'Take medicine', msg: 'Your 10 PM dose. Then sleep well.' },
  ];
  const T0 = 270;
  const T1 = 1350;
  const SKY = [
    [270, '#262a50', '#5c4f86', 0.9],
    [330, '#f1b4a3', '#fde1cd', 0],
    [480, '#9ccff4', '#e6f3fd', 0],
    [780, '#78bff5', '#d9efff', 0],
    [945, '#f6cf83', '#fdf0d2', 0],
    [1040, '#f2946a', '#fbcfa6', 0],
    [1110, '#3f3a73', '#8b6c9f', 0.4],
    [1200, '#11153a', '#262b5a', 1],
    [1350, '#0c1030', '#20244e', 1],
  ];
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, k) => {
    const [x, y] = [hex(a), hex(b)];
    return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * k)).join(',')})`;
  };
  const dayEl = $('#day');
  const sky = $('#sky');
  const sticky = $('.day-sticky');
  const dayPop = $('#dayPop');
  const dayPet = $('#dayPet');
  $('#dayList').innerHTML = EVENTS.map((e, i) => `<li data-i="${i}"><span class="ck"></span><i data-icon="${e.icon}"></i>${e.label}<span class="t">${fmt(e.t).replace(' ', '')}</span></li>`).join('');
  $$('#dayList [data-icon]').forEach((el) => icon(el));
  const items = $$('#dayList li');
  let current = -2;
  function showEvent(i) {
    if (i === current) return;
    current = i;
    dayPop.classList.add('swap-out');
    setTimeout(() => {
      if (i < 0) {
        icon($('#dayIcon'), 'moon');
        $('#dayLabel').textContent = 'Remi';
        $('#dayTime').textContent = 'zzz';
        $('#dayTitle').textContent = 'Shh… still sleeping.';
        $('#dayMsg').textContent = 'Remi will wake you for Fajr.';
        draw(dayPet, 'sleepy', chosen.id);
      } else {
        const e = EVENTS[i];
        icon($('#dayIcon'), e.icon);
        $('#dayLabel').textContent = e.label;
        $('#dayTime').textContent = fmt(e.t);
        $('#dayTitle').textContent = e.title;
        $('#dayMsg').textContent = e.msg;
        draw(dayPet, 'wave', e.pet || chosen.id);
        dayPet.classList.remove('hop');
        void dayPet.offsetWidth;
        dayPet.classList.add('hop');
      }
      dayPop.classList.remove('swap-out');
    }, 180);
  }
  function paintDay() {
    const r = dayEl.getBoundingClientRect();
    const span = dayEl.offsetHeight - innerHeight;
    const p = Math.min(1, Math.max(0, -r.top / span));
    const t = T0 + Math.min(1, p / 0.9) * (T1 - T0);
    // sky
    let k = 0;
    while (k < SKY.length - 2 && t > SKY[k + 1][0]) k++;
    const [ta, a1, a2, sa] = SKY[k];
    const [tb, b1, b2, sb] = SKY[k + 1];
    const f = Math.min(1, Math.max(0, (t - ta) / (tb - ta)));
    const s1 = mix(a1, b1, f);
    sky.style.setProperty('--sky1', s1);
    sky.style.setProperty('--sky2', mix(a2, b2, f));
    const stars = sa + (sb - sa) * f;
    sky.style.setProperty('--stars', stars);
    const night = stars > 0.45;
    sticky.style.setProperty('--day-ink', night ? '#f4f4fb' : '#141414');
    sky.style.setProperty('--hill', night ? 'rgba(255,255,255,.07)' : 'rgba(255,255,255,.38)');
    // sun by day, moon by night, each on its own arc
    const sun = $('#sun');
    let frac;
    if (t >= 320 && t <= 1070) {
      frac = (t - 320) / 750;
      sun.style.setProperty('--sun1', '#fff7dc');
      sun.style.setProperty('--sun2', t > 990 ? '#ff9a4d' : '#ffc85a');
      sun.style.setProperty('--sunglow', t > 990 ? 'rgba(255,140,70,.45)' : 'rgba(255,200,90,.45)');
    } else {
      frac = t > 1070 ? (t - 1070) / 330 : 0.85 + ((t - 270) / 50) * 0.15;
      sun.style.setProperty('--sun1', '#ffffff');
      sun.style.setProperty('--sun2', '#d9dcff');
      sun.style.setProperty('--sunglow', 'rgba(200,205,255,.28)');
    }
    sun.style.setProperty('--sx', `${6 + 88 * frac}vw`);
    sun.style.setProperty('--sy', `${72 - 56 * Math.sin(Math.PI * frac)}vh`);
    // clock and reminders
    $('#dayClock').textContent = fmt(t);
    let i = -1;
    EVENTS.forEach((e, n) => { if (t >= e.t) i = n; });
    showEvent(i);
    items.forEach((li, n) => {
      li.classList.toggle('done', n < i || (n === i && t > EVENTS[n].t + 25));
      li.classList.toggle('now', n === i && t <= EVENTS[n].t + 25);
    });
    const prayed = EVENTS.filter((e, n) => e.kind === 'pray' && n <= i).length;
    $('#scPray').textContent = prayed;
    $('#scWater').textContent = t < 540 ? 0 : Math.min(13, Math.floor((t - 540) / 60) + 1);
    $('#scEyes').textContent = t < 560 ? 0 : Math.min(24, Math.floor((Math.min(t, 1040) - 560) / 20) + 1);
    dayEl.classList.toggle('ended', p > 0.93);
  }

  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      paintThen();
      paintDay();
    });
  };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  paintThen();
  paintDay();

  // ---- strict mode: try to ignore it ----
  const stPop = $('#stPop');
  const stPet = $('#stPet');
  const hold = $('#stHold');
  let nope = 0;
  let stBusy = false;
  const stSay = (t, m) => {
    $('#stTitle').textContent = t;
    $('#stMsg').textContent = m;
  };
  function stReset() {
    nope = 0;
    stBusy = false;
    stPop.classList.remove('done');
    hold.hidden = true;
    hold.style.setProperty('--p', 0);
    stSay('It’s time for Isha', 'I’ll wait right here.');
    draw(stPet, 'wave');
  }
  function stNope() {
    if (stBusy) return;
    nope++;
    const lines = [
      ['Nope.', 'Not until you pray.', 'angry'],
      ['I’m serious.', 'Isha won’t pray itself.', 'angry'],
      ['Okay, okay…', 'In a real emergency, hold Esc (or the button below) for 3 seconds.', 'sad'],
    ];
    const [t, m, mood] = lines[Math.min(nope, 3) - 1];
    stSay(t, m);
    draw(stPet, mood);
    for (const el of [stPop, stPet]) {
      el.classList.remove('shake');
      void el.offsetWidth;
      el.classList.add('shake');
    }
    if (nope >= 3) hold.hidden = false;
    Sfx.pop();
  }
  $('#stX').addEventListener('click', stNope);
  $('#stSkip').addEventListener('click', stNope);
  $('#stPrayed').addEventListener('click', () => {
    if (stBusy) return;
    stBusy = true;
    stPop.classList.add('done');
    stSay('MashaAllah!', 'May Allah accept it.');
    draw(stPet, 'celebrate');
    Sfx.yay();
    const r = stPop.getBoundingClientRect();
    const box = $('.strict-demo').getBoundingClientRect();
    confetti($('#stConfetti'), r.left - box.left + r.width / 2, r.top - box.top + r.height / 2, 60);
    setTimeout(stReset, 4500);
  });
  // holding to escape, with Esc or with the button
  let holdStart = 0;
  let holdRaf = 0;
  function holdStep() {
    const p = Math.min(1, (performance.now() - holdStart) / 3000);
    hold.style.setProperty('--p', p);
    if (p < 1) holdRaf = requestAnimationFrame(holdStep);
    else {
      holdStart = 0;
      stBusy = true;
      stPop.classList.add('done');
      stSay('Fine.', 'I’ll be back in 5 minutes. I’m not mad. (A little mad.)');
      draw(stPet, 'sad');
      Sfx.sad();
      setTimeout(stReset, 4500);
    }
  }
  const holdOn = () => {
    if (hold.hidden || stBusy || holdStart) return;
    holdStart = performance.now();
    holdRaf = requestAnimationFrame(holdStep);
  };
  const holdOff = () => {
    if (!holdStart) return;
    holdStart = 0;
    cancelAnimationFrame(holdRaf);
    hold.style.setProperty('--p', 0);
  };
  hold.addEventListener('pointerdown', holdOn);
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => hold.addEventListener(ev, holdOff));
  let strictInView = false;
  new IntersectionObserver((e) => (strictInView = e[0].isIntersecting), { threshold: 0.4 }).observe($('.strict-demo'));
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !e.repeat && strictInView && $('#bye').hidden) holdOn();
  });
  addEventListener('keyup', (e) => {
    if (e.key === 'Escape') holdOff();
  });

  // ---- little things ----
  $('#playSound').addEventListener('click', () => {
    const w = $('#wave');
    w.classList.add('on');
    Sfx.hello();
    setTimeout(Sfx.pop, 800);
    setTimeout(() => w.classList.remove('on'), 1700);
  });
  const fg = $('#ringFg');
  const num = $('#ringNum');
  const C = 2 * Math.PI * 19;
  let left = 20;
  setInterval(() => {
    if (document.hidden) return;
    left = left <= 0 ? 20 : left - 1;
    num.textContent = left;
    fg.style.strokeDashoffset = `${C * (1 - left / 20)}`;
  }, 1000);
  $('#themeSwitch').addEventListener('click', (e) => {
    const b = e.currentTarget;
    const dark = b.getAttribute('aria-checked') !== 'true';
    b.setAttribute('aria-checked', String(dark));
    $$('[data-theme-img]').forEach((img) => img.classList.toggle('on', img.dataset.themeImg === (dark ? 'dark' : 'light')));
  });

  // ---- download: your pet is waiting ----
  const dlPet = $('#dlPet');
  const dlSay = $('#dlSay');
  const dlArea = $('.download .cta');
  dlArea.addEventListener('mouseenter', () => draw(dlPet, 'happy'));
  dlArea.addEventListener('mouseleave', () => draw(dlPet, 'wave'));
  dlPet.addEventListener('click', () => {
    draw(dlPet, 'celebrate');
    Sfx.hello();
    setTimeout(() => draw(dlPet, 'wave'), 1500);
  });
  function downloaded(os) {
    store.sset('remi-dl', '1');
    draw(dlPet, 'celebrate');
    dlSay.textContent = 'Yay! See you on your desktop.';
    $('#bye').hidden = true;
    if (live.classList.contains('in')) hideLive();
    openDlm(os === 'mac' ? 'mac' : 'win');
  }

  // ---- after a download click: a happy pet, and on Mac the install steps ----
  const dlm = $('#dlm');
  const dlmPet = $('#dlmPet');
  const track = $('#macTrack');
  const steps = $$('.mac-step', track);
  let dlmFocus = null;
  let step = 0;
  function openDlm(os) {
    dlmFocus = document.activeElement;
    dlm.classList.toggle('mac', os === 'mac');
    $('#dlmWin').hidden = os === 'mac';
    $('#dlmMac').hidden = os !== 'mac';
    setLink($('#dlmAgain'), os);
    $('#dlmAgainQ').textContent = os === 'mac' ? 'Download didn’t start?' : 'Store didn’t open?';
    $('#dlmH').textContent = os === 'mac' ? `${chosen.name} is on the way!` : `Yay! ${chosen.name} is coming home!`;
    $('#dlmSub').textContent = os === 'mac' ? 'Your download has started. Here’s how to open Remi the first time.' : 'Remi is waiting for you in the Microsoft Store.';
    dlm.hidden = false;
    draw(dlmPet, 'celebrate');
    setTimeout(() => draw(dlmPet, os === 'mac' ? 'happy' : 'wave'), 1800);
    Sfx.yay();
    if (os === 'mac') goStep(0, true);
    requestAnimationFrame(() => {
      const r = dlmPet.getBoundingClientRect();
      confetti($('#dlmConfetti'), r.left + r.width / 2, r.top + r.height / 2, 70);
    });
    $('#dlmX').focus();
  }
  function closeDlm() {
    dlm.hidden = true;
    dlmFocus?.focus?.();
  }
  function goStep(n, instant) {
    step = Math.max(0, Math.min(steps.length - 1, n));
    track.scrollTo({ left: steps[step].offsetLeft - track.offsetLeft, behavior: instant || reduced ? 'auto' : 'smooth' });
    paintSteps();
  }
  function paintSteps() {
    $$('#macDots i').forEach((d, i) => d.classList.toggle('on', i === step));
    $('#macBack').disabled = step === 0;
    $('#macNext').textContent = step === steps.length - 1 ? 'Got it' : 'Next';
  }
  $('#macNext').addEventListener('click', () => (step === steps.length - 1 ? closeDlm() : goStep(step + 1)));
  $('#macBack').addEventListener('click', () => goStep(step - 1));
  // swiping the steps on a touch screen keeps the dots in step
  let swipeT;
  track.addEventListener('scroll', () => {
    clearTimeout(swipeT);
    swipeT = setTimeout(() => {
      const i = Math.round(track.scrollLeft / track.clientWidth);
      if (i !== step) {
        step = i;
        paintSteps();
      }
    }, 80);
  }, { passive: true });
  $('#dlmX').addEventListener('click', closeDlm);
  $$('[data-dlm-close]').forEach((b) => b.addEventListener('click', closeDlm));
  dlm.addEventListener('click', (e) => {
    if (e.target === dlm) closeDlm();
  });
  addEventListener('keydown', (e) => {
    if (dlm.hidden) return;
    if (e.key === 'Escape') closeDlm();
    if (!$('#dlmMac').hidden && e.key === 'ArrowRight') goStep(step + 1);
    if (!$('#dlmMac').hidden && e.key === 'ArrowLeft') goStep(step - 1);
    if (e.key === 'Tab') {
      // keep focus inside the dialog
      const f = $$('button:not([disabled]), a[href]', dlm).filter((el) => el.offsetParent);
      if (!f.length) return;
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  // ---- a real reminder, for the visitor, after a while on the page ----
  const live = $('#live');
  const livePet = $('#livePet');
  let liveTimer;
  function hideLive() {
    live.classList.remove('in');
    clearInterval(liveTimer);
    setTimeout(() => (live.hidden = true), 700);
  }
  function showLive() {
    if (store.sget('remi-live') || !$('#bye').hidden) return;
    store.sset('remi-live', '1');
    live.hidden = false;
    draw(livePet, 'wave');
    requestAnimationFrame(() => requestAnimationFrame(() => live.classList.add('in')));
  }
  $('#liveStart').addEventListener('click', () => {
    let n = 20;
    $('#liveActions').innerHTML = `<p class="live-ring" id="liveNum">${n}</p>`;
    $('#liveTitle').textContent = 'Look far away…';
    $('#liveMsg').textContent = 'Out of a window, or across the room. I’ll count.';
    draw(livePet, 'happy');
    liveTimer = setInterval(() => {
      n--;
      $('#liveNum').textContent = n;
      if (n > 0) return;
      clearInterval(liveTimer);
      $('#liveTitle').textContent = 'Done! Your eyes thank you.';
      $('#liveMsg').textContent = 'That’s Remi. Imagine this for every prayer.';
      $('#liveActions').innerHTML = '<a class="pbtn pbtn-ink pbtn-sm" href="#download" id="liveGo">Get Remi</a>';
      $('#liveGo').addEventListener('click', hideLive);
      draw(livePet, 'celebrate');
      Sfx.yay();
    }, 1000);
  });
  $('#liveLater').addEventListener('click', () => {
    $('#liveTitle').textContent = 'Okay!';
    $('#liveMsg').textContent = 'That’s what Snooze is for.';
    $('#liveActions').innerHTML = '';
    draw(livePet, 'happy');
    setTimeout(hideLive, 1600);
  });
  $('#liveX').addEventListener('click', hideLive);
  let seen = 0;
  const seenTick = setInterval(() => {
    if (document.hidden) return;
    seen++;
    if (seen >= 45) {
      clearInterval(seenTick);
      showLive();
    }
  }, 1000);

  // ---- leaving already? (computers only, once per visit) ----
  const bye = $('#bye');
  const byePet = $('#byePet');
  const started = Date.now();
  let lastFocus = null;
  function closeBye() {
    bye.hidden = true;
    lastFocus?.focus?.();
  }
  document.addEventListener('mouseout', (e) => {
    if (e.relatedTarget || e.clientY > 4) return;
    if (!matchMedia('(pointer: fine)').matches || Date.now() - started < 12000) return;
    if (store.sget('remi-bye') || store.sget('remi-dl') || !live.hidden && live.classList.contains('in')) return;
    store.sset('remi-bye', '1');
    lastFocus = document.activeElement;
    draw(byePet, 'sad');
    bye.hidden = false;
    $('#byeNo').focus();
  });
  $('#byeNo').addEventListener('click', () => {
    draw(byePet, 'wave');
    $('#bye-h').textContent = 'Okay. Come back soon!';
    $('#byeMsg').textContent = 'I’ll be right here.';
    setTimeout(closeBye, 1300);
  });
  bye.addEventListener('click', (e) => {
    if (e.target === bye) closeBye();
  });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !bye.hidden) closeBye();
  });

  // ---- your pet notices when you switch tabs ----
  const baseTitle = document.title;
  document.addEventListener('visibilitychange', () => {
    document.title = document.hidden ? `${chosen.name} misses you…` : baseTitle;
  });

  // ---- confetti ----
  function confetti(box, x, y, count) {
    if (reduced) return;
    const colors = ['#141414', '#ff9500', '#ffcc00', '#34c759', '#0a84ff', '#af52de', '#ff2d55'];
    for (let i = 0; i < count; i++) {
      const el = document.createElement('i');
      const a = Math.random() * Math.PI * 2;
      const r = 90 + Math.random() * 240;
      el.style.setProperty('--ox', `${x}px`);
      el.style.setProperty('--oy', `${y}px`);
      el.style.setProperty('--x', `${Math.cos(a) * r}px`);
      el.style.setProperty('--y', `${Math.sin(a) * r - 70}px`);
      el.style.setProperty('--r', `${Math.random() * 540 - 270}deg`);
      el.style.background = colors[i % colors.length];
      el.style.animationDelay = `${Math.random() * 0.1}s`;
      box.appendChild(el);
      setTimeout(() => el.remove(), 1900);
    }
  }
})();
