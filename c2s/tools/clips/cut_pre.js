// The pre-training scene from just before its figure fades in (SHOW) to the end; the page crops the title away.
(() => {
const s = SCENES.find(x => x.name === 'pretrain'), a = 0.3;
SCENES.length = 0;
SCENES.push({ name: 'pre_cut', dur: s.dur - a, leave: s.leave, build: light => { const draw = s.build(light); return (t, playing) => draw(a + t, playing); } });
})();
