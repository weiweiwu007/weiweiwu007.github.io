// The Quantitative "World-Action Model" clip of the project page: the world-action scene from the moment its Figure 7
// panel is in place (the grid has moved left) to the end, without the long rest between the success-rate bars and the
// speedup bars (nothing changes on the panel from 6.6 s to 9.3 s). The page crops the frame to the panel.
(() => {
const s = SCENES.find(x => x.name === 'world_action'), a = 5.0, b = s.dur, CUT = [6.6, 9.3], skip = CUT[1] - CUT[0];
SCENES.length = 0;
SCENES.push({ name: 'wam_chart', dur: b - a - skip, leave: s.leave, build: light => {
  const draw = s.build(light);
  return (t, playing) => { const u = a + t; draw(u < CUT[0] ? u : u + skip, playing); };
} });
})();
