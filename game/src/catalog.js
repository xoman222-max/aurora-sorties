// Aurora Sorties v2 — catalog.js
// Every countable thing in the game lives here: 8 aircraft, 48 part swaps
// (6 slots x 8 options), 16 faults + 8 weather events = 24 events, and
// 14 mission kinds. The generator turns the mission kinds into a seeded
// pool of 252 flyable sorties. All numbers shown in the game are counted
// from these arrays, never typed into a banner by hand.

export const AIRCRAFT = [
  { id: 'kestrel',  name: 'Kestrel Trainer',   role: 'Forgiving school plane', top: 62,  accel: 14, turn: 0.85, climb: 1.00, fuel: 100, hull: 100, cargo: 1, price: 0,    paint: '#e8b13c', accent: '#274b73' },
  { id: 'gull',     name: 'Gull Seaplane',     role: 'Harbour and lake work',  top: 70,  accel: 15, turn: 0.78, climb: 0.95, fuel: 120, hull: 110, cargo: 2, price: 900,  paint: '#dfe6ea', accent: '#1d7a8c' },
  { id: 'dart',     name: 'Dart Gate Racer',   role: 'Built for the rings',    top: 104, accel: 24, turn: 1.25, climb: 1.15, fuel: 70,  hull: 75,  cargo: 0, price: 2400, paint: '#d94f3d', accent: '#f2e3c6' },
  { id: 'albatross',name: 'Albatross Freighter',role: 'Heavy coastal cargo',   top: 78,  accel: 11, turn: 0.58, climb: 0.80, fuel: 190, hull: 150, cargo: 6, price: 3200, paint: '#7d8fa3', accent: '#e07b2a' },
  { id: 'lynx',     name: 'Lynx Interceptor',  role: 'Fast escort and survey', top: 118, accel: 30, turn: 1.10, climb: 1.45, fuel: 85,  hull: 85,  cargo: 1, price: 4600, paint: '#3c4a5a', accent: '#c8d64f' },
  { id: 'heron',    name: 'Heron Amphibian',   role: 'Rescue winch platform',  top: 74,  accel: 16, turn: 0.82, climb: 1.02, fuel: 130, hull: 120, cargo: 3, price: 1800, paint: '#f0f3f0', accent: '#d94f3d' },
  { id: 'condor',   name: 'Condor Surveyor',   role: 'Long-wing photo ship',   top: 84,  accel: 13, turn: 0.66, climb: 1.25, fuel: 220, hull: 95,  cargo: 2, price: 3800, paint: '#efe6d0', accent: '#5a7d4f' },
  { id: 'osprey',   name: 'Osprey Night Mail', role: 'All-weather mail plane', top: 92,  accel: 19, turn: 0.92, climb: 1.10, fuel: 160, hull: 115, cargo: 4, price: 5400, paint: '#232c3d', accent: '#e8b13c' },
];

// Six part slots, eight swappable options each: 48 part swaps. Every option
// carries real modifiers that flight.js folds into the aircraft's numbers.
// thrust/drag/turn/fuelUse/hull/gear are multipliers or flat bonuses;
// gaugeErr is instrument error in percent (avionics can drive it negative,
// meaning the gauges read truer than stock under faults and weather).
function part(slot, name, cost, mods, blurb) {
  return { slot, name, cost, mods, blurb };
}
export const PART_SLOTS = ['Engine', 'Wing', 'Fuel System', 'Airframe', 'Avionics', 'Landing Gear'];
export const PARTS = [
  part('Engine', 'Stock Radial',        0,    {}, 'The engine it came with.'),
  part('Engine', 'Tuned Carburettor',   350,  { thrust: 1.06, fuelUse: 1.04 }, 'Sharper throttle, thirstier.'),
  part('Engine', 'Turbocharger',        950,  { thrust: 1.14, climb: 1.10, fuelUse: 1.12 }, 'Altitude stops mattering.'),
  part('Engine', 'Cold-Air Intake',     520,  { thrust: 1.05, faultResist: 0.25 }, 'Shrugs off carb ice.'),
  part('Engine', 'Racing Pistons',      1400, { thrust: 1.18, accel: 1.15, hull: -8 }, 'Fast, fragile, loud.'),
  part('Engine', 'Economy Cruise Kit',  620,  { fuelUse: 0.78, thrust: 0.97 }, 'Sip fuel on long legs.'),
  part('Engine', 'Twin Magnetos',       780,  { faultResist: 0.45, thrust: 1.03 }, 'One magneto can quit. Not both.'),
  part('Engine', 'Aurora Intercooler',  1700, { thrust: 1.16, climb: 1.14, faultResist: 0.2 }, 'Night air, bottled.'),
  part('Wing', 'Stock Wing',            0,    {}, 'Honest and predictable.'),
  part('Wing', 'Winglets',              480,  { drag: 0.94, turn: 1.04 }, 'Less tip vortex, cleaner turns.'),
  part('Wing', 'Long Survey Wing',      1100, { climb: 1.18, turn: 0.9, fuelUse: 0.92 }, 'Floats over the glacier.'),
  part('Wing', 'Clipped Racer Wing',    1250, { turn: 1.22, drag: 0.96, climb: 0.92 }, 'Rolls like it means it.'),
  part('Wing', 'De-Ice Boots',          690,  { faultResist: 0.4 }, 'Ice sheds before it bites.'),
  part('Wing', 'Flap Extension',        560,  { gear: 1.25, drag: 1.03 }, 'Slower, safer approaches.'),
  part('Wing', 'Carbon Spar',           1500, { hull: 18, turn: 1.08 }, 'Stiff, light, unbothered.'),
  part('Wing', 'STOL Slats',            980,  { gear: 1.4, climb: 1.08, drag: 1.05 }, 'Short strips stop being scary.'),
  part('Fuel System', 'Stock Tank',     0,    {}, 'Enough for the brochure.'),
  part('Fuel System', 'Auxiliary Tank', 720,  { fuel: 1.35, drag: 1.02 }, 'Range for the far islands.'),
  part('Fuel System', 'Ferry Bladder',  1050, { fuel: 1.55, turn: 0.94 }, 'A second stomach.'),
  part('Fuel System', 'Sealed Lines',   540,  { faultResist: 0.35 }, 'Leaks stay theoretical.'),
  part('Fuel System', 'Lean-Burn Jets', 660,  { fuelUse: 0.85, thrust: 0.98 }, 'Lean, clean, careful.'),
  part('Fuel System', 'Gravity Feed',   430,  { faultResist: 0.2, fuelUse: 0.96 }, 'No pump to fail.'),
  part('Fuel System', 'Racing Cell',    1180, { hull: 12, fuel: 1.15 }, 'Crashworthy and capacious.'),
  part('Fuel System', 'Drop Tank',      860,  { fuel: 1.45, drag: 1.06, turn: 0.96 }, 'Carry it, burn it, drop it.'),
  part('Airframe', 'Stock Frame',       0,    {}, 'Rivets and good intentions.'),
  part('Airframe', 'Reinforced Hull',   840,  { hull: 30, drag: 1.02 }, 'Forgives hard arrivals.'),
  part('Airframe', 'Streamline Fairings',610, { drag: 0.93 }, 'Slips through rain.'),
  part('Airframe', 'Cargo Pod',         920,  { cargo: 2, drag: 1.04 }, 'Two more crates under the belly.'),
  part('Airframe', 'Winch Boom',        760,  { cargo: 1, turn: 0.97 }, 'Rescue work without the drama.'),
  part('Airframe', 'Fire Tank',         990,  { cargo: 2, hull: 10, drag: 1.03 }, 'Water where the fire is.'),
  part('Airframe', 'Lightweight Skin',  1320, { climb: 1.1, turn: 1.06, hull: -10 }, 'Every rivet questioned.'),
  part('Airframe', 'Storm Plating',     1450, { hull: 42, drag: 1.05, faultResist: 0.15 }, 'Hail is just weather now.'),
  part('Avionics', 'Steam Gauges',      0,    {}, 'Needles, glass, hope.'),
  part('Avionics', 'Gyro Compass',      580,  { gaugeErr: -3 }, 'Heading you can trust.'),
  part('Avionics', 'Weather Radar',     1150, { gaugeErr: -4, faultResist: 0.2 }, 'See the cell before it sees you.'),
  part('Avionics', 'GPS Navigator',     980,  { gaugeErr: -5 }, 'The marker never lies.'),
  part('Avionics', 'Heated Pitot',      470,  { faultResist: 0.4 }, 'Airspeed stays honest in ice.'),
  part('Avionics', 'Autopilot',         1600, { turn: 1.05, gaugeErr: -3 }, 'Holds a heading in the murk.'),
  part('Avionics', 'Night Panel',       720,  { gaugeErr: -2, hull: 5 }, 'Lit like a harbour at midnight.'),
  part('Avionics', 'Survey Camera Rig', 1080, { cargo: 1, gaugeErr: -2 }, 'Recon photos, crisp ones.'),
  part('Landing Gear', 'Stock Gear',    0,    {}, 'Three wheels, one opinion.'),
  part('Landing Gear', 'Tundra Tyres',  640,  { gear: 1.3, drag: 1.03 }, 'Beaches become runways.'),
  part('Landing Gear', 'Float Kit',     890,  { gear: 1.2, drag: 1.05 }, 'Water landings, on purpose.'),
  part('Landing Gear', 'Ski Kit',       810,  { gear: 1.25, drag: 1.02 }, 'Glacier strips welcome.'),
  part('Landing Gear', 'Heavy Struts',  700,  { gear: 1.35, hull: 8 }, 'Arrivals, absorbed.'),
  part('Landing Gear', 'Retract Kit',   1240, { drag: 0.94, gear: 0.95 }, 'Clean air, careful checklist.'),
  part('Landing Gear', 'Tailwheel Mod', 520,  { gear: 1.15, turn: 1.03 }, 'Old-school ground manners.'),
  part('Landing Gear', 'Brake Upgrade', 590,  { gear: 1.28 }, 'Stops where you point it.'),
];

// 16 faults. Each one really changes how the aircraft flies until you land:
// thrust/drag/turn multipliers, a constant roll or yaw bias, fuel leak rate,
// instrument error, or a jammed control the pilot must fly around.
export const FAULTS = [
  { id: 'magneto',   name: 'Magneto Drop',      effect: { thrust: 0.78 },            tell: 'RPM sags, power feels thin.' },
  { id: 'carbice',   name: 'Carburettor Ice',   effect: { thrust: 0.85, drag: 1.05 }, tell: 'Rough running in moist air.' },
  { id: 'oilpress',  name: 'Oil Pressure Low',  effect: { thrust: 0.9, hullDrain: 0.25 }, tell: 'The gauge is telling the truth.' },
  { id: 'fuelleak',  name: 'Fuel Leak',         effect: { fuelLeak: 0.55 },          tell: 'Fuel falls faster than burn.' },
  { id: 'flapjam',   name: 'Flap Jam',          effect: { gear: 0.62, drag: 1.08 },  tell: 'Approach fast or not at all.' },
  { id: 'aileron',   name: 'Aileron Trim Runaway', effect: { rollBias: 0.16 },       tell: 'She wants to roll left. Hold her.' },
  { id: 'rudder',    name: 'Rudder Bias',       effect: { yawBias: 0.05 },           tell: 'The nose hunts off heading.' },
  { id: 'gyro',      name: 'Gyro Drift',        effect: { gaugeErr: 14 },             tell: 'Attitude and compass disagree.' },
  { id: 'pitot',     name: 'Pitot Ice',         effect: { gaugeErr: 18 },             tell: 'Airspeed lies. Fly the attitude.' },
  { id: 'alternator',name: 'Alternator Failure',effect: { gaugeErr: 8, hullDrain: 0.1 }, tell: 'Panel lights dim one by one.' },
  { id: 'gearstuck', name: 'Gear Stuck Up',     effect: { gear: 0.45 },              tell: 'Belly landing rules apply.' },
  { id: 'brakefade', name: 'Brake Fade',        effect: { gear: 0.7 },               tell: 'Long rollout. Plan the strip.' },
  { id: 'canopyfog', name: 'Canopy Fogging',    effect: { gaugeErr: 6, visibility: 0.55 }, tell: 'The world goes milk-white.' },
  { id: 'rough',     name: 'Engine Roughness',  effect: { thrust: 0.88, shake: 1 },  tell: 'Vibration through the stick.' },
  { id: 'propnick',  name: 'Propeller Nick',    effect: { thrust: 0.92, shake: 0.6 }, tell: 'A buzz at cruise RPM.' },
  { id: 'hydraulic', name: 'Hydraulic Leak',    effect: { turn: 0.72, gear: 0.8 },   tell: 'Controls go heavy and slow.' },
];

// 8 weather events that roll through mid-sortie and push the aircraft.
export const WEATHER_EVENTS = [
  { id: 'gust',      name: 'Crosswind Gusts',   effect: { wind: 9, shake: 0.7 },      tell: 'The runway slides sideways.' },
  { id: 'squall',    name: 'Rain Squall',       effect: { visibility: 0.45, drag: 1.06 }, tell: 'Rain hammers the canopy.' },
  { id: 'fogbank',   name: 'Sea Fog Bank',      effect: { visibility: 0.3 },          tell: 'Islands vanish. Trust the panel.' },
  { id: 'stormcell', name: 'Storm Cell',        effect: { wind: 14, shake: 1.2, hullDrain: 0.3 }, tell: 'Lightning, and the air fights back.' },
  { id: 'icing',     name: 'Icing Layer',       effect: { drag: 1.14, climb: 0.8 },   tell: 'Ice builds on the leading edge.' },
  { id: 'thermal',   name: 'Thermal Lift',      effect: { lift: 3.2 },                tell: 'Free altitude over the ridge.' },
  { id: 'shear',     name: 'Headwind Shear',    effect: { wind: -11, thrust: 0.94 },  tell: 'Speed bleeds on final.' },
  { id: 'whiteout',  name: 'Aurora Whiteout',   effect: { visibility: 0.6, gaugeErr: 5 }, tell: 'Sky-fire swallows the horizon.' },
];

export const EVENTS = [...FAULTS, ...WEATHER_EVENTS];

// 14 mission kinds. `verb` is what the pilot does at each objective;
// `action` kinds need the F key inside the ring, `pass` kinds need a clean
// pass through it, `hover` kinds need slow flight inside it.
export const MISSION_KINDS = [
  { id: 'gates',     name: 'Aurora Gate Run',     verb: 'pass',   brief: 'Thread every glowing gate in order.' },
  { id: 'mail',      name: 'Harbour Mail Drop',   verb: 'action', brief: 'Drop mail sacks on the marked piers (F).' },
  { id: 'winch',     name: 'Winch Rescue',        verb: 'hover',  brief: 'Hover slow over survivors to winch them up.' },
  { id: 'fire',      name: 'Ridge Firefighting',  verb: 'action', brief: 'Douse each fire line with a water drop (F).' },
  { id: 'recon',     name: 'Recon Photography',   verb: 'action', brief: 'Photograph each landmark inside the ring (F).' },
  { id: 'escort',    name: 'Survey Escort',       verb: 'pass',   brief: 'Stay with the survey plane through its turns.' },
  { id: 'cargo',     name: 'Island Cargo Run',    verb: 'action', brief: 'Deliver crates to island strips (F to release).' },
  { id: 'nightmail', name: 'Night Mail',          verb: 'pass',   brief: 'Fly the lit route home by runway lights.' },
  { id: 'storm',     name: 'Storm Survey',        verb: 'pass',   brief: 'Probe the weather cells and come back.' },
  { id: 'glacier',   name: 'Glacier Survey',      verb: 'action', brief: 'Photograph calving fronts on the ice (F).' },
  { id: 'lighthouse',name: 'Lighthouse Inspection',verb: 'hover', brief: 'Circle slow and close past each light.' },
  { id: 'medical',   name: 'Medical Delivery',    verb: 'action', brief: 'Rush medicine to the clinics (F to drop).' },
  { id: 'banner',    name: 'Banner Tow',          verb: 'pass',   brief: 'Tow the banner through the harbour gates.' },
  { id: 'search',    name: 'Search Grid',         verb: 'pass',   brief: 'Sweep the grid until the beacon answers.' },
];

export const RANKS = [
  'Cadet', 'Student Pilot', 'Private Pilot', 'Coastal Pilot', 'Sortie Pilot',
  'Senior Pilot', 'Harbour Captain', 'Aurora Captain', 'Master of the Archipelago',
  'Legend of the Archipelago',
];
export const RANK_XP = [0, 120, 320, 650, 1100, 1700, 2500, 3600, 5100, 7200];

export const ACHIEVEMENTS = [
  { id: 'first',     name: 'First Sortie',        test: (c) => c.completed >= 1 },
  { id: 'ten',       name: 'Ten Sorties',         test: (c) => c.completed >= 10 },
  { id: 'fifty',     name: 'Fifty Sorties',       test: (c) => c.completed >= 50 },
  { id: 'kinds',     name: 'Every Kind of Work',  test: (c) => c.kindsDone.size >= 14 },
  { id: 'fleet',     name: 'Full Hangar',         test: (c) => c.ownedAircraft.size >= 8 },
  { id: 'tinkerer',  name: 'Tinkerer',            test: (c) => c.ownedParts.size >= 24 },
  { id: 'mastermech',name: 'Master Mechanic',     test: (c) => c.ownedParts.size >= 48 },
  { id: 'nightowl',  name: 'Night Owl',           test: (c) => c.nightDone >= 5 },
  { id: 'stormrider',name: 'Storm Rider',         test: (c) => c.stormDone >= 3 },
  { id: 'faultless', name: 'Brought Her Home',    test: (c) => c.faultLandings >= 1 },
  { id: 'rich',      name: 'Harbour Rich',        test: (c) => c.credits >= 10000 },
  { id: 'legend',    name: 'Legend',              test: (c) => c.xp >= 7200 },
];

export const COUNTS = {
  aircraft: AIRCRAFT.length,
  parts: PARTS.length,
  faults: FAULTS.length,
  weatherEvents: WEATHER_EVENTS.length,
  events: EVENTS.length,
  kinds: MISSION_KINDS.length,
};
