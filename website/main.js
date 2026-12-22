// Remi website: download links, live pets and the little interactive demo.
(function () {
  // ---- settings: fill these in once, everything else follows ----
  const REPO = 'hasansbmc903-creator/remi'; // GitHub "owner/name" where releases are published
  const VERSION = '1.0.1';
  const STORE_URL = ''; // Microsoft Store link, once the app is listed

  const latest = REPO ? `https://github.com/${REPO}/releases/latest/download/` : '';
  const LINKS = {
    win: latest && `${latest}Remi-Setup.exe`,
    mac: latest && `${latest}Remi.dmg`,
    releases: REPO ? `https://github.com/${REPO}/releases` : '',
    repo: REPO ? `https://github.com/${REPO}` : '',
  };

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  document.querySelectorAll('[data-version]').forEach((el) => (el.textContent = VERSION));
  $('#year').textContent = new Date().getFullYear();

  // ---- download links, and put the visitor's own system first ----
  // Ask GitHub for the newest published release. Until there is one, the buttons say "coming soon"
  // instead of leading to an error page.
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  // Each system is ready on its own: a release may have the Windows file before the Mac one.
  const ready = { win: false, mac: false };
  $$('[data-dl]').forEach((a) =>
    a.addEventListener('click', (e) => {
      if (ready[a.dataset.dl]) return;
      e.preventDefault();
      if (a.closest('#download')) flash(a);
      else {
        document.getElementById('download').scrollIntoView({ behavior: 'smooth' });
        setTimeout(() => flash($(`.dl-opt[data-dl="${a.dataset.dl}"]`)), 600);
      }
    })
  );
  if (REPO) {
    fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } })
      .then((r) => (r.ok ? r.json() : null))
      .then((rel) => {
        if (!rel || !rel.assets) return;
        const find = (re) => (rel.assets.find((x) => re.test(x.name)) || {}).browser_download_url;
        const urls = { win: find(/\.exe$/i), mac: find(/\.dmg$/i) };
        $$('[data-dl]').forEach((a) => {
          const url = urls[a.dataset.dl];
          if (url) a.href = url;
        });
        ready.win = !!urls.win;
        ready.mac = !!urls.mac;
        const v = String(rel.tag_name || '').replace(/^v/, '');
        if (v) $$('[data-version]').forEach((el) => (el.textContent = v));
      })
      .catch(() => {});
  }
  $$('[data-releases]').forEach((a) => (LINKS.releases ? (a.href = LINKS.releases) : a.removeAttribute('href')));
  $$('[data-repo]').forEach((a) => (LINKS.repo ? (a.href = LINKS.repo) : (a.hidden = true)));
  if (STORE_URL) {
    const s = $('#storeLink');
    s.href = STORE_URL;
    s.hidden = false;
  }
  if (isMac) {
    const cta = $('#heroCta');
    const [win, mac] = [$('[data-dl="win"]', cta), $('[data-dl="mac"]', cta)];
    cta.insertBefore(mac, win);
    mac.classList.replace('btn-soft', 'btn-ink');
    win.classList.replace('btn-ink', 'btn-soft');
  }
  $(`.dl-opt[data-dl="${isMac ? 'mac' : 'win'}"]`).classList.add('primary');

  function flash(el) {
    const em = $('em', el);
    if (!em || em.dataset.busy) return;
    const old = em.textContent;
    em.dataset.busy = '1';
    em.textContent = 'Coming very soon';
    setTimeout(() => {
      em.textContent = old;
      delete em.dataset.busy;
    }, 1800);
  }

  // ---- pets everywhere ----
  const drawPet = (el, mood) => (el.innerHTML = Pets.render(el.dataset.pet, mood || el.dataset.mood || 'normal'));
  $$('[data-pet]').forEach((el) => drawPet(el));
  $$('.pet-card').forEach((card) => {
    const el = $('.pc-pet', card);
    const moods = ['wave', 'happy', 'celebrate'];
    let i = 0;
    card.addEventListener('mouseenter', () => drawPet(el, moods[i++ % moods.length]));
    card.addEventListener('mouseleave', () => drawPet(el, 'normal'));
  });

  // ---- line icons, same as the app ----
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
  };
  $$('[data-icon]').forEach((el) => (el.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[el.dataset.icon] || ''}</svg>`));

  // ---- reveal on scroll ----
  const io = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('in');
          io.unobserve(e.target);
        }
      }),
    { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
  );
  $$('.reveal').forEach((el, i) => {
    el.style.transitionDelay = `${Math.min(i % 6, 5) * 60}ms`;
    io.observe(el);
  });

  // ---- the live demo ----
  const bubble = $('#demoBubble');
  const petEl = $('#demoPet');
  const toast = $('#demoToast');
  const now = new Date();
  $('#demoTime').textContent = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const bump = () => {
    bubble.classList.remove('bump');
    void bubble.offsetWidth;
    bubble.classList.add('bump');
  };
  const say = (t, m) => {
    $('#demoTitle').textContent = t;
    $('#demoMsg').textContent = m;
  };
  function reset() {
    bubble.classList.remove('done');
    say('আসরের সময় হয়ে গেছে', 'ওঠো এখন, চলো নামাজ পড়ে আসি।');
    drawPet(petEl, 'wave');
    petEl.classList.remove('jump');
    void petEl.offsetWidth;
    petEl.classList.add('jump');
    bump();
  }
  $('#demoPrayed').addEventListener('click', () => {
    bubble.classList.add('done');
    say('মাশাআল্লাহ!', 'আল্লাহ কবুল করুন।');
    drawPet(petEl, 'celebrate');
    bump();
    Sfx.yay();
    confetti($('#confetti'));
    setTimeout(reset, 4200);
  });
  $('#demoSnooze').addEventListener('click', () => {
    bubble.classList.add('done');
    say('ঠিক আছে!', '৫ মিনিট পরে আবার আসবো।');
    drawPet(petEl, 'happy');
    bump();
    setTimeout(reset, 3000);
  });
  $('#demoDone').addEventListener('click', () => {
    toast.classList.remove('in');
    setTimeout(() => toast.classList.add('in'), 6000);
  });
  const demoIO = new IntersectionObserver((entries) => {
    if (!entries[0].isIntersecting) return;
    demoIO.disconnect();
    petEl.classList.add('jump');
    setTimeout(() => toast.classList.add('in'), 2200);
  });
  demoIO.observe($('#demo'));

  function confetti(box) {
    const colors = ['#1d1d1f', '#ff9500', '#ffcc00', '#34c759', '#0a84ff', '#af52de', '#ff2d55'];
    for (let i = 0; i < 70; i++) {
      const el = document.createElement('i');
      const a = Math.random() * Math.PI * 2;
      const r = 160 + Math.random() * 340;
      el.style.setProperty('--x', `${Math.cos(a) * r}px`);
      el.style.setProperty('--y', `${Math.sin(a) * r - 90}px`);
      el.style.setProperty('--r', `${Math.random() * 540 - 270}deg`);
      el.style.background = colors[i % colors.length];
      el.style.animationDelay = `${Math.random() * 0.12}s`;
      box.appendChild(el);
      setTimeout(() => el.remove(), 1900);
    }
  }

  // ---- break timer ring ----
  const fg = $('#ringFg');
  const num = $('#ringNum');
  const C = 2 * Math.PI * 19;
  let left = 20;
  setInterval(() => {
    left = left <= 0 ? 20 : left - 1;
    num.textContent = left;
    fg.style.strokeDashoffset = `${C * (1 - left / 20)}`;
  }, 1000);

  // ---- sound sample ----
  $('#playSound').addEventListener('click', (e) => {
    const b = e.currentTarget;
    b.classList.remove('playing');
    void b.offsetWidth;
    b.classList.add('playing');
    Sfx.hello();
    setTimeout(Sfx.pop, 800);
  });

  // ---- light / dark showcase ----
  const seg = $('.seg');
  const thumb = $('.seg-thumb', seg);
  const paintSeg = () => {
    const on = $('[aria-selected="true"]', seg);
    thumb.style.width = `${on.offsetWidth}px`;
    thumb.style.transform = `translateX(${on.offsetLeft - 3}px)`;
  };
  $$('button', seg).forEach((b) =>
    b.addEventListener('click', () => {
      $$('button', seg).forEach((x) => x.setAttribute('aria-selected', String(x === b)));
      $$('[data-shot-img]').forEach((img) => img.classList.toggle('on', img.dataset.shotImg === b.dataset.shot));
      paintSeg();
    })
  );
  if (window.matchMedia('(prefers-color-scheme: dark)').matches) $('[data-shot="dark"]', seg).click();
  requestAnimationFrame(paintSeg);
  window.addEventListener('resize', paintSeg);
})();
