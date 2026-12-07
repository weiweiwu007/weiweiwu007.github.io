// A copy of video/export.js that posts JPEG frames at full quality (the PNG frames of the large post-training photos stall the render).
// Renders the whole video frame by frame when the page is opened with ?export through export.py.
// For every frame: seek the player, wait until every clip has finished seeking, draw again, and post the canvas as a
// JPEG to export.py, which pipes the frames into ffmpeg. Nothing depends on real time, so no frame is dropped.
(async () => {
  if (!EXPORT) return;
  const FPS = 30, cv = document.getElementById('c');
  const post = (path, body) => fetch(path, { method: 'POST', body });
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const isVideo = m => m instanceof HTMLVideoElement;
  const ready = m => isVideo(m) ? m.readyState >= 2 : m.complete && m.naturalWidth > 0;
  for (let i = 0; !MEDIA.every(ready); i++) {
    if (i === 600) { await post('/fail', 'not loaded: ' + MEDIA.filter(m => !ready(m)).map(m => m.src).join(' ')); return; }
    await sleep(200);
  }
  const clips = MEDIA.filter(isVideo);
  async function settle(t) {   // every clip has decoded the frame it was sent to
    for (let i = 0; !clips.every(v => !v.seeking && v.readyState >= 2); i++) {
      if (i === 2000) { await post('/fail', `clips did not settle at ${t}`); throw new Error('settle'); }
      await sleep(5);
    }
  }
  await post('/scenes', JSON.stringify(PLAYER.scenes.map(s => ({ name: s.name, dur: s.dur, audio: s.audio }))));
  const frames = Math.round(PLAYER.total * FPS);
  for (let n = 0; n < frames; n++) {
    const t = n / FPS;
    PLAYER.seek(t); await settle(t); PLAYER.seek(t);
    const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', 1.0));
    await post(`/frame?n=${n}&of=${frames}`, blob);
  }
  await post('/done', '');
})();
