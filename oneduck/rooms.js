// Every room in the house. This one file feeds both the website and the app (OneDuck/Parity/export.mjs),
// so a room can never have a different shape in the two places.
// The order is the link format: add rooms to the end, never reorder, and never move furniture once a room is out.
(function (root) {
  const plan = (name, tip, entry, exit, blocks, more = {}) => ({
    name, tip, entry, exit, gravity: 1400, grip: 1000, water: 0, winds: [], without: [], ...more,
    blocks: blocks.map(([what, x, y, w, h, o = {}]) => ({ what, x, y, w, h, bounce: 0, belt: 0, ...o })),
  });
  root.OneDuckRooms = [
    plan('Playroom', 'Get the duck out the far door.', 430, 330, [['cabinet', 345, 650, 130, 250]]),
    plan('Kitchen', 'The fridge is in the way.', 340, 400, [['counter', 290, 700, 170, 200], ['fridge', 460, 470, 120, 430]]),
    plan('Laundry', 'The belt runs backwards.', 360, 500, [['conveyor belt', 230, 620, 340, 36, { belt: -190 }], ['washing machine', 310, 656, 170, 244]]),
    plan('Bathroom', 'Somebody left the tap on.', 480, 440, [['laundry basket', 350, 620, 110, 280]], { water: 780, without: ['toaster', 'fan'] }),
    plan('Bedroom', 'The bed is very bouncy.', 380, 270, [['bed', 240, 760, 330, 140, { bounce: 0.86 }]]),
    plan('Gallery', 'Please do not touch the plinths.', 460, 360, [['first plinth', 220, 640, 80, 260], ['second plinth', 390, 540, 80, 360], ['third plinth', 550, 660, 70, 240]]),
    plan('Greenhouse', 'Warm air rises from the vent.', 640, 270, [['potting bench', 440, 560, 110, 340]], { winds: [{ x: 230, y: 330, w: 130, h: 570, vx: 0, vy: -520 }] }),
    plan('Freezer', 'The floor is slippery.', 540, 460, [['block of ice', 370, 690, 130, 210]], { grip: 110 }),
    plan('Attic', 'Mind the beam.', 330, 370, [['roof beam', 385, 0, 40, 400], ['old trunk', 470, 730, 160, 170]]),
    plan('Study', 'It is a long way up.', 500, 300, [['small bookcase', 260, 760, 120, 140], ['big bookcase', 380, 600, 130, 300]]),
    plan('Cellar', 'Mind the boiler.', 620, 330, [['barrels', 330, 740, 180, 160], ['boiler', 500, 0, 80, 190]]),
    plan('Moon room', 'Everything falls slowly here.', 640, 240, [['rocket', 360, 360, 90, 540]], { gravity: 560 }),
  ];
})(typeof window === 'undefined' ? globalThis : window);
