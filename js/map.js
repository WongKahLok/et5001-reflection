/* ==========================================================================
   MAP — the whole journey as one world, drawn with letters, left to right:

     maze + open meadow  →  scroll 1  →  path  →  river  →  scroll 2

   Every character is one 16x16 tile. Keep all rows the same length.

   GROUND                         PROPS (solid)            SPECIAL
   .  grass                       H  maze hedge            @  player start
   ,  grass with flowers          T  round tree            1  scroll 1 (3x3 tiles)
   "  tall grass                  Y  pine tree             2  scroll 2 (3x3 tiles)
   m  mushrooms                   o  bush                  P  Prof. Lerwen
   =  cobblestone path            r  rock                  A-Z  buildings & objects
   :  dirt path                   t  tree stump                 (see MAP_OBJECTS)
   ~  river (shallow!)            f  fence (auto-joins)
   #  cliff (solid)               l  street lamp
   %  stairs                      u  barrel
                                  k  crate

   THE MAZE: the gap in its left wall is the entrance, the gap in its right
   wall is the exit. There is no way from one to the other on purpose.
   If you change the hedges, keep it that way.

   THE RIVER: no bridge on purpose. The monkey can wade through it anywhere.
   ========================================================================== */

const MAP = [
  'TYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYT~~~~~~~~YTYTYTYTYTYTY',
  'YTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTY~~~~~~~~TYTYTYTYTYTYT',
  'TY......HHHHHHHHHHHHHHHHHHHHH..........YTY...........T.."....~~~~~~~~...........TY',
  'YTY...o.H:::::H:::::::::::::H..Y..T....TYT.....T.........Y...~~~~~~~~....Y..T...YT',
  'TY......H:H:HHH:HHHHHHHHH:H:H........T.YTY.T......Y........r.~~~~~~~~..T........TY',
  'YT..""..H:H:::::::H:::H:H:H:H..........TYT..........,,.o....~~~~~~~~.".........YYT',
  'TY..."..H:HHHHHHHHH:HHH:HHH:H...,,.o...YTY...Y..o.........".~~~~~~~~............TY',
  'YT......H:H:H:::::::H:::::::H....,.l...YTY......."........."~~~~~~~~..o.......o.YT',
  'TY......H:H:H:HHHHHHH:HHHHHHH.....::111:::::::...."..r....o.~~~~~~~~............TY',
  'YT..:::@::H:H:H:::::::H:::::::::::::111:::::::::......,,....~~~~~~~~.."..,.....YYT',
  'TY..::..H:H:H:HHHHHHHHH:HHH:H..::.::111:::::::::::.l...,....~~~~~~~~.r..,,,.,...TY',
  'YT..::..H:::H:::::::::::H:H:H..::..l...ooo....::::::.....l..~~~~~~~~...l...l.,..YT',
  'TYo.::..HHH:HHHHHHHHHHHHH:H:Ho.::...r..YoY......::::::::::::~~~~~~~~::::222:.,,.TY',
  'YT..::..H:::::::::::::::::H:H..::......TYT.....,,.::::::::::~~~~~~~~::::222:P.,.YT',
  'TY..::..HHHHHHHHHHHHHHHHHHHHH..::....o.YTY...o..,...::::::::~~~~~~~~::::222:.,,.TY',
  'YT,.::.........................::..,...TYT...............l..~~~~~~~~...l...l.,..YT',
  'TY,.:::::::::::::::::::::::::::::..,,..YTY.Y..........,...r.~~~~~~~~....,,,.,...TY',
  'YTm..:::::::::::::::::::::::::::.......TYT........o...,,....~~~~~~~~r....,.....YYT',
  'TY................................"....YTY....Y..........""~~~~~~~~...".........TY',
  'YT........,,,.......,,,..""........."".TYT.................~~~~~~~~...."...""...YT',
  'TYY...,,...,.....,...,...".....""..."..YTY.....t..,.Y...o..~~~~~~~~.o..........YTY',
  'YT......."....,..".........,,.........YTYT..T......,.......~~~~~~~~......Y...o..YT',
  'TY....r......,,.""....,,...,,.....t....YTY...."..........r~~~~~~~~....T.........TY',
  'YT..T....o.......r......o...........Tm.TYT.Y.....T.....T..~~~~~~~~.........T....YT',
  'TY.m..........T.....Y......T..Y........YTY................~~~~~~~~..............TY',
  'YTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYT~~~~~~~~YTYTYTYTYTYTYTYT',
  'TYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTYTY~~~~~~~~TYTYTYTYTYTYTYTY',
];

/* --------------------------------------------------------------------------
   MAP_OBJECTS — extra buildings and objects, if you want to decorate.
   Give a capital letter a meaning here, then use it in the map above.
   A block of the same letter becomes ONE object filling that block,
   e.g. a 6x5 block of 'A' is a 6x5-tile house.

   type: 'house'  → roof: red | orange | blue | gray | green | purple
                    door: colour, chimney: true/false   (door is bottom-centre)
   type: 'well' (2x2) | 'bench' (2x1)
   -------------------------------------------------------------------------- */
const MAP_OBJECTS = {
  // A: { type: 'house', roof: 'red', chimney: true, door: '#8a5a33' },
  N: { type: 'bench' },
};

/* Characters standing in the world: map letter → name in STORY.characters */
const MAP_NPCS = {
  P: 'lerwen',
};
