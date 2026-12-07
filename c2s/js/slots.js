/* ====================================================================================================================
   FILL IN HERE: the media files this page still waits for.

   Each line below is one place on the page. A place whose file is '' shows a stand-in (a still picture, or a hatched
   empty box). To fill a place: put the file in the folder named on its line and write its path between the quotes.
   Nothing else on the page needs to change. When you are done, change SLOTS_VER below (any new text), and the same
   text after "slots.js?v=" in index.html, so browsers load the new list.

   The scripts that read this list: js/problem.js (Abstract animation) and js/race.js (Speedup Comparison).
   ==================================================================================================================== */
window.C2S_SLOTS_VER = '20261209j';
window.C2S_SLOTS = {

  /* 1. Abstract, first animation: the seven tiles that stand for videos MOVE. All seven are filled (12-07) with
        loops cut from the clips the model makers publish on their own pages (sources at the end of each line;
        cut by tools/make_problem_tiles.py, which is not part of the page).
        Format, if one is replaced: animated WebP (it loops by itself, no sound), about 5 s, 12 to 15 frames per
        second, 400 px wide (800 px for the wide LingBot-World tile), cropped to the tile's shape.
        From a video file:  ffmpeg -i in.mp4 -t 5 -vf "fps=12.5,scale=400:-2" -loop 0 -q:v 62 out.webp
        Folder: media/problem/ . The .jpg of the same name is the loop's first frame, shown if the loop fails to load. */
  problem: {
    gecko:         'media/problem/gecko.webp',           // MiniMax H3: minimax.io/blog/minimax-h3 (video 004)
    wan3:          'media/problem/wan3.webp',            // Wan 3: the opening clip of wan.video
    lingbot_space: 'media/problem/lingbot_space.webp',   // LingBot-World: technology.robbyant.com/lingbot-world
    cosmos:        'media/problem/cosmos.webp',          // Cosmos-Predict2.5: research.nvidia.com/labs/cosmos-lab/cosmos-predict2.5 (sec5_1)
    lingbot_cat:   'media/problem/lingbot_cat.webp',     // LingBot-World: technology.robbyant.com/lingbot-world
    pi07:          'media/problem/pi07.webp',            // pi 0.7: pi.website/blog/pi07 (coffee)
    lingbot_va:    'media/problem/lingbot_va.webp'       // LingBot-VA 2.0: technology.robbyant.com/lingbot-va-v2 (Air Hockey)
  },

  /* 2. Results > Speedup Comparison > Training-Free: the WAN 2.2 960p row shows seven C2S videos; all seven are filled.
        They are the 4th, 5th and 6th videos of that row in the recorded results clip (between p0068 and p0089).
        Format: mp4 (H.264, no sound), like the other files in media/video/a14b_960p/c2s/ . Put them in that folder. */
  wan960: [
    'media/video/a14b_960p/c2s/p0129.mp4',   // dolphins   (filled 12-07 from c2s_960p_new_picks, the videos of the
    'media/video/a14b_960p/c2s/p0124.mp4',   // spider      recorded results clip, at full 1664 x 960)
    'media/video/a14b_960p/c2s/p0165.mp4'    // F1 in the rain
  ],

  /* 3. Results > Speedup Comparison > C2S with Distillation: the three walls of finished results on the right are
        low-resolution cuts of the overview video (200 px pictures, 63 x 35 px videos). Each place below takes the
        ORIGINAL results: THE SAME results in THE SAME order as on that wall (left to right, then top to bottom).
        The files now on the page show which result each position holds: media/race/dist/f3/00.jpg ... 85.jpg,
        media/race/dist/f2/00.jpg ... 82.jpg, media/race/dist/wan/00.jpg ... 56.jpg. Do not overwrite those files:
        put the new ones in a new folder and name it here. The last position of each wall keeps the page's own file. */
  wallFlux3: '',   // FILL IN: a folder, e.g. 'media/race/dist/f3_full', holding 00.jpg ... 85.jpg: the 86 FLUX 3 Klein distilled + C2S results (4K), each resized to 512 x 512, JPEG quality 85
  wallFlux2: '',   // FILL IN: a folder, e.g. 'media/race/dist/f2_full', holding 00.jpg ... 82.jpg: the 83 FLUX.2 Klein distilled + C2S results (2K), each resized to 512 x 512, JPEG quality 85
  wallWan:   ''    // FILL IN: ONE video file, e.g. 'media/race/wall_wan22_full.mp4': the 57 WAN 2.2 Lightning + C2S results (720p) side by side in one picture of 3840 x 900: 12 columns x 5 rows, every tile exactly 320 x 180, no gaps or borders, filled row by row (the last row has 9 tiles, the rest black); all 57 play together; 16 frames per second, 81 frames, H.264 (yuv420p), no sound, index at the front (-movflags +faststart)
};
