// Goodbye screen shown by the uninstaller. Labels are English; the pet talks in Bangla.
(async function () {
  const $ = (id) => document.getElementById(id);
  const d = (await window.api.goodbyeData()) || { pet: 'cat', sound: true, theme: 'light' };
  document.documentElement.dataset.theme = d.theme === 'dark' ? 'dark' : 'light';

  const stage = document.querySelector('.stage');
  const pet = $('pet');
  const setPet = (m) => (pet.innerHTML = Pets.render(d.pet, m));

  $('headIcon').innerHTML = NP.icon('heart');
  $('msg').textContent = 'আমি তোমাকে খুব মিস করবো... আরেকবার ভেবে দেখবে?';
  $('stayBtn').innerHTML = `${NP.icon('heart')}Keep Remi`;
  $('hint').innerHTML = `${NP.icon('shield')}<span>Your settings stay on this PC in case you come back</span>`;
  setPet('sad');
  if (d.sound) setTimeout(Sfx.sad, 480);

  pet.addEventListener('animationend', () => {
    if (pet.classList.contains('enter')) {
      pet.classList.remove('enter');
      stage.classList.add('sad');
    }
  });

  let chosen = false;
  function choose(choice) {
    if (chosen) return;
    chosen = true;
    document.querySelectorAll('[data-choice]').forEach((b) => (b.disabled = true));
    stage.classList.remove('sad');
    stage.classList.add('done');
    const c = $('cloud');
    c.classList.remove('bump');
    void c.offsetWidth;
    c.classList.add('bump');

    if (choice === 'stay') {
      setPet('celebrate');
      $('title').textContent = 'ইয়েএ! থেকে গেলে!';
      $('msg').textContent = 'চলো, আবার একসাথে সময়মতো চলি।';
      if (d.sound) Sfx.yay();
      confetti();
    } else {
      setPet('wave');
      $('title').textContent = 'আল্লাহ হাফেজ!';
      $('msg').textContent = 'ভালো থেকো। যখন খুশি ফিরে এসো।';
      setTimeout(() => {
        stage.classList.add('bye');
        pet.classList.add('walk');
      }, 300);
    }
    window.api.goodbyeChoice(choice);
  }
  document.querySelectorAll('[data-choice]').forEach((b) => b.addEventListener('click', () => choose(b.dataset.choice)));

  function confetti() {
    const box = $('confetti');
    const colors = ['#1d1d1f', '#ff9500', '#ffcc00', '#34c759', '#0a84ff', '#af52de', '#ff2d55'];
    for (let i = 0; i < 60; i++) {
      const el = document.createElement('i');
      const a = Math.random() * Math.PI * 2;
      const r = 140 + Math.random() * 260;
      el.style.setProperty('--x', `${Math.cos(a) * r}px`);
      el.style.setProperty('--y', `${Math.sin(a) * r - 80}px`);
      el.style.setProperty('--r', `${Math.random() * 540 - 270}deg`);
      el.style.background = colors[i % colors.length];
      el.style.animationDelay = `${Math.random() * 0.12}s`;
      box.appendChild(el);
    }
  }
})();
