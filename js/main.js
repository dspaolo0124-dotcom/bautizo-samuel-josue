/* ===========================================================
   DATOS — se leen de config.env (edita ese archivo, no este).
   Estos valores solo se usan si config.env no se puede leer
   (por ejemplo, al abrir index.html con doble clic).
   =========================================================== */
const DEFAULTS = {
  NOMBRES: 'Samuel y Josue',
  FECHA_HORA: '2026-12-12T21:00:00-05:00',
  SALON: 'Salón de recepciones "Las Palmeras"',
  DIRECCION: 'Prolongación Andrés Razuri N° 587 - Chincha Alta',
  MAPS_URL: '',
  WHATSAPP: '',
  MENSAJE_WHATSAPP: '¡Hola! Confirmo mi asistencia al bautizo de Samuel y Josue. 🙏',
};

function parseEnv(text) {
  const out = {};
  text.split(/\r?\n/).forEach((line) => {
    const l = line.trim();
    if (!l || l.startsWith('#')) return;
    const i = l.indexOf('=');
    if (i < 1) return;
    let v = l.slice(i + 1).trim();
    // Quita comillas solo si envuelven todo el valor: CLAVE="valor"
    if (v.length > 1 && v[0] === v[v.length - 1] && (v[0] === '"' || v[0] === "'")) v = v.slice(1, -1);
    out[l.slice(0, i).trim()] = v;
  });
  return out;
}

async function loadConfig() {
  try {
    const res = await fetch('config.env', { cache: 'no-store' });
    if (!res.ok) throw new Error(res.status);
    return { ...DEFAULTS, ...parseEnv(await res.text()) };
  } catch (e) {
    console.warn('No se pudo leer config.env; se usan los datos por defecto.', e);
    return { ...DEFAULTS };
  }
}

function applyConfig(C) {
  // Textos simples: data-env="CLAVE"
  document.querySelectorAll('[data-env]').forEach((el) => {
    const v = C[el.dataset.env];
    if (v) el.textContent = v;
  });
  // Textos con plantilla: data-env-tpl="Padrinos de {NOMBRE_1}"
  document.querySelectorAll('[data-env-tpl]').forEach((el) => {
    const tpl = el.dataset.envTpl;
    const keys = [...tpl.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
    if (keys.every((k) => C[k])) el.textContent = tpl.replace(/\{(\w+)\}/g, (_, k) => C[k]);
  });
  if (C.NOMBRES) document.title = 'Bautizo de ' + C.NOMBRES;

  // Enlaces
  const lugar = [C.SALON, C.DIRECCION].filter(Boolean).join(', ');
  document.getElementById('mapBtn').href =
    C.MAPS_URL || 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(lugar);
  document.getElementById('rsvpBtn').href =
    'https://wa.me/' + (C.WHATSAPP || '').replace(/\D/g, '') + '?text=' + encodeURIComponent(C.MENSAJE_WHATSAPP || '');

  // Cuenta regresiva
  startCountdown(new Date(C.FECHA_HORA).getTime());
}

/* ===========================================================
   Portada + música
   =========================================================== */
const cover = document.getElementById('cover');
const openBtn = document.getElementById('openBtn');
const music = document.getElementById('music');
const musicBtn = document.getElementById('musicBtn');

openBtn.addEventListener('click', () => {
  cover.classList.add('is-open');
  document.body.classList.remove('locked');
  playMusic();
  startPetals();
  setTimeout(startReveal, 400);
});

function playMusic() {
  music.play()
    .then(() => {
      musicBtn.hidden = false;
      musicBtn.classList.add('is-playing');
    })
    .catch(() => {
      // No hay archivo assets/musica.mp3 o el navegador lo bloqueó: se oculta el botón.
      musicBtn.hidden = true;
    });
}

musicBtn.addEventListener('click', () => {
  if (music.paused) {
    music.play();
    musicBtn.classList.add('is-playing');
  } else {
    music.pause();
    musicBtn.classList.remove('is-playing');
  }
});

/* ===========================================================
   Cuenta regresiva
   =========================================================== */
const cd = {
  d: document.querySelector('[data-cd="d"]'),
  h: document.querySelector('[data-cd="h"]'),
  m: document.querySelector('[data-cd="m"]'),
  s: document.querySelector('[data-cd="s"]'),
};
const pad = (n) => String(n).padStart(2, '0');

let target = 0;
let cdTimer = null;

function startCountdown(t) {
  target = t;
  clearTimeout(cdTimer);
  if (Number.isNaN(target)) {
    console.warn('FECHA_HORA en config.env no tiene un formato válido.');
    return;
  }
  tick();
}

function tick() {
  const diff = target - Date.now();
  if (diff <= 0) {
    document.getElementById('countdown').hidden = true;
    document.getElementById('countdownDone').hidden = false;
    return;
  }
  cd.d.textContent = pad(Math.floor(diff / 864e5));
  cd.h.textContent = pad(Math.floor(diff / 36e5) % 24);
  cd.m.textContent = pad(Math.floor(diff / 6e4) % 60);
  cd.s.textContent = pad(Math.floor(diff / 1e3) % 60);
  cdTimer = setTimeout(tick, 1000);
}

// Carga config.env y aplica los datos a la página
applyConfig(DEFAULTS);
loadConfig().then(applyConfig);

/* ===========================================================
   Animaciones al hacer scroll (cada elemento aparece en cascada)
   =========================================================== */
// Retardo escalonado: dentro de cada bloque, cada elemento entra un poco después del anterior
document.querySelectorAll('.sec, .countdown, .date').forEach((group) => {
  [...group.children].filter((el) => el.classList.contains('anim'))
    .forEach((el, i) => el.style.setProperty('--d', (i * 0.12).toFixed(2) + 's'));
});

const io = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (e.isIntersecting) {
      e.target.classList.add('is-in');
      io.unobserve(e.target);
    }
  });
}, { threshold: 0.2, rootMargin: '0px 0px -8% 0px' });

function startReveal() {
  document.querySelectorAll('.anim').forEach((el) => io.observe(el));
}

/* ===========================================================
   Parallax suave (acuarelas y flores)
   =========================================================== */
const parallaxEls = [...document.querySelectorAll('[data-parallax]')];
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let ticking = false;

function updateParallax() {
  const y = window.scrollY;
  parallaxEls.forEach((el) => {
    const speed = parseFloat(el.dataset.parallax);
    const base = el.classList.contains('wash--2') ? ' rotate(160deg)' : '';
    if (el.classList.contains('wash')) {
      el.style.transform = `translateY(${y * speed}px)` + base;
    } else {
      // Flores: se mueven según su posición relativa al centro de la pantalla
      const r = el.parentElement.getBoundingClientRect();
      const offset = (r.top + r.height / 2 - innerHeight / 2) * speed;
      el.style.transform = `translateY(${offset}px)`;
    }
  });
  ticking = false;
}

if (!reduceMotion) {
  window.addEventListener('scroll', () => {
    if (!ticking) { requestAnimationFrame(updateParallax); ticking = true; }
  }, { passive: true });
  updateParallax();
}

/* ===========================================================
   Pétalos cayendo (suave)
   =========================================================== */
function startPetals() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let count = 0;
  const timer = setInterval(() => {
    const p = document.createElement('span');
    p.className = 'petal';
    p.style.left = Math.random() * 100 + 'vw';
    p.style.setProperty('--dx', (Math.random() * 120 - 60) + 'px');
    p.style.animationDuration = 6 + Math.random() * 5 + 's';
    p.style.transform = `scale(${0.6 + Math.random() * 0.8})`;
    document.body.appendChild(p);
    p.addEventListener('animationend', () => p.remove());
    if (++count > 40) clearInterval(timer);
  }, 450);
}
