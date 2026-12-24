/* ==========================================================================
   STORY — every other text in the game. Change anything between the quotes.
   (Your two paragraphs are in js/reflections.js.)
   ========================================================================== */
const STORY = {
  title: 'Journey in ET5001',
  subtitle: 'My reflection on ET5001',
  start: { keys: 'Press any arrow key to start walking', touch: 'Tap to start' },

  /* ---------- the button that floats out in both stages (optional for the player) ---------- */
  nextStep: { question: 'Stuck?', button: 'Show next step' },

  /* ---------- stage 1 ---------- */
  maze: {
    name: 'Stage 1',
    task: 'Can you find the way through the maze?',
    answer: 'There is so much space beside the maze. Just walk around it!',
    exit: 'Exit', // small sign over the way out
  },

  /* ---------- between the stages ---------- */
  path: { task: 'Follow the path to the river' },

  /* ---------- stage 2 ---------- */
  river: {
    name: 'Stage 2',
    task: 'Can you find a way across the river?',
    answer: 'The river is very shallow. Just walk across!',
    // what the monkey thinks:
    noBridge: 'Hmm... there is no bridge.',
    stillNoBridge: 'No bridge here either...',
    wet: "Oh! It's only ankle-deep!",
  },

  /* ---------- the line under an open scroll ---------- */
  scroll: {
    keys: 'Keep walking to go on', touch: 'Tap to go on',
    lastKeys: 'Press any key to finish', lastTouch: 'Tap to finish',
    more: '\u2193 Scroll to read on',
  },

  /* ---------- the end ---------- */
  ending: { title: 'Thank you!', text: 'This was my journey in ET5001.', again: 'Play again' },

  /* ---------- who is who ----------
     sprite: which art from js/art.js (monkey | professor) */
  player: 'monkey',
  characters: {
    monkey: { name: 'Monkey', sprite: 'monkey' },
    lerwen: { name: 'Prof. Lerwen', sprite: 'professor' },
  },
};
