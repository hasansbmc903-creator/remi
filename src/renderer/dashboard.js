(async function () {
  const $ = (id) => document.getElementById(id);
  const { esc, ORDER } = NP;
  const num = (x) => String(x); // the interface uses Latin digits; only the pet talks in Bangla
  const days = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;
  const clone = (o) => JSON.parse(JSON.stringify(o));

  let S = await window.api.getState();
  let cfg = clone(S.config);
  const applyTheme = () => (document.documentElement.dataset.theme = cfg.theme === 'dark' ? 'dark' : 'light');
  applyTheme();
  // Mac says "menu bar" and "login" where Windows says "system tray" and "Windows"
  const IS_MAC = /Mac/.test(navigator.platform);
  const TRAY = IS_MAC ? 'menu bar' : 'system tray';
  if (IS_MAC) {
    document.querySelector('#autoOn').closest('.row').querySelector('.row-title').textContent = 'Open at login';
    $('autoNote').textContent = 'Runs quietly in the menu bar';
  }
  let previewMood = 'wave';

  document.querySelectorAll('[data-i]').forEach((el) => (el.innerHTML = NP.icon(el.dataset.i)));

  // ---------- tabs ----------
  function moveIndicator() {
    const b = document.querySelector('.nav button.active');
    if (b) $('navInd').style.transform = `translateY(${b.offsetTop}px)`;
  }
  function openTab(name) {
    document.querySelectorAll('.nav button').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
    moveIndicator();
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.id === `tab-${name}`));
    document.querySelector('.content').scrollTop = 0;
    TimePicker.close(true);
    if (name === 'pets') requestAnimationFrame(renderMoods);
    if (name === 'reminders') requestAnimationFrame(() => ['edKind', 'edStyle'].forEach((id) => $(id).paint && $(id).paint()));
    if (name === 'settings') requestAnimationFrame(() => $('themeSeg').paint && $('themeSeg').paint());
  }
  document.querySelectorAll('.nav button').forEach((b) => b.addEventListener('click', () => openTab(b.dataset.tab)));
  window.api.onOpenTab(openTab);
  const qTab = new URLSearchParams(location.search).get('tab');
  if (qTab) openTab(qTab);
  moveIndicator();
  document.fonts.ready.then(moveIndicator);

  // ---------- toast ----------
  let toastTimer;
  function toast(text) {
    const t = $('toast');
    t.textContent = text;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 1600);
  }

  // ---------- saving ----------
  let saveTimer;
  function queueSave(msg = 'Saved') {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => save(msg), 350);
  }
  async function save(msg) {
    const res = await window.api.saveConfig(cfg);
    for (const id of ['timeErrors', 'setErrors']) {
      $(id).hidden = res.ok;
      $(id).innerHTML = res.ok ? '' : res.errors.map(esc).join('<br>');
    }
    if (!res.ok) return;
    S = res.state;
    cfg = clone(S.config);
    syncSteppers();
    renderReminders();
    renderLive();
    if (msg) toast(msg);
  }

  // ---------- HOME ----------
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  function sayFor(mood) {
    const act = S.active;
    switch (mood) {
      case 'happy':
        return 'আজকে এখন পর্যন্ত সব ঠিকঠাক। খুব খুশি লাগছে!';
      case 'sad':
        return 'আজকে একটা মিস হয়ে গেছে... পরেরটা মিস করো না, প্লিজ।';
      case 'sleepy':
        return 'ঘুম পাচ্ছে... ফজরে দেখা হবে।';
      case 'wave':
        return act ? `${NP.gname(act.id, act.jummah)} ওয়াক্ত চলছে! পড়েছো?` : 'হ্যালো!';
      default:
        return cfg.prayersOn === false ? 'সময় হলে আমি ঠিক মনে করিয়ে দেবো।' : 'সব ঠিক আছে। সময় হলে আমি ডাকবো।';
    }
  }

  const BELL = `<span class="tile" style="background:#007aff">${NP.icon('bell')}</span>`;
  const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const daysText = (days) =>
    days.length === 7 ? 'Every day' : days.length === 0 ? 'No days' : [...days].sort().map((d) => DAY_SHORT[d]).join(', ');

  function renderCustomHome(now) {
    const list = S.customToday;
    $('customHome').hidden = list.length === 0;
    const box = $('customTodayList');
    box.innerHTML = '';
    for (const r of list) {
      const row = document.createElement('div');
      row.className = 'row';
      const meta =
        r.kind === 'interval'
          ? `Every ${fmtEvery(r.everyMin)}${r.next && !S.pauseUntil ? ` · next ${NP.fmtTime(r.next)}` : ''}`
          : NP.fmtTime(r.start);
      row.innerHTML = `${NP.remTile(r.icon)}<div class="row-text"><div class="row-title">${esc(r.title)}</div></div><span class="meta">${meta}</span>`;
      const b = document.createElement('button');
      if (r.kind === 'interval') {
        b.className = `status count ${r.count ? 'prayed' : 'later'}`;
        b.textContent = r.count ? `${r.count}× today` : 'Not yet';
        b.disabled = true;
      } else {
        const later = r.start > now && !r.done;
        b.className = `status ${later ? 'later' : r.done ? 'prayed' : ''}${popKey === `c:${r.id}` ? ' pop' : ''}`;
        b.textContent = later ? 'Upcoming' : r.done ? 'Done' : 'Mark';
        b.disabled = later;
        b.addEventListener('click', async () => {
          popKey = `c:${r.id}`;
          await window.api.setStatus(r.date, `c:${r.id}`, r.done ? null : 'done');
          if (!r.done) reactHome('celebrate', 'দারুণ! কাজটা হয়ে গেলো।');
          await refresh();
        });
      }
      row.appendChild(b);
      box.appendChild(row);
    }
    $('customCount').textContent = S.pauseUntil ? `Paused until ${NP.fmtTime(S.pauseUntil)}` : `${list.length} today`;
  }

  let homeMoodOverride = null;
  let popKey = null;
  function renderHome() {
    const mood = homeMoodOverride || S.stats.mood;
    const petName = cfg.petName || Pets.byId(cfg.pet).name;
    $('heroPet').innerHTML = Pets.render(cfg.pet, mood);
    $('brandPet').innerHTML = Pets.render(cfg.pet, 'normal');
    if (!homeMoodOverride) $('petSay').textContent = sayFor(mood);
    $('petLabel').textContent = petName;
    const d = new Date(S.now);
    $('dateLine').textContent = `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`;

    const now = Date.now();
    const act = S.active && S.active.status !== 'prayed' ? S.active : null;
    const box = $('nextBox');
    const nc = S.pauseUntil ? null : S.customToday
      .map((r) => ({ ...r, at: r.kind === 'interval' ? r.next : !r.done && r.start > now ? r.start : null }))
      .filter((r) => r.at)
      .sort((a, b) => a.at - b.at)[0];
    if (nc) nc.start = nc.at;
    const useCustom = !act && nc && (!S.next || nc.start < S.next.start);
    const it = act || (useCustom ? null : S.next);
    box.classList.toggle('now', !!act);
    if (useCustom) {
      $('nextLabel').textContent = 'Next reminder';
      $('nextTile').innerHTML = NP.remTile(nc.icon);
      $('nextName').textContent = nc.title;
      $('nextTime').textContent = NP.fmtTime(nc.start);
      $('nextCount').textContent = `in ${NP.fmtDur(nc.start - now)}`;
    } else if (it) {
      $('nextLabel').textContent = act ? 'Now' : 'Next prayer';
      $('nextTile').innerHTML = NP.tile(it.id, it.jummah);
      $('nextName').textContent = NP.pname(it.id, it.jummah);
      $('nextTime').textContent = act ? `Ends at ${NP.fmtTime(act.end)}` : NP.fmtTime(it.start);
      $('nextCount').textContent = act ? `${NP.fmtDur(act.end - now)} left` : `in ${NP.fmtDur(it.start - now)}`;
    } else {
      $('nextLabel').textContent = 'Next reminder';
      $('nextTile').innerHTML = '';
      $('nextName').textContent = 'None';
      $('nextTime').textContent = 'All reminders are off';
      $('nextCount').textContent = '';
    }

    const list = $('todayList');
    list.innerHTML = '';
    for (const i of S.instances) {
      const row = document.createElement('div');
      const isCurrent = S.active && S.active.id === i.id && S.active.date === i.date;
      row.className = `row${isCurrent ? ' current' : ''}${i.enabled ? '' : ' off'}`;
      const later = i.start > now;
      const st = i.status;
      row.innerHTML = `${NP.tile(i.id, i.jummah)}<div class="row-text"><div class="row-title">${NP.pname(i.id, i.jummah)}</div></div><span class="meta">${NP.fmtTime(i.start)}</span>`;
      const b = document.createElement('button');
      b.className = `status ${later && !st ? 'later' : st || ''}${popKey === `${i.date}:${i.id}` ? ' pop' : ''}`;
      b.textContent = later && !st ? 'Upcoming' : st === 'prayed' ? 'Prayed' : st === 'missed' ? 'Missed' : 'Mark';
      b.disabled = later && !st;
      b.addEventListener('click', async () => {
        const nextSt = st === 'prayed' ? 'missed' : st === 'missed' ? null : 'prayed';
        popKey = `${i.date}:${i.id}`;
        await window.api.setStatus(i.date, i.id, nextSt);
        if (nextSt === 'prayed') reactHome('celebrate', 'মাশাআল্লাহ! আল্লাহ কবুল করুন।');
        await refresh();
      });
      row.appendChild(b);
      list.appendChild(row);
    }
    $('prayerHome').hidden = cfg.prayersOn === false;
    renderCustomHome(now);
    $('todayCount').textContent = `${S.stats.todayDone} / ${S.stats.todayTotal} prayed`;

    $('sStreak').textContent = days(S.stats.streak);
    $('sBest').textContent = days(S.stats.best);
    const known = S.stats.prayed30 + S.stats.missed30;
    $('sPct').textContent = known ? `${num(Math.round((S.stats.prayed30 / known) * 100))}%` : '—';

    $('sideFoot').innerHTML = `Strict mode: <b>${cfg.strict.enabled ? 'On' : 'Off'}</b><br>Closing this window keeps Remi running in the ${TRAY}.`;
  }

  let reactTimer;
  function reactHome(mood, text) {
    homeMoodOverride = mood;
    $('petSay').textContent = text;
    const bub = $('petSay');
    bub.classList.remove('pop');
    void bub.offsetWidth;
    bub.classList.add('pop');
    renderHome();
    clearTimeout(reactTimer);
    reactTimer = setTimeout(() => {
      homeMoodOverride = null;
      renderHome();
    }, 2200);
  }
  const pokes = [
    ['happy', 'হিহি, সুড়সুড়ি লাগে!'],
    ['celebrate', 'ইয়েএ! খেলবে?'],
    ['angry', 'উফ! খোঁচা দিও না।'],
    ['happy', 'আমি তোমার নামাজের বন্ধু।'],
  ];
  $('heroPet').addEventListener('click', () => reactHome(...NP.pick(pokes)));
  $('homeTest').addEventListener('click', () => window.api.testAlert());

  // ---------- TIMES ----------
  const tl = $('timesList');
  for (const id of ORDER) {
    const row = document.createElement('div');
    row.className = 'row';
    row.innerHTML = `${NP.tile(id)}<div class="row-text"><div class="row-title">${NP.NAMES[id]}</div></div>
      <input type="time" class="time-in" data-p="${id}">
      <label class="switch"><input type="checkbox" data-pe="${id}"><span></span></label>`;
    tl.appendChild(row);
  }
  $('sunriseTile').innerHTML = `<span class="tile" style="background:${NP.TINT.sunrise}">${NP.icon('sunrise')}</span>`;
  $('jummahTile').innerHTML = NP.tile('zuhr', true);

  function fillTimes() {
    for (const id of ORDER) {
      tl.querySelector(`[data-p="${id}"]`).value = cfg.prayers[id].time;
      tl.querySelector(`[data-pe="${id}"]`).checked = cfg.prayers[id].enabled;
    }
    $('sunrise').value = cfg.sunrise;
    $('jummahTime').value = cfg.jummah.time;
    $('jummahOn').checked = cfg.jummah.enabled;
    $('jummahTime').disabled = !cfg.jummah.enabled;
    $('prayersOn').checked = cfg.prayersOn !== false;
    $('prayerSettings').classList.toggle('off', cfg.prayersOn === false);
  }
  $('prayersOn').addEventListener('change', (e) => {
    cfg.prayersOn = e.target.checked;
    $('prayerSettings').classList.toggle('off', !e.target.checked);
    save(e.target.checked ? 'Prayer reminders on' : 'Prayer reminders off');
  });
  tl.addEventListener('input', (e) => {
    const p = e.target.dataset.p;
    const pe = e.target.dataset.pe;
    if (p && e.target.value) cfg.prayers[p].time = e.target.value;
    if (pe) cfg.prayers[pe].enabled = e.target.checked;
    queueSave();
  });
  const timeIn = (id, set) =>
    $(id).addEventListener('input', (e) => {
      if (e.target.value) set(e.target.value);
      queueSave();
    });
  timeIn('sunrise', (v) => (cfg.sunrise = v));
  timeIn('jummahTime', (v) => (cfg.jummah.time = v));
  timeIn('sehri', (v) => (cfg.ramadan.sehri = v));
  timeIn('iftar', (v) => (cfg.ramadan.iftar = v));
  $('jummahOn').addEventListener('change', (e) => {
    cfg.jummah.enabled = e.target.checked;
    $('jummahTime').disabled = !e.target.checked;
    TimePicker.sync($('jummahTime'));
    queueSave();
  });

  if (!cfg.onboarded) {
    $('welcome').hidden = false;
    $('welcomePet').innerHTML = Pets.render(cfg.pet, 'wave');
    cfg.onboarded = true;
    save(null);
  }

  // ---------- CUSTOM REMINDERS ----------
  const EVERY = [5, 10, 15, 20, 25, 30, 45, 60, 90, 120, 180, 240, 360];
  const TIMER = [0, 10, 20, 30, 45, 60, 120, 300, 600];
  const ICON_LIST = Object.keys(NP.REM);
  const fmtEvery = (m) => NP.fmtDur(m * 60000);
  const fmtTimer = (s) => (s === 0 ? 'Off' : s < 60 ? `${s} sec` : `${Math.round(s / 60)} min`);
  const remSummary = (r) =>
    r.kind === 'interval'
      ? `Every ${fmtEvery(r.everyMin)} · ${NP.fmtTime(r.from)} to ${NP.fmtTime(r.to)} · ${daysText(r.days)}`
      : `${NP.fmtTime(r.time)} · ${daysText(r.days)}`;

  const TEMPLATES = [
    { title: 'Drink water', icon: 'drop', kind: 'interval', everyMin: 60, from: '09:00', to: '23:00', style: 'popup', timerSec: 0 },
    { title: 'Look away', icon: 'eye', kind: 'interval', everyMin: 20, from: '09:00', to: '23:00', style: 'popup', timerSec: 20, sub: 'Every 20 min · 20 sec' },
    { title: 'Take a short walk', icon: 'walk', kind: 'interval', everyMin: 60, from: '10:00', to: '22:00', style: 'popup', timerSec: 0 },
    { title: 'Sit up straight', icon: 'heart', kind: 'interval', everyMin: 30, from: '09:00', to: '23:00', style: 'banner', timerSec: 0 },
    { title: 'Take medicine', icon: 'pill', kind: 'time', time: '22:00', style: 'popup', timerSec: 0 },
    { title: 'Time for bed', icon: 'moon', kind: 'time', time: '23:30', style: 'popup', timerSec: 0 },
  ];
  const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
  const blank = () => ({ id: null, title: '', icon: 'bell', kind: 'interval', time: '09:00', everyMin: 60, from: '09:00', to: '23:00', days: [...ALL_DAYS], style: 'popup', timerSec: 0 });
  let ed = blank();
  let newId = null;

  // generic segmented control with a sliding thumb
  function segmented(box, opts, get, set) {
    box.innerHTML = '<span class="seg-thumb"></span>';
    for (const [val, label] of opts) {
      const b = document.createElement('button');
      b.textContent = label;
      b.dataset.v = val;
      b.addEventListener('click', () => {
        set(val);
        paint();
      });
      box.appendChild(b);
    }
    function paint() {
      box.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v === get()));
      const on = box.querySelector('button.on');
      const th = box.querySelector('.seg-thumb');
      if (on && on.offsetWidth) {
        th.style.width = `${on.offsetWidth}px`;
        th.style.transform = `translate(${on.offsetLeft}px, ${on.offsetTop - 3}px)`;
      }
    }
    box.paint = paint;
    return paint;
  }

  // stepper over a fixed list of values
  function listStepper(el, list, get, set, fmtV) {
    el.innerHTML = '<span class="val"></span><span class="seg"><button data-d="-1" aria-label="Decrease">−</button><button data-d="1" aria-label="Increase">+</button></span>';
    el.addEventListener('click', (e) => {
      const d = Number(e.target.dataset.d);
      if (!d) return;
      let i = list.indexOf(get());
      if (i < 0) i = list.findIndex((v) => v >= get());
      i = Math.max(0, Math.min(list.length - 1, i + d));
      set(list[i]);
      paint();
      const v = el.querySelector('.val');
      v.classList.remove('bump');
      void v.offsetWidth;
      v.classList.add('bump');
    });
    function paint() {
      el.querySelector('.val').textContent = fmtV(get());
      el.querySelector('[data-d="-1"]').disabled = get() <= list[0];
      el.querySelector('[data-d="1"]').disabled = get() >= list[list.length - 1];
    }
    el.paint = paint;
    return paint;
  }

  function renderTemplates() {
    const g = $('tplGrid');
    g.innerHTML = '';
    for (const t of TEMPLATES) {
      const c = document.createElement('button');
      c.className = 'tpl';
      const sub = t.sub || (t.kind === 'interval' ? `Every ${fmtEvery(t.everyMin)}` : NP.fmtTime(t.time));
      c.innerHTML = `${NP.remTile(t.icon)}<span class="tpl-text"><span class="tpl-title">${t.title}</span><span class="tpl-sub">${sub}</span></span><span class="tpl-plus">+</span>`;
      // a template fills in the form; you can still change anything before adding it
      c.addEventListener('click', () => {
        const { sub: _s, ...rest } = t;
        ed = { ...blank(), ...rest };
        renderEditor();
        $('editor').classList.remove('flash');
        void $('editor').offsetWidth;
        $('editor').classList.add('flash');
        $('editor').scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      g.appendChild(c);
    }
  }

  function renderEditor() {
    const editing = !!ed.id;
    $('edHead').textContent = editing ? 'Edit reminder' : 'New reminder';
    $('edSave').textContent = editing ? 'Save' : 'Add';
    $('edDelete').hidden = !editing;
    $('tplWrap').hidden = editing;
    $('edTitle').value = ed.title;
    $('edTile').innerHTML = NP.remTile(ed.icon);
    $('edIcons').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.ic === ed.icon));
    $('edTime').value = ed.time;
    $('edFrom').value = ed.from;
    $('edTo').value = ed.to;
    ['edTime', 'edFrom', 'edTo'].forEach((id) => TimePicker.sync($(id)));
    $('edDays').querySelectorAll('button').forEach((b) => b.classList.toggle('on', ed.days.includes(Number(b.dataset.d))));
    $('editor').querySelectorAll('[data-show]').forEach((row) => {
      const k = row.dataset.show;
      row.hidden = k === 'popup' ? ed.style !== 'popup' : k !== ed.kind;
    });
    $('edStyleSub').textContent = ed.style === 'popup' ? 'Your pet comes to the middle of the screen' : 'A small notification in the corner that stays out of your way';
    $('edKind').paint();
    $('edStyle').paint();
    $('edEvery').paint();
    $('edTimer').paint();
  }

  function initEditor() {
    const ip = $('edIcons');
    for (const ic of ICON_LIST) {
      const b = document.createElement('button');
      b.dataset.ic = ic;
      b.innerHTML = NP.remTile(ic, 'sm');
      b.addEventListener('click', () => {
        ed.icon = ic;
        renderEditor();
      });
      ip.appendChild(b);
    }
    const dd = $('edDays');
    DAY_SHORT.forEach((label, i) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.dataset.d = i;
      b.addEventListener('click', () => {
        ed.days = ed.days.includes(i) ? ed.days.filter((d) => d !== i) : [...ed.days, i];
        renderEditor();
      });
      dd.appendChild(b);
    });
    segmented($('edKind'), [['interval', 'Interval'], ['time', 'At a time']], () => ed.kind, (v) => ((ed.kind = v), renderEditor()));
    segmented($('edStyle'), [['popup', 'Pet popup'], ['banner', 'Notification']], () => ed.style, (v) => ((ed.style = v), renderEditor()));
    listStepper($('edEvery'), EVERY, () => ed.everyMin, (v) => (ed.everyMin = v), fmtEvery);
    listStepper($('edTimer'), TIMER, () => ed.timerSec, (v) => (ed.timerSec = v), fmtTimer);
    $('edTitle').addEventListener('input', (e) => (ed.title = e.target.value));
    $('edTitle').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') $('edSave').click();
    });
    $('edTime').addEventListener('input', (e) => e.target.value && (ed.time = e.target.value));
    $('edFrom').addEventListener('input', (e) => e.target.value && (ed.from = e.target.value));
    $('edTo').addEventListener('input', (e) => e.target.value && (ed.to = e.target.value));
    $('edSave').addEventListener('click', () => {
      const title = ed.title.trim();
      if (!title) {
        $('edTitle').focus();
        toast('Type what to remind you about first');
        return;
      }
      if (!ed.days.length) {
        toast('Pick at least one day');
        return;
      }
      const item = { ...ed, title, enabled: true };
      if (ed.id) {
        const i = cfg.custom.findIndex((x) => x.id === ed.id);
        if (i >= 0) cfg.custom[i] = { ...cfg.custom[i], ...item };
        newId = ed.id;
      } else {
        newId = Math.random().toString(36).slice(2, 10);
        cfg.custom.push({ ...item, id: newId });
      }
      const msg = ed.id ? 'Saved' : 'Reminder added';
      closeEditor();
      save(msg);
    });
    $('edCancel').addEventListener('click', closeEditor);
    $('edClose').addEventListener('click', closeEditor);
    $('sheetBack').addEventListener('mousedown', (e) => {
      if (e.target === $('sheetBack')) closeEditor();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !$('sheetBack').hidden && !document.querySelector('.tp-pop')) closeEditor();
    });
    $('sheetBody').addEventListener('scroll', () => TimePicker.close(true));
    $('edDelete').addEventListener('click', () => {
      cfg.custom = cfg.custom.filter((x) => x.id !== ed.id);
      closeEditor();
      save('Deleted');
    });
    $('addRem').addEventListener('click', () => openEditor());
    renderEditor();
  }

  // The form lives in a sheet: "+ New reminder" or a click on a reminder opens it.
  let sheetTimer = null;
  function openEditor(r) {
    clearTimeout(sheetTimer);
    ed = r ? { ...blank(), ...JSON.parse(JSON.stringify(r)) } : blank();
    renderEditor();
    const back = $('sheetBack');
    back.hidden = false;
    $('sheetBody').scrollTop = 0;
    requestAnimationFrame(() => {
      back.classList.add('open');
      ['edKind', 'edStyle'].forEach((id) => $(id).paint && $(id).paint());
      TimePicker.syncAll();
      if (!r) $('edTitle').focus();
    });
  }
  function closeEditor() {
    TimePicker.close(true);
    const back = $('sheetBack');
    back.classList.remove('open');
    ed = blank();
    renderReminders();
    sheetTimer = setTimeout(() => {
      back.hidden = true;
      renderEditor();
    }, 260);
  }

  function renderPause() {
    const card = $('pauseCard');
    const until = S.pauseUntil;
    if (until) {
      card.className = 'card pause-card on';
      card.innerHTML = `<span class="pause-dot"></span><div class="row-text"><div class="row-title">Reminders paused</div><div class="row-sub">No reminders until ${NP.fmtTime(until)}</div></div><button class="btn btn-gray" data-p="0">Resume</button>`;
    } else {
      card.className = 'card pause-card';
      card.innerHTML = `<div class="row-text"><div class="row-title">Need a break?</div><div class="row-sub">Keep reminders quiet during a meeting or a game</div></div><div class="pause-btns"><button data-p="30">30 min</button><button data-p="60">1 hr</button><button data-p="120">2 hr</button></div>`;
    }
    card.querySelectorAll('[data-p]').forEach((b) =>
      b.addEventListener('click', async () => {
        const m = Number(b.dataset.p);
        S = await window.api.pauseCustom(m);
        renderPause();
        toast(m ? `Paused for ${fmtEvery(m)}` : 'Reminders resumed');
      })
    );
  }

  function renderReminders() {
    const box = $('remList');
    box.innerHTML = '';
    $('remCount').textContent = cfg.custom.length ? `${cfg.custom.length}` : '';
    $('pauseCard').hidden = !cfg.custom.length;
    if (!cfg.custom.length) {
      box.innerHTML = `<div class="empty-state">${Pets.render(cfg.pet, 'wave')}<div class="row-title">No reminders yet</div><div class="row-sub">Water, eye breaks, medicine… add your first one.</div><button class="btn btn-blue" id="emptyAdd">${NP.icon('plus')}New reminder</button></div>`;
      $('emptyAdd').addEventListener('click', () => openEditor());
      return;
    }
    const todayMap = Object.fromEntries((S.customToday || []).map((r) => [r.id, r]));
    const key = (r) => (r.kind === 'interval' ? r.from : r.time);
    for (const r of [...cfg.custom].sort((a, b) => key(a).localeCompare(key(b)))) {
      const row = document.createElement('div');
      row.className = `row rem-row${r.enabled ? '' : ' off-soft'}${r.id === newId ? ' new' : ''}${ed.id === r.id ? ' editing' : ''}`;
      const t = todayMap[r.id];
      const badge = t && r.kind === 'interval' && t.count ? `<span class="count-pill">${t.count}× today</span>` : t && t.done ? '<span class="count-pill">Done today</span>' : '';
      row.innerHTML = `${NP.remTile(r.icon)}<div class="row-text"><div class="row-title">${esc(r.title)}${r.timerSec && r.style === 'popup' ? `<span class="mini-tag">${fmtTimer(r.timerSec)}</span>` : ''}${r.style === 'banner' ? '<span class="mini-tag">Notification</span>' : ''}</div><div class="rem-days">${remSummary(r)}</div></div>${badge}`;
      const sw = document.createElement('label');
      sw.className = 'switch';
      sw.innerHTML = `<input type="checkbox" ${r.enabled ? 'checked' : ''}><span></span>`;
      sw.addEventListener('click', (e) => e.stopPropagation());
      sw.querySelector('input').addEventListener('change', (e) => {
        const x = cfg.custom.find((y) => y.id === r.id);
        if (x) x.enabled = e.target.checked;
        save(e.target.checked ? 'Turned on' : 'Turned off');
      });
      row.appendChild(sw);
      row.addEventListener('click', () => openEditor(r));
      box.appendChild(row);
    }
    renderPause();
  }

  // ---------- PETS ----------
  function renderPets() {
    const grid = $('petGrid');
    grid.innerHTML = '';
    for (const p of Pets.LIST) {
      const sel = cfg.pet === p.id;
      const card = document.createElement('div');
      card.className = `pet-card${sel ? ' sel' : ''}`;
      card.innerHTML = `<span class="pc-check">${NP.icon('check')}</span><div class="pc-pet">${Pets.render(p.id, 'normal')}</div>
        <div class="pc-name">${p.name}</div><div class="pc-desc">${p.type} · ${p.desc}</div>`;
      const art = card.querySelector('.pc-pet');
      card.addEventListener('mouseenter', () => (art.innerHTML = Pets.render(p.id, 'wave')));
      card.addEventListener('mouseleave', () => (art.innerHTML = Pets.render(p.id, 'normal')));
      card.addEventListener('click', () => {
        if (cfg.pet === p.id) return;
        const oldDefault = Pets.byId(cfg.pet).name;
        if (!cfg.petName || cfg.petName === oldDefault) cfg.petName = p.name;
        cfg.pet = p.id;
        $('petName').value = cfg.petName;
        renderPets();
        renderHome();
        save(`${cfg.petName} is now your pet`);
      });
      grid.appendChild(card);
    }
    $('ppPet').innerHTML = Pets.render(cfg.pet, previewMood);
  }
  const MOOD_LABEL = { normal: 'Idle', wave: 'Calling', happy: 'Happy', celebrate: 'Party', sad: 'Sad', angry: 'Grumpy', sleepy: 'Sleepy' };
  function renderMoods() {
    const box = $('moods');
    if (!box.childElementCount) {
      box.innerHTML = '<span class="seg-thumb"></span>';
      for (const m of Pets.MOODS) {
        const b = document.createElement('button');
        b.textContent = MOOD_LABEL[m];
        b.dataset.m = m;
        b.addEventListener('click', () => {
          previewMood = m;
          renderMoods();
          const pp = $('ppPet');
          pp.innerHTML = Pets.render(cfg.pet, previewMood);
          pp.classList.remove('swap');
          void pp.offsetWidth;
          pp.classList.add('swap');
        });
        box.appendChild(b);
      }
    }
    box.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.m === previewMood));
    const on = box.querySelector('button.on');
    const th = box.querySelector('.seg-thumb');
    if (on && on.offsetWidth) {
      th.style.width = `${on.offsetWidth}px`;
      th.style.transform = `translate(${on.offsetLeft}px, ${on.offsetTop - 3}px)`;
    }
  }
  $('petName').addEventListener('input', (e) => {
    cfg.petName = e.target.value.trim();
    renderHome();
    queueSave();
  });

  // ---------- SETTINGS ----------
  const STEP = {
    snoozeMin: { get: () => cfg.snoozeMin, set: (v) => (cfg.snoozeMin = v) },
    maxSnooze: { get: () => cfg.strict.maxSnooze, set: (v) => (cfg.strict.maxSnooze = v) },
    preMin: { get: () => cfg.preReminderMin, set: (v) => (cfg.preReminderMin = v) },
    sehriBefore: { get: () => cfg.ramadan.sehriBeforeMin, set: (v) => (cfg.ramadan.sehriBeforeMin = v) },
  };
  function fmtStep(el, v) {
    const k = el.dataset.k;
    if (k === 'maxSnooze' && v === 0) return 'No limit';
    if (k === 'preMin' && v === 0) return 'Off';
    return `${v} ${el.dataset.unit}`;
  }
  document.querySelectorAll('.stepper[data-k]').forEach((el) => {
    el.innerHTML = '<span class="val"></span><span class="seg"><button data-d="-1" aria-label="Decrease">−</button><button data-d="1" aria-label="Increase">+</button></span>';
    el.addEventListener('click', (e) => {
      const d = Number(e.target.dataset.d);
      if (!d) return;
      const s = STEP[el.dataset.k];
      const step = Number(el.dataset.step || 1);
      const v = Math.min(Number(el.dataset.max), Math.max(Number(el.dataset.min), s.get() + d * step));
      s.set(v);
      syncSteppers();
      const val = el.querySelector('.val');
      val.classList.remove('bump');
      void val.offsetWidth;
      val.classList.add('bump');
      queueSave();
    });
  });
  function syncSteppers() {
    document.querySelectorAll('.stepper[data-k]').forEach((el) => {
      const v = STEP[el.dataset.k].get();
      el.querySelector('.val').textContent = fmtStep(el, v);
      el.querySelector('[data-d="-1"]').disabled = v <= Number(el.dataset.min);
      el.querySelector('[data-d="1"]').disabled = v >= Number(el.dataset.max);
    });
  }
  function fillSettings() {
    $('strictOn').checked = cfg.strict.enabled;
    $('autoOn').checked = cfg.autostart;
    $('soundOn').checked = cfg.sound !== false;
    $('ramOn').checked = cfg.ramadan.enabled;
    $('sehri').value = cfg.ramadan.sehri;
    $('iftar').value = cfg.ramadan.iftar;
    $('petName').value = cfg.petName;
    syncSteppers();
    syncSettingsState();
    if (!S.isPackaged) $('autoNote').textContent += ' (works in the installed app)';
    if (S.isStore) {
      // Store build: Windows keeps this switch in Settings → Apps → Startup
      $('autoOn').closest('.switch').hidden = true;
      $('autoNote').textContent = 'Turn this on or off in Windows Settings → Apps → Startup';
    }
  }
  function syncSettingsState() {
    $('maxSnoozeRow').classList.toggle('off', !cfg.strict.enabled);
    document.querySelectorAll('.row.ram').forEach((r) => r.classList.toggle('off', !cfg.ramadan.enabled));
  }
  $('strictOn').addEventListener('change', (e) => {
    cfg.strict.enabled = e.target.checked;
    syncSettingsState();
    save(e.target.checked ? 'Strict mode on' : 'Strict mode off');
  });
  $('autoOn').addEventListener('change', (e) => {
    cfg.autostart = e.target.checked;
    save();
  });
  segmented(
    $('themeSeg'),
    [['light', 'Light'], ['dark', 'Dark']],
    () => cfg.theme || 'light',
    (v) => {
      cfg.theme = v;
      applyTheme();
      save(v === 'dark' ? 'Dark mode' : 'Light mode');
    }
  );
  $('soundTry').addEventListener('click', () => {
    Sfx.hello();
    setTimeout(Sfx.pop, 900);
    setTimeout(Sfx.yay, 1700);
  });
  $('soundOn').addEventListener('change', (e) => {
    cfg.sound = e.target.checked;
    if (cfg.sound) Sfx.hello();
    save(cfg.sound ? 'Sound on' : 'Sound off');
  });
  $('ramOn').addEventListener('change', (e) => {
    cfg.ramadan.enabled = e.target.checked;
    syncSettingsState();
    save(e.target.checked ? 'Ramadan mode on' : 'Ramadan mode off');
  });
  $('testAlert').addEventListener('click', () => window.api.testAlert());
  // ---------- SUPPORT ----------
  $('supportPet').innerHTML = Pets.render(cfg.pet, 'celebrate');
  $('appVersion').textContent = num(S.version || '');
  $('supportBtn').querySelectorAll('[data-i]').forEach((el) => (el.innerHTML = NP.icon(el.dataset.i)));
  $('supportBtn').addEventListener('click', () => {
    window.api.openSupport();
    toast('Opening in your browser… thank you!');
  });
  $('openData').addEventListener('click', () => window.api.openDataFolder());
  $('updBtn').addEventListener('click', async () => {
    const u = S.update || {};
    if (u.status === 'ready') {
      toast('Updating… Remi will reopen');
      window.api.installUpdate();
    } else {
      S = await window.api.checkUpdate();
      renderUpdate();
    }
  });
  $('testPeek').addEventListener('click', () => window.api.testPeek());

  // ---------- STATS ----------
  function renderStats() {
    const st = S.stats;
    $('tStreak').textContent = days(st.streak);
    $('tBest').textContent = days(st.best);
    $('tPrayed').textContent = `${st.prayed30}`;
    $('tMissed').textContent = `${st.missed30}`;
    let html = '';
    for (const id of ORDER) {
      html += `<div class="lbl">${NP.NAMES[id]}</div>`;
      for (const d of st.last30) {
        const s = d.s[id] || '';
        html += `<div class="cell ${s}${d.date === S.today ? ' today' : ''}" title="${d.date}"></div>`;
      }
    }
    html += '<div></div>';
    st.last30.forEach((d, idx) => {
      const show = idx % 5 === 0 || d.date === S.today;
      html += `<div class="day">${show ? num(Number(d.date.slice(8))) : ''}</div>`;
    });
    $('heat').innerHTML = html;
  }

  // ---------- refresh ----------
  function renderUpdate() {
    const u = S.update || {};
    $('updRow').hidden = !u.enabled;
    if (!u.enabled) return;
    const v = num(u.version || '');
    const text = {
      checking: ['Checking for a new version…', null],
      downloading: [`Downloading version ${v}… ${u.percent || 0}%`, null],
      ready: [`Version ${v} is ready. It installs when Remi restarts.`, 'Update now'],
      latest: ['You have the latest version.', 'Check again'],
      error: ["Couldn't check right now. Remi will try again later.", 'Check again'],
      idle: ['Remi checks for new versions on its own.', 'Check now'],
    }[u.status] || ['', null];
    $('updSub').textContent = text[0];
    $('updBtn').hidden = !text[1];
    $('updBtn').textContent = text[1] || '';
    $('updBtn').classList.toggle('btn-blue', u.status === 'ready');
    $('updBtn').classList.toggle('btn-gray', u.status !== 'ready');
  }
  function renderLive() {
    renderHome();
    renderStats();
    renderUpdate();
  }
  async function refresh() {
    S = await window.api.getState();
    renderLive();
  }
  window.api.onStateChanged(refresh);
  setInterval(refresh, 30000);

  document.querySelectorAll('input[type="time"]').forEach((i) => TimePicker.enhance(i));
  document.querySelector('.content').addEventListener('scroll', () => TimePicker.close(true));
  fillTimes();
  fillSettings();
  TimePicker.syncAll();
  renderTemplates();
  initEditor();
  renderReminders();
  renderPets();
  renderMoods();
  renderLive();
})();
