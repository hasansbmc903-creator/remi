// iOS-style wheel time picker that replaces the browser's own <input type="time"> popup.
// The real input stays in the page (hidden) so existing code keeps reading/writing .value
// and listening for 'input' events.
(function () {
  const ITEM = 36; // px per row
  let open = null;

  const fmt = (v) => (v ? NP.fmtTime(v) : '—');

  function enhance(input) {
    if (input._tp) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'time-btn';
    btn.innerHTML = `<span class="tb-text"></span>${NP.icon('clock', 'tb-ico')}`;
    input.after(btn);
    input.classList.add('tp-hidden');
    input._tp = btn;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (open && open.input === input) close();
      else show(input);
    });
    sync(input);
  }

  function sync(input) {
    const b = input._tp;
    if (!b) return;
    b.querySelector('.tb-text').textContent = fmt(input.value);
    b.disabled = input.disabled;
  }
  const syncAll = () => document.querySelectorAll('input.tp-hidden').forEach(sync);

  // One scrolling wheel. onPick gets the value under the centre band once scrolling settles.
  function wheel(values, labels, onPick, cls) {
    const c = document.createElement('div');
    c.className = `tp-col ${cls || ''}`;
    c.innerHTML = `<div class="tp-pad"></div>${labels.map((l, i) => `<div class="tp-item" data-i="${i}">${l}</div>`).join('')}<div class="tp-pad"></div>`;
    const items = [...c.querySelectorAll('.tp-item')];
    let t;
    let last = null;
    function paint() {
      const pos = c.scrollTop / ITEM;
      items.forEach((el, i) => {
        const d = i - pos;
        const a = Math.min(Math.abs(d), 2.6);
        el.style.opacity = String(1 - a * 0.3);
        el.style.transform = `perspective(260px) rotateX(${-d * 20}deg) scale(${1 - a * 0.07})`;
        el.classList.toggle('on', Math.abs(d) < 0.5);
      });
    }
    c.addEventListener('scroll', () => {
      paint();
      clearTimeout(t);
      t = setTimeout(() => {
        const i = Math.max(0, Math.min(values.length - 1, Math.round(c.scrollTop / ITEM)));
        if (i !== last) {
          last = i;
          onPick(values[i]);
        }
      }, 80);
    });
    items.forEach((el, i) => el.addEventListener('click', () => c.scrollTo({ top: i * ITEM, behavior: 'smooth' })));
    c.setIndex = (i) => {
      last = i;
      c.scrollTop = i * ITEM;
      paint();
    };
    return c;
  }

  function show(input) {
    close(true);
    const [h24, m] = (input.value || '09:00').split(':').map(Number);
    const st = { h: h24 % 12 === 0 ? 12 : h24 % 12, m, pm: h24 >= 12 };
    const hours = Array.from({ length: 12 }, (_, i) => i + 1);
    const mins = Array.from({ length: 60 }, (_, i) => i);

    const pop = document.createElement('div');
    pop.className = 'tp-pop';
    pop.innerHTML = '<div class="tp-head"><span class="tp-preview"></span><button type="button" class="tp-done">Done</button></div><div class="tp-wheels"><div class="tp-band"></div></div>';
    const wheels = pop.querySelector('.tp-wheels');
    const preview = pop.querySelector('.tp-preview');

    const value = () => `${String((st.h % 12) + (st.pm ? 12 : 0)).padStart(2, '0')}:${String(st.m).padStart(2, '0')}`;
    const commit = () => {
      const v = value();
      preview.textContent = NP.fmtTime(v);
      if (v !== input.value) {
        input.value = v;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        sync(input);
      }
    };

    const ch = wheel(hours, hours.map((h) => String(h)), (v) => ((st.h = v), commit()));
    const colon = document.createElement('div');
    colon.className = 'tp-colon';
    colon.textContent = ':';
    const cm = wheel(mins, mins.map((x) => String(x).padStart(2, '0')), (v) => ((st.m = v), commit()));
    const cp = wheel([false, true], ['AM', 'PM'], (v) => ((st.pm = v), commit()), 'ampm');
    wheels.append(ch, colon, cm, cp);
    document.body.appendChild(pop);

    // Place it under the button (or above if there's no room), right-aligned.
    const r = input._tp.getBoundingClientRect();
    const pw = pop.offsetWidth;
    const ph = pop.offsetHeight;
    let top = r.bottom + 8;
    if (top + ph > window.innerHeight - 10) {
      top = r.top - ph - 8;
      pop.classList.add('up');
    }
    pop.style.top = `${Math.max(10, top)}px`;
    pop.style.left = `${Math.min(window.innerWidth - pw - 12, Math.max(12, r.right - pw))}px`;

    ch.setIndex(hours.indexOf(st.h));
    cm.setIndex(st.m);
    cp.setIndex(st.pm ? 1 : 0);
    preview.textContent = NP.fmtTime(value());

    pop.querySelector('.tp-done').addEventListener('click', () => close());
    pop.addEventListener('click', (e) => e.stopPropagation());
    input._tp.classList.add('active');
    open = { input, pop };
    requestAnimationFrame(() => pop.classList.add('show'));
  }

  function close(instant) {
    if (!open) return;
    const { input, pop } = open;
    open = null;
    input._tp.classList.remove('active');
    pop.classList.remove('show');
    pop.classList.add('hide');
    setTimeout(() => pop.remove(), instant ? 0 : 220);
  }

  document.addEventListener('click', () => close());
  document.addEventListener('keydown', (e) => {
    if (open && (e.key === 'Escape' || e.key === 'Enter')) close();
  });
  window.addEventListener('resize', () => close(true));

  window.TimePicker = { enhance, sync, syncAll, close };
})();
