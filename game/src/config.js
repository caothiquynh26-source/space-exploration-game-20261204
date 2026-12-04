// Starlight Surveyor — tuning constants. One job: every number the game balances on.
export const STEP = 1 / 60;
export const WORLD = { width: 3600, height: 2600 };
export const SHIP = {
  radius: 14,
  thrustAccel: 260,
  turnRate: 3.4,
  drag: 0.12,
  maxSpeed: 430,
  fuelMax: 100,
  fuelBurn: 2.2,
  scanRangeExtra: 110,
};
export const SCAN_SECONDS = 2.6;
export const STATION = { x: 1800, y: 1300, radius: 46, dockRange: 170, refuelRate: 30 };
export const SECTOR_NAME = 'Halcyon Sector';
export const SHIP_NAME = 'SSV Starlight';
export const PLANET_DEFS = [
  {
    id: 'virelia', name: 'Virelia', kind: 'Ice world',
    color: '#bfe6ff', deep: '#5f9fd0', accent: '#e8f6ff',
    discovery: 'Subsurface ocean under the ice — microbial mats glow in the dark water.',
    dataValue: 100, he3Value: 0,
  },
  {
    id: 'cinderfall', name: 'Cinderfall', kind: 'Volcanic world',
    color: '#ff9a4d', deep: '#b3401e', accent: '#ffd23e',
    discovery: 'Lava rivers feed a mineral sea. Rare ores crystallise along the flows.',
    dataValue: 100, he3Value: 0,
  },
  {
    id: 'thalassa', name: 'Thalassa', kind: 'Ocean world',
    color: '#4db2ff', deep: '#144f8f', accent: '#9fe8ff',
    discovery: 'A single world-ocean. Sonar rings suggest reef cities below the waves.',
    dataValue: 100, he3Value: 0,
  },
  {
    id: 'aureline', name: 'Aureline', kind: 'Gas giant',
    color: '#e8b96a', deep: '#9c6b2e', accent: '#fff0c0',
    discovery: 'Helium-3 rich cloud decks. Scooped a full tank of fusion fuel.',
    dataValue: 120, he3Value: 25,
  },
  {
    id: 'dustmere', name: 'Dustmere', kind: 'Desert world',
    color: '#e0a866', deep: '#8a5a28', accent: '#f4dcb0',
    discovery: 'Buried riverbeds and a ruined survey beacon from a lost expedition.',
    dataValue: 100, he3Value: 0,
  },
  {
    id: 'sylvane', name: 'Sylvane', kind: 'Jungle world',
    color: '#6fd67f', deep: '#2c7a3e', accent: '#d2ffb0',
    discovery: 'Canopy bioluminescence pulses in patterns — the forest is signalling.',
    dataValue: 100, he3Value: 0,
  },
];
export const ANOMALY_DEFS = [
  {
    id: 'kestrel', name: 'Wreck of the Kestrel', kind: 'Derelict freighter',
    discovery: 'The Kestrel’s log survives: it charted this sector a century ago.',
    dataValue: 150, he3Value: 0,
  },
  {
    id: 'monolith', name: 'The Monolith', kind: 'Ancient structure',
    discovery: 'A black slab older than the sector’s stars. It hums when scanned.',
    dataValue: 150, he3Value: 0,
  },
  {
    id: 'comet', name: 'Comet K-77', kind: 'Comet',
    discovery: 'Pristine ice from beyond the sector — and organic compounds inside.',
    dataValue: 150, he3Value: 0,
  },
];
export const BEST_KEY = 'starlight-surveyor-best-data';
