# Spoken voices

Every spoken line is one file: `public/assets/audio/voice/<mission>/<number>.m4a`, for mission one `s01`, for mission two `s02`. The numbers are those of the script. Which line has which number, and whether it is whispered, shouted or comes out of a telephone, stands in the mission's script: `01_night/script.ts` and `02_latif/script.ts`, together with the feeling his face shows while he says it, and `03_bread/say.ts`. The lines of the first two are numbered by scene and line: `8.3.m4a` is the third line of scene 8, `4.x.m4a` the one for who is found there, `4.y.m4a` for who has got away.

## Put in another recording

1. Name the recording after its line: `8.3.wav`, `16c.wav`, `line-16c.wav` or `line-m2-16c.wav` (also mp3, m4a, flac, ogg). Record it dry: the game itself adds distance, walls, telephone, radio and doors.
2. `python3 tools/audio/voices.py <folder with the recordings> s01`

It cuts the silence, brings all lines to the same loudness and replaces only the lines that are in the folder. A line without a file is shown and stays silent. After a line was added or taken away by hand, run the tool once more, since it also writes `list.json`.

## Take another version of a line

Some lines of mission three have two or three versions, all of them in the folder. `PICK` in `03_bread/say.ts` says which one is spoken, `SET` the same for lines that belong together: change the number there, and the words on the screen change with the voice.

## Soldiers in a fight

Soldiers of the enemy say nothing in a fight, they only make sounds, until there are Dari voices. `LINES` in `tools/audio/warn.py` lists the shouts of missions one and two that were replaced; each file is as long as the spoken one was, because the words on the screen stand until the voice ends.

## Lines of mission one that rest

Mission one shows some of its talks as short silent texts (`01_night/written.ts`). The lines nobody says any more are under `RESTING` in `01_night/script.ts`, and their recordings are kept. `4.9a` is the first half of the old `4.9`, `9.7b` the second half of the old `9.7`: whoever records these two again records only the half that is in `SCRIPT`.

## What the game does with it

- The voice starts with its line on the screen, and the line stands until the voice has ended.
- It comes from the head of whoever says it, and the mouth moves with its loudness.
- Only one person talks at a time. The story breaks off a shout, a shout never breaks off the story.
- It stops with a skipped or broken off scene, a loss and the way back to the start, and waits in the pause menu.
- Music and wind go down while somebody talks.

`npm run replay -- voices-s01_night` plays mission one with a loss in every step and checks all this, `sangar:voices` does the same with mission two.

## People in free play

What people say outside missions is in `public/assets/audio/voice/free/`. `lines.json` there lists who says it, the words on the screen, the file and how (`*`: whoever says it). A line many kinds of people say has a recording for each: `-o` an old man, `-w` a woman, `-b` a boy, `-g` a girl; the plain name is used where there is none. The loader (`src/audio/street.ts`) fetches each file when it is first wanted and is silent during missions. What Arman and Kaka say themselves is recorded in AI Studio with their own designed voices; the echo at the caves is the tail of his shout.

What people say among themselves (`src/audio/chatter.ts`) uses the same files: two who stand together, walkers who greet each other, keepers who call out, children, farmers across the fields, voices out of a house. Up to three talks run at once, heard from where the people stand and not written on the screen. They stop for a mission, a fight and shots, and step back while a line of the story is heard. Which lines go together stands in `chatter_lines.ts`, found by their English words. `crowd.m4a` and `crowd_kids.m4a` are the hum under it, mixed from the same recordings by `tools/audio/crowd.py`. `BLIND=1 DARK=1 node tools/qa/street.mjs 30 bazaar` counts who speaks and measures how loud, with `npm run dev -- --port 5311` running; nobody hears anything there.

To put in another recording, name it after the file it replaces and run `python3 tools/audio/voices.py <folder> free`. A line is found by its English words, so after changing them in the code change them in `lines.json` too.
