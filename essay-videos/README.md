# Essay videos

One 30 second video for each essay on [aakashpathak.substack.com](https://aakashpathak.substack.com), made for LinkedIn: 1440 x 1800 (4:5), 30 fps, with sound.

The idea is the same in all of them. The full stop at the end of the first line drops out of the sentence, acts out the essay, and comes back as the full stop of the title.

```
npm ci
pip install numpy scipy soundfile pyloudnorm
AVATAR=/path/to/photo.png ./make.sh        # all of them, into out/final
AVATAR=/path/to/photo.png ./make.sh 07     # just one
```

- `scenes/` one file per essay: the words, the picture, the chords
- `lib/` the type, colour and motion they share
- `audio/synth.py` writes the music. Every sound is synthesised here, so there is nothing to license
- `render.mjs sheet 07` makes a contact sheet, `render.mjs still 07 --t 8` a single frame
- `check_copy.py <folder of essay texts>` checks that every word on screen comes from the essay, stays up long enough to read, and does not collide with anything

Needs Node 20 or later, Python 3.10 or later, and ffmpeg. Type is Google Sans Flex, under the SIL Open Font License in `assets/`.
