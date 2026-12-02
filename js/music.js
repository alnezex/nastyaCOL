/* Фрагменты в assets/audio обрезаны по таймкодам исходных треков. */
(function () {
  'use strict';

  var TRACKS = {
    rock: [
      'sleeping-powder',
      'rape-me',
      'living-dead-girl',
      'bloodline',
      'i-slept-with-someone',
      'diamond-eyes',
      'the-memory-remains'
    ],
    pop: [
      'donatella',
      'le-freak',
      'cry-for-me',
      'please-me',
      'bad-guy',
      'billie-jean'
    ],
    metal: [
      'mouth-for-war',
      'youll-never-find-me',
      'ill-cast-a-shadow',
      'mine-end-this-way',
      'red-water',
      'before-i-forget',
      'nettie'
    ]
  };
  var VOLUME = 0.15;
  var HOVER_DELAY_MS = 250;
  var FADE_IN_MS = 1000;
  var FADE_OUT_MS = 800;
  var toggle = document.querySelector('[data-music-toggle]');
  var discs = document.querySelectorAll('.genre-disc[data-filter-genre]');
  if (!toggle || !window.Audio) return;

  var playlists = { all: [] };
  Object.keys(TRACKS).forEach(function (genre) {
    playlists[genre] = TRACKS[genre].map(function (name) { return genre + '/' + name; });
    playlists.all = playlists.all.concat(playlists[genre]);
  });
  var audio = new Audio();
  var preference = 'all';
  var hoverTimer = 0;
  var current = null;
  var lastTrack = null;
  var played = {};
  var missing = new Set();
  var fadeFrame = 0;
  var fadingOut = false;
  var enabled = false;
  var autoStart = true;

  function pick(scope) {
    var available = playlists[scope].filter(function (key) { return !missing.has(key); });
    if (!available.length) return;
    var cycle = played[scope] || (played[scope] = new Set());
    var pool = available.filter(function (key) { return !cycle.has(key); });
    if (!pool.length) {
      cycle.clear();
      pool = available;
    }
    if (pool.length > 1) pool = pool.filter(function (key) { return key !== lastTrack; });
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function fadeTo(target, duration, done) {
    cancelAnimationFrame(fadeFrame);
    var from = audio.volume;
    var start = performance.now();

    function step(now) {
      var progress = Math.min(1, Math.max(0, (now - start) / duration));
      var eased = progress * progress * (3 - 2 * progress);
      audio.volume = from + (target - from) * eased;
      if (progress < 1) fadeFrame = requestAnimationFrame(step);
      else if (done) done();
    }
    fadeFrame = requestAnimationFrame(step);
  }

  function setEnabled(value) {
    enabled = value;
    toggle.setAttribute('aria-pressed', String(value));
  }

  function playTrack() {
    if (!enabled || document.hidden) return;
    if (!current) {
      var scope = preference;
      var key = pick(scope);
      if (!key && scope !== 'all') {
        scope = 'all';
        key = pick(scope);
      }
      if (!key) return setEnabled(false);
      current = { key: key, scope: scope };
      audio.src = 'assets/audio/' + key + '.mp3';
    }

    var track = current;
    cancelAnimationFrame(fadeFrame);
    audio.volume = 0;
    audio.play().then(function () {
      if (current !== track || !enabled || audio.paused || fadingOut) return;
      played[track.scope].add(track.key);
      lastTrack = track.key;
      autoStart = false;
      fadeTo(VOLUME, FADE_IN_MS);
    }).catch(function (error) {
      if (current !== track || !enabled || error.name === 'AbortError') return;
      if (error.name === 'NotAllowedError') setEnabled(false);
      else skipMissing();
    });
  }

  function prefer(scope) {
    preference = scope;
    if (!enabled || !current || current.scope === scope || fadingOut) return;
    fadingOut = true;
    fadeTo(0, FADE_OUT_MS, nextTrack);
  }

  function nextTrack() {
    cancelAnimationFrame(fadeFrame);
    fadingOut = false;
    audio.pause();
    current = null;
    playTrack();
  }

  function skipMissing() {
    if (!current) return;
    missing.add(current.key);
    nextTrack();
  }
  audio.addEventListener('ended', nextTrack);
  audio.addEventListener('error', skipMissing);

  discs.forEach(function (disc) {
    disc.addEventListener('pointerenter', function (e) {
      if (e.pointerType !== 'mouse') return;
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(function () {
        prefer(disc.dataset.filterGenre);
      }, HOVER_DELAY_MS);
    });
    disc.addEventListener('pointerleave', function (e) {
      if (e.pointerType !== 'mouse') return;
      clearTimeout(hoverTimer);
      prefer('all');
    });
  });

  toggle.hidden = false;
  toggle.addEventListener('click', function () {
    autoStart = false;
    setEnabled(!enabled);
    if (enabled) playTrack();
    else pauseTrack();
  });
  document.addEventListener('click', function (e) {
    if (!autoStart || enabled || toggle.contains(e.target)) return;
    setEnabled(true);
    playTrack();
  }, true);
  function pauseTrack() {
    fadingOut = false;
    cancelAnimationFrame(fadeFrame);
    audio.pause();
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      clearTimeout(hoverTimer);
      preference = 'all';
      pauseTrack();
    } else playTrack();
  });
})();
