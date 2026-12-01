// =========================================================================
// POSITION ZONES, PCRD CONSTANTS & ROSTER REGISTRY
// =========================================================================
const POSITION_ZONES = [
  { id: 'vanguard', label: 'Vanguard', index: 0, rangeCenter: 95 },
  { id: 'frontline', label: 'Frontline', index: 1, rangeCenter: 215 },
  { id: 'flank', label: 'Flank', index: 2, rangeCenter: 340 },
  { id: 'center', label: 'Center', index: 3, rangeCenter: 465 },
  { id: 'pivot', label: 'Pivot', index: 4, rangeCenter: 595 },
  { id: 'backline', label: 'Backline', index: 5, rangeCenter: 725 },
  { id: 'rearguard', label: 'Rearguard', index: 6, rangeCenter: 865 },
];

const MAX_TP = 1000;
const BASE_ACTION_TP = 90;
const BASE_KILL_TP = 200;
const BASE_DAMAGE_TP_FACTOR = 500;
const BATTLE_DURATION_SEC = 90;

const TP_GAIN = {
  hitDealtBase: BASE_ACTION_TP,
  damageTakenFactor: BASE_DAMAGE_TP_FACTOR,
  killBonus: BASE_KILL_TP,
};

const PACE_CONFIG = {
  // ~70% of previous combat speed for clearer action readability
  idleGaugeMultiplier: 0.36,
  phaseDurationMultiplier: 2.05,
  minWindupSec: 0.42,
  minFollowThroughSec: 0.42,
  windupBaseRate: 0.48,
  windupMinRate: 0.43,
};

const CHARACTER_TEMPLATES = [];
const FALLBACK_TRAINING_DUMMY_TEMPLATE = {
  id: 'training_dummy',
  name: 'Training Dummy',
  title: 'Sandbox Target',
  positionZone: 'vanguard',
  distance: 95,
  damageType: 'physical',
  stats: {
    maxHp: 18000,
    patk: 0,
    matk: 0,
    pdef: 120,
    mdef: 120,
    ppen: 0,
    mpen: 0,
    actionSpeed: 1.0,
    dodge: 0,
  },
  openingLoop: [],
  mainLoop: [],
  autoSkills: {},
  passives: [],
  skills: {},
  ub: null,
};

let TRAINING_DUMMY_TEMPLATE = FALLBACK_TRAINING_DUMMY_TEMPLATE;

function getCharacterFolderBase(id) {
  const prefix =
    typeof window !== 'undefined' && typeof window.__ROUTE_PREFIX__ === 'string'
      ? window.__ROUTE_PREFIX__
      : '';
  return `${prefix}js/roster/${id}`;
}

function getCharacterAssetsDir(id) {
  return `${getCharacterFolderBase(id)}/assets`;
}

function getCharacterVfxDir(id) {
  return `${getCharacterFolderBase(id)}/sound_files/vfx`;
}

function getCharacterVoiceDir(id) {
  return `${getCharacterFolderBase(id)}/sound_files/voice`;
}

function getCharacterVfxPath(id, filename) {
  return `${getCharacterVfxDir(id)}/${filename}`;
}

function getCharacterVoicePath(id, filename) {
  return `${getCharacterVoiceDir(id)}/${filename}`;
}

function registerCharacterTemplate(template) {
  if (template.id === 'training_dummy') {
    TRAINING_DUMMY_TEMPLATE = template;
  } else {
    CHARACTER_TEMPLATES.push(template);
  }
}

function getTemplateById(id) {
  if (id === 'training_dummy') {
    return TRAINING_DUMMY_TEMPLATE || FALLBACK_TRAINING_DUMMY_TEMPLATE;
  }
  return CHARACTER_TEMPLATES.find((c) => c.id === id) || CHARACTER_TEMPLATES[0];
}
