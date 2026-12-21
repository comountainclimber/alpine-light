export function controls(render, jump) {
  const el = (id) => document.getElementById(id);
  const main = document.querySelector('main'),
    mode = el('mode'),
    slider = el('slider'),
    hint = el('hint');
  const play = el('play'),
    full = el('full');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (t) => Math.max(0, Math.min(t, 1));
  let goal = 0.3,
    phase = goal,
    dark = false,
    night = 0,
    playing = false,
    sign = 1;
  let prev = 0,
    elapsed = 0,
    hideTimer,
    lastLabel = '';
  let changed = true;
  function updateLabels() {
    const m = Math.round((dark ? 21 * 60 : 18 * 60) + (dark ? 300 : 140) * phase);
    const hour = Math.floor(m / 60) % 12 || 12;
    const time = hour + ':' + String(m % 60).padStart(2, '0');
    const period = m >= 1440 ? 'AM' : 'PM';
    const name = dark
      ? phase < 0.24
        ? 'Moonrise'
        : phase < 0.55
          ? 'Moonlight'
          : phase < 0.68
            ? 'Midnight'
            : 'Deep night'
      : phase < 0.43
        ? 'Golden hour'
        : phase < 0.71
          ? 'Sunset'
          : phase < 0.91
            ? 'Afterglow'
            : 'Twilight';
    const label = time + ' ' + period + ', ' + name;
    if (label !== lastLabel) {
      el('hour').textContent = time;
      el('period').textContent = period;
      el('stage').textContent = name;
      slider.setAttribute('aria-valuetext', label);
      lastLabel = label;
    }
    slider.value = Math.round(goal * 1000);
    slider.parentElement.style.setProperty('--progress', phase * 100 + '%');
  }
  function active(on) {
    playing = on;
    play.classList.toggle('playing', playing);
    play.title = playing ? 'Pause time-lapse' : 'Play time-lapse';
    play.setAttribute('aria-label', play.title);
  }
  function seek(t) {
    active(false);
    hint.classList.add('used');
    if (!dark && !reduced.matches && night < 0.08 && Math.abs(goal - t) > 0.0001) jump();
    goal = clamp(t);
    slider.value = Math.round(goal * 1000);
    changed = true;
  }
  slider.oninput = () => seek(slider.valueAsNumber / 1000);
  play.onclick = () => {
    hint.classList.add('used');
    if (goal >= 1) sign = -1;
    if (goal <= 0) sign = 1;
    active(!playing);
  };
  mode.onclick = () => {
    dark = !dark;
    mode.setAttribute('aria-checked', dark);
    mode.title = dark ? 'Switch to sunset' : 'Switch to moonlight';
    changed = true;
  };
  function wake() {
    main.classList.remove('quiet');
    clearTimeout(hideTimer);
    if (document.fullscreenElement) hideTimer = setTimeout(() => main.classList.add('quiet'), 2700);
  }
  full.hidden = !document.fullscreenEnabled;
  full.onclick = async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
    else
      try {
        await main.requestFullscreen();
      } catch {
        full.hidden = true;
      }
  };
  document.addEventListener('fullscreenchange', () => {
    const expanded = !!document.fullscreenElement;
    full.classList.toggle('fullscreen', expanded);
    full.title = expanded ? 'Exit fullscreen' : 'Enter fullscreen';
    full.setAttribute('aria-label', full.title);
    wake();
  });
  for (const type of ['pointermove', 'pointerdown', 'focusin']) addEventListener(type, wake);
  addEventListener(
    'wheel',
    (event) => {
      if (event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      const amount = event.deltaMode === 1 ? 24 : event.deltaMode === 2 ? innerHeight : 1;
      if (event.deltaY) seek(goal + (event.deltaY * amount) / 2050);
    },
    { passive: false },
  );
  let drag;
  main.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button,input,.timeline') || e.button !== 0) return;
    main.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: goal };
  });
  main.addEventListener('pointermove', (e) => {
    if (drag?.id !== e.pointerId) return;
    const dx = e.clientX - drag.x,
      dy = drag.y - e.clientY;
    if (Math.max(Math.abs(dx), Math.abs(dy)) > 3)
      seek(drag.t + (Math.abs(dx) > Math.abs(dy) ? dx / innerWidth : dy / innerHeight));
  });
  main.addEventListener('lostpointercapture', () => {
    drag = null;
  });
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.altKey || e.ctrlKey) return;
    wake();
    if (e.key === ' ' && e.target.closest('button')) return;
    switch (e.key) {
      case 'ArrowUp':
      case 'ArrowLeft':
        seek(goal - 0.025);
        break;
      case 'ArrowDown':
      case 'ArrowRight':
        seek(goal + 0.025);
        break;
      case 'Home':
        seek(0);
        break;
      case 'End':
        seek(1);
        break;
      case ' ':
        play.click();
        break;
      case 'f':
        if (!full.hidden) full.click();
        break;
      default:
        return;
    }
    e.preventDefault();
  });
  addEventListener('resize', () => {
    changed = true;
  });
  function loop(ms) {
    requestAnimationFrame(loop);
    if (document.hidden) return;
    const moving = playing || phase !== goal || night !== Number(dark);
    if (!changed && !moving && (reduced.matches || ms - prev < 1000 / 32)) return;
    const dt = Math.min(0.1, (ms - prev) / 1000);
    prev = ms;
    if (playing) {
      goal = clamp(goal + (dt * sign) / 28);
      if (goal === 1 || goal === 0) sign *= -1;
    }
    phase += (goal - phase) * (reduced.matches ? 1 : 1 - Math.exp(-dt * 12));
    if (Math.abs(phase - goal) < 0.00012) phase = goal;
    night += (Number(dark) - night) * (reduced.matches ? 1 : 1 - Math.exp(-dt * 6.3));
    if (Math.abs(night - Number(dark)) < 0.001) night = Number(dark);
    if (!reduced.matches) elapsed += dt;
    if (changed || moving) updateLabels();
    render(elapsed, phase, night, changed || moving, dt);
    changed = false;
  }
  requestAnimationFrame(loop);
}
