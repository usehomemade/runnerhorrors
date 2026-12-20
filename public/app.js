const copy = document.querySelector('[data-copy]');
copy?.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(copy.dataset.copy);
    copy.textContent = 'Copied';
    setTimeout(() => { copy.textContent = 'Copy link'; }, 1800);
  } catch {
    window.prompt('Copy this link', copy.dataset.copy);
  }
});

// Keep the drops in the gutters and stop producing them when scrolling stops.
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let lastY = scrollY;
let lastDrop = -Infinity;

addEventListener('scroll', () => {
  const now = performance.now();
  if (reducedMotion.matches || now - lastDrop < 105 || Math.abs(scrollY - lastY) < 24) return;
  lastY = scrollY;
  lastDrop = now;
  spawnDrop('left');
  spawnDrop('right');
}, { passive: true });

function spawnDrop(side) {
  const drop = document.createElement('i');
  drop.className = 'blood-drop';
  drop.setAttribute('aria-hidden', 'true');
  drop.style[side] = 'calc((max(5vw, 50vw - 420px) - min(4.5vw, 23px)) * ' + (0.15 + Math.random() * 0.75) + ')';
  drop.style.setProperty('--size', 0.55 + Math.random() * 0.45);
  drop.style.animationDuration = (1.2 + Math.random() * 1.15) + 's';
  drop.addEventListener('animationend', () => drop.remove(), { once: true });
  drop.addEventListener('animationcancel', () => drop.remove(), { once: true });
  document.body.append(drop);
}
