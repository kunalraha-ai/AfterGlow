(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const audio = $('#master');
  const deck = $('#deck');
  const play = $('.play');
  const mute = $('.mute');
  const volume = $('.volume-pop input');
  const cursor = $('.position');
  const wave = $('.wave');
  const ctx = wave.getContext('2d');
  const timeline = $('.seek');
  const tooltip = $('.preview');
  const cinema = $('#experience');
  const poster = $('#sunset');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const track = window.masterData;
  // Measure the mastered file once offline. This avoids audio permissions,
  // playback latency, and cross-origin audio graph restrictions on file URLs.
  const low = atob(track.low), high = atob(track.high);
  let scene, timer, frame, feedbackTimer, hover = -1, seeking = false;
  let bars = [], waveWidth = 0, waveHeight = 0, lastProgress = -1, prevDraw = -1;
  const duration = () => isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 173;
  const clock = seconds => Math.floor(seconds/60) + ':' + String(Math.floor(seconds%60)).padStart(2,'0');
  const bound = v => Math.max(0,Math.min(1,v));
  const level = (data, index) => (data.charCodeAt(Math.max(0,index)) || 0)/255;

  function action(button, name, icon, shortcut) {
    button.setAttribute('aria-label',name);
    button.title = name + (shortcut ? ' ('+shortcut+')' : '');
    button.querySelector('use').setAttribute('href','#'+icon);
  }
  function notice(text) {
    $('#announcement').textContent = text;
    clearTimeout(feedbackTimer);
    feedbackTimer = setTimeout(() => { $('#announcement').textContent = ''; }, 4800);
  }

  function fitWave() {
    const dpr = Math.min(devicePixelRatio || 1, 3);
    waveWidth = wave.clientWidth;
    waveHeight = wave.clientHeight;
    if (waveWidth < 2) return;
    wave.width = Math.round(waveWidth*dpr);
    wave.height = Math.round(waveHeight*dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.floor(waveWidth/(waveWidth < 240 ? 3.3 : 3.92));
    const step = track.peaks.length/count;
    const amplitudes = Array.from({length:count},(_,i) => {
      const samples = track.peaks.slice(Math.floor(step*i),Math.floor(step*(i+1)));
      const sum = samples.reduce((a,b) => a+b,0)/samples.length;
      return .56*samples[Math.floor(samples.length/2)] + .32*sum + .12*Math.max(...samples);
    });
    const peak = Math.max(...amplitudes);
    bars = amplitudes.map((amp,i) => {
      const x = (i+.5)*waveWidth/count;
      const h = 2 + (waveHeight-5)*Math.pow(amp/peak,2.15);
      return {x, h, width: waveWidth/count*.52};
    });
    paintWave(true);
  }
  function paintWave(force) {
    const fraction = bound(Number(cursor.value)/duration());
    const progress = Math.ceil(fraction*bars.length);
    if (!force && lastProgress === progress) return;
    lastProgress = progress;
    ctx.clearRect(0,0,waveWidth,waveHeight);
    ctx.lineCap = 'round';
    bars.forEach(({x,h,width},i) => {
      ctx.lineWidth = width;
      ctx.strokeStyle = i < progress ? '#ff8d54' : i/bars.length < hover ? '#fff9f0' : 'rgba(255,245,231,.72)';
      ctx.beginPath();
      ctx.moveTo(x,(waveHeight-h)/2);
      ctx.lineTo(x,(waveHeight+h)/2);
      ctx.stroke();
    });
  }
  function hint(fraction) {
    hover = bound(fraction);
    tooltip.textContent = clock(hover*duration());
    tooltip.style.left = Math.min(waveWidth-12,Math.max(12,hover*waveWidth))+'px';
    timeline.classList.add('show-hint');
    paintWave(true);
  }
  function unhint() {
    hover = -1;
    timeline.classList.remove('show-hint');
    paintWave(true);
  }
  cursor.addEventListener('pointermove',event => {
    if (event.pointerType === 'touch' && !seeking) return;
    const r = cursor.getBoundingClientRect();
    hint((event.clientX-r.left)/r.width);
  });
  cursor.addEventListener('pointerleave',unhint);
  cursor.addEventListener('pointerdown',() => { seeking = true; });
  function finishDrag() { if (seeking) { seeking = false; unhint(); sync(); } }
  window.addEventListener('pointerup',finishDrag);
  window.addEventListener('pointercancel',finishDrag);
  cursor.addEventListener('input',() => {
    audio.currentTime = Number(cursor.value);
    if (seeking) hint(Number(cursor.value)/duration());
    sync();
    visualize(true);
  });
  cursor.addEventListener('keydown',event => {
    if (!['ArrowRight','ArrowLeft','ArrowUp','ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    audio.currentTime = Math.max(0,Math.min(audio.currentTime+(['ArrowRight','ArrowUp'].includes(event.key)?5:-5),duration()));
    sync();
  });
  function sync() {
    const total = duration();
    const time = seeking ? Number(cursor.value) : Math.min(audio.currentTime,total);
    if (!seeking) cursor.value = time;
    const label = clock(time);
    if ($('.elapsed').textContent !== label || !cursor.getAttribute('aria-valuetext')) {
      $('.elapsed').textContent = label;
      cursor.setAttribute('aria-valuetext',label+' of '+clock(Math.round(total)));
    }
    paintWave(false);
  }
  function metadata() {
    cursor.max = duration();
    $('.duration').textContent = clock(Math.round(duration()));
    cursor.removeAttribute('aria-valuetext');
    sync();
  }
  function visualize(force) {
    if (!cinema.open || !scene) return;
    const t = audio.currentTime;
    if (!force && (reduced.matches || Math.abs(t-prevDraw) < 1/32)) return;
    prevDraw = t;
    const i = Math.floor(t*30);
    let bass = 0, treble = 0;
    for (let k=0;k<6;k++) {
      bass += level(low,i-k)*(6-k)/21;
      treble += level(high,i-k)*(6-k)/21;
    }
    scene.draw(t,bass,treble);
  }
  function loop() {
    sync();
    visualize(false);
    if (!audio.paused && !audio.ended) frame = requestAnimationFrame(loop);
  }
  function reflectPlayback() {
    const active = !audio.paused && !audio.ended;
    action(play, active ? 'Pause Afterglow' : 'Play Afterglow', active ? 'pause' : 'play', 'Space');
    document.body.classList.toggle('is-playing', active);
    clearTimeout(timer);
    play.classList.remove('loading');
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = active ? 'playing':'paused';
    cancelAnimationFrame(frame);
    loop();
  }
  async function start() {
    try {
      if (audio.ended || audio.currentTime >= duration()-.05) audio.currentTime=0;
      await audio.play();
    } catch (err) {
      if (err.name !== 'AbortError') {
        if (cinema.open) cinema.close();
        notice('Playback was interrupted. Try playing again or download the MP3.');
      }
      reflectPlayback();
    }
  }
  function toggle() { if (audio.paused) start(); else audio.pause(); }
  function toggleMute() {
    if (audio.volume === 0) { audio.volume=1; audio.muted=false; }
    else audio.muted = !audio.muted;
  }
  function reflectVolume() {
    const off = audio.muted || audio.volume === 0;
    action(mute,off ? 'Unmute' : 'Mute',off ? 'muted' : 'speaker','M');
    volume.value = off ? 0 : Math.round(audio.volume*100);
    volume.style.setProperty('--level',volume.value+'%');
  }
  play.addEventListener('click',toggle);
  mute.addEventListener('click',toggleMute);
  volume.addEventListener('input',() => { audio.volume = Number(volume.value)/100; audio.muted = false; });
  audio.addEventListener('volumechange',reflectVolume);
  audio.addEventListener('loadedmetadata',metadata);
  audio.addEventListener('durationchange',metadata);
  audio.addEventListener('timeupdate',sync);
  audio.addEventListener('seeked',() => { sync(); visualize(true); });
  audio.addEventListener('waiting',() => {
    clearTimeout(timer);
    timer = setTimeout(() => { if(!audio.paused) play.classList.add('loading'); },400);
  });
  ['play','playing','pause','ended'].forEach(event => audio.addEventListener(event,reflectPlayback));
  if ('mediaSession' in navigator && 'MediaMetadata' in window) {
    navigator.mediaSession.metadata = new MediaMetadata({
      title:'Afterglow', artist:'Mira Vale', album:'Afterglow',
      artwork:[{src:new URL('assets/afterglow.jpg',location.href).href,sizes:'1254x1254',type:'image/jpeg'}]
    });
    navigator.mediaSession.setActionHandler('play',start);
    navigator.mediaSession.setActionHandler('pause',() => audio.pause());
  }

  // Keep a single set of controls and a single playback position between views.
  const home = $('.details');
  document.querySelectorAll('[data-open]').forEach(button => {
    const dialog = document.getElementById(button.dataset.open);
    button.setAttribute('aria-haspopup','dialog');
    button.setAttribute('aria-controls',dialog.id);
    button.addEventListener('click',() => {
      dialog.showModal();
      if (dialog === cinema) {
        $('#cinema-player').append(deck);
        fitWave();
        if (audio.paused) start();
        if (!scene) scene = window.createSunset(poster);
        visualize(true);
      }
    });
  });
  document.querySelectorAll('[data-close]').forEach(button => button.addEventListener('click',() => button.closest('dialog').close()));
  document.querySelectorAll('dialog:not(#experience)').forEach(dialog => {
    dialog.addEventListener('click',event => {
      if(event.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
    });
  });
  cinema.addEventListener('close',() => {
    home.insertBefore(deck,$('.actions'));
    fitWave();
  });
  new ResizeObserver(fitWave).observe(wave);
  new ResizeObserver(() => visualize(true)).observe(poster);
  window.addEventListener('keydown',event => {
    if (event.metaKey || event.altKey || event.ctrlKey || event.repeat || $('dialog[open]:not(#experience)')) return;
    if (event.code==='Space' && !event.target.closest('button,a,input')) { event.preventDefault(); toggle(); }
    if (event.key.toLowerCase()==='m') toggleMute();
  });

  const url = /^https?:$/.test(location.protocol) ? location.origin+location.pathname : 'https://afterglow-mira-vale.heroicberet16.chatgpt.site/';
  const share = {url, title:'Afterglow — Mira Vale',text:'Listen to Afterglow by Mira Vale'};
  $('#email').href='mailto:?subject='+encodeURIComponent(share.title)+'&body='+encodeURIComponent(share.text+'\n\n'+url);
  const copy = $('#copy');
  const backup = $('#fallbackLink');
  const resetCopy = () => {
    copy.querySelector('span').textContent='Copy link';
    copy.querySelector('use').setAttribute('href','#link');
    backup.hidden = true;
  };
  $('#sharing').addEventListener('close',resetCopy);
  copy.addEventListener('click',async() => {
    let complete = false;
    try { await navigator.clipboard.writeText(url); complete = true; }
    catch {
      backup.value=url; backup.hidden=false; backup.focus(); backup.select();
      try { complete = document.execCommand('copy'); } catch {}
    }
    if (complete) {
      backup.hidden = true;
      copy.querySelector('span').textContent='Link copied';
      copy.querySelector('use').setAttribute('href','#done');
    } else copy.querySelector('span').textContent='Select and copy this link';
  });
  if (navigator.share) {
    $('#nativeShare').hidden=false;
    $('#nativeShare').addEventListener('click',async() => {
      try { await navigator.share(share); } catch (error) { if (error.name !== 'AbortError') copy.click(); }
    });
  }
  metadata();
  reflectVolume();
  fitWave();
  requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('ready')));
})();
