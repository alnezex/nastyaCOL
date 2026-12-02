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
  var discs = document.querySelectorAll('.genre-disc[data-filter-genre]');
  if (!discs.length || !window.Audio) return;

  var audio = new Audio();
  var hovered = null;
  var hoverTimer = 0;
  var current = null;
  var lastTrack = {};
  var played = {};
  var missing = new Set();
  var fadeFrame = 0;
  var fadingOut = false;
  var blocked = false;
  var hinted = false;

  function pick(genre) {
    var available = TRACKS[genre].filter(function (name) { return !missing.has(genre + '/' + name); });
    var cycle = played[genre] || (played[genre] = new Set());
    var pool = available.filter(function (name) { return !cycle.has(name); });
    if (!pool.length) {
      cycle.clear();
      pool = available;
    }
    if (pool.length > 1) pool = pool.filter(function (name) { return name !== lastTrack[genre]; });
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

  function startPreview() {
    if (!hovered || hoverTimer || current || fadingOut || document.hidden) return;
    if (document.documentElement.classList.contains('js-anim') && !hovered.classList.contains('is-in')) return;
    var genre = hovered.dataset.filterGenre;
    var name = pick(genre);
    if (!name) return;

    var key = genre + '/' + name;
    var preview = { key: key };
    current = preview;
    blocked = false;
    cancelAnimationFrame(fadeFrame);
    audio.volume = 0;
    audio.src = 'assets/audio/' + key + '.mp3';
    audio.play().then(function () {
      if (current !== preview) return;
      played[genre].add(name);
      lastTrack[genre] = name;
      fadeTo(VOLUME, FADE_IN_MS);
    }).catch(function (error) {
      if (current !== preview) return;
      current = null;
      if (error.name === 'NotAllowedError') {
        blocked = true;
        if (!hinted && window.TLD) {
          hinted = true;
          window.TLD.toast('Кликните по странице, чтобы включить звук при наведении');
        }
      }
    });
  }

  function stopPreview() {
    if (!current) return;
    current = null;
    if (audio.volume === 0) {
      cancelAnimationFrame(fadeFrame);
      audio.pause();
      return;
    }

    fadingOut = true;
    fadeTo(0, FADE_OUT_MS, finishFadeOut);
  }

  function finishFadeOut() {
    cancelAnimationFrame(fadeFrame);
    fadingOut = false;
    audio.pause();
    startPreview();
  }

  audio.addEventListener('ended', function () {
    if (fadingOut) return finishFadeOut();
    current = null;
    startPreview();
  });
  audio.addEventListener('error', function () {
    if (fadingOut) return finishFadeOut();
    if (!current) return;
    missing.add(current.key);
    current = null;
    startPreview();
  });

  var reveal = new MutationObserver(startPreview);
  discs.forEach(function (disc) {
    reveal.observe(disc, { attributes: true, attributeFilter: ['class'] });
    disc.addEventListener('pointerenter', function (e) {
      if (e.pointerType !== 'mouse') return;
      hovered = disc;
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(function () {
        hoverTimer = 0;
        startPreview();
      }, HOVER_DELAY_MS);
    });
    disc.addEventListener('pointerleave', function (e) {
      if (e.pointerType !== 'mouse' || hovered !== disc) return;
      hovered = null;
      clearTimeout(hoverTimer);
      hoverTimer = 0;
      stopPreview();
    });
  });

  document.addEventListener('click', function () {
    if (blocked) startPreview();
  }, true);
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) return;
    hovered = null;
    clearTimeout(hoverTimer);
    hoverTimer = 0;
    current = null;
    fadingOut = false;
    cancelAnimationFrame(fadeFrame);
    audio.pause();
  });
})();
