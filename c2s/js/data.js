window.C2S_SITE = {
  grids: [

    {
      key: 'ideogram4_4k',

      refs: [
        'Table 1, Figure 6, Table S3, Figure S4.'
      ],
      group: 'Base',
      tab: 'Ideogram 4 · 4K',
      title: 'Ideogram 4 · Base · 4K (4096²)',
      kind: 'image', ext: 'avif',
      dir: 'media/image/ideogram4_4k',
      aspect: '1 / 1',
      methods: [
        { key: 'full_dense',  label: 'Full-Dense',  speedup: '1.0×' },
        { key: 'ralu',        label: 'RALU',        speedup: '11.5×', url: 'https://arxiv.org/abs/2507.08422' },
        { key: 'jit',         label: 'JiT',         speedup: '11.9×', url: 'https://arxiv.org/abs/2603.10744' },
        { key: 'speed',       label: 'SPEED',       speedup: '10.4×', url: 'https://arxiv.org/abs/2605.18736' },
        { key: 'ditfastattn', label: 'DiTFastAttn', speedup: '9.8×', url: 'https://openreview.net/forum?id=51HQpkQy3t' },
        { key: 'area',        label: 'AReA',        speedup: '11.6×', url: 'https://arxiv.org/abs/2610.17227' },
        { key: 'c2s',         label: 'C2S',         speedup: '12.8×', ours: true }
      ],
      items: [

        { id: 'p0310' },
        { id: 'p0136' },
        { id: 'p0375' }
      ]
    },
    {

      key: 'ideogram4_2k',

      refs: [
        'Table S5, Figure S6.'
      ],
      group: 'Base',
      tab: 'Ideogram 4 · 2K',
      title: 'Ideogram 4 · Base · 2K (2048²)',
      kind: 'image', ext: 'avif',
      dir: 'media/image/ideogram4_2k',
      aspect: '1 / 1',
      methods: [
        { key: 'full_dense',  label: 'Full-Dense',  speedup: '1.0×' },
        { key: 'ralu',        label: 'RALU',        speedup: '2.4×', url: 'https://arxiv.org/abs/2507.08422' },
        { key: 'jit',         label: 'JiT',         speedup: '2.4×', url: 'https://arxiv.org/abs/2603.10744' },
        { key: 'speed',       label: 'SPEED',       speedup: '2.4×', url: 'https://arxiv.org/abs/2605.18736' },
        { key: 'ditfastattn', label: 'DiTFastAttn', speedup: '2.3×', url: 'https://openreview.net/forum?id=51HQpkQy3t' },
        { key: 'c2s',         label: 'C2S',         speedup: '2.4×', ours: true }
      ],
      items: [
        { id: 'p0650' },
        { id: 'p2051' },
        { id: 'p0018' }
      ]
    },
    {
      key: 'flux3_4k',

      refs: [
        'Table 1, Figure 6, Table S3, Figure S5.'
      ],
      group: 'Base',
      tab: 'FLUX 3 · 4K',
      title: 'FLUX 3 Image Klein · Base · 4K (4096²)',
      kind: 'image', ext: 'avif',
      dir: 'media/image/flux3_4k',
      aspect: '1 / 1',
      methods: [
        { key: 'full_dense',  label: 'Full-Dense',  speedup: '1.0×' },
        { key: 'ralu',        label: 'RALU',        speedup: '7.5×', url: 'https://arxiv.org/abs/2507.08422' },
        { key: 'jit',         label: 'JiT',         speedup: '8.0×', url: 'https://arxiv.org/abs/2603.10744' },
        { key: 'speed',       label: 'SPEED',       speedup: '7.7×', url: 'https://arxiv.org/abs/2605.18736' },
        { key: 'ditfastattn', label: 'DiTFastAttn', speedup: '7.0×', url: 'https://openreview.net/forum?id=51HQpkQy3t' },
        { key: 'area',        label: 'AReA',        speedup: '7.9×', url: 'https://arxiv.org/abs/2610.17227' },
        { key: 'c2s',         label: 'C2S',         speedup: '8.2×', ours: true }
      ],
      items: [

        { id: 'p0205' },
        { id: 'p0249' },
        { id: 'p0410' }
      ]
    },

    {

      key: 'flux3dist_4k',

      refs: [
        'Table 3, Table S7, Figure S7.'
      ],
      group: 'Distilled',
      tab: 'FLUX 3 Klein · 4K',
      title: 'FLUX 3 Image Klein · Distilled · 4K (4096²)',
      kind: 'image', ext: 'avif',
      dir: 'media/image/flux3dist_4k',
      aspect: '1 / 1',
      methods: [
        { key: 'full_dense', label: 'Distilled', speedup: '5.8×' },
        { key: 'c2s',        label: 'Distilled + C2S', speedup: '86.6×', ours: true }
      ],
      items: [
        { id: 'p0431' },
        { id: 'p0185' },
        { id: 'p0385' }
      ]
    },
    {

      key: 'flux2dist_2k',

      refs: [
        'Table S7, Figure S7.'
      ],
      group: 'Distilled',
      tab: 'FLUX.2 Klein · 2K',
      title: 'FLUX.2 Klein · Distilled · 2K (2048²)',
      kind: 'image', ext: 'avif',
      dir: 'media/image/flux2dist_2k',
      aspect: '1 / 1',
      methods: [
        { key: 'full_dense', label: 'Distilled', speedup: '24.2×' },
        { key: 'c2s',        label: 'Distilled + C2S', speedup: '83.9×', ours: true }
      ],
      items: [
        { id: 'p0063' },
        { id: 'p2466' },
        { id: 'p1301' }
      ]
    },
    {

      key: 'ideogram4_4k_teacache',

      refs: [
        'Table S9, Figure S8.'
      ],
      group: 'Feature caching',
      tab: 'Ideogram 4 · 4K · TeaCache',
      title: 'Ideogram 4 · 4K · TeaCache',
      kind: 'image', ext: 'avif',
      dir: 'media/image/ideogram4_4k_teacache',
      aspect: '1 / 1',
      methods: [
        { key: 'full_dense', label: '+ TeaCache', speedup: '2.9×' },
        { key: 'c2s',        label: '+ TeaCache + C2S', speedup: '22.3×', ours: true }
      ],
      items: [
        { id: 'p0330' },
        { id: 'p0220' },
        { id: 'p0456' }
      ]
    },
    {

      key: 'ideogram4_4k_magcache',

      refs: [
        'Table S9, Figure S8.'
      ],
      group: 'Feature caching',
      tab: 'Ideogram 4 · 4K · MagCache',
      title: 'Ideogram 4 · 4K · MagCache',
      kind: 'image', ext: 'avif',
      dir: 'media/image/ideogram4_4k_magcache',
      aspect: '1 / 1',
      methods: [
        { key: 'full_dense', label: '+ MagCache', speedup: '3.0×' },
        { key: 'c2s',        label: '+ MagCache + C2S', speedup: '27.7×', ours: true }
      ],
      items: [
        { id: 'p0023' },
        { id: 'p0371' },
        { id: 'p0498' }
      ]
    },
    {

      key: 'ideogram4_4k_seacache',

      refs: [
        'Table S9, Figure S8.'
      ],
      group: 'Feature caching',
      tab: 'Ideogram 4 · 4K · SeaCache',
      title: 'Ideogram 4 · 4K · SeaCache',
      kind: 'image', ext: 'avif',
      dir: 'media/image/ideogram4_4k_seacache',
      aspect: '1 / 1',
      methods: [
        { key: 'full_dense', label: '+ SeaCache', speedup: '2.6×' },
        { key: 'c2s',        label: '+ SeaCache + C2S', speedup: '21.5×', ours: true }
      ],
      items: [
        { id: 'p0321' },
        { id: 'p0315' },
        { id: 'p0206' }
      ]
    },

    {
      key: 'a14b_720p',
      group: 'Base',
      tab: 'WAN 2.2 · 720p',
      title: 'WAN 2.2 A14B · Base · 720p (81 × 720 × 1280)',
      kind: 'video', ext: 'mp4',
      dir: 'media/video/a14b_720p',
      aspect: '1280 / 720',
      methods: [
        { key: 'full_dense', label: 'Full-Dense', speedup: '1.0×' },
        { key: 'c2s', label: 'C2S', speedup: '3.9×', ours: true }
      ],
      items: [
        { id: 'p0185' },
        { id: 'p0015' },
        { id: 'p0019' },
        { id: 'p0020' }
      ]
    },
    {
      key: 'a14b_960p',
      group: 'Base',
      tab: 'WAN 2.2 · 960p',
      title: 'WAN 2.2 A14B · Base · 960p (81 × 960 × 1664)',
      kind: 'video', ext: 'mp4',
      dir: 'media/video/a14b_960p',
      aspect: '1664 / 960',
      methods: [
        { key: 'full_dense', label: 'Full-Dense', speedup: '1.0×' },
        { key: 'c2s', label: 'C2S', speedup: '7.6×', ours: true }
      ],
      items: [
        { id: 'p0058' },
        { id: 'p0068' },
        { id: 'p0089' },
        { id: 'p0054' }
      ]
    },
    {
      key: 'lightning_720p',
      group: 'Distilled',
      tab: 'WAN 2.2 Lightning · 720p',
      title: 'WAN 2.2 A14B + Lightning · Distilled · 720p',
      kind: 'video', ext: 'mp4',
      dir: 'media/video/lightning_720p',
      aspect: '1280 / 720',
      methods: [
        { key: 'full_dense', label: 'Distilled', speedup: '19.9×' },
        { key: 'c2s', label: 'Distilled + C2S', speedup: '57.5×', ours: true }
      ],
      items: [
        { id: 'p0125' },
        { id: 'p0109' },
        { id: 'p0128' }
      ]
    },
    {
      key: 'teacache_720p',
      group: 'Feature caching',
      tab: 'WAN 2.2 · 720p · TeaCache',
      title: 'WAN 2.2 A14B · 720p · TeaCache',
      kind: 'video', ext: 'mp4',
      dir: 'media/video/teacache_720p',
      aspect: '1280 / 720',
      methods: [
        { key: 'full_dense', label: '+ TeaCache', speedup: '2.7×' },
        { key: 'c2s', label: '+ TeaCache + C2S', speedup: '6.3×', ours: true }
      ],
      items: [
        { id: 'p0151' },
        { id: 'p0199' }
      ]
    },
    {
      key: 'magcache_720p',
      group: 'Feature caching',
      tab: 'WAN 2.2 · 720p · MagCache',
      title: 'WAN 2.2 A14B · 720p · MagCache',
      kind: 'video', ext: 'mp4',
      dir: 'media/video/magcache_720p',
      aspect: '1280 / 720',
      methods: [
        { key: 'full_dense', label: '+ MagCache', speedup: '1.5×' },
        { key: 'c2s', label: '+ MagCache + C2S', speedup: '4.7×', ours: true }
      ],
      items: [
        { id: 'p0161' },
        { id: 'p0171' }
      ]
    },
    {
      key: 'seacache_720p',
      group: 'Feature caching',
      tab: 'WAN 2.2 · 720p · SeaCache',
      title: 'WAN 2.2 A14B · 720p · SeaCache',
      kind: 'video', ext: 'mp4',
      dir: 'media/video/seacache_720p',
      aspect: '1280 / 720',
      methods: [
        { key: 'full_dense', label: '+ SeaCache', speedup: '1.5×' },
        { key: 'c2s', label: '+ SeaCache + C2S', speedup: '4.9×', ours: true }
      ],
      items: [
        { id: 'p0181' },
        { id: 'p0189' }
      ]
    },

    {

      key: 'robomme',
      title: 'LingBot-VA + C2S · RoboMME',
      kind: 'video', ext: 'mp4', loop: 'each',
      dir: 'media/wam/robomme',
      aspect: '2 / 1',
      methods: [

        { key: 'videoplacebutton_ep21', label: 'VideoPlaceButton', speedup: '2.87×', ours: true },
        { key: 'videoplaceorder_ep25',  label: 'VideoPlaceOrder',  speedup: '3.41×', ours: true },
        { key: 'movecube_ep18',         label: 'MoveCube',         speedup: '2.75×', ours: true }
      ],
      items: [
        { id: 'c2s' }
      ]
    }
  ]
};
