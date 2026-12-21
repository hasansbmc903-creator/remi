(async function () {
  const d = await window.api.alertData();
  if (!d) return;
  const $ = (id) => document.getElementById(id);
  const { toBn, pick, esc } = NP;

  document.body.classList.toggle('compact', !d.strict);
  document.documentElement.dataset.theme = d.theme === 'dark' ? 'dark' : 'light';

  const isTest = d.kind === 'test';
  const isCustom = d.kind === 'custom';
  // the pet talks in Bangla; buttons and labels are in English
  const name = isCustom ? d.title : NP.bnName(d.prayer, d.jummah);
  const enName = isCustom ? d.title : NP.pname(d.prayer, d.jummah);
  const gen = isCustom ? '' : NP.gname(d.prayer, d.jummah);
  const snoozesLeft = d.strict && d.maxSnooze > 0 ? d.maxSnooze - d.snoozes : Infinity;
  const petName = d.petName || Pets.byId(d.pet).name;

  // ---- what the pet says ----
  let title;
  let msg;
  let mood;
  if (isTest) {
    title = `হ্যালো! আমি ${esc(petName)}`;
    msg = 'সময় হলে আমি এভাবেই চলে আসবো।';
    mood = 'wave';
  } else if (isCustom) {
    title = esc(d.title);
    if (d.timerSec > 0 && d.shown < 3) {
      msg = `মাত্র ${fmtSec(d.timerSec)}। শুরু করলে আমি গুনে দেবো।`;
      mood = 'wave';
    } else if (d.shown >= 3) {
      msg = 'এখনো হয়নি? আমি কিন্তু আবার আসবো!';
      mood = 'angry';
    } else if (d.shown === 2) {
      msg = pick(['আবার মনে করিয়ে দিচ্ছি!', 'ভুলে যাওনি তো?']);
      mood = 'angry';
    } else {
      msg = pick(['সময় হয়ে গেছে!', 'এখনই করার সময়।', 'চলো, শুরু করি!']);
      mood = 'wave';
    }
  } else if (snoozesLeft <= 0) {
    title = pick(['আর না! এবার সত্যিই ওঠো', 'অনেক হয়েছে, এখনই যাও']);
    msg = 'নামাজ না পড়া পর্যন্ত আমি এখানেই বসে থাকবো।';
    mood = 'sad';
  } else if (d.shown >= 3) {
    title = pick(['আমি কিন্তু যাবো না!', 'এখনো বসে আছো?']);
    msg = `আগে ${esc(name)}, তারপর সব কাজ।`;
    mood = 'angry';
  } else if (d.shown === 2) {
    title = pick(['আবার আসলাম!', 'ভুলে গেছো নাকি?']);
    msg = `${esc(name)} পড়েছো? ${esc(gen)} সময় চলছে।`;
    mood = 'angry';
  } else if (d.lateMin >= 10) {
    title = `${esc(gen)} ওয়াক্ত চলছে`;
    msg = 'এখনো পড়োনি? চলো, এখনই পড়ে আসি।';
    mood = 'sad';
  } else if (d.jummah) {
    title = 'আজ জুম্মা!';
    msg = 'মসজিদে যাওয়ার সময় হয়েছে।';
    mood = 'wave';
  } else if (d.prayer === 'fajr') {
    title = 'ফজরের সময় হয়েছে';
    msg = 'ঘুমের চেয়ে নামাজ উত্তম। ওঠো!';
    mood = 'wave';
  } else {
    title = pick([`${esc(gen)} ওয়াক্ত হয়ে গেছে!`, `${esc(gen)} সময় হয়ে গেছে`, `কাজ পরে, আগে ${esc(name)}`]);
    msg = pick(['ওঠো এখন, চলো নামাজ পড়ে আসি।', 'একটু বিরতি নাও, ওযু করে নিই।', 'ওঠো ওঠো! আমি অপেক্ষা করছি।']);
    mood = 'wave';
  }

  // icons stay black and white; only the soft background glow keeps the reminder's colour
  const glow = isCustom ? NP.REM[d.icon] || NP.REM.bell : NP.TINT[d.jummah ? 'jummah' : d.prayer] || '#5e5ce6';
  document.body.style.setProperty('--glow', glow);
  const setPet = (m) => ($('pet').innerHTML = Pets.render(d.pet, m));
  const tile = isCustom ? NP.remTile(d.icon) : NP.tile(d.prayer, d.jummah);
  const chipName = isCustom ? (d.interval ? `Every ${NP.fmtDur(d.everyMin * 60000)}` : 'Reminder') : isTest ? 'Remi' : esc(enName);
  $('chip').innerHTML = `${tile}<span>${chipName}</span>`;
  $('when').textContent = d.startTime ? NP.fmtTime(d.startTime) : '';
  $('title').innerHTML = title;
  $('msg').innerHTML = msg;
  setPet(mood);
  // the little sound plays as the speech bubble pops open
  if (d.sound) setTimeout(Sfx.hello, 480);

  // ---- buttons ----
  const actions = $('actions');
  const btn = (cls, html, onClick) => {
    const b = document.createElement('button');
    b.className = `btn ${cls}`;
    b.innerHTML = html;
    b.addEventListener('click', onClick);
    actions.appendChild(b);
    return b;
  };
  const lock = () => actions.querySelectorAll('button').forEach((b) => (b.disabled = true));

  function leave(action) {
    lock();
    document.querySelector('.stage').classList.add('leaving');
    $('pet').classList.remove('enter');
    $('pet').classList.add('leave');
    setTimeout(() => window.api.alertAction(action), 380);
  }

  async function finish(action, lines) {
    lock();
    await window.api.alertAction(action);
    const [t, m] = pick(lines);
    celebrate(t, m);
  }

  if (isTest) {
    btn('btn-primary', 'Got it', () => {
      lock();
      celebrate('দারুণ!', 'তাহলে দেখা হবে সময়মতো।');
      setTimeout(() => window.api.alertAction('ok'), 2200);
    });
  } else {
    if (isCustom && d.timerSec > 0) {
      btn('btn-primary', `${NP.icon('play')}Start · ${fmtSecEn(d.timerSec)}`, startTimer);
    } else if (isCustom) {
      btn('btn-primary', `${NP.icon('check')}Done`, () => finish('done', [['দারুণ!', 'কাজটা হয়ে গেলো।'], ['শাবাশ!', 'তুমি সেরা।']]));
    } else {
      btn('btn-primary', `${NP.icon('check')}Prayed`, () =>
        finish('prayed', [['মাশাআল্লাহ!', 'আল্লাহ কবুল করুন।'], ['আলহামদুলিল্লাহ!', 'খুব খুশি হলাম।'], ['দারুণ!', 'পরের ওয়াক্তে আবার দেখা হবে।']])
      );
    }
    const soft = [];
    if (snoozesLeft > 0) {
      const left = Number.isFinite(snoozesLeft) ? `<small>· ${snoozesLeft} left</small>` : '';
      soft.push(btn('btn-soft btn-snooze', `Snooze ${d.snoozeMin} min ${left}`, () => leave('snooze')));
    }
    if (!d.strict) soft.push(btn('btn-soft btn-ghost', 'Skip', () => leave('dismiss')));
    if (soft.length === 1) soft[0].classList.add('only');
  }

  if (d.strict && !isTest) {
    const label = isCustom ? 'Done' : 'Prayed';
    $('hint').innerHTML = `${NP.icon('shield')}<span>Locked until "${label}" · hold Esc to escape</span>`;
  }

  function fmtSecEn(s) {
    if (s < 60) return `${s} sec`;
    return s % 60 ? `${Math.floor(s / 60)} min ${s % 60} sec` : `${s / 60} min`;
  }
  function fmtSec(s) {
    if (s < 60) return `${toBn(s)} সেকেন্ড`;
    return s % 60 ? `${toBn(Math.floor(s / 60))} মিনিট ${toBn(s % 60)} সেকেন্ড` : `${toBn(s / 60)} মিনিট`;
  }

  // Break timer: a ring counts down, then the pet celebrates and marks it done.
  function startTimer() {
    lock();
    document.querySelector('.stage').classList.add('timing');
    setPet('happy');
    $('title').textContent = d.title;
    $('msg').textContent = 'শেষ হলে আমি জানাবো, শুধু বিশ্রাম নাও';
    $('timer').hidden = false;
    const ring = $('ring');
    const C = 2 * Math.PI * 19;
    ring.style.strokeDasharray = `${C}`;
    const total = d.timerSec;
    const t0 = Date.now();
    const show = (left) => {
      const s = Math.ceil(left);
      $('count').textContent = s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : String(s);
      ring.style.strokeDashoffset = `${C * (1 - left / total)}`;
    };
    show(total);
    const iv = setInterval(() => {
      const left = Math.max(0, total - (Date.now() - t0) / 1000);
      show(left);
      if (left <= 0) {
        clearInterval(iv);
        $('timer').classList.add('finished');
        finish('done', [['শাবাশ!', 'বিরতি শেষ। এবার আবার কাজে ফেরো।'], ['দারুণ!', 'একদম ঠিকমতো বিশ্রাম নিলে।']]);
      }
    }, 100);
  }

  function celebrate(t, m) {
    if (d.sound) Sfx.yay();
    document.querySelector('.stage').classList.add('done');
    setPet('celebrate');
    $('title').textContent = t;
    $('msg').textContent = m;
    const c = $('cloud');
    c.classList.remove('bump');
    void c.offsetWidth;
    c.classList.add('bump');
    const box = $('confetti');
    const colors = ['#1d1d1f', '#ff9500', '#ffcc00', '#34c759', '#0a84ff', '#af52de', '#ff2d55'];
    for (let i = 0; i < 60; i++) {
      const el = document.createElement('i');
      const a = Math.random() * Math.PI * 2;
      const r = 160 + Math.random() * 320;
      el.style.setProperty('--x', `${Math.cos(a) * r}px`);
      el.style.setProperty('--y', `${Math.sin(a) * r - 80}px`);
      el.style.setProperty('--r', `${Math.random() * 540 - 270}deg`);
      el.style.background = colors[i % colors.length];
      el.style.animationDelay = `${Math.random() * 0.12}s`;
      box.appendChild(el);
    }
  }

  // Esc: snooze in normal mode. In strict mode, holding Esc for 3 seconds is the emergency way out.
  let holdTimer = null;
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || isTest) return;
    if (!d.strict) return leave('snooze');
    if (!holdTimer) holdTimer = setTimeout(() => leave('emergency'), 3000);
  });
  document.addEventListener('keyup', (e) => {
    if (e.key === 'Escape' && holdTimer) {
      clearTimeout(holdTimer);
      holdTimer = null;
    }
  });
})();
