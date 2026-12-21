(async function () {
  const d = await window.api.peekData();
  if (!d) return;
  const { icon } = NP;
  const $ = (id) => document.getElementById(id);
  document.documentElement.dataset.theme = d.theme === 'dark' ? 'dark' : 'light';

  let title;
  let msg;
  let label;
  let tile;
  let accent;
  let mood = 'wave';
  let action = null;

  if (d.type === 'sehri') {
    title = `Sehri ends in ${d.minutes} min`;
    msg = 'তাড়াতাড়ি খেয়ে নাও।';
    label = 'Ramadan';
    accent = '#5856d6';
    tile = `<span class="tile" style="background:${accent}">${icon('moon')}</span>`;
  } else if (d.type === 'iftar') {
    title = "It's time for Iftar";
    msg = 'দোয়া পড়ে ইফতার করো।';
    label = 'Ramadan';
    accent = '#ff9500';
    tile = `<span class="tile" style="background:${accent}">${icon('moon')}</span>`;
    mood = 'happy';
  } else if (d.type === 'custom') {
    title = d.title;
    msg = d.interval ? `Every ${NP.fmtDur(d.everyMin * 60000)}` : "It's time";
    label = 'Reminder';
    accent = NP.REM[d.icon] || NP.REM.bell;
    tile = NP.remTile(d.icon);
    action = { html: `${icon('check')}Done`, run: () => window.api.peekAction('done'), leave: true };
  } else if (d.type === 'update') {
    title = 'Update ready';
    msg = `Remi ${d.version || ''} is here`;
    label = 'Update';
    accent = '#5e5ce6';
    tile = `<span class="tile" style="background:${accent}">${icon('repeat')}</span>`;
    mood = 'happy';
    action = { html: 'Update', run: () => window.api.peekAction('install'), leave: false };
  } else {
    const key = d.jummah ? 'jummah' : d.prayer;
    title = `${NP.pname(d.prayer, d.jummah)} in ${d.minutes} min`;
    msg = 'ওযু করে তৈরি হয়ে নাও।';
    label = 'Heads-up';
    accent = NP.TINT[key] || '#1d1d1f';
    tile = NP.tile(d.prayer, d.jummah);
  }

  document.body.style.setProperty('--glow', accent);
  $('label').innerHTML = `${tile}<span>${label}</span>`;
  $('title').textContent = title;
  $('title').title = title;
  $('msg').textContent = msg;
  $('pet').innerHTML = Pets.render(d.pet, mood);
  if (d.sound) setTimeout(Sfx.pop, 220);
  $('closeBtn').innerHTML = icon('xmark');

  if (action) {
    const b = $('doneBtn');
    b.innerHTML = action.html;
    b.hidden = false;
    $('banner').classList.add('has-act');
    b.addEventListener('click', async (e) => {
      e.stopPropagation();
      b.disabled = true;
      await action.run();
      if (action.leave) leave();
    });
  }

  let gone = false;
  function leave() {
    if (gone) return;
    gone = true;
    document.getElementById('wrap').classList.add('leaving');
    setTimeout(() => window.api.peekClose(), 340);
  }
  $('closeBtn').addEventListener('click', (e) => {
    e.stopPropagation();
    leave();
  });
  document.addEventListener('click', leave);

  // Auto close. The time stops while the mouse is on the card, so it never vanishes mid-read.
  const total = d.duration || 15000;
  document.body.style.setProperty('--life', `${total}ms`);
  let left = total;
  let started = Date.now();
  let timer = setTimeout(leave, left);
  const banner = $('banner');
  banner.addEventListener('mouseenter', () => {
    clearTimeout(timer);
    left -= Date.now() - started;
  });
  banner.addEventListener('mouseleave', () => {
    started = Date.now();
    clearTimeout(timer);
    timer = setTimeout(leave, Math.max(1500, left));
  });
})();
