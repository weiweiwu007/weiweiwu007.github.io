// The Results clip of the project page: four scenes of the video, each cut to its stretch (scene seconds), one after another.
(() => {
const CUT = { results_image: [2.1, 17.1], results_video: [0.9, 18.5], distillation: [0, 23.5], caching: [0, 7.179] };
const kept = SCENES.filter(s => CUT[s.name]).map(s => {
  const [a, b] = CUT[s.name];
  return { name: s.name, dur: b - a, leave: s.leave, build: light => { const draw = s.build(light); return (t, playing) => draw(a + t, playing); } };
});
SCENES.length = 0; SCENES.push(...kept);
})();
