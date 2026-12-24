/* ==========================================================================
   CONFIG — general game settings. Safe to tweak.
   ========================================================================== */
const CONFIG = {
  // "Show next step" floats out after this many seconds
  NEXT_STEP_AFTER: { maze: 5, river: 7 },
  REVEAL_TIME: 2.2,       // how long the camera takes to zoom out (seconds)

  PLAYER_SPEED: 72,       // walking speed in pixels per second
  RUN_MULTIPLIER: 1.6,    // hold Shift to run
  GUIDE_ARROW: true,      // golden arrow around the monkey that points the way

  START_WITH_SOUND: true, // press M in game to mute / unmute
  SKIP_TITLE: false,      // true = skip the title (handy while editing)
  DEBUG: false,           // true = show solid tiles and the scroll places
                          // (toggle in game with F3 or the ` key)

  // The game is drawn at this small size and scaled up to fit the window.
  VIEW_W: 384,
  VIEW_H: 216,
};

const TILE = 16; // tile size in pixels (all art is drawn for 16x16 tiles)

// Shortcuts for editing, added to the address:
//   index.html?scroll=1   read scroll 1 right away (?scroll=2 for scroll 2)
//   index.html?stage=2    start at the river
//   index.html?skip  ?debug  ?mute
const URL_OPTIONS = new URLSearchParams(location.search);
if (URL_OPTIONS.has('skip')) CONFIG.SKIP_TITLE = true;
if (URL_OPTIONS.has('debug')) CONFIG.DEBUG = true;
if (URL_OPTIONS.has('mute')) CONFIG.START_WITH_SOUND = false;
