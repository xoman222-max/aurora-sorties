// Aurora Sorties — static game data: aircraft, sorties, upgrades, weather, ranks.
// Everything the hangar screens and the flight model read lives here, so tuning
// the game never means touching the renderer.

export const WORLD = {
  size: 14000,            // metres across the playable archipelago
  seaLevel: 0,
  runway: { x: -2600, z: 900, heading: 0.62, length: 1500, width: 90, elev: 26 },
  city: { x: -1700, z: 2400, radius: 950 },
  harbour: { x: -3300, z: 2600 },
  lighthouse: { x: 2400, z: -3100 },
};

export const PLANES = [
  {
    id: 'kestrel', name: 'Kestrel K-2 Trainer', role: 'Forgiving trainer',
    blurb: 'Slow, honest, nearly impossible to stall. The club favourite.',
    topSpeed: 62, cruise: 44, accel: 7.5, turn: 0.85, climb: 9,
    stall: 19, fuel: 100, hull: 100, price: 0, unlockLevel: 1,
    paint: '#ffb43a', paint2: '#274b73', canopy: '#bfe6ff', panel: '#22344d',
  },
  {
    id: 'heron', name: 'Heron H-7 Seaplane', role: 'Rescue & water work',
    blurb: 'Big floats, a belly tank and patience. Built for the coast guard.',
    topSpeed: 74, cruise: 52, accel: 8.5, turn: 0.72, climb: 11,
    stall: 22, fuel: 140, hull: 130, price: 900, unlockLevel: 2,
    paint: '#e8f2f5', paint2: '#d84f35', canopy: '#a8dcff', panel: '#3d2c2c',
  },
  {
    id: 'falcon', name: 'Falcon F-9 Racer', role: 'Gate racer',
    blurb: 'A wing with an engine bolted on. Turns like a thought, lands hot.',
    topSpeed: 118, cruise: 88, accel: 15, turn: 1.25, climb: 20,
    stall: 34, fuel: 80, hull: 70, price: 2400, unlockLevel: 3,
    paint: '#7c3aed', paint2: '#22d3ee', canopy: '#d8f6ff', panel: '#241a3d',
  },
  {
    id: 'condor', name: 'Condor C-4 Freighter', role: 'Heavy hauler',
    blurb: 'Carries anything, shrugs off weather, needs the whole runway.',
    topSpeed: 84, cruise: 60, accel: 6.5, turn: 0.55, climb: 12,
    stall: 27, fuel: 220, hull: 190, price: 4200, unlockLevel: 4,
    paint: '#3f7d5a', paint2: '#e7dcc3', canopy: '#cfe8d8', panel: '#2c3a30',
  },
];

// Objective kinds the mission engine understands:
//   ring    fly through the glowing gate
//   photo   get close, then press F to photograph the marked site
//   drop    press F over the marker to drop water / supplies
//   pickup  fly low and slow over the marker to winch someone up
//   escort  stay near the moving friendly aircraft until its leg ends
//   land    touch down on the home runway and roll to a stop
export const SORTIES = [
  {
    id: 'first-light', name: '1 · First Light Circuit', kind: 'Training',
    brief: 'Three easy gates over the bay, then bring her home.',
    weather: 'clear', timeOfDay: 0.32, par: 150, reward: 220, xp: 40,
    objectives: [
      { kind: 'ring', x: -1400, y: 320, z: 300, r: 95, label: 'Gate 1 — over the bay' },
      { kind: 'ring', x: -300, y: 420, z: -700, r: 95, label: 'Gate 2 — climb' },
      { kind: 'ring', x: -1900, y: 300, z: -900, r: 95, label: 'Gate 3 — turn for home' },
      { kind: 'land', label: 'Land on runway 36' },
    ],
  },
  {
    id: 'harbour-run', name: '2 · Harbour Mail Run', kind: 'Delivery',
    brief: 'Drop the mail sacks on the harbour pier, low and accurate.',
    weather: 'cloud', timeOfDay: 0.45, par: 170, reward: 340, xp: 55,
    objectives: [
      { kind: 'ring', x: -3000, y: 260, z: 1500, r: 85, label: 'Approach gate' },
      { kind: 'drop', x: -3300, y: 40, z: 2600, r: 260, label: 'Drop mail on the pier (F)' },
      { kind: 'ring', x: -2100, y: 380, z: 1900, r: 85, label: 'Climb-out gate' },
      { kind: 'land', label: 'Land on runway 36' },
    ],
  },
  {
    id: 'gate-dash', name: '3 · Aurora Gate Dash', kind: 'Race',
    brief: 'Eight gates against the clock. Every second under par pays.',
    weather: 'clear', timeOfDay: 0.78, par: 120, reward: 520, xp: 80,
    objectives: [
      { kind: 'ring', x: -1500, y: 300, z: 200, r: 70, label: 'Gate 1/8' },
      { kind: 'ring', x: -400, y: 520, z: -600, r: 70, label: 'Gate 2/8' },
      { kind: 'ring', x: 900, y: 380, z: -1500, r: 70, label: 'Gate 3/8' },
      { kind: 'ring', x: 2100, y: 640, z: -600, r: 70, label: 'Gate 4/8' },
      { kind: 'ring', x: 1500, y: 420, z: 800, r: 70, label: 'Gate 5/8' },
      { kind: 'ring', x: 200, y: 700, z: 1600, r: 70, label: 'Gate 6/8' },
      { kind: 'ring', x: -1300, y: 460, z: 1500, r: 70, label: 'Gate 7/8' },
      { kind: 'ring', x: -2300, y: 320, z: 600, r: 70, label: 'Gate 8/8' },
      { kind: 'land', label: 'Land on runway 36' },
    ],
  },
  {
    id: 'mayday', name: '4 · Mayday at Gull Rock', kind: 'Search & rescue',
    brief: 'A fishing boat is taking water. Winch the crew up, one slow pass.',
    weather: 'rain', timeOfDay: 0.55, par: 210, reward: 640, xp: 95,
    objectives: [
      { kind: 'ring', x: 600, y: 350, z: -1900, r: 90, label: 'Search gate' },
      { kind: 'pickup', x: 1900, y: 30, z: -2700, r: 300, label: 'Winch the crew — low & slow' },
      { kind: 'ring', x: 400, y: 480, z: -1200, r: 90, label: 'Return gate' },
      { kind: 'land', label: 'Land on runway 36' },
    ],
  },
  {
    id: 'ridge-fire', name: '5 · Ridge Fire', kind: 'Firefighting',
    brief: 'Two fire lines on the ridge. Scoop low, drop on the smoke (F).',
    weather: 'wind', timeOfDay: 0.5, par: 230, reward: 720, xp: 110,
    objectives: [
      { kind: 'ring', x: 1200, y: 800, z: 400, r: 95, label: 'Ridge gate' },
      { kind: 'drop', x: 2300, y: 620, z: 1100, r: 320, label: 'Drop water on fire line 1 (F)' },
      { kind: 'ring', x: 900, y: 700, z: 1900, r: 95, label: 'Reposition gate' },
      { kind: 'drop', x: 2600, y: 560, z: 2300, r: 320, label: 'Drop water on fire line 2 (F)' },
      { kind: 'land', label: 'Land on runway 36' },
    ],
  },
  {
    id: 'photo-survey', name: '6 · Coastline Survey', kind: 'Recon photo',
    brief: 'Photograph the lighthouse, the old fort and the glacier tongue (F).',
    weather: 'cloud', timeOfDay: 0.4, par: 240, reward: 680, xp: 105,
    objectives: [
      { kind: 'photo', x: 2400, y: 120, z: -3100, r: 700, label: 'Photograph the lighthouse (F)' },
      { kind: 'photo', x: 3300, y: 480, z: 300, r: 700, label: 'Photograph the old fort (F)' },
      { kind: 'photo', x: 600, y: 900, z: 3300, r: 800, label: 'Photograph the glacier (F)' },
      { kind: 'land', label: 'Land on runway 36' },
    ],
  },
  {
    id: 'escort', name: '7 · Escort the Surveyor', kind: 'Escort',
    brief: 'Stay within sight of the survey plane for its whole leg.',
    weather: 'clear', timeOfDay: 0.62, par: 200, reward: 760, xp: 120,
    objectives: [
      { kind: 'escort', seconds: 55, label: 'Escort the surveyor — stay close' },
      { kind: 'ring', x: -1200, y: 500, z: 1200, r: 90, label: 'Break-off gate' },
      { kind: 'land', label: 'Land on runway 36' },
    ],
  },
  {
    id: 'night-mail', name: '8 · Night Mail', kind: 'Night flying',
    brief: 'Aurora overhead, city below. Gates by glow, landing by lights.',
    weather: 'clear', timeOfDay: 0.92, par: 190, reward: 820, xp: 130,
    objectives: [
      { kind: 'ring', x: -900, y: 550, z: 2600, r: 80, label: 'City gate' },
      { kind: 'ring', x: 700, y: 750, z: 900, r: 80, label: 'Aurora gate' },
      { kind: 'ring', x: 1900, y: 500, z: -900, r: 80, label: 'Coast gate' },
      { kind: 'ring', x: -600, y: 420, z: -300, r: 80, label: 'Home gate' },
      { kind: 'land', label: 'Land on runway 36' },
    ],
  },
  {
    id: 'storm-rescue', name: '9 · Storm Rescue', kind: 'Search & rescue',
    brief: 'Fog, rain and a climber on the peak. Instruments earn their keep.',
    weather: 'fog', timeOfDay: 0.7, par: 260, reward: 980, xp: 160,
    objectives: [
      { kind: 'ring', x: 1500, y: 950, z: 1500, r: 100, label: 'Peak approach gate' },
      { kind: 'pickup', x: 2850, y: 780, z: 1950, r: 340, label: 'Winch the climber — low & slow' },
      { kind: 'ring', x: 300, y: 650, z: 600, r: 100, label: 'Descent gate' },
      { kind: 'land', label: 'Land on runway 36' },
    ],
  },
  {
    id: 'grand-tour', name: '10 · The Grand Tour', kind: 'Endurance',
    brief: 'Every landmark, every weather. The full archipelago in one sortie.',
    weather: 'wind', timeOfDay: 0.35, par: 330, reward: 1400, xp: 220,
    objectives: [
      { kind: 'ring', x: -1500, y: 350, z: 200, r: 85, label: 'Bay gate' },
      { kind: 'photo', x: 2400, y: 120, z: -3100, r: 700, label: 'Photograph the lighthouse (F)' },
      { kind: 'ring', x: 2600, y: 700, z: -400, r: 85, label: 'East ridge gate' },
      { kind: 'drop', x: 2400, y: 600, z: 1600, r: 320, label: 'Drop supplies at the hut (F)' },
      { kind: 'photo', x: 600, y: 900, z: 3300, r: 800, label: 'Photograph the glacier (F)' },
      { kind: 'ring', x: -1400, y: 500, z: 2200, r: 85, label: 'City gate' },
      { kind: 'land', label: 'Land on runway 36' },
    ],
  },
];

// Upgrades are bought with career credits and change real numbers in the
// flight model (see applyUpgrades in flight.js).
export const UPGRADES = [
  { id: 'engine1', name: 'Turbocharger', cat: 'Engine', price: 350, desc: '+12% top speed, brisker throttle' },
  { id: 'engine2', name: 'Racing Pistons', cat: 'Engine', price: 800, desc: '+10% climb, +8% acceleration' },
  { id: 'wing1', name: 'Winglets', cat: 'Wing', price: 300, desc: 'Sharper roll, gentler stall' },
  { id: 'wing2', name: 'Flaperon Kit', cat: 'Wing', price: 650, desc: 'Turns 15% tighter at any speed' },
  { id: 'tank', name: 'Long-Range Tank', cat: 'Fuel', price: 400, desc: '+45% fuel capacity' },
  { id: 'sipper', name: 'Lean-Burn Tune', cat: 'Fuel', price: 550, desc: 'Burns 30% less fuel' },
  { id: 'hull', name: 'Reinforced Hull', cat: 'Airframe', price: 450, desc: '+40 hull, kinder rough landings' },
  { id: 'gear', name: 'Tundra Gear', cat: 'Airframe', price: 380, desc: 'Land slower, brake harder' },
  { id: 'glass', name: 'Glass Cockpit', cat: 'Avionics', price: 600, desc: 'Brighter instruments, wind readout' },
  { id: 'radar', name: 'Weather Radar', cat: 'Avionics', price: 700, desc: 'See the next weather shift coming' },
  { id: 'lights', name: 'Aurora Livery', cat: 'Paint', price: 250, desc: 'Iridescent paint, brighter nav lights' },
  { id: 'prop', name: 'Carbon Propeller', cat: 'Engine', price: 500, desc: 'Quieter, +6% cruise speed' },
];

export const WEATHERS = {
  clear: { name: 'Clear', fog: 0.000045, wind: 2, rain: 0, cloud: 0.15, turb: 0.05, vis: '40 km' },
  cloud: { name: 'Broken cloud', fog: 0.00009, wind: 5, rain: 0, cloud: 0.65, turb: 0.15, vis: '18 km' },
  wind:  { name: 'Crosswind', fog: 0.00006, wind: 13, rain: 0, cloud: 0.35, turb: 0.45, vis: '30 km' },
  rain:  { name: 'Rain', fog: 0.00016, wind: 8, rain: 1, cloud: 0.9, turb: 0.35, vis: '8 km' },
  fog:   { name: 'Sea fog', fog: 0.00042, wind: 3, rain: 0.25, cloud: 0.8, turb: 0.1, vis: '2.5 km' },
  storm: { name: 'Storm cell', fog: 0.00022, wind: 19, rain: 1.6, cloud: 1, turb: 0.9, vis: '5 km' },
};
export const WEATHER_CYCLE = ['clear', 'cloud', 'wind', 'rain', 'cloud', 'fog', 'clear', 'storm'];

export const RANKS = [
  'Cadet', 'Student Pilot', 'Private Pilot', 'Coast Pilot', 'Sortie Pilot',
  'Senior Pilot', 'Flight Lead', 'Aurora Captain', 'Chief Pilot', 'Legend of the Archipelago',
];

export const ACHIEVEMENTS = [
  { id: 'first', name: 'First Sortie', desc: 'Complete any sortie' },
  { id: 'greased', name: 'Greased It', desc: 'Land with a sink rate under 1.5 m/s' },
  { id: 'sharpshooter', name: 'Sharpshooter', desc: 'Drop within 60 m of the marker' },
  { id: 'nightowl', name: 'Night Owl', desc: 'Complete Night Mail' },
  { id: 'stormrider', name: 'Storm Rider', desc: 'Complete Storm Rescue' },
  { id: 'tourist', name: 'Grand Tourist', desc: 'Complete The Grand Tour' },
  { id: 'rich', name: 'Hangar Baron', desc: 'Own 6 upgrades' },
  { id: 'fleet', name: 'Full Fleet', desc: 'Own all 4 aircraft' },
];
