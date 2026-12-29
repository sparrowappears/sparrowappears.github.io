'use strict';
// In the absence of JavaScript, track and press links open the files directly.
const one = selector => document.querySelector(selector);
const all = selector => Array.from(document.querySelectorAll(selector));
const modified = event => event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
const toggle = one('.toggle');
const nav = one('#nav');

function setMenu(open) {
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  toggle.querySelector('use').setAttribute('href', open ? '#cross' : '#bars');
}
toggle.hidden = false;
toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') === 'false'));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
    setMenu(false);
    toggle.focus();
  }
});
document.addEventListener('click', event => {
  if (!toggle.contains(event.target)) setMenu(false);
});
document.addEventListener('focusin', event => {
  if (!toggle.contains(event.target) && !nav.contains(event.target)) setMenu(false);
});
window.addEventListener('resize', () => {
  if (!toggle.offsetWidth) setMenu(false);
});
nav.addEventListener('click', event => {
  if (event.target.closest('a') && toggle.offsetWidth) {
    setMenu(false);
    toggle.focus({preventScroll:true});
  }
});

// Only one excerpt is loaded, once someone requests it.
const player = one('#player');
const tracks = all('.track');
const controls = one('.transport');
const seek = one('.transport input');
const elapsed = one('#elapsed');
const statusLine = one('#playing');
const playError = one('.error');
let active = null;
const nameOf = track => track.querySelector('.song').textContent;
function refreshPlayState() {
  for (const track of tracks) {
    const playing = track === active && !player.paused && !player.ended;
    track.setAttribute('aria-pressed', String(playing));
    track.setAttribute('aria-label', (playing ? 'Pause' : 'Play') + ' 30-second preview of ' + nameOf(track));
    track.querySelector('use').setAttribute('href', playing ? '#pause' : '#play');
  }
}
function updateClock() {
  const position = Math.max(0, Math.min(30, player.currentTime || 0));
  elapsed.textContent = '0:' + String(Math.floor(position)).padStart(2, '0');
  seek.value = position;
  seek.setAttribute('aria-valuetext', Math.floor(position) + ' seconds of 30');
}
function unavailable() {
  playError.hidden = false;
  controls.hidden = true;
  refreshPlayState();
}
for (const track of tracks) {
  track.title = 'Listen to a 30-second preview of ' + nameOf(track);
  track.setAttribute('role', 'button');
  track.addEventListener('keydown', event => {
    if (event.key === ' ') {
      event.preventDefault();
      if (!event.repeat) track.click();
    }
  });
  track.addEventListener('click', async event => {
    if (modified(event)) return;
    event.preventDefault();
    playError.hidden = true;
    if (track === active && !player.paused) {
      player.pause();
      return;
    }
    if (track !== active || player.error) {
      player.pause();
      active = track;
      player.src = track.href;
      seek.setAttribute('aria-label', 'Preview position for ' + nameOf(active));
      updateClock();
    }
    if (player.ended) player.currentTime = 0;
    try {
      await player.play();
    } catch (error) {
      if (track === active && error.name !== 'AbortError') unavailable();
    }
  });
}
player.addEventListener('playing', () => {
  controls.hidden = false;
  statusLine.textContent = 'Playing 30-second preview of ' + nameOf(active);
  refreshPlayState();
});
player.addEventListener('pause', () => {
  if (active) statusLine.textContent = 'Preview paused.';
  refreshPlayState();
});
player.addEventListener('ended', () => {
  controls.hidden = true;
  statusLine.textContent = 'Preview finished.';
  refreshPlayState();
});
player.addEventListener('error', unavailable);
player.addEventListener('timeupdate', updateClock);
seek.addEventListener('input', () => {
  if (player.readyState >= 1) player.currentTime = Number(seek.value);
});
refreshPlayState();

// Keep the simple download links working on older browsers.
const art = all('[data-image]');
const viewer = one('#viewer');
const kit = one('#kit');
let current = 0;
function view(index) {
  current = (index + art.length) % art.length;
  const photo = art[current];
  one('#full').src = photo.href;
  one('#full').alt = photo.querySelector('img').alt;
  one('#caption').textContent = photo.dataset.image;
  one('#download').href = photo.href;
}
if (typeof viewer.showModal === 'function') {
  for (const modal of [viewer,kit]) {
    modal.querySelector('[data-close]').addEventListener('click', () => modal.close());
    modal.addEventListener('click', event => {
      if (event.target === modal || event.target.closest('a[href^="#"]')) modal.close();
    });
  }
  for (const link of all('[data-kit]')) {
    link.setAttribute('aria-haspopup','dialog');
    link.addEventListener('click', event => {
      if (modified(event)) return;
      event.preventDefault();
      kit.showModal();
    });
  }
  art.forEach((link, index) => {
    link.setAttribute('aria-haspopup','dialog');
    link.addEventListener('click', event => {
      if (modified(event)) return;
      event.preventDefault();
      view(index);
      viewer.showModal();
    });
  });
  one('#previous').addEventListener('click', () => view(current - 1));
  one('#next').addEventListener('click', () => view(current + 1));
  viewer.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') view(current - 1);
    if (event.key === 'ArrowRight') view(current + 1);
  });
}

// Leave the paragraphs selected if the OS won't accept a direct copy.
const copy = one('#copy-button');
const feedback = one('#copied');
const biography = one('#bio-copy');
let reset;
copy.hidden = false;
copy.addEventListener('click', async () => {
  const text = all('#bio-copy p').map(p => p.textContent.trim()).join('\n\n');
  let ok = false;
  try {
    await navigator.clipboard.writeText(text);
    ok = true;
  } catch {
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(biography);
    selection.removeAllRanges();
    selection.addRange(range);
    try { ok = document.execCommand('copy'); } catch { /* manual copy */ }
    if (ok) selection.removeAllRanges();
  }
  copy.querySelector('span').textContent = ok ? 'Copied!' : 'Selected';
  feedback.textContent = ok ? 'Biography copied.' : 'Biography selected. Use Copy on your device.';
  clearTimeout(reset);
  reset = setTimeout(() => {
    copy.querySelector('span').textContent = 'Copy bio';
    feedback.textContent = '';
  }, 3000);
});
