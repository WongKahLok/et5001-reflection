<<<<<<< HEAD
# Journey in ET5001

A small top-down pixel-art game that holds my reflection on ET5001.

You play a **monkey** on a short walk with two obstacles that look impossible, but are not:

1. **The maze** cannot be solved. But there is plenty of space beside it: just walk around.
   At the other end a scroll (卷轴) waits with my **first paragraph**.
2. **The river** has no bridge. But the water is very shallow: just walk across.
   The scroll on the far side holds my **second paragraph**, and there the game ends.

It is one continuous world. There are no loading screens and nothing has to be clicked away:
the whole game can be played with the arrow keys alone.

- Plain HTML + JavaScript. There is nothing to install and no build step.
- All the art is drawn by code, so there are no image files.
- This folder works on its own. You can rename it, move it or zip it.

## Run it

Double-click **`index.html`**. It opens in your browser and runs straight from the folder.

## ★ Put your two paragraphs in (`js/reflections.js`)

Open `js/reflections.js` and paste your writing between the two backticks after `text:`.

| Entry | Where the player finds it |
| --- | --- |
| `first` | on the scroll at the other end of the maze |
| `second` | on the scroll on the far side of the river |

```js
first: {
  title: 'The Maze',     // '' = no title
  text: `
My first paragraph...

An empty line starts a new paragraph. **Double stars** make bold, *single stars* make italics.
`,
},
```

- The letters get smaller by themselves so that the text fits. About 250 words fit on a scroll.
  Longer texts still work: the reader can scroll.
- Quotes `'` and `"` are fine. Only the backtick `` ` `` itself needs care: write `` \` ``.

**Check how it looks without playing:** put one of these behind the address.

| Address | What it does |
| --- | --- |
| `index.html?scroll=1` | opens the first scroll right away |
| `index.html?scroll=2` | opens the second scroll right away |
| `index.html?stage=2` | starts at the river |
| `index.html?skip` | skips the title |
| `index.html?debug` | shows solid tiles (red), scroll places (yellow) and hitboxes |
| `index.html?mute` | starts with the sound off |

You can combine them, e.g. `index.html?stage=2&debug`.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Walk | Arrow keys or WASD | pad in the corner |
| Run | hold Shift | |
| "Show next step" (optional) | E, Space, Enter or click | tap the button |
| Leave a scroll | just walk on (any arrow key), E or click | tap |
| Read on in a long text | ↑ ↓ or mouse wheel | swipe |
| Sound on/off | M | speaker button |

## How the game flows

1. **Title.** It lies over the maze and fades away with the first step.
2. **Stage 1, the maze.** The maze fills the screen. After **5 seconds** the button
   *"Stuck? Show next step"* floats out. It is optional. Pressing it moves the camera back: now you see
   the wide meadow around the maze, and golden dots lead to the scroll.
   Players who simply walk out of the maze and around it get the same view without the button.
3. **Scroll 1** opens by itself when the monkey steps on the stone slab, and rolls up when the player walks on.
4. **Stage 2, the river.** The monkey stops at the edge (*"Hmm... there is no bridge."*) and can look for a bridge
   along the bank. After **7 seconds** the button floats out again. It shows how shallow the water is.
   Players who keep pushing into the water find out by themselves.
5. **Scroll 2** opens on the far side, next to Prof. Lerwen. Then the camera moves out to the whole journey,
   with the closing words. *Play again* flies back to the maze.

## Changing things

**All other texts** are in `js/story.js`: title, tasks, answers, the button, the monkey's thoughts, the ending.

**Times and speed** are in `js/config.js`:

```js
NEXT_STEP_AFTER: { maze: 5, river: 7 },  // seconds until "Show next step" appears
REVEAL_TIME: 2.2,                        // how long the camera takes to move back
PLAYER_SPEED: 72,
GUIDE_ARROW: true,                       // false = no golden arrow around the monkey
```

**The world** is in `js/map.js`: a picture made of letters, one letter per 16×16 tile, with a legend at the top.
Keep every row the same length. `?debug` shows what is solid.

- `@` is the start, `1` and `2` are the two scrolls (3×3 tiles each), `~` is the river.
- `H` are the hedges of the maze. The gap in the left wall is the entrance, the gap in the right wall is the exit,
  and there is no way between them **on purpose**.
- `P` is Prof. Lerwen. Replace the letter with a `.` if she should not be there.

**The art** is in `js/art.js`. Characters are text grids (`CHARACTER_ART`) in which each letter is one pixel.
The colours of grass, water and trees are in `PAL` at the top.
Open `tools/art-preview.html` after editing to see every sprite big.

## Project files

```
index.html              page (canvas + HTML on top of it)
css/style.css           task line, button, scroll, title, ending, touch pad
js/reflections.js       ★ YOUR TWO PARAGRAPHS
js/story.js             ★ all other texts
js/config.js            times, speed, settings
js/map.js               the world drawn with letters
js/main.js              game loop, the two stages, camera, drawing
js/ui.js                task line, button, scroll page, title, ending, touch pad
js/world.js             turns map.js into ground, walls, objects and routes
js/entities.js          the monkey and Prof. Lerwen
js/art.js               all pixel art
js/input.js             keyboard mapping
js/audio.js             little sound effects (no files)
tools/art-preview.html  shows every sprite big
```

## Sharing it

The folder is a static website. Zip it and send it (the reader unzips it and double-clicks `index.html`),
or upload it as it is to GitHub Pages, Netlify Drop or itch.io to get a link.
The fonts (Pixelify Sans and Lora) come from Google Fonts. Without internet the game uses a monospace font and Georgia.
=======
# et5001-reflection
>>>>>>> 683e836293464c492415fa1bbaa430facd7f3d2f
