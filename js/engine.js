// =========================================================================
// BATTLE STATE, POSITIONING, 3-PHASE ACTION LOOP & COMBAT ENGINE
// =========================================================================
const STORAGE_KEY = 'aetherion_crest_shared_state_v1';

function loadPersistedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);  } catch (_) {}
  return null;
}

function persistState() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        mode: state.mode,
        dummyCount: state.dummyCount,
        playerSelection: state.playerSelection,
        enemySelection: state.enemySelection,
        dummyEnemySelection: state.dummyEnemySelection,
        sandboxSettings: state.sandboxSettings,
      })
    );
  } catch (_) {}
}

const persistedState = loadPersistedState();

const state = {
  page: typeof window !== 'undefined' && window.__INITIAL_PAGE__ ? window.__INITIAL_PAGE__ : 'lobby', // 'lobby' | 'viewer' | 'draft' | 'battle' | 'dummy'
  draftTargetSide: 'player',
  draftNextSlot: 0,
  mode: persistedState?.mode || '4v4',
  dummyCount: Number(persistedState?.dummyCount) || 4,
  playerSelection:
    Array.isArray(persistedState?.playerSelection) && persistedState.playerSelection.length
      ? persistedState.playerSelection.slice(0, 4)
      : ['bram_ironclad', 'vespera_nightstep', 'mirella_hexthread', 'talia_dewsong'],
  enemySelection:
    Array.isArray(persistedState?.enemySelection) && persistedState.enemySelection.length
      ? persistedState.enemySelection.slice(0, 4)
      : ['kaelen_ashblade', 'sylas_sunweaver', 'orin_pyrecaster', 'lyra_windpiercer'],
  dummyEnemySelection:
    Array.isArray(persistedState?.dummyEnemySelection) && persistedState.dummyEnemySelection.length
      ? persistedState.dummyEnemySelection.slice(0, 4)
      : ['training_dummy', 'training_dummy', 'training_dummy', 'training_dummy'],
  sandboxSettings: {
    disableUb: Boolean(persistedState?.sandboxSettings?.disableUb),
    bossMode: Boolean(persistedState?.sandboxSettings?.bossMode),
    noDeaths: Boolean(persistedState?.sandboxSettings?.noDeaths),
    infiniteTp: Boolean(persistedState?.sandboxSettings?.infiniteTp),
    roundNumber: Number(persistedState?.sandboxSettings?.roundNumber) || 1,
  },
  selectedUnitId: null,
  speed: 1,
  paused: false,
  autoUb: true,
  ubPauseRemaining: 0,
};

const ANTI_STALL_INTERVAL_SEC = 30;

function getAntiStallTier() {
  return Math.max(0, Math.floor((Number(battle?.elapsedSec) || 0) / ANTI_STALL_INTERVAL_SEC));
}

function getAntiStallMinutes() {
  return getAntiStallTier();
}

function getAntiStallSustainMultiplier() {
  const tier = getAntiStallTier();
  return Math.max(0.05, Math.pow(0.75, tier));
}

function getAntiStallDamageDealtMultiplier() {
  const tier = getAntiStallTier();
  return 1 + 0.25 * tier;
}

function getAntiStallDamageTakenMultiplier() {
  const tier = getAntiStallTier();
  return 1 + 0.10 * tier;
}

function getAntiStallArenaIntensity() {
  const tier = getAntiStallTier();
  return Math.min(1, tier * 0.16);
}

let battle = {
  running: false,
  ended: false,
  elapsedSec: 0,
  timeRemaining: BATTLE_DURATION_SEC,
  antiStallMinute: 0,
  antiStallTier: 0,  units: [],
  fields: [],
  pendingHits: [],
  popups: [],
  fxList: [],
  logs: [],
  hitstopTimer: 0,
  cutscene: null,
};

function createCombatUnit(templateId, side, slotIndex, customZoneOverride = null) {
  const tpl = getTemplateById(templateId);
  if (!tpl) {
    throw new Error(`Missing character template for "${templateId}"`);
  }
  const zoneObj = POSITION_ZONES.find((z) => z.id === (customZoneOverride || tpl.positionZone)) || POSITION_ZONES[3];

  const unit = {
    uid: `${side}_${slotIndex}_${templateId}_${Math.random().toString(36).slice(2, 6)}`,
    templateId: tpl.id,
    name: tpl.name,
    title: tpl.title,
    side,
    slotIndex,
    positionZone: zoneObj.id,
    zoneIndex: zoneObj.index,
    distance: tpl.distance ?? zoneObj.rangeCenter,
    attackRange: typeof tpl.attackRange === 'number' ? tpl.attackRange : null,
    delayedEntry: Boolean(tpl.delayedEntry),
    lateEntranceTimerSec: typeof tpl.lateEntranceTimerSec === 'number' ? tpl.lateEntranceTimerSec : null,
    lateEntranceTriggered: false,
    enteringBattle: false,
    alive: true,

    maxHp: tpl.stats.maxHp,
    hp: tpl.stats.maxHp,
    shield: 0,
    magicShield: 0,
    physicalShield: 0,
    shieldEntries: [],
    patk: tpl.stats.patk ?? 0,
    matk: tpl.stats.matk ?? 0,
    pdef: tpl.stats.pdef ?? 0,
    mdef: tpl.stats.mdef ?? 0,
    ppen: tpl.stats.ppen ?? 0,
    mpen: tpl.stats.mpen ?? 0,
    actionSpeed: tpl.stats.actionSpeed ?? 1.0,
    dodge: tpl.stats.dodge ?? 0,
    accuracy: tpl.stats.accuracy ?? 0,
    effectiveMaxHp: tpl.stats.effectiveMaxHp ?? tpl.stats.maxHp,
    rankLevelMultiplier: Math.max(0.7, tpl.stats.rankLevelMultiplier ?? 1.0),
    hpRecoveryRate: tpl.stats.hpRecoveryRate ?? 0,
    tp_recovery_rate: tpl.stats.tp_recovery_rate ?? tpl.stats.tpRecoveryRate ?? 0,
    tpRecoveryRate: tpl.stats.tp_recovery_rate ?? tpl.stats.tpRecoveryRate ?? 0,
    waveHpRecovery: tpl.stats.waveHpRecovery ?? 0,
    wave_tp_recovery: tpl.stats.wave_tp_recovery ?? tpl.stats.waveTpRecovery ?? 0,
    waveTpRecovery: tpl.stats.wave_tp_recovery ?? tpl.stats.waveTpRecovery ?? 0,
    hpReduceRate: tpl.stats.hpReduceRate ?? 0,
    tp_reduce_rate: tpl.stats.tp_reduce_rate ?? tpl.stats.tpReduceRate ?? 0,
    tpReduceRate: tpl.stats.tp_reduce_rate ?? tpl.stats.tpReduceRate ?? 0,
    moveSpeed: tpl.stats.moveSpeed ?? 240,    critRate: 0.20,
    critMult: 1.5,
    damageType: tpl.damageType,

    tp: 0,
    openingLoop: [...(tpl.openingLoop || [])],
    mainLoop: [...(tpl.mainLoop || [])],
    inOpening: Array.isArray(tpl.openingLoop) && tpl.openingLoop.length > 0,

    loopIndex: 0,
    actionGauge: 100,
    atkStacks: 0,
    actionPhase: 'IDLE',
    phaseTimer: 0,
    phaseDuration: 0,
    activeAnimKey: 'idle',
    animProgress: 0,
    rigIdleTime: Math.random() * Math.PI * 2,
    queuedAction: null,    speechBubble: null,
    ccInterruptCount: 0,

    ub: tpl.ub || null,
    autoSkills: tpl.autoSkills || {},
    passives: Array.isArray(tpl.passives) ? tpl.passives : [],

    auraTimer: 0,

    buffs: [],
    debuffs: [],

    visualX: side === 'player' ? 20 : 80,
    targetVisualX: side === 'player' ? 20 : 80,
    lungeOffset: 0,
    knockbackOffset: 0,
    animState: 'idle',
    animTimer: 0,

    statsTracked: {
      damageDealt: 0,
      physicalDamageDealt: 0,
      magicalDamageDealt: 0,
      damageTaken: 0,
      physicalDamageTaken: 0,
      magicalDamageTaken: 0,
      healingDone: 0,
      shieldGranted: 0,
      allShieldGranted: 0,
      physicalShieldGranted: 0,
      magicalShieldGranted: 0,
      tpGained: 0,
    },  };

  for (const p of unit.passives) {
    if (p.type === 'battle_start' && p.buff && p.buff.type) {
      unit.buffs.push({
        type: p.buff.type,
        val: p.buff.val ?? 0,
        remaining: p.buff.durationSec ?? 999,
        nonRemovable: Boolean(p.buff.nonRemovable),
      });
    }
  }

  const rawBuffPush = unit.buffs.push.bind(unit.buffs);
  unit.buffs.push = (...items) => {
    if (hasBuffBlock(unit)) {
      spawnPopup(unit, 'BUFF BLOCKED', 'text-fuchsia-300 font-bold text-[11px]', -24);
      return unit.buffs.length;
    }
    return rawBuffPush(...items);
  };

  return unit;
}

function hasBuffBlock(unit) {
  return Boolean(
    unit &&
    Array.isArray(unit.debuffs) &&
    unit.debuffs.some((d) => d && d.type === 'buffBlock' && d.remaining > 0)
  );
}

const SMART_ENEMY_STRATEGIES = [
  {
    id: 'formation_1_2_1',
    name: '1-2-1 Formation',
    desc: '1 Front • 2 Center • 1 Back',
    slots: [
      (t) => ['vanguard', 'frontline'].includes(t.positionZone),
      (t) => ['center', 'pivot', 'flank'].includes(t.positionZone),
      (t) => ['center', 'pivot', 'flank'].includes(t.positionZone),
      (t) => ['backline', 'rearguard'].includes(t.positionZone),
    ],
  },
  {
    id: 'formation_2_2',
    name: '2-2 Wall & Siege',
    desc: '2 Front • 2 Back',
    slots: [
      (t) => t.positionZone === 'vanguard',
      (t) => ['vanguard', 'frontline'].includes(t.positionZone),
      (t) => t.positionZone === 'backline',
      (t) => ['backline', 'rearguard'].includes(t.positionZone),
    ],
  },
  {
    id: 'balanced_core',
    name: 'Balanced Core',
    desc: 'Tank • Skirmisher • Utility • Support',
    slots: [
      (t) => t.positionZone === 'vanguard',
      (t) => ['frontline', 'flank'].includes(t.positionZone),
      (t) => ['center', 'pivot'].includes(t.positionZone),
      (t) => ['backline', 'rearguard'].includes(t.positionZone),
    ],
  },
  {
    id: 'aggressive_rush',
    name: 'Aggressive Rush',
    desc: 'High-Tempo Frontline & Flank Dive',
    slots: [
      (t) => t.positionZone === 'frontline',
      (t) => t.positionZone === 'flank',
      (t) => ['frontline', 'flank', 'pivot'].includes(t.positionZone),
      (t) => ['backline', 'rearguard'].includes(t.positionZone) && t.stats.patk + t.stats.matk >= 380,
    ],
  },
  {
    id: 'arcane_cleave',
    name: 'Arcane Cleave',
    desc: 'Vanguard + Triple Magic Synergy',
    slots: [
      (t) => ['vanguard', 'frontline'].includes(t.positionZone),
      (t) => t.damageType === 'magical' && ['center', 'pivot'].includes(t.positionZone),
      (t) => t.damageType === 'magical' && t.positionZone === 'backline',
      (t) => t.damageType === 'magical' && ['center', 'pivot', 'rearguard'].includes(t.positionZone),
    ],
  },
  {
    id: 'protect_carry',
    name: 'Protect the Carry',
    desc: 'Double Sustain + Hyper-Carry',
    slots: [
      (t) => t.positionZone === 'vanguard',
      (t) => t.positionZone === 'center',
      (t) => t.positionZone === 'rearguard' && t.damageType === 'magical',
      (t) => ['backline', 'rearguard'].includes(t.positionZone) && Math.max(t.stats.patk, t.stats.matk) >= 340,
    ],
  },
];

function applySmartEnemyStrategy() {
  const pool = Object.values(CHARACTER_TEMPLATES).filter((t) => t.id !== 'training_dummy');
  if (pool.length < 4) return null;

  const candidates = SMART_ENEMY_STRATEGIES.filter((s) => s.id !== state.lastEnemyStrategyId);
  const strategy = candidates[Math.floor(Math.random() * candidates.length)] || SMART_ENEMY_STRATEGIES[0];
  state.lastEnemyStrategyId = strategy.id;
  state.currentEnemyStrategy = strategy;

  const picked = [];
  const usedIds = new Set();

  for (const predicate of strategy.slots) {
    let matches = pool.filter((t) => !usedIds.has(t.id) && predicate(t));
    if (!matches.length) {
      matches = pool.filter((t) => !usedIds.has(t.id));
    }
    const chosen = matches[Math.floor(Math.random() * matches.length)];
    if (chosen) {
      usedIds.add(chosen.id);
      picked.push(chosen.id);
    }
  }

  state.enemySelection = picked;
  return strategy;
}

function getRouteUrl(pageName) {
  const prefix =
    typeof window !== 'undefined' && typeof window.__ROUTE_PREFIX__ === 'string'
      ? window.__ROUTE_PREFIX__
      : '';
  const routes = {
    lobby: `${prefix}index.html`,
    viewer: `${prefix}pages/character/`,
    draft: `${prefix}pages/battle/`,
    battle: `${prefix}pages/battle/live/`,
    dummy: `${prefix}pages/dummy/`,
    dummy_live: `${prefix}pages/dummy/live/`,
  };
  return routes[pageName] || `${prefix}index.html`;
}

function syncPageNavigation(pageName) {
  persistState();
  const targetUrl = getRouteUrl(pageName);
  const currentPage =
    typeof window !== 'undefined' && window.__INITIAL_PAGE__
      ? window.__INITIAL_PAGE__
      : 'lobby';
  if (currentPage !== pageName) {
    window.location.href = targetUrl;
    return true;
  }
  return false;
}

function navigateToPage(pageName) {
  state.page = pageName;
  if (typeof syncPageNavigation === 'function' && syncPageNavigation(pageName)) {
    return;
  }
  if (pageName === 'battle' || pageName === 'dummy') {
    state.paused = false;
    state.ubPauseRemaining = 0;
    if (pageName === 'dummy') {
      state.mode = 'dummy';
      initBattle({ autoStart: true });
    } else if (state.mode === '4v4') {
      const strat = applySmartEnemyStrategy();
      initBattle({ autoStart: true });
      if (strat && typeof addLog === 'function') {
        addLog('system', `⚔ Enemy Strategy: ${strat.name} (${strat.desc})`);
      }
    } else {
      initBattle({ autoStart: true });
    }
  } else {
    state.ubPauseRemaining = 0;
    battle.running = false;
    battle.ended = false;
    initBattle({ autoStart: false });
  }
  renderAllUI();
}

function initBattle(opts = {}) {
  const autoStart = opts.autoStart ?? (state.page === 'battle' || state.page === 'dummy');
  const units = [];
  if (!Array.isArray(state.playerSelection) || state.playerSelection.length === 0) {
    state.playerSelection = ['orin_pyrecaster'];
  }
  const sortedPlayer = [...state.playerSelection].sort((a, b) => {
    const za = POSITION_ZONES.find((p) => p.id === getTemplateById(a).positionZone)?.rangeCenter ?? 465;
    const zb = POSITION_ZONES.find((p) => p.id === getTemplateById(b).positionZone)?.rangeCenter ?? 465;
    return zb - za; // Left = furthest back, Right = closest to center
  });
  state.playerSelection = sortedPlayer;
  sortedPlayer.forEach((tplId, idx) => {
    units.push(createCombatUnit(tplId, 'player', idx));
  });

  if (state.mode === 'dummy') {
    const count = Math.max(1, Math.min(4, Number(state.dummyCount) || 4));
    state.dummyCount = count;
    const dummyZones = ['vanguard', 'frontline', 'center', 'backline'];
    const customEnemies = Array.isArray(state.dummyEnemySelection) && state.dummyEnemySelection.length > 0
      ? state.dummyEnemySelection.slice(0, count)
      : [];
    for (let i = 0; i < count; i++) {
      const zOverride = count === 1 ? 'vanguard' : dummyZones[i % dummyZones.length];
      const tplId = customEnemies[i] || 'training_dummy';
      const u = createCombatUnit(tplId, 'enemy', i, zOverride);
      if (state.sandboxSettings?.disableUb) {
        u.ub = null;
      }
      if (state.sandboxSettings?.bossMode) {
        const roundScale = 1 + Math.max(0, (Number(state.sandboxSettings?.roundNumber) || 1) - 1) * 0.25;
        u.maxHp = Math.round(u.maxHp * 3.5 * roundScale);
        u.hp = u.maxHp;
        u.patk = Math.round(u.patk * 1.45 * roundScale);
        u.matk = Math.round(u.matk * 1.45 * roundScale);
        u.pdef = Math.round(u.pdef * 1.35);
        u.mdef = Math.round(u.mdef * 1.35);
      }
      units.push(u);
    }
  } else {

    const sortedEnemy = [...state.enemySelection].sort((a, b) => {
      const za = POSITION_ZONES.find((p) => p.id === getTemplateById(a).positionZone)?.rangeCenter ?? 465;
      const zb = POSITION_ZONES.find((p) => p.id === getTemplateById(b).positionZone)?.rangeCenter ?? 465;
      return za - zb;
    });
    state.enemySelection = sortedEnemy;
    sortedEnemy.forEach((tplId, idx) => {
      units.push(createCombatUnit(tplId, 'enemy', idx));
    });
  }

  // Start units off-screen so they charge into the middle clash on battle start
  if (autoStart) {
    for (const u of units) {
      const rc = getUnitRangeCenter(u);
      const hasScheduledLateEntry = typeof u.lateEntranceTimerSec === 'number';
      if (hasScheduledLateEntry) {
        u.hiddenUntilLateEntry = true;
        u.enteringBattle = false;
        u.posX = u.side === 'player' ? -1150 : 1150;
        u.visualX = u.side === 'player' ? -25 : 125;
        u.animState = 'idle';
      } else if (u.delayedEntry) {
        u.posX = u.side === 'player' ? -rc - 1250 : rc + 1250;
        u.visualX = u.side === 'player' ? -18 : 118;
        u.enteringBattle = true;
        u.animState = 'walk';
      } else {
        u.posX = u.side === 'player' ? -rc - 650 : rc + 650;
        u.visualX = u.side === 'player' ? -8 : 108;
        u.enteringBattle = false;
        u.animState = 'walk';
      }
    }
  }

  state.ubPauseRemaining = 0;
  state.paused = false;
  const pauseBtn = document.getElementById('pause-toggle-btn');
  if (pauseBtn) pauseBtn.textContent = 'Pause';

  battle = {
    running: autoStart,
    ended: false,
    elapsedSec: 0,
    timeRemaining: BATTLE_DURATION_SEC,
    antiStallMinute: 0,
    units,
    fields: [],
    pendingHits: [],
    popups: [],
    fxList: [],
    logs: [],
    hitstopTimer: 0,
    entranceTimer: autoStart ? 1.15 : 0,
    cutscene: null,
    replaySnapshots: [],
    replayMode: false,
    lastReplayActionCount: 0,
  };
  if (!state.selectedUnitId || !units.some((u) => u.uid === state.selectedUnitId)) {
    state.selectedUnitId = units[0]?.uid || null;
  }

  document.getElementById('battle-result-overlay')?.classList.add('hidden');
  const cutinEl = document.getElementById('ub-cutin-container');
  if (cutinEl) {
    cutinEl.innerHTML = '';
    cutinEl.classList.add('hidden');
  }
  if (autoStart) {
    setBattleStatus('LIVE COMBAT', 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30');
    addLog('system', `Battle started (${state.mode === '4v4' ? '4 vs 4' : `4 vs ${state.dummyCount} Training Dummy`}).`);
  } else {
    setBattleStatus(state.page === 'draft' ? 'DRAFTING' : 'LOBBY', 'bg-amber-500/20 text-amber-300 border-amber-400/40');
    updateFrontShiftAndVisualPositions(1, false);
  }
  renderAllUI();
}

function getLivingUnits(side = null) {
  return battle.units.filter((u) => u.alive && (!side || u.side === side));
}

function getActiveCcLabel(unit) {
  if (!unit || !unit.alive) return null;
  if (unit.debuffs.some((d) => d.type === 'stun')) return 'STUN';
  if (unit.debuffs.some((d) => d.type === 'knockback')) return 'KNOCKBACK';
  if (unit.debuffs.some((d) => d.type === 'silence')) return 'SILENCE';
  return null;
}

function isUnitIncapacitated(unit) {
  return unit.debuffs.some((d) => d.type === 'stun' || d.type === 'knockback');
}

function isUnitSilenced(unit) {
  return unit.debuffs.some((d) => d.type === 'silence');
}

function isUnitCharmed(unit) {
  return Boolean(unit && Array.isArray(unit.debuffs) && unit.debuffs.some((d) => d.type === 'charm' && (d.remaining ?? 0) > 0));
}

function isGsEquipped(unit) {
  return Boolean(unit && unit.gsEquipped);
}

function getActiveSkillDefForStep(unit, stepKey) {
  if (isGsEquipped(unit) && unit.ub) {
    if (stepKey === 'skill1' && unit.ub.gsSkill1) return unit.ub.gsSkill1;
    if (stepKey === 'skill2' && unit.ub.gsSkill2) return unit.ub.gsSkill2;
  }
  return unit.autoSkills?.[stepKey] || unit.autoSkills?.auto;
}
function interruptActiveWindupIfAny(unit, ccReason) {
  if (!unit || !unit.alive) return;
  if (unit.actionPhase === 'WINDUP' && unit.queuedAction) {
    const cancelledName = unit.queuedAction.label;
    unit.queuedAction = null;
    unit.speechBubble = null;
    unit.actionPhase = 'IDLE';
    unit.phaseTimer = 0;
    unit.phaseDuration = 0;
    unit.activeAnimKey = 'idle';
    unit.animProgress = 0;
    unit.actionGauge = 0;
    unit.ccInterruptCount = (unit.ccInterruptCount || 0) + 1;
    if (unit.animState === 'windup') {
      unit.animState = 'idle';
      unit.animTimer = 0;
    }
    spawnPopup(unit, 'INTERRUPTED!', 'text-rose-300 font-extrabold text-xs', -20);
    addLog('cc', `⚡ ${unit.name}'s ${cancelledName} windup was CANCELLED by ${ccReason}! Returns to IDLE.`);
  }
}

function getEffectiveStats(unit) {
  let patkMult = 1;
  let matkMult = 1;
  let pdefMult = 1;
  let mdefMult = 1;
  let hasteMult = 1;
  let healMult = 1;
  let bonusCrit = 0;

  for (const b of unit.buffs) {
    if (b.type === 'patkUp') patkMult += b.val;
    if (b.type === 'atkUp') {
      patkMult += b.val;
      matkMult += b.val;
    }
    if (b.type === 'matkUp') matkMult += b.val;
    if (b.type === 'defUp') {
      pdefMult += b.val;
      mdefMult += b.val;
    }
    if (b.type === 'magicDmgReduction') {
      mdefMult += b.val;
    }    if (b.type === 'pdefUp') pdefMult += b.val;
    if (b.type === 'mdefUp') mdefMult += b.val;
    if (b.type === 'haste') hasteMult += b.val;
    if (b.type === 'healUp') healMult += b.val;
    if (b.type === 'critUp') bonusCrit += b.val;
  }

  if (Array.isArray(battle.fields)) {
    for (const f of battle.fields) {
      if (f && f.kind === 'fanggyi_fortress_zone' && f.side === unit.side) {
        const centerX = typeof f.x === 'number' ? f.x : 0;
        const zoneRange = f.range ?? 350;
        if (Math.abs((unit.posX ?? 0) - centerX) <= zoneRange) {
          pdefMult += Number(f.pdefPct ?? 0.24);
          mdefMult += Number(f.mdefPct ?? 0.24);
        }
      }
      if (f && f.kind === 'jhita_pirate_zone' && f.side === unit.side) {        const centerX = typeof f.x === 'number' ? f.x : 0;
        const dist = Math.abs((unit.posX ?? 0) - centerX);
        if (dist <= (f.range ?? 200)) {
          patkMult += f.patkPct ?? 0;
        }
      }
      if (f.remaining > 0 && f.side === unit.side && Math.abs((unit.posX ?? 0) - f.x) <= f.range) {
        if (f.matkPct) matkMult += f.matkPct;
      }
    }
  }
  for (const d of unit.debuffs) {
    if (d.type === 'matkDown') matkMult = Math.max(0.25, matkMult - d.val);
    if (d.type === 'defDown') pdefMult = Math.max(0.25, pdefMult - d.val);
    if (d.type === 'mdefDown') mdefMult = Math.max(0.25, mdefMult - d.val);
    if (d.type === 'slow') hasteMult = Math.max(0.35, hasteMult - d.val);
    if (d.type === 'curseBloom') {
      const stacks = Math.max(1, Math.min(10, Math.round(Number(d.stacks) || 1)));
      const perSlow = Number(d.slowPct ?? 0.03);
      hasteMult = Math.max(0.35, hasteMult - stacks * perSlow);
    }
  }
  const hpRecoveryMult = getHpRecoveryMultiplier(unit);
  const shieldRecoveryMult = 1 + ((hpRecoveryMult - 1) * 0.35);
  return {
    patk: unit.patk * patkMult,
    matk: unit.matk * matkMult,
    pdef: unit.pdef * pdefMult,
    mdef: unit.mdef * mdefMult,
    ppen: unit.ppen || 0,
    mpen: unit.mpen || 0,
    dodge: unit.dodge || 0,
    accuracy: unit.accuracy || 0,
    hasteMult,
    healMult: healMult * hpRecoveryMult,
    shieldMult: (1 + (healMult - 1) * 0.5) * shieldRecoveryMult,
    critRate: Math.min(0.95, unit.critRate + bonusCrit),
  };}

function getEngagementPosition(unit) {
  const allies = getLivingUnits(unit.side);
  const enemies = getLivingUnits(unit.side === 'player' ? 'enemy' : 'player');
  if (!enemies.length) return unit.zoneIndex;

  const minEnemyZone = Math.min(...enemies.map((e) => e.zoneIndex));
  const desiredZone = unit.zoneIndex;
  const frontmostAlliedZone = Math.min(...allies.map((a) => a.zoneIndex));
  const stepForward = Math.max(0, frontmostAlliedZone - 1);

  const effectiveZone = Math.min(desiredZone, Math.max(minEnemyZone, desiredZone - stepForward * 0.45));
  return Math.max(0, Math.min(6, effectiveZone));
}

function getUnitRangeCenter(unit) {
  if (typeof unit.distance === 'number') return unit.distance;
  const z = POSITION_ZONES.find((p) => p.id === unit.positionZone);
  return z ? z.rangeCenter : 465;
}

function getUnitAttackRange(unit) {
  if (typeof unit.attackRange === 'number') return unit.attackRange;
  // Position value (rangeCenter) directly determines the unit's attack range
  return Math.max(220, getUnitRangeCenter(unit) + 140);
}

function isTargetInRange(unit) {
  const enemies = getLivingUnits(unit.side === 'player' ? 'enemy' : 'player').filter((e) => !e.enteringBattle);
  if (!enemies.length) return false;
  const nearestDist = Math.min(...enemies.map((e) => Math.abs((e.posX ?? 0) - (unit.posX ?? 0))));
  return nearestDist <= getUnitAttackRange(unit);
}

function updateFrontShiftAndVisualPositions(dt, isEntrance = false) {
  // World coordinate system: 0 = center red line (50% screen X), -1000 = 10% left, +1000 = 90% right.
  for (const u of battle.units) {
    const rc = getUnitRangeCenter(u);
    if (typeof u.posX !== 'number') {
      u.posX = u.side === 'player' ? -rc : rc;
      u.visualX = 50 + (u.posX / 1000) * 40;
    }
    if (!u.alive || u.hiddenUntilLateEntry || u.exitedForUbRejoin) continue;    let isMoving = false;
    if (isEntrance) {
      if (u.enteringBattle) {
        u.targetVisualX = 50 + (u.posX / 1000) * 40;
        u.visualX = u.targetVisualX;
        u.animState = 'walk';
        continue;
      }
      const homeX = u.side === 'player' ? -rc : rc;
      const diff = homeX - u.posX;
      const step = Math.sign(diff) * Math.min(Math.abs(diff), 680 * dt);
      u.posX += step;
      isMoving = Math.abs(homeX - u.posX) > 6;
      u.targetVisualX = 50 + (u.posX / 1000) * 40;
      u.visualX += (u.targetVisualX - u.visualX) * Math.min(1, dt * 9);
      u.animState = isMoving ? 'walk' : 'idle';
      continue;
    }

    if (u.enteringBattle) {
      const foes = getLivingUnits(u.side === 'player' ? 'enemy' : 'player').filter((e) => !e.enteringBattle && !e.hiddenUntilLateEntry && !e.exitedForUbRejoin);
      const nearestFoe = foes.length
        ? [...foes].sort((a, b) => Math.abs((a.posX ?? 0) - (u.posX ?? 0)) - Math.abs((b.posX ?? 0) - (u.posX ?? 0)))[0]
        : null;
      const homeX = u.side === 'player' ? -rc : rc;
      const collisionGap = u.rejoinCastSkill1OnArrival ? 55 : Math.max(65, Math.min(130, getUnitAttackRange(u) * 0.45));
      const targetX = nearestFoe
        ? (u.side === 'player' ? (nearestFoe.posX ?? 0) - collisionGap : (nearestFoe.posX ?? 0) + collisionGap)
        : homeX;
      const diff = targetX - u.posX;
      const rushSpeed = 960;
      const step = Math.sign(diff) * Math.min(Math.abs(diff), rushSpeed * dt);
      u.posX += step;
      u.targetVisualX = Math.max(6, Math.min(94, 50 + (u.posX / 1000) * 40));
      u.visualX += (u.targetVisualX - u.visualX) * Math.min(1, dt * 11);
      u.animState = 'walk';

      const collidedWithEnemy = nearestFoe
        ? Math.abs((nearestFoe.posX ?? 0) - u.posX) <= collisionGap + 12
        : Math.abs(homeX - u.posX) <= 10;

      if (collidedWithEnemy) {
        u.posX = targetX;
        u.enteringBattle = false;
        if (u.rejoinCastSkill1OnArrival && u.autoSkills?.skill1 && battle.running) {
          u.rejoinCastSkill1OnArrival = false;
          const s1Def = u.autoSkills.skill1;
          const baseWindup = s1Def.windupSec ?? 0.34;
          const baseFollow = s1Def.followThroughSec ?? 0.38;
          const windupSec = Math.max(PACE_CONFIG.minWindupSec, baseWindup * PACE_CONFIG.phaseDurationMultiplier);
          const followThroughSec = Math.max(PACE_CONFIG.minFollowThroughSec, baseFollow * PACE_CONFIG.phaseDurationMultiplier);
          u.queuedAction = {
            kind: 'skill',
            stepKey: 'skill1',
            skillDef: s1Def,
            label: s1Def.name,
            callout: s1Def.callout || s1Def.name,
            windupSec,
            followThroughSec,
          };
          u.actionPhase = 'WINDUP';
          u.phaseTimer = 0;
          u.phaseDuration = windupSec;
          u.activeAnimKey = 'skill1';
          u.animState = 'windup';
          setUnitAnim(u, 'windup', windupSec);
        } else if (u.actionPhase === 'IDLE' && !u.queuedAction && battle.running) {
          stepPredeterminedLoop(u);
        }
      }
      continue;
    }

    const enemies = getLivingUnits(u.side === 'player' ? 'enemy' : 'player').filter((e) => !e.enteringBattle && !e.hiddenUntilLateEntry && !e.exitedForUbRejoin);
    if (battle.running && enemies.length > 0 && !isUnitIncapacitated(u)) {
      const nearestEnemy = [...enemies].sort(
        (a, b) => Math.abs((a.posX ?? 0) - u.posX) - Math.abs((b.posX ?? 0) - u.posX)
      )[0];
      const rawDiff = (nearestEnemy.posX ?? 0) - u.posX;
      const dir = rawDiff !== 0 ? Math.sign(rawDiff) : u.side === 'player' ? 1 : -1;
      if (u.actionPhase === 'IDLE') {
        u.facingDir = dir;
        const dist = Math.abs(rawDiff);
        const atkRange = getUnitAttackRange(u);
        if (dist > atkRange) {
          const moveSpeed = u.moveSpeed || 240;
          u.posX += dir * Math.min(dist - atkRange + 6, moveSpeed * dt);
          u.posX = Math.max(-920, Math.min(920, u.posX));
          isMoving = true;
        }
      }
    }

    u.targetVisualX = Math.max(10, Math.min(90, 50 + (u.posX / 1000) * 40));
    const dx = u.targetVisualX - u.visualX;
    if (Math.abs(dx) > 0.25 && battle.running) isMoving = true;
    u.visualX += dx * Math.min(1, dt * 8);
    u.lungeOffset *= Math.pow(0.04, dt);
    u.knockbackOffset *= Math.pow(0.05, dt);

    if (u.speechBubble) {
      u.speechBubble.ttl -= dt;
      if (u.speechBubble.ttl <= 0) {
        u.speechBubble = null;
      }
    }

    if (u.animState !== 'idle' && u.animState !== 'victory' && u.actionPhase !== 'WINDUP') {
      u.animTimer -= dt;
      if (u.animTimer <= 0) {
        u.animState = isMoving ? 'walk' : 'idle';
      }
    } else if (u.animState === 'idle' && isMoving) {
      u.animState = 'walk';
    } else if (u.animState === 'walk' && !isMoving) {
      u.animState = 'idle';
    }
  }
}

function selectTargets(attacker, rule, count = 1, maxRange = 750) {
  const targetSide = isUnitCharmed(attacker)
    ? attacker.side
    : attacker.side === 'player'
    ? 'enemy'
    : 'player';
  const enemies = getLivingUnits(targetSide).filter((e) => !e.enteringBattle && (!isUnitCharmed(attacker) || e.uid !== attacker.uid));
  if (!enemies.length) return [];

  const taunters = enemies.filter((e) =>
    e.buffs.some(
      (b) =>
        b.type === 'taunt' &&
        (typeof b.range !== 'number' || Math.abs((e.posX ?? 0) - (attacker.posX ?? 0)) <= b.range)
    )
  );
  const frontSign = attacker.side === 'player' ? 1 : -1;
  const fallbackEnemyX = attacker.side === 'player' ? 300 : -300;
  const byFront = [...enemies].sort(
    (a, b) =>
      frontSign * ((a.posX ?? fallbackEnemyX) - (b.posX ?? fallbackEnemyX)) ||
      a.zoneIndex - b.zoneIndex ||
      a.slotIndex - b.slotIndex
  );

  if (rule === 'nearest' || rule === 'frontmost') {
    if (count === 1 && attacker?._rampTargetUid && Array.isArray(attacker?._rampStacks) && attacker._rampStacks.length > 0) {
      const lockedTarget = enemies.find((e) => e && e.alive && e.uid === attacker._rampTargetUid);
      if (lockedTarget) {
        const hasActiveTauntInRange = taunters.length > 0;
        const lockedIsTaunter = taunters.some((t) => t.uid === lockedTarget.uid);
        if (!hasActiveTauntInRange || lockedIsTaunter) {
          return [lockedTarget];
        }
      }
    }
    if (taunters.length > 0 && count === 1) {
      return [
        taunters.sort(
          (a, b) =>
            frontSign * ((a.posX ?? fallbackEnemyX) - (b.posX ?? fallbackEnemyX)) ||
            a.zoneIndex - b.zoneIndex
        )[0],
      ];
    }
    return byFront.slice(0, count);
  }
  if (rule === 'frontline_range') {
    const inRange = byFront.filter(
      (e) => Math.abs((e.posX ?? 0) - (attacker.posX ?? 0)) <= maxRange
    );
    return inRange.length > 0 ? inRange : byFront.slice(0, 1);
  }
  if (rule === 'frontline_aoe_50') {
    const frontTarget = byFront[0];
    if (!frontTarget) return [];
    const frontX = frontTarget.posX ?? 0;
    const inFrontCluster = byFront.filter((e) => Math.abs((e.posX ?? 0) - frontX) <= maxRange);
    return inFrontCluster.length > 0 ? inFrontCluster : [frontTarget];
  }
  if (rule === 'second_nearest') {
    if (byFront.length >= 2) return [byFront[1]];
    return byFront.slice(0, 1);
  }
  if (rule === 'highest_matk') {
    return [...enemies]
      .sort((a, b) => getEffectiveStats(b).matk - getEffectiveStats(a).matk || b.matk - a.matk)
      .slice(0, count);
  }
  if (rule === 'lowest_hp') {
    return [...enemies].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp).slice(0, count);
  }
  if (rule === 'flank_or_back') {
    const midBack = [...enemies].sort((a, b) => b.zoneIndex - a.zoneIndex);
    return midBack.slice(0, count);
  }
  if (rule === 'all_enemies') {
    return byFront;
  }
  return byFront.slice(0, count);
}

function selectAllies(caster, rule, count = 1, maxRange = 200) {
  const allies = getLivingUnits(caster.side).filter((a) => !a.enteringBattle);
  if (!allies.length) return [];
  if (rule === 'all_allies') return allies;
  if (rule === 'allies_in_range') {
    const inRange = allies.filter((a) => Math.abs((a.posX ?? 0) - (caster.posX ?? 0)) <= maxRange);
    return inRange.length > 0 ? inRange : [caster];
  }
  if (rule === 'lowest_hp_pct') {
    return [...allies].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp).slice(0, count);
  }
  if (rule === 'highest_dps') {
    return [...allies]
      .sort((a, b) => Math.max(b.patk, b.matk) - Math.max(a.patk, a.matk))
      .slice(0, count);
  }
  if (rule === 'lowest_tp') {
    const teammates = allies.filter((a) => a.uid !== caster.uid);
    const pool = teammates.length > 0 ? teammates : allies;
    return [...pool].sort((a, b) => a.tp - b.tp).slice(0, count);
  }
  if (rule === 'self') return [caster];
  return allies.slice(0, count);
}

function getEffectiveTpRecoveryRate(unit) {
  const baseRate = unit?.tp_recovery_rate ?? unit?.tpRecoveryRate ?? 0;
  let buffBonus = 0;
  let debuffPenalty = 0;

  if (Array.isArray(unit?.buffs)) {
    for (const b of unit.buffs) {
      if (b.type === 'tpGainUp' || b.type === 'tpRecoveryUp') {
        const v = Number(b.val) || 0;
        buffBonus += v <= 2 ? v * 100 : v;
      }
    }
  }
  if (Array.isArray(battle?.fields)) {
    for (const f of battle.fields) {
      if (f.remaining > 0 && f.side === unit.side && Math.abs((unit.posX ?? 0) - f.x) <= f.range) {
        if (f.tpGainPct) {
          buffBonus += f.tpGainPct <= 2 ? f.tpGainPct * 100 : f.tpGainPct;
        }
      }
    }
  }
  if (Array.isArray(unit?.debuffs)) {
    for (const d of unit.debuffs) {
      if (d.type === 'tpGainDown' || d.type === 'tpRecoveryDown') {
        const v = Number(d.val) || 0;
        debuffPenalty += v <= 2 ? v * 100 : v;
      }
    }
  }

  return baseRate + buffBonus - debuffPenalty;
}

function getTpGainMultiplier(unit) {
  return Math.max(0, 1 + getEffectiveTpRecoveryRate(unit) / 100);
}

function gainTp(unit, rawAmount, showSkillPopup = false, extraMultiplier = 1.0) {
  if (!unit || !unit.alive || unit.isSummon || rawAmount <= 0) return 0;
  const before = unit.tp;
  const tpGainMult = getTpGainMultiplier(unit);
  const gained = rawAmount * tpGainMult * extraMultiplier;
  unit.tp = Math.min(MAX_TP, unit.tp + gained);
  const actual = unit.tp - before;
  if (actual > 0) {
    unit.statsTracked.tpGained += actual;
    if (isGsEquipped(unit)) {
      const extendRatio = Number(unit.gsTpExtendRatio ?? unit.ub?.gsTpExtendRatio ?? 1.0);
      const addedFuel = actual * Math.max(0, extendRatio);
      if (addedFuel > 0) {
        unit.gsExtensionTpBonus = Math.min(MAX_TP * 2, (unit.gsExtensionTpBonus || 0) + addedFuel);
      }
    }
    // Only show TP gain popup for dedicated TP-granting skills/passives
    if (showSkillPopup === true) {
      spawnPopup(
        unit,
        `+${Math.round(actual)} TP`,
        'pcrd-num-tp font-mono-num text-base sm:text-lg',
        -46
      );
    }
  }
  return actual;}

function grantActionTp(unit) {
  if (!unit || !unit.alive || unit.isSummon) return 0;
  if (Array.isArray(unit.debuffs) && unit.debuffs.some((d) => d.type === 'actionTpBlock')) {
    return 0;
  }
  return gainTp(unit, BASE_ACTION_TP, false);
}

function getEffectiveHpRecoveryRate(unit) {
  if (!unit) return 0;
  let rate = unit.hp_recovery_rate ?? unit.hpRecoveryRate ?? 0;
  for (const b of unit.buffs || []) {
    if (b.type === 'hpRecoveryUp') rate += b.val || 0;
  }
  for (const d of unit.debuffs || []) {
    if (d.type === 'hpRecoveryDown') rate -= d.val || 0;
  }
  return rate;
}

function getHpRecoveryMultiplier(unit) {
  return 1 + getEffectiveHpRecoveryRate(unit) / 100;
}

function getModeLifestealModifier() {
  const mod = battle?.modeLifestealModifier ?? battle?.mode_lifesteal_modifier ?? state?.modeLifestealModifier;
  return typeof mod === 'number' && Number.isFinite(mod) ? mod : 1.0;
}

function applyWaveTpRecovery(units = battle.units) {
  if (!Array.isArray(units)) return;
  for (const unit of units) {
    if (!unit || !unit.alive || unit.isSummon) continue;
    const waveRec = unit.wave_tp_recovery ?? unit.waveTpRecovery ?? 0;
    if (waveRec > 0) {
      unit.tp = Math.min(MAX_TP, unit.tp + waveRec);
    }
  }
}

function applyWaveHpRecovery(units = battle.units, label = 'Wave Recovery') {
  if (!Array.isArray(units)) return;
  for (const unit of units) {
    if (!unit || !unit.alive) continue;
    const baseWaveHp = unit.wave_hp_recovery ?? unit.waveHpRecovery ?? 0;
    if (baseWaveHp > 0) {
      const waveHeal = baseWaveHp * getHpRecoveryMultiplier(unit);
      const before = unit.hp;
      unit.hp = Math.min(unit.maxHp, unit.hp + waveHeal);
      const actualHeal = unit.hp - before;
      if (actualHeal > 0) {
        const rounded = Math.round(actualHeal);
        spawnPopup(unit, `+${rounded}`, 'pcrd-num-heal font-mono-num text-2xl sm:text-3xl', -18);
        if (label) {
          addLog('heal', `${unit.name} recovered ${rounded} HP (${label}).`);
        }
      }
    }
  }
}

function spawnPopup(unit, text, className = 'text-white font-bold text-xs', offsetY = 0) {
  const safeX = Number.isFinite(unit?.visualX) ? Math.max(12, Math.min(88, unit.visualX)) : 50;
  const yStagger = ((unit?.slotIndex ?? 1.5) - 1.5) * 18;
  const finalClass = battle.activeUbPopupScale ? `${className} ub-heroic-popup` : className;
  battle.popups.push({
    id: Math.random().toString(36).slice(2, 8),
    text,
    className: finalClass,
    xPct: safeX,
    baseTopPct: 56 + yStagger * 0.32,
    offsetY: offsetY + (Math.random() * 10 - 5),
    age: 0,
    duration: 1.35,
  });
}

function resolveActionFxKey(unit, kind, isUb = false) {
  const prefixMap = {
    bram_ironclad: 'bram',
    kaelen_ashblade: 'kaelen',
    vespera_nightstep: 'vespera',
    sylas_sunweaver: 'sylas',
    mirella_hexthread: 'mirella',
    orin_pyrecaster: 'orin',
    lyra_windpiercer: 'lyra',
    talia_dewsong: 'talia',
    garrick_stoneguard: 'bram',
    seraphina_dawnblade: 'kaelen',
    zephyr_shadowstep: 'vespera',
    aurelia_starcaller: 'sylas',
    corvus_voidweaver: 'mirella',
    ignis_emberheart: 'orin',
    sylvia_frostbow: 'lyra',
    elara_moonbloom: 'talia',
    yukari: 'talia',
    ninon: 'kaelen',
    llima: 'bram',
    nozomi: 'sylas',
    tamaki: 'vespera',
    monica: 'kaelen',
    kyouka: 'orin',
    tsumugi: 'mirella',
    christina_kimura: 'kaelen',
    neneka_okada: 'mirella',
    rino_ikeda: 'lyra',
    inori_sakamoto: 'bram',
    training_dummy: 'dummy',
  };
  const p = prefixMap[unit?.templateId] || 'bram';
  if (isUb) return `${p}_ub`;
  if (kind === 'slash') return `${p}_slash`;
  if (kind === 'beam') return `${p}_burn`;
  if (kind === 'aoe') return `${p}_shield`;
  return `${p}_orb`;
}

function spawnFx(kind, fromUnit, toUnit = null, color = '#38bdf8', fxKeyOverride = null) {
  const fxX = toUnit ? toUnit.visualX : fromUnit ? fromUnit.visualX : 50;
  const fxKey = fxKeyOverride || resolveActionFxKey(fromUnit, kind, false);
  battle.fxList.push({
    id: Math.random().toString(36).slice(2, 8),
    kind,
    fxKey,
    fromX: fromUnit ? fromUnit.visualX : 50,
    toX: fxX,
    side: fromUnit ? fromUnit.side : 'player',
    color,
    age: 0,
    duration: kind === 'beam' || kind === 'aoe' ? 0.52 : 0.42,
  });
}

function setUnitAnim(unit, stateName, duration = 0.35) {
  unit.animState = stateName;
  unit.animTimer = duration;
}

function applyCcDebuff(target, ccType, durationSec, sourceName, options = {}) {
  if (!target || !target.alive) return;
  target.debuffs.push({ type: ccType, val: 1, remaining: durationSec });
  const labelMap = { stun: 'STUN', knockback: 'KNOCKBACK', silence: 'SILENCE' };
  const label = labelMap[ccType] || ccType.toUpperCase();
  if (!options.silentPopup) {
    spawnPopup(target, `${label}!`, 'text-fuchsia-300 font-extrabold text-xs', -12);
  }
  interruptActiveWindupIfAny(target, `${sourceName} (${label})`);
}

function displaceUnit(source, target, deltaWorldUnits, options = {}) {
  if (!source || !target || !target.alive) return 0;
  const forwardDir = source.side === 'player' ? 1 : -1;
  const sourceX = typeof source.posX === 'number' ? source.posX : source.side === 'player' ? -200 : 200;
  const currentX = typeof target.posX === 'number' ? target.posX : target.side === 'player' ? -200 : 200;

  let nextX = currentX + forwardDir * deltaWorldUnits;
  // Prevent pulls (negative deltaWorldUnits) from dragging an enemy past the caster's back
  if (deltaWorldUnits < 0) {
    const minFrontGap = 55;
    if (forwardDir === 1 && currentX >= sourceX) {
      nextX = Math.max(sourceX + minFrontGap, nextX);
    } else if (forwardDir === -1 && currentX <= sourceX) {
      nextX = Math.min(sourceX - minFrontGap, nextX);
    }
  }
  nextX = Math.max(-920, Math.min(920, nextX));
  const actualDelta = nextX - currentX;
  target.posX = nextX;

  const impulseSign = actualDelta !== 0 ? Math.sign(actualDelta) : forwardDir * Math.sign(deltaWorldUnits || 1);
  const visualKick = options.knockbackPx ?? Math.min(55, Math.abs(actualDelta) * 0.25);
  if (visualKick > 0) {
    target.knockbackOffset += impulseSign * visualKick;
  }

  const staggerSec = options.ccDuration ?? (Math.abs(deltaWorldUnits) >= 120 ? 0.50 : 0.35);
  if (staggerSec > 0) {
    applyCcDebuff(target, 'knockback', staggerSec, options.sourceName || source.name, {
      silentPopup: Boolean(options.silentPopup),
    });
  }
  setUnitAnim(target, 'knockback', Math.max(0.35, staggerSec));
  return Math.round(Math.abs(actualDelta));
}

function getUbImpactProfile(caster) {
  const action = caster?.ub?.action || '';
  const kind = caster?.ub?.cutsceneKind || 'single_strike';
  if (kind === 'ally_support' || ['ub_nozomi_idol_stage', 'ub_sanctuary_dew', 'ub_hourglass_paradox', 'ub_magic_barrier_all'].includes(action)) {
    return { style: 'support', shake: 'none', zoom: 1.12, chromatic: false };
  }
  if (['ub_aegis_cataclysm', 'ub_llima_frontline_aoe'].includes(action)) {
    return { style: 'slam', shake: 'vertical', zoom: 1.18, chromatic: true };
  }
  if (['ub_cataclysmic_meteor', 'ub_kyouka_cosmo_flash', 'ub_dawnstar_judgment'].includes(action)) {
    return { style: 'magic', shake: 'horizontal', zoom: kind === 'aoe_offense' ? 1.14 : 1.28, chromatic: true };
  }
  return { style: 'slash', shake: 'horizontal', zoom: kind === 'aoe_offense' ? 1.15 : 1.30, chromatic: true };
}

function triggerUbImpactFrame(caster) {
  const profile = getUbImpactProfile(caster);
  const stage = document.getElementById('arena-stage');
  const battleView = document.getElementById('battle-view');

  // 1. Action-specific 2-3 frame impact strobe
  const overlay = document.createElement('div');
  overlay.className = `ub-impact-overlay is-${profile.style}`;
  document.body.appendChild(overlay);
  setTimeout(() => overlay.remove(), 170);

  // 2. Outward impact burst lines centered on caster/target zone
  const burst = document.createElement('div');
  burst.className = 'ub-impact-burst';
  const focusX = Number.isFinite(battle.cutscene?.cameraOriginX)
    ? battle.cutscene.cameraOriginX
    : Number.isFinite(caster?.visualX)
    ? caster.visualX
    : 50;
  burst.style.left = `${focusX}%`;
  burst.style.top = '58%';
  document.body.appendChild(burst);
  setTimeout(() => burst.remove(), 300);

  // 3. Directional screen shake + chromatic split
  if (battleView && profile.shake !== 'none') {
    const shakeCls = profile.shake === 'vertical' ? 'ub-shake-vertical' : 'ub-shake-horizontal';
    battleView.classList.remove('ub-shake-vertical', 'ub-shake-horizontal');
    void battleView.offsetWidth;
    battleView.classList.add(shakeCls);
    setTimeout(() => battleView.classList.remove(shakeCls), 260);
  }
  if (stage && profile.chromatic) {
    stage.classList.add('ub-chromatic-hit');
    setTimeout(() => stage.classList.remove('ub-chromatic-hit'), 130);
  }

  // 4. Micro-hitstop freeze for visceral impact weight
  battle.hitstopTimer = Math.max(battle.hitstopTimer || 0, profile.style === 'support' ? 0.04 : 0.11);
}

function showUbCutscene(caster, affectedUnits = []) {
  const container = document.getElementById('ub-cutin-container');
  if (!container) return;

  const kind = caster.ub.cutsceneKind || 'single_strike';
  const isSupport = kind === 'ally_support';
  const profile = getUbImpactProfile(caster);
  const cutinSec = 0.78;
  const dimensionSec = Math.max(2.1, (caster.ub.windupSec || 0.48) * PACE_CONFIG.phaseDurationMultiplier + 1.35);
  const durSec = cutinSec;

  const ubAction = caster.ub?.action || '';
  const hasRange = typeof caster.ub?.range === 'number' || typeof caster.ub?.aoeRange === 'number';
  const rawRangeVal = typeof caster.ub?.range === 'number' ? caster.ub.range : (caster.ub?.aoeRange || 0);
  const isSupportUb =
    isSupport ||
    ubAction === 'ub_hourglass_paradox' ||
    ubAction === 'ub_nozomi_idol_stage' ||
    ubAction === 'ub_sanctuary_dew' ||
    ubAction === 'ub_magic_barrier_all';
  const hasDebuff =
    ubAction === 'ub_hourglass_paradox' ||
    ubAction === 'ub_phantom_severance' ||
    ubAction === 'ub_tamaki_cat_strike' ||
    ubAction === 'ub_cataclysmic_meteor' ||
    ubAction === 'ub_tsumugi_capture_web' ||
    Boolean(caster.ub?.desc && /shred|slow|silence|stun|burn|debuff/i.test(caster.ub.desc));
  const isPhysicalDashUb =
    caster.damageType !== 'magical' &&
    !isSupportUb &&
    hasRange &&
    ubAction !== 'ub_ninon_frontline_aoe' &&
    ubAction !== 'ub_rino_arrow_rain' &&
    ubAction !== 'ub_lyra_piercing_arrow' &&
    caster.templateId !== 'ninon' &&
    caster.templateId !== 'rino_ikeda' &&
    caster.templateId !== 'lyra_windpiercer';
  const customMagicUbStyle =
    caster.damageType === 'magical' && !isSupportUb
      ? ubAction === 'ub_kyouka_cosmo_flash' || caster.templateId === 'kyouka'
        ? 'hydro_beam'
        : ubAction === 'ub_cataclysmic_meteor' && caster.templateId === 'ignis_emberheart'
        ? 'sky_heat'
        : ubAction === 'ub_cataclysmic_meteor'
        ? 'meteor'
        : 'custom_magic'
      : null;

  const dimensionTheme = isSupportUb
    ? 'theme-sanctuary'
    : caster.damageType === 'magical'
    ? 'theme-arcane'
    : kind === 'aoe_offense'
    ? 'theme-tempest'
    : 'theme-crimson';

  // Compute dynamic camera framing midpoint (caster + affected targets)
  const focusUnits = [caster, ...affectedUnits.filter((u) => u && u.alive)];
  const avgX =
    focusUnits.reduce((sum, u) => sum + (Number.isFinite(u.visualX) ? u.visualX : 50), 0) /
    Math.max(1, focusUnits.length);
  const cameraOriginX = Math.max(20, Math.min(80, avgX));

  battle.cutscene = {
    remaining: cutinSec,
    cutinSec,
    dimensionRemaining: dimensionSec,
    dimensionDuration: dimensionSec,
    dimensionTheme,
    ubAction,
    aoeRange: caster.ub?.aoeRange || caster.ub?.range || 400,
    isSupportUb,
    hasDebuff,
    isPhysicalDashUb,
    dashRangePct: Math.max(10, Math.min(36, (rawRangeVal / 1000) * 32)),
    customMagicUbStyle,
    customCutsceneStyle:
      caster.ub?.customCutsceneStyle ||
      (ubAction === 'ub_lyra_piercing_arrow' ? 'lyra_piercing_arrow' : null),
    volleyPulse: 0,
    volleyPulseAge: 0,
    strikeStarted: false,
    ubName: caster.ub.name,
    casterName: caster.name,
    casterUid: caster.uid,
    affectedUids: affectedUnits.filter(Boolean).map((u) => u.uid),
    cameraOriginX,
    cameraScale: Math.max(1.34, (profile.zoom || 1.24) + 0.1),
    impactStyle: profile.style,
  };
  // Pause other combatants while the Union Burst dimension & impact play out
  state.ubPauseRemaining = Math.max(state.ubPauseRemaining, dimensionSec * 0.65);

  const effectSummary = isSupport
    ? 'ALLIED BUFF / HEAL BURST'
    : kind === 'aoe_offense'
    ? 'AREA BURST STRIKE'
    : 'HIGH-IMPACT STRIKE';

  const isPlayer = caster.side === 'player';
  const modelDirClass = isPlayer ? 'from-left' : 'from-right';
  const titleDirClass = isPlayer ? 'from-right' : 'from-left';

  container.classList.remove('hidden');
  container.innerHTML = `
    <div class="ub-letterbox-bar is-top"></div>
    <div class="ub-letterbox-bar is-bottom"></div>
    <div class="ub-manga-dim relative w-full h-full flex items-center justify-center overflow-hidden">
      <div class="ub-speedlines-windup"></div>
      <div class="ub-manga-band ${isSupport ? 'is-support' : ''} relative w-full h-44 sm:h-56 flex items-center justify-center px-6 sm:px-16 overflow-hidden" data-cutscene-dur="${durSec.toFixed(2)}s">
        <div class="relative z-10 max-w-5xl w-full flex ${isPlayer ? 'flex-row' : 'flex-row-reverse'} items-center justify-between gap-4 sm:gap-10">
          <div class="ub-manga-model ${modelDirClass} chibi-closeup-sprite shrink-0 drop-shadow-[0_12px_18px_rgba(0,0,0,0.65)]" data-cutscene-dur="${durSec.toFixed(2)}s">
            ${typeof renderUbCutsceneSprite === 'function' ? renderUbCutsceneSprite(caster) : renderCharacterSpriteSVG(caster, false)}
          </div>
          <div class="ub-manga-title-wrap ${titleDirClass} flex-1 ${isPlayer ? 'text-right' : 'text-left'}" data-cutscene-dur="${durSec.toFixed(2)}s">
            <div class="inline-block px-3 py-0.5 bg-zinc-950 text-amber-300 text-[10px] sm:text-xs font-black uppercase tracking-widest border-2 border-white shadow-md mb-1.5">
              UNION BURST • ${effectSummary}
            </div>
            <div class="ub-manga-title font-display text-3xl sm:text-6xl font-black tracking-tight uppercase leading-none">
              ${caster.ub.name}
            </div>
            <div class="inline-block mt-2 px-3 py-0.5 bg-white/95 text-zinc-950 border-2 border-zinc-950 text-xs sm:text-sm font-extrabold italic shadow">
              "${caster.ub.callout || caster.ub.name}"
            </div>
          </div>
        </div>
      </div>
    </div>
  `;

  container.querySelectorAll('[data-cutscene-dur]').forEach((el) => {
    el.style.setProperty('--cutscene-dur', el.getAttribute('data-cutscene-dur') || '1.45s');
  });

  setTimeout(() => {
    if (!battle.cutscene || battle.cutscene.remaining <= 0.05) {
      const cutinEl = document.getElementById('ub-cutin-container');
      if (cutinEl) {
        cutinEl.innerHTML = '';
        cutinEl.classList.add('hidden');
      }
    }
  }, Math.round(durSec * 1000) + 60);
}

function dealDamage(attacker, defender, rawMultiplier, damageType, options = {}) {
  if (!defender || !defender.alive) return 0;

  if (damageType === 'physical' && defender.buffs.some((b) => b.type === 'physImmune')) {
    spawnPopup(defender, 'IMMUNE', 'text-amber-200 font-extrabold text-sm sm:text-base', -16);
    return 0;
  }

  const atkEff = getEffectiveStats(attacker);
  const defEff = getEffectiveStats(defender);

  // Accuracy vs Dodge check (Physical attacks only; Magic attacks never miss)
  if (damageType === 'physical' && !options.guaranteedHit) {
    const hasBlind = attacker.debuffs.some((d) => d.type === 'blind');
    const hasMissDebuff = attacker.debuffs.some((d) => d.type === 'miss');
    let dodged = false;

    if (hasMissDebuff) {
      dodged = true;
    } else {
      const effAcc = hasBlind ? Math.max(0, atkEff.accuracy - 60) : atkEff.accuracy;
      const evasionGap = defEff.dodge - effAcc;
      if (evasionGap > 0) {
        const dodgeChance = Math.min(0.65, evasionGap / (evasionGap + 100));
        dodged = Math.random() < dodgeChance;
      }
    }

    if (dodged) {
      spawnPopup(defender, 'MISS', 'text-slate-200 font-extrabold text-sm sm:text-base', -16);
      return 0;
    }
  }

  const currentAtk = damageType === 'physical' ? atkEff.patk : atkEff.matk;
  const pen = damageType === 'physical' ? atkEff.ppen : atkEff.mpen;
  const effectiveDef = Math.max(0, (damageType === 'physical' ? defEff.pdef : defEff.mdef) - pen);

  // Base Damage = (Skill Multiplier * Current ATK) + (Skill Coefficient * (Skill Level + 1)) + Conditional Bonus
  const skillCoeff = options.skillCoeff || 0;
  const skillLevel = options.skillLevel || 1;
  const conditionalBonus = options.conditionalBonus || 0;
  const baseDamage = rawMultiplier * currentAtk + skillCoeff * (skillLevel + 1) + conditionalBonus;

  const galePassive = Array.isArray(attacker.passives)
    ? attacker.passives.find((p) => p && p.type === 'on_skill_or_ub_hit')
    : null;
  const markStackPct = galePassive?.stackPct ?? 0.01;
  const markMaxPct = galePassive?.maxPct ?? 0.50;
  const existingMark = Array.isArray(defender.debuffs)
    ? defender.debuffs.find((d) => d && d.type === 'lyraMark' && d.sourceUid === attacker.uid)
    : null;
  const activeMarkBonus = existingMark
    ? Math.min(markMaxPct, (existingMark.stacks || 0) * markStackPct)
    : 0;

  const canApplyMark =
    Boolean(galePassive) &&
    (Boolean(options.isSkillOrUb) || (Boolean(options.isAutoAttack) && Boolean(galePassive.stackOnAuto)));

  if (canApplyMark) {
    const addStacks = Math.max(0, Math.round(options.markStacks ?? 1));
    if (addStacks > 0) {
      if (!Array.isArray(defender.debuffs)) defender.debuffs = [];
      const maxStacks = Math.max(1, Math.round(markMaxPct / Math.max(0.0001, markStackPct)));
      if (existingMark) {
        existingMark.stacks = Math.min(maxStacks, (existingMark.stacks || 0) + addStacks);
        existingMark.val = Math.min(markMaxPct, existingMark.stacks * markStackPct);
        existingMark.remaining = 9999;
        existingMark.nonRemovable = true;
      } else {
        defender.debuffs.push({
          type: 'lyraMark',
          sourceUid: attacker.uid,
          stacks: Math.min(maxStacks, addStacks),
          val: Math.min(markMaxPct, Math.min(maxStacks, addStacks) * markStackPct),
          remaining: 9999,
          nonRemovable: true,
        });
      }
    }
  }
  const curseEntry = Array.isArray(defender.debuffs)
    ? defender.debuffs.find((d) => d && d.type === 'curseBloom')
    : null;
  const curseStacks = curseEntry
    ? Math.max(1, Math.min(10, Math.round(Number(curseEntry.stacks) || 1)))
    : 0;
  const curseDmgTakenBonus = curseStacks * Number(curseEntry?.stackPct ?? 0.03);

  const weaknessEntry = Array.isArray(attacker.debuffs)
    ? attacker.debuffs.find((d) => d && d.type === 'weakness' && (d.remaining ?? 0) > 0)
    : null;
  const weaknessMult = weaknessEntry ? Math.max(0.1, 1 - Number(weaknessEntry.val ?? 0.25)) : 1;

  let physDmgBuffBonus = 0;
  let magDmgBuffBonus = 0;
  let buffCritBonus = 0;
  if (Array.isArray(attacker.buffs)) {
    for (const b of attacker.buffs) {
      if (!b || (b.remaining ?? 1) <= 0) continue;
      if (damageType === 'physical' && b.type === 'physDmgUp') {
        physDmgBuffBonus += Number(b.val || 0);
      }
      if (damageType === 'magical' && b.type === 'magDmgUp') {
        magDmgBuffBonus += Number(b.val || 0);
      }
      if (b.type === 'critRateUp') {
        buffCritBonus += Number(b.val || 0);
      }
    }
  }

  let rampStackBonus = 0;
  let rampCritBonus = 0;
  const rampPassive = Array.isArray(attacker.passives)
    ? attacker.passives.find((p) => p && p.type === 'same_target_ramp_stacks')
    : null;
  if (rampPassive && defender) {
    const maxStacks = Math.max(1, Math.round(rampPassive.maxStacks ?? 5));
    const dur = Number(rampPassive.stackDurationSec ?? 12);
    const sustainRed = Number(rampPassive.sustainReductionAtMax ?? 0.30);
    const tpMult = Number(rampPassive.hitTpMult ?? 2.0);
    if (!Array.isArray(defender.debuffs)) defender.debuffs = [];
    let debuffEntry = defender.debuffs.find(
      (d) => d && d.type === 'mentalFocusMark' && d.sourceUid === attacker.uid
    );
    if (!options.skipRampStack) {
      for (const u of battle.units || []) {
        if (!u || u.uid === attacker.uid || !Array.isArray(u.debuffs)) continue;
        u.debuffs = u.debuffs.filter((d) => !(d && d.type === 'mentalFocusMark' && d.sourceUid === attacker.uid));
      }
      if (!debuffEntry) {
        debuffEntry = {
          type: 'mentalFocusMark',
          name: rampPassive.name || 'Mental Focus',
          sourceUid: attacker.uid,
          stacks: 0,
          stackTimers: [],
          remaining: dur,
          nonRemovable: true,
        };
        defender.debuffs.push(debuffEntry);
      }
      if (!Array.isArray(debuffEntry.stackTimers)) debuffEntry.stackTimers = [];
      debuffEntry.stackTimers.push(dur);
      if (debuffEntry.stackTimers.length > maxStacks) {
        debuffEntry.stackTimers.sort((a, b) => b - a);
        debuffEntry.stackTimers.length = maxStacks;
      }
      debuffEntry.stacks = debuffEntry.stackTimers.length;
      debuffEntry.remaining = Math.max(dur, ...debuffEntry.stackTimers);
      const isMax = debuffEntry.stacks >= maxStacks;
      debuffEntry.healShieldReduction = isMax ? sustainRed : 0;
      debuffEntry.hitTpMult = isMax ? tpMult : 1;
      attacker._rampTargetUid = defender.uid;
      attacker._rampStacks = debuffEntry.stackTimers.map((rem) => ({ remaining: rem }));
      spawnPopup(
        defender,
        `FOCUS ${debuffEntry.stacks}/${maxStacks}${isMax ? ' (MAX)' : ''}`,
        'text-rose-300 font-extrabold text-[11px]',
        -22
      );
    }
    const activeStacks = debuffEntry
      ? Math.min(maxStacks, Array.isArray(debuffEntry.stackTimers) ? debuffEntry.stackTimers.length : debuffEntry.stacks || 0)
      : 0;
    if (damageType === 'physical' && activeStacks > 0) {
      rampStackBonus = activeStacks * Number(rampPassive.physDmgPerStack ?? 0.12);
      rampCritBonus = activeStacks * Number(rampPassive.critPerStack ?? 0.06);
    }
  }

  const critChance = Math.min(0.95, atkEff.critRate + (options.bonusCrit || 0) + rampCritBonus + buffCritBonus);
  const isCrit = Boolean(options.guaranteedCrit) || Math.random() < critChance;
  const critMultiplier = isCrit ? (options.critMultOverride ?? attacker.critMult) : 1;
  const damageDealtMultiplier =
    (1 + (options.damageDealtBonus || 0) + activeMarkBonus + physDmgBuffBonus + magDmgBuffBonus + rampStackBonus) *
    weaknessMult *
    getAntiStallDamageDealtMultiplier();
  const damageTakenMultiplier = getAntiStallDamageTakenMultiplier() * (1 + curseDmgTakenBonus);  // Master Formula: floor((Base Damage * Crit Multiplier * Damage Dealt Multiplier) / (1 + max(0, Effective Defense) / 100) * Damage Taken Multiplier) - Damage Barriers
  const mitigatedDmg = Math.max(
    1,
    Math.floor(
      ((baseDamage * critMultiplier * damageDealtMultiplier) / (1 + effectiveDef / 100)) * damageTakenMultiplier
    )
  );

  const absorbed = options.ignoreShields ? 0 : absorbShieldDamage(defender, damageType, mitigatedDmg);
  const blockedDmg = Math.max(0, Math.min(mitigatedDmg, Math.round(Number(absorbed) || 0)));
  const finalDmg = Math.max(0, mitigatedDmg - absorbed);
  if (absorbed > 0 && damageType === 'magical' && defender.alive) {    const convertRatio = defender.ub?.magicAbsorbToHpRecRatio ?? 0.50;
    const convertDur = defender.ub?.magicAbsorbConvertDur ?? 15;
    if (convertRatio > 0) {
      const recBonus = Math.round(absorbed * convertRatio);
      if (recBonus > 0) {
        defender.buffs.push({ type: 'hpRecoveryUp', val: recBonus, remaining: convertDur });
        spawnPopup(defender, `+${recBonus} HP REC`, 'text-emerald-300 font-bold text-xs', -24);
      }
    }
  }  const dmg = finalDmg;

  defender.hp = Math.max(0, defender.hp - finalDmg);
  attacker.statsTracked.damageDealt += finalDmg;
  if (damageType === 'magical') {
    attacker.statsTracked.magicalDamageDealt = (attacker.statsTracked.magicalDamageDealt || 0) + finalDmg;
    defender.statsTracked.magicalDamageTaken = (defender.statsTracked.magicalDamageTaken || 0) + mitigatedDmg;
  } else {
    attacker.statsTracked.physicalDamageDealt = (attacker.statsTracked.physicalDamageDealt || 0) + finalDmg;
    defender.statsTracked.physicalDamageTaken = (defender.statsTracked.physicalDamageTaken || 0) + mitigatedDmg;
  }
  defender.statsTracked.damageTaken += mitigatedDmg;  const isUbHit = Boolean(options.isUb ?? (attacker?.queuedAction?.kind === 'ub'));
  const isAutoHit = Boolean(options.isBasicAttack ?? (attacker?.lastExecutedStepKey === 'auto'));
  if (!options.skipFollowUp && finalDmg > 0 && typeof triggerFanggyiFollowUpAutoOnTargets === 'function') {
    triggerFanggyiFollowUpAutoOnTargets(attacker, [defender], isUbHit, isAutoHit);
  }  if (finalDmg > 0 && attacker.alive) {    const hpReduceRate = attacker.hp_reduce_rate ?? attacker.hpReduceRate ?? 0;
    const modeLifestealMod = getModeLifestealModifier();
    if (hpReduceRate > 0 && modeLifestealMod > 0) {
      const targetLevel = defender.level ?? defender.unitLevel ?? 1;
      const baseLifestealRatio = hpReduceRate / (hpReduceRate + targetLevel + 100);
      const lifestealHeal =
        finalDmg * baseLifestealRatio * getHpRecoveryMultiplier(attacker) * modeLifestealMod;
      if (lifestealHeal > 0) {
        const beforeHp = attacker.hp;
        attacker.hp = Math.min(attacker.maxHp, attacker.hp + lifestealHeal);
        const actualDrain = attacker.hp - beforeHp;
        if (actualDrain > 0) {
          attacker.statsTracked.healingDone += actualDrain;
        }
      }
    }
  }

  if (options.knockbackPos || options.knockbackPx) {
    const worldShift = options.knockbackPos ?? Math.round((options.knockbackPx || 0) * 2.5);
    displaceUnit(attacker, defender, worldShift, {
      knockbackPx: options.knockbackPx,
      ccDuration: options.knockbackDuration ?? 0.35,
      sourceName: attacker.name,
      silentPopup: Boolean(options.silentDisplacementPopup),
    });
  } else {
    setUnitAnim(defender, 'hit', 0.26);
  }

  if (options.ccType) {
    applyCcDebuff(defender, options.ccType, options.ccDuration ?? 1.2, attacker.name);
  }
  const popupPrefix = options.popupPrefix ? `${options.popupPrefix} ` : '';
  const hitDisplayLabel = blockedDmg > 0 && finalDmg === 0 ? `BLOCKED ${blockedDmg}` : `${popupPrefix}${dmg}`;
  if (blockedDmg > 0 && finalDmg > 0) {
    spawnPopup(defender, `BLOCKED ${blockedDmg}`, 'text-slate-200 font-extrabold text-xs tracking-wide', -34);
  }
  if (options.followUpLabel) {
    spawnPopup(defender, options.followUpLabel, 'text-amber-300 font-extrabold text-xs tracking-wide', -22);
    spawnPopup(
      defender,
      blockedDmg > 0 && finalDmg === 0 ? `BLOCKED ${blockedDmg}` : `FOLLOW-UP ${dmg}`,
      'text-amber-200 font-extrabold text-xl sm:text-2xl',
      -6
    );
  } else if (isCrit) {
    spawnPopup(defender, 'CRITICAL', 'pcrd-num-crit-label text-sm sm:text-base', -22);
    spawnPopup(defender, hitDisplayLabel, 'pcrd-num-crit-val font-mono-num text-3xl sm:text-4xl', -4);
  } else if (blockedDmg > 0 && finalDmg === 0) {
    spawnPopup(defender, hitDisplayLabel, 'text-slate-200 font-extrabold text-lg sm:text-xl drop-shadow', -10);
  } else if (damageType === 'magical') {
    spawnPopup(defender, `${popupPrefix}${dmg}`, 'pcrd-num-magic font-mono-num text-2xl sm:text-3xl', -10);
  } else {
    spawnPopup(defender, `${popupPrefix}${dmg}`, 'pcrd-num-phys font-mono-num text-2xl sm:text-3xl', -10);
  }
  if (finalDmg > 0 && defender.hp > 0) {    const effMaxHp = Math.max(1, defender.effectiveMaxHp || defender.maxHp);
    const rankLevelMult = Math.max(0.7, defender.rankLevelMultiplier ?? 1.0);
    const rawDamageTp = BASE_DAMAGE_TP_FACTOR * (finalDmg / effMaxHp);
    let focusTpMult = 1;
    if (Array.isArray(defender.debuffs)) {
      for (const d of defender.debuffs) {
        if (d && d.type === 'mentalFocusMark' && (d.hitTpMult ?? 1) > 1) {
          focusTpMult = Math.max(focusTpMult, Number(d.hitTpMult));
        }
      }
    }
    gainTp(defender, rawDamageTp, false, rankLevelMult * focusTpMult);
  }

  if (defender.hp <= 0 && defender.alive) {
    defender.alive = false;
    defender.actionPhase = 'IDLE';
    defender.queuedAction = null;
    defender.speechBubble = null;
    defender.phaseTimer = 0;
    defender.actionGauge = 0;
    spawnPopup(defender, 'KO!', 'text-red-500 font-extrabold text-sm', -18);
    addLog('ko', `💀 ${defender.name} (${defender.side.toUpperCase()}) was defeated!`);
    gainTp(attacker, BASE_KILL_TP, false);
    triggerMonicaDeathAutoSkill1(defender);
  }
  return dmg;
}

function getReceivedSustainMultiplier(target) {
  if (!target || !Array.isArray(target.debuffs)) return 1;
  let mult = 1;
  for (const d of target.debuffs) {
    if (d && d.type === 'mentalFocusMark' && (d.healShieldReduction ?? 0) > 0) {
      mult *= Math.max(0, 1 - Number(d.healShieldReduction));
    }
  }
  return mult;
}

function healUnit(healer, target, rawHealAmount, label = 'Heal') {
  if (!target || !target.alive) return 0;
  const casterHealMult = getHpRecoveryMultiplier(healer);
  const sustainMult = getAntiStallSustainMultiplier();
  const focusRecvMult = getReceivedSustainMultiplier(target);
  const amount = rawHealAmount * casterHealMult * sustainMult * focusRecvMult;  const before = target.hp;
  target.hp = Math.min(target.maxHp, target.hp + amount);
  const actualHeal = target.hp - before;
  const roundedHeal = Math.round(actualHeal);
  healer.statsTracked.healingDone += actualHeal;
  if (roundedHeal > 0) {
    spawnPopup(target, `+${roundedHeal}`, 'pcrd-num-heal font-mono-num text-2xl sm:text-3xl', -18);
  }
  if (label) {
    addLog('heal', `💚 ${healer.name} healed ${target.name} for ${roundedHeal} HP (${label}).`);
  }
  return actualHeal;
}
function syncShieldBuffOnUnit(unit, shieldEntry) {
  if (!unit || !shieldEntry) return;
  if (!Array.isArray(unit.buffs)) unit.buffs = [];
  const existingBuff = unit.buffs.find((b) => b.type === 'shield' && b.shieldKey === shieldEntry.key);
  if (shieldEntry.amount <= 0 || shieldEntry.remaining <= 0) {
    if (existingBuff) {
      unit.buffs = unit.buffs.filter((b) => b !== existingBuff);
    }
    return;
  }
  if (existingBuff) {
    existingBuff.val = shieldEntry.amount;
    existingBuff.remaining = shieldEntry.remaining;
    existingBuff.shieldType = shieldEntry.type;
  } else {
    unit.buffs.push({
      type: 'shield',
      shieldKey: shieldEntry.key,
      shieldType: shieldEntry.type,
      val: shieldEntry.amount,
      remaining: shieldEntry.remaining,
    });
  }
}

function dispelShieldBuffEntry(unit, buffEntry) {
  if (!unit || !buffEntry || buffEntry.type !== 'shield') return;
  if (Array.isArray(unit.shieldEntries)) {
    unit.shieldEntries = unit.shieldEntries.filter((s) => s.key !== buffEntry.shieldKey);
  }
  if (Array.isArray(unit.buffs)) {
    unit.buffs = unit.buffs.filter((b) => b !== buffEntry);
  }
  syncUnitShieldTotals(unit);
}

function syncUnitShieldTotals(unit) {
  if (!unit) return;
  const entries = Array.isArray(unit.shieldEntries) ? unit.shieldEntries : [];
  let universal = 0;
  let magic = 0;
  let physical = 0;
  for (const s of entries) {
    if (s.amount <= 0 || s.remaining <= 0) continue;
    if (s.type === 'magic') magic += s.amount;
    else if (s.type === 'physical') physical += s.amount;
    else universal += s.amount;
    syncShieldBuffOnUnit(unit, s);
  }
  if (Array.isArray(unit.buffs)) {
    const activeKeys = new Set(entries.filter((s) => s.amount > 0 && s.remaining > 0).map((s) => s.key));
    unit.buffs = unit.buffs.filter((b) => b.type !== 'shield' || activeKeys.has(b.shieldKey));
  }
  unit.shield = Math.round(universal);
  unit.magicShield = Math.round(magic);
  unit.physicalShield = Math.round(physical);
}

function absorbShieldDamage(defender, damageType, incomingDmg) {
  if (!defender || incomingDmg <= 0) return 0;
  const entries = defender.shieldEntries || [];
  if (!entries.length) return 0;

  let remainingDmg = incomingDmg;
  const typedKey = damageType === 'magical' ? 'magic' : damageType === 'physical' ? 'physical' : null;

  // Drain matching typed shields first (soonest-expiring first), then universal shields
  const drainByType = (shieldType) => {
    const matching = entries
      .filter((s) => s.type === shieldType && s.amount > 0 && s.remaining > 0)
      .sort((a, b) => a.remaining - b.remaining);
    for (const entry of matching) {
      if (remainingDmg <= 0) break;
      const used = Math.min(entry.amount, remainingDmg);
      entry.amount -= used;
      remainingDmg -= used;
    }
  };

  if (typedKey) drainByType(typedKey);
  if (remainingDmg > 0) drainByType('universal');

  defender.shieldEntries = entries.filter((s) => s.amount > 0 && s.remaining > 0);
  syncUnitShieldTotals(defender);
  return incomingDmg - remainingDmg;
}

function applyTypedShield(caster, target, type, amount, sourceKey = 'default', durationSec = 14) {
  if (!target || !target.alive) return 0;
  if (hasBuffBlock(target)) {
    spawnPopup(target, 'BUFF BLOCKED', 'text-fuchsia-300 font-bold text-[11px]', -24);
    return 0;
  }
  const eff = getEffectiveStats(caster);
  const sustainMult = getAntiStallSustainMultiplier();
  const focusRecvMult = getReceivedSustainMultiplier(target);
  const minVal = type === 'universal' ? 20 : 25;
  const finalShield = Math.max(minVal, Math.round(amount * eff.shieldMult * sustainMult * focusRecvMult));
  const fullKey = `${caster.uid}_${sourceKey}`;

  if (!Array.isArray(target.shieldEntries)) target.shieldEntries = [];
  const existing = target.shieldEntries.find((s) => s.key === fullKey && s.type === type);
  if (existing) {
    // Same skill: replenish shield value and refresh duration instead of stacking
    existing.amount = finalShield;
    existing.remaining = durationSec;
  } else {
    // Different skill/source: stacks alongside other active shields
    target.shieldEntries.push({
      key: fullKey,
      type,
      amount: finalShield,
      remaining: durationSec,
    });
  }

  syncUnitShieldTotals(target);
  caster.statsTracked.shieldGranted += finalShield;
  return finalShield;
}
function grantShield(caster, target, amount, sourceKey = 'skill_shield', durationSec = 14) {
  const finalShield = applyTypedShield(caster, target, 'universal', amount, sourceKey, durationSec);
  if (finalShield > 0) {
    spawnPopup(target, `+${finalShield}`, 'pcrd-num-shield font-mono-num text-xl sm:text-2xl', -26);
  }
}

function grantMagicShield(caster, target, amount, sourceKey = 'skill_mshield', durationSec = 14) {
  const finalShield = applyTypedShield(caster, target, 'magic', amount, sourceKey, durationSec);
  if (finalShield > 0) {
    spawnPopup(target, `+${finalShield} M.WARD`, 'pcrd-num-shield font-mono-num text-lg sm:text-xl', -28);
  }
}

function grantPhysicalShield(caster, target, amount, sourceKey = 'skill_pshield', durationSec = 14) {
  const finalShield = applyTypedShield(caster, target, 'physical', amount, sourceKey, durationSec);
  if (finalShield > 0) {
    spawnPopup(target, `+${finalShield} P.WARD`, 'pcrd-num-shield font-mono-num text-lg sm:text-xl', -28);
  }
}

function isUbSequenceLocked() {
  if (state.ubPauseRemaining > 0) return true;
  if (battle.cutscene && ((battle.cutscene.remaining || 0) > 0 || (battle.cutscene.dimensionRemaining || 0) > 0)) {
    return true;
  }
  if (Array.isArray(battle.pendingHits) && battle.pendingHits.some((w) => w && w.isUb)) {
    return true;
  }
  if (Array.isArray(battle.units) && battle.units.some((u) => u.alive && u.queuedAction?.kind === 'ub')) {
    return true;
  }
  return false;
}

function triggerUnionBurst(unit) {
  if (!battle.running || battle.ended || !unit || !unit.alive || unit.isSummon || !unit.ub) return;
  if (isGsEquipped(unit) || unit.fortressActive) return;
  if (unit.tp < MAX_TP) return;  if (unit.actionPhase === 'WINDUP' && unit.queuedAction?.kind === 'ub') return;  if (isUbSequenceLocked()) return;

  if (isUnitIncapacitated(unit) || isUnitSilenced(unit) || isUnitCharmed(unit)) {
    spawnPopup(
      unit,
      isUnitCharmed(unit) ? 'CHARMED!' : isUnitSilenced(unit) ? 'SILENCED!' : 'CC LOCKED!',
      'text-rose-300 font-bold text-xs'
    );
    return;
  }

  const consumesTp = unit.ub?.consumeTp !== false;
  if (consumesTp) {
    const tpReduceRate = Math.max(0, Math.min(100, unit.tp_reduce_rate ?? unit.tpReduceRate ?? 0));
    const tpRetained = MAX_TP * (tpReduceRate / 100);
    unit.tp = tpRetained;
  }  const ubWindup = Math.max(PACE_CONFIG.minWindupSec, (unit.ub.windupSec ?? 0.48) * PACE_CONFIG.phaseDurationMultiplier);
  const ubFollow = Math.max(PACE_CONFIG.minFollowThroughSec, (unit.ub.followThroughSec ?? 0.48) * PACE_CONFIG.phaseDurationMultiplier);

  const previewTargets =
    unit.ub.cutsceneKind === 'ally_support'
      ? selectAllies(unit, 'all_allies')
      : unit.ub.cutsceneKind === 'aoe_offense'
      ? typeof unit.ub.aoeRange === 'number'
        ? selectTargets(unit, 'frontline_aoe_50', 99, unit.ub.aoeRange)
        : typeof unit.ub.range === 'number'
        ? selectTargets(unit, 'frontline_range', 99, unit.ub.range)
        : selectTargets(unit, 'all_enemies')
      : unit.ub.targetRule === 'highest_matk'
      ? selectTargets(unit, 'highest_matk', 1)
      : selectTargets(unit, 'nearest', 1);

  unit.queuedAction = {
    kind: 'ub',
    stepKey: 'ub',
    skillDef: unit.ub,
    label: unit.ub.name,
    callout: unit.ub.callout || `${unit.ub.name}!`,
    windupSec: ubWindup,
    followThroughSec: ubFollow,
  };
  unit.actionPhase = 'WINDUP';
  unit.phaseTimer = 0;
  unit.phaseDuration = ubWindup;
  unit.activeAnimKey = 'ub';
  unit.animProgress = 0;
  const ubBubbleDur = ubWindup + ubFollow + 0.65;
  unit.speechBubble = {
  text: unit.ub.callout || `★ ${unit.ub.name}!`,
  isUb: true,
  ttl: ubBubbleDur,
  };
  setUnitAnim(unit, 'windup', ubWindup);
  if (typeof playUnitSkillVo === 'function') {
    playUnitSkillVo(unit, 'ub', unit.ub, true);
  }

  // Emphasize Union Burst by briefly pausing other combatant actions while cutscene/UB plays
  state.ubPauseRemaining = Math.max(state.ubPauseRemaining, 0.85);
  battle.hitstopTimer = 0.08;
  showUbCutscene(unit, previewTargets);
  addLog('ub', `★ ${unit.name} winds up Union Burst: ${unit.ub.name} (${ubWindup.toFixed(2)}s windup; others held for emphasis)!`);
  renderAllUI();
  }

function forceTriggerUnitUb(unit) {
  if (!battle.running || battle.ended || !unit || !unit.alive || !unit.ub) return false;
  state.ubPauseRemaining = 0;
  battle.cutscene = null;
  if (Array.isArray(battle.pendingHits)) {
    battle.pendingHits = battle.pendingHits.filter((w) => !w.isUb);
  }
  unit.actionPhase = 'IDLE';
  unit.queuedAction = null;
  unit.tp = MAX_TP;
  triggerUnionBurst(unit);
  return true;
}

  function stepPredeterminedLoop(unit) {
  if (!unit.alive || !battle.running) return;

  let stepKey = null;
  if (unit.fortressActive) {
    const activeFortressLoop = Array.isArray(unit.fortressLoop) && unit.fortressLoop.length > 0
      ? unit.fortressLoop
      : Array.isArray(unit.ub?.fortressLoop) && unit.ub.fortressLoop.length > 0
      ? unit.ub.fortressLoop
      : ['skill2', 'auto', 'skill1'];
    stepKey = activeFortressLoop[unit.fortressLoopIndex % activeFortressLoop.length];
    unit.fortressLoopIndex = ((unit.fortressLoopIndex || 0) + 1) % activeFortressLoop.length;
  } else if (isGsEquipped(unit)) {
    const activeGsLoop = Array.isArray(unit.gsLoop) && unit.gsLoop.length > 0
      ? unit.gsLoop
      : Array.isArray(unit.ub?.gsLoop) && unit.ub.gsLoop.length > 0
      ? unit.ub.gsLoop
      : ['skill1', 'skill2'];
    stepKey = activeGsLoop[unit.gsLoopIndex % activeGsLoop.length];
    unit.gsLoopIndex = ((unit.gsLoopIndex || 0) + 1) % activeGsLoop.length;
  } else if (unit.inOpening) {
  stepKey = unit.openingLoop[unit.loopIndex];
  unit.loopIndex++;
  if (unit.loopIndex >= unit.openingLoop.length) {
  unit.inOpening = false;
  unit.loopIndex = 0;
  }
  } else {
  stepKey = unit.mainLoop[unit.loopIndex];
  unit.loopIndex = (unit.loopIndex + 1) % unit.mainLoop.length;
  }

  let resolvedKey = stepKey;
  if (stepKey !== 'auto' && isUnitSilenced(unit)) {
  spawnPopup(unit, 'SILENCED', 'text-fuchsia-300 font-bold text-[11px]', -16);
  addLog('cc', `${unit.name} is Silenced and cannot cast ${stepKey.toUpperCase()} — falling back to Auto.`);
  resolvedKey = 'auto';
  }

  const skillDef = getActiveSkillDefForStep(unit, resolvedKey);  const baseWindup = skillDef.windupSec ?? (resolvedKey === 'auto' ? 0.24 : 0.38);
  const baseFollow = skillDef.followThroughSec ?? (resolvedKey === 'auto' ? 0.24 : 0.42);
  const windupSec = Math.max(PACE_CONFIG.minWindupSec, baseWindup * PACE_CONFIG.phaseDurationMultiplier);
  const followThroughSec = Math.max(PACE_CONFIG.minFollowThroughSec, baseFollow * PACE_CONFIG.phaseDurationMultiplier);

  unit.queuedAction = {
    kind: 'skill',
    stepKey: resolvedKey,
    skillDef,
    label: skillDef.name,
    callout: skillDef.callout || skillDef.name,
    windupSec,
    followThroughSec,
  };
  unit.actionPhase = 'WINDUP';
  unit.phaseTimer = 0;
  unit.phaseDuration = windupSec;
  unit.activeAnimKey = resolvedKey;
  unit.animProgress = 0;
  recordReplayActionSnapshot(`${unit.name}: ${skillDef.name}`);
  const isSkill = resolvedKey !== 'auto';
  const showBubble = isSkill || Math.random() < 0.025;  if (showBubble) {    const bubbleLinger = isSkill ? windupSec + followThroughSec + 0.85 : windupSec + 0.55;
    unit.speechBubble = {
      text: skillDef.callout || skillDef.name,
      isUb: false,
      ttl: bubbleLinger,
    };
  } else {
    unit.speechBubble = null;
  }
  setUnitAnim(unit, 'windup', windupSec);
  if (isSkill && typeof playUnitSkillVo === 'function') {
    playUnitSkillVo(unit, resolvedKey, skillDef, false);
  }
  }

  function jumpToNextWindupAction() {
  if (!battle.running || battle.ended) return;
  let guard = 0;
  while (guard < 400 && battle.running && !battle.ended) {
  guard++;
  const hasWindup = battle.units.some((u) => u.alive && u.actionPhase === 'WINDUP');
  if (hasWindup && guard > 1) break;
  updateBattle(0.05);
  if (battle.units.some((u) => u.alive && u.actionPhase === 'WINDUP')) break;
  }
  renderAllUI();
  }

  function stepPrevActionSnapshot() {
  if (battle.ended) return;
  // Step backward smoothly by resetting active windups to early windup or rewinding idle gauges slightly
  let rewoundAny = false;
  for (const u of battle.units) {
  if (!u.alive) continue;
  if (u.actionPhase === 'WINDUP') {
  u.phaseTimer = 0;
  rewoundAny = true;
  } else if (u.actionPhase === 'FOLLOWTHROUGH') {
  u.actionPhase = 'WINDUP';
  u.phaseTimer = 0;
  u.phaseDuration = Math.max(0.3, u.phaseDuration || 0.45);
  rewoundAny = true;
  } else if (u.actionPhase === 'IDLE') {
  u.actionGauge = Math.max(0, u.actionGauge - 28);
  rewoundAny = true;
  }
  }
  if (rewoundAny) {
  addLog('system', '◀ Rewound action progression toward prior windup state.');
  }
  renderAllUI();
  }

  function cloneReplayUnitState(u) {
    return {
      uid: u.uid,
      templateId: u.templateId,
      name: u.name,
      side: u.side,
      alive: u.alive,
      hp: u.hp,
      maxHp: u.maxHp,
      tp: u.tp,
      posX: u.posX,
      visualX: u.visualX,
      facingDir: u.facingDir,
      inOpening: u.inOpening,
      loopIndex: u.loopIndex,
      gsEquipped: u.gsEquipped,
      gsLoopIndex: u.gsLoopIndex,
      actionGauge: u.actionGauge,
      atkStacks: u.atkStacks,
      actionPhase: u.actionPhase,
      phaseTimer: u.phaseTimer,
      phaseDuration: u.phaseDuration,
      activeAnimKey: u.activeAnimKey,
      animProgress: u.animProgress,
      animState: u.animState,
      animTimer: u.animTimer,
      queuedAction: u.queuedAction
        ? {
            kind: u.queuedAction.kind,
            stepKey: u.queuedAction.stepKey,
            skillDef: u.queuedAction.skillDef,
            label: u.queuedAction.label,
            callout: u.queuedAction.callout,
            windupSec: u.queuedAction.windupSec,
            followThroughSec: u.queuedAction.followThroughSec,
          }
        : null,
      speechBubble: u.speechBubble ? { ...u.speechBubble } : null,
      buffs: Array.isArray(u.buffs) ? u.buffs.map((b) => ({ ...b })) : [],
      debuffs: Array.isArray(u.debuffs) ? u.debuffs.map((d) => ({ ...d })) : [],
      statsTracked: u.statsTracked ? { ...u.statsTracked } : {},
    };
  }

  function recordReplayActionSnapshot(label = 'Action') {
    if (!battle || !Array.isArray(battle.units)) return;
    if (!Array.isArray(battle.replaySnapshots)) battle.replaySnapshots = [];
    battle.replaySnapshots.push({
      index: battle.replaySnapshots.length,
      label,
      elapsedSec: Number((battle.elapsedSec || 0).toFixed(2)),
      timeRemaining: Number((battle.timeRemaining || 0).toFixed(2)),
      units: battle.units.map(cloneReplayUnitState),
      logs: Array.isArray(battle.logs) ? battle.logs.map((l) => ({ ...l })) : [],
    });
  }

  function syncReplayTimelineUi() {
    const bar = document.getElementById('replay-timeline-bar');
    const slider = document.getElementById('replay-timeline-slider');
    const labelEl = document.getElementById('replay-timeline-label');
    if (!bar || !slider) return;
    const snaps = Array.isArray(battle.replaySnapshots) ? battle.replaySnapshots : [];
    if (!battle.replayMode || snaps.length === 0) {
      bar.classList.add('hidden');
      return;
    }
    bar.classList.remove('hidden');
    const maxIdx = Math.max(0, snaps.length - 1);
    slider.max = String(maxIdx);
    const activeEl = document.activeElement;
    const isScrubbing = activeEl === slider || slider.matches(':active');
    const curIdx = Math.max(0, Math.min(maxIdx, Number(slider.value) || 0));
    if (!isScrubbing) {
      slider.value = String(curIdx);
    }
    const snap = snaps[curIdx];
    if (labelEl) {
      labelEl.textContent = `Action ${curIdx + 1}/${snaps.length} (${snap.elapsedSec.toFixed(1)}s) — ${snap.label}`;
    }
  }  function scrubReplayToIndex(index) {
    const snaps = Array.isArray(battle.replaySnapshots) ? battle.replaySnapshots : [];
    if (!snaps.length) return;
    const idx = Math.max(0, Math.min(snaps.length - 1, Number(index) || 0));
    const snap = snaps[idx];
    battle.replayMode = true;
    battle.ended = false;
    battle.running = false;
    state.paused = true;
    battle.elapsedSec = snap.elapsedSec;
    battle.timeRemaining = snap.timeRemaining;
    battle.logs = snap.logs.map((l) => ({ ...l }));
    battle.pendingHits = [];
    battle.popups = [];
    battle.fxList = [];
    battle.cutscene = null;
    battle.entranceTimer = 0;

    for (const saved of snap.units) {
      const liveUnit = battle.units.find((u) => u.uid === saved.uid);
      if (!liveUnit) continue;
      Object.assign(liveUnit, {
        alive: saved.alive,
        hp: saved.hp,
        maxHp: saved.maxHp,
        tp: saved.tp,
        posX: saved.posX,
        visualX: saved.visualX,
        facingDir: saved.facingDir,
        inOpening: saved.inOpening,
        loopIndex: saved.loopIndex,
        gsEquipped: saved.gsEquipped,
        gsLoopIndex: saved.gsLoopIndex,
        actionGauge: saved.actionGauge,
        atkStacks: saved.atkStacks,
        actionPhase: saved.actionPhase,
        phaseTimer: saved.phaseTimer,
        phaseDuration: saved.phaseDuration,
        activeAnimKey: saved.activeAnimKey,
        animProgress: saved.animProgress,
        animState: saved.animState,
        animTimer: saved.animTimer,
        queuedAction: saved.queuedAction ? { ...saved.queuedAction } : null,
        speechBubble: saved.speechBubble ? { ...saved.speechBubble } : null,
        buffs: saved.buffs.map((b) => ({ ...b })),
        debuffs: saved.debuffs.map((d) => ({ ...d })),
        statsTracked: { ...saved.statsTracked },
      });
    }

    const pauseBtn = document.getElementById('pause-toggle-btn');
    if (pauseBtn) pauseBtn.textContent = 'Resume';
    setBattleStatus('REPLAY SCRUB', 'bg-sky-500/20 text-sky-300 border-sky-400/40');
    const slider = document.getElementById('replay-timeline-slider');
    if (slider) slider.value = String(idx);
    syncReplayTimelineUi();
    renderAllUI({ immediate: true });
  }

  function startExactFightReplay() {
    const snaps = Array.isArray(battle.replaySnapshots) ? battle.replaySnapshots : [];
    if (!snaps.length) {
      initBattle({ autoStart: true });
      return;
    }
    document.getElementById('battle-result-overlay')?.classList.add('hidden');
    scrubReplayToIndex(0);
    battle.running = true;
    state.paused = false;
    const pauseBtn = document.getElementById('pause-toggle-btn');
    if (pauseBtn) pauseBtn.textContent = 'Pause';
    setBattleStatus('REPLAY LIVE', 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30');
    syncReplayTimelineUi();
    if (typeof syncBgmForPage === 'function') {
      syncBgmForPage(state.page, { newBattle: false });
    }
  }
function updateUnitFacing(unit, target) {
  if (!unit || !target || typeof target.posX !== 'number' || typeof unit.posX !== 'number') return;
  const diff = target.posX - unit.posX;
  if (diff !== 0) {
    unit.facingDir = Math.sign(diff);
  }
}

function moveUnitToTarget(unit, target, options = {}) {
  if (!unit || !target || typeof target.posX !== 'number') return;
  const dir = unit.side === 'player' ? 1 : -1;
  const offset = typeof options.offset === 'number' ? options.offset : 72;
  const destX = options.behind ? target.posX + dir * offset : target.posX - dir * offset;
  if (options.fxColor) {
    spawnFx('aoe', unit, unit, options.fxColor);
  }
  unit.posX = Math.max(-920, Math.min(920, destX));
  updateUnitFacing(unit, target);
  if (options.popup) {
    spawnPopup(unit, options.popup, options.popupClass || 'text-cyan-300 font-extrabold text-xs', -26);
  }
}

function getActiveFanggyiFortressOwnersForAlly(allyUnit) {
  if (!allyUnit || !allyUnit.alive || !Array.isArray(battle?.units)) return [];
  if (allyUnit.enteringBattle || allyUnit.hiddenUntilLateEntry || allyUnit.exitedForUbRejoin) return [];
  const allyX = Number(allyUnit.posX ?? 0);
  const results = [];

  for (const u of battle.units) {
    if (!u || !u.alive || u.side !== allyUnit.side || u.uid === allyUnit.uid) continue;
    if (!u.fortressActive) continue;
    const field = Array.isArray(battle.fields)
      ? battle.fields.find((f) => f && f.kind === 'fanggyi_fortress_zone' && f.sourceUid === u.uid)
      : null;
    const centerX = Number(u.posX ?? field?.x ?? 0);
    const zoneRange = Number(field?.range ?? u.ub?.fortressRange ?? 400);
    if (Math.abs(allyX - centerX) <= zoneRange) {
      results.push({ owner: u, field });
    }
  }
  return results;
}function isAllyInsideFanggyiFortress(allyUnit) {
  return getActiveFanggyiFortressOwnersForAlly(allyUnit).length > 0;
}

function runFanggyiFollowUpHit(fanggyiUid, targetUid, fieldId, delayOffsetSec = 0) {
  if (!battle || !Array.isArray(battle.units)) return;
  const fanggyi = battle.units.find((u) => u && u.uid === fanggyiUid && u.alive && u.fortressActive);
  const target = battle.units.find((u) => u && u.uid === targetUid && u.alive);
  if (!fanggyi || !target || target.side === fanggyi.side || isUnitCharmed(fanggyi)) return;  const field = Array.isArray(battle.fields)
    ? battle.fields.find((f) => f && f.id === fieldId && f.kind === 'fanggyi_fortress_zone')
    : null;

  const aaDef = fanggyi.autoSkills?.auto || {};
  const baseAaMult = aaDef.mult ?? 1.0;
  const scalePerHit = Number(fanggyi.ub?.followUpScalePerHit ?? 0.08);
  const maxScaleBonus = Number(fanggyi.ub?.followUpScaleMaxBonus ?? 0.64);
  const curFollowUpIdx = Math.max(0, Number(fanggyi.fortressFollowUpCount) || 0);
  const bonusMult = Math.min(maxScaleBonus, curFollowUpIdx * scalePerHit);
  const aaMult = baseAaMult * (1 + bonusMult);
  fanggyi.fortressFollowUpCount = curFollowUpIdx + 1;

  const aaType = fanggyi.damageType === 'magical' ? 'magical' : 'physical';
  const aaTp = aaDef.baseHitTp ?? BASE_ACTION_TP;

  const prevGauge = fanggyi.actionGauge;
  const prevPhase = fanggyi.actionPhase;
  const prevPhaseTimer = fanggyi.phaseTimer;
  const prevPhaseDur = fanggyi.phaseDuration;
  const prevQueued = fanggyi.queuedAction;
  const prevAnimKey = fanggyi.activeAnimKey;
  const prevAnimProg = fanggyi.animProgress;
  const prevStepKey = fanggyi.lastExecutedStepKey;

  fanggyi.lastExecutedStepKey = 'auto';
  spawnFx(aaType === 'magical' ? 'beam' : 'slash', fanggyi, target, '#f59e0b');
  const hpBeforeFollowUp = target.hp;
  const followUpDmg = dealDamage(fanggyi, target, aaMult, aaType, {
    baseHitTp: aaTp,
    label: `${aaDef.name || 'Auto Attack'} (Fortress Follow-Up #${fanggyi.fortressFollowUpCount})`,
    followUpLabel: 'FOLLOW-UP',
    skipFollowUp: true,
  });
  const followUpBlocked = Math.max(0, Math.round((hpBeforeFollowUp - target.hp) - followUpDmg));
  const scalePctLabel = bonusMult > 0 ? ` (+${Math.round(bonusMult * 100)}% scale)` : '';
  const followUpOutcomeText =
    followUpDmg <= 0 && followUpBlocked > 0
      ? `${followUpBlocked} BLOCKED`
      : followUpBlocked > 0
      ? `${followUpDmg} DMG (${followUpBlocked} BLOCKED)`
      : `${followUpDmg} DMG`;
  addLog('action', `🏰 ${fanggyi.name} triggered Fortress Follow-Up #${fanggyi.fortressFollowUpCount} on ${target.name} for ${followUpOutcomeText}${scalePctLabel}.`);
  fanggyi.lastExecutedStepKey = prevStepKey;  // Restore action state so out-of-action follow-ups never consume or alter Fanggyi's AV/action loop
  fanggyi.actionGauge = prevGauge;
  fanggyi.actionPhase = prevPhase;
  fanggyi.phaseTimer = prevPhaseTimer;
  fanggyi.phaseDuration = prevPhaseDur;
  fanggyi.queuedAction = prevQueued;
  fanggyi.activeAnimKey = prevAnimKey;
  fanggyi.animProgress = prevAnimProg;

  if (field && (field.tpExtendRatio ?? 0) > 0) {
    const drainRate = field.tpDrainPerSec ?? 60;
    const extendBonus = drainRate * (field.tpExtendRatio ?? 1.0) * 0.25;
    if (extendBonus > 0) {
      fanggyi.tp = Math.min(MAX_TP, (fanggyi.tp || 0) + extendBonus);
    }
  }
  void delayOffsetSec;
}

function executeFanggyiOutOfActionFollowUp(fanggyi, target, field, queueIndex = 0) {
  if (!fanggyi || !fanggyi.alive || !target || !target.alive || target.side === fanggyi.side) return;
  const baseDelay = 0.35;
  const staggerStep = 0.14;
  const delaySec = baseDelay + Math.max(0, queueIndex) * staggerStep;
  if (!Array.isArray(battle.pendingHits)) battle.pendingHits = [];
  battle.pendingHits.push({
    casterUid: fanggyi.uid,
    delay: delaySec,
    isUb: false,
    waveIndex: queueIndex,
    run: () => {
      if (!target || !target.alive || (target.hp ?? 0) <= 0 || battle.ended) return;
      runFanggyiFollowUpHit(fanggyi.uid, target.uid, field?.id || null, delaySec);
    },  });
}
function triggerFanggyiFollowUpAutoOnTargets(actingAlly, targetsList, isUb, isAutoAttack = false) {
  if (!actingAlly || !Array.isArray(battle?.units)) return;
  if (actingAlly.lastExecutedStepKey === 'auto') {
    isAutoAttack = true;
  }
  const activeFortresses = getActiveFanggyiFortressOwnersForAlly(actingAlly);
  if (!activeFortresses.length) return;

  const validTargets = (Array.isArray(targetsList) ? targetsList : [targetsList]).filter(
    (t) =>
      t &&
      t.alive &&
      t.hp > 0 &&
      t.side !== actingAlly.side &&
      !isUnitCharmed(actingAlly) &&
      activeFortresses.some(({ owner }) => owner && owner.alive && owner.side !== t.side && !isUnitCharmed(owner))
  );
  if (!validTargets.length) return;
  // Trigger on Auto Attacks, damaging skills, and UBs for allies inside the Fortress zone
  if (!isAutoAttack && !isUb && validTargets.length === 0) return;

  let hitIdx = 0;
  for (const { owner, field } of activeFortresses) {
    for (const target of validTargets) {
      if (!target || !target.alive) continue;
      executeFanggyiOutOfActionFollowUp(owner, target, field, hitIdx++);
    }
  }
}function executeActionCode(unit, actionCode, skillLabel, isUb) {  const nearestTarget = selectTargets(unit, 'nearest', 1)[0];
  if (nearestTarget) updateUnitFacing(unit, nearestTarget);
  const dir = typeof unit.facingDir === 'number' ? unit.facingDir : unit.side === 'player' ? 1 : -1;
  unit.lungeOffset = dir * (isUb ? 26 : 16);
  setUnitAnim(unit, 'strike', isUb ? 0.45 : 0.32);

  if (isUb) {
    const ubHits = Math.max(1, Math.round(unit.ub?.hits || 1));
    const ubHitInterval = unit.ub?.hitIntervalSec ?? 0.16;
    const totalStrikeSpan = (ubHits - 1) * ubHitInterval + 0.55;
    battle.activeUbPopupScale = true;
    if (battle.cutscene && battle.cutscene.casterUid === unit.uid) {
      battle.cutscene.strikeStarted = true;
      battle.cutscene.dimensionRemaining = Math.max(battle.cutscene.dimensionRemaining || 0, totalStrikeSpan);
    }
    state.ubPauseRemaining = Math.max(state.ubPauseRemaining || 0, totalStrikeSpan);
    triggerUbImpactFrame(unit);
  }

  const activeStepKey = unit.lastExecutedStepKey || null;
  const skillKey = isUb
    ? 'ub'
    : activeStepKey && getActiveSkillDefForStep(unit, activeStepKey)?.action === actionCode
    ? activeStepKey
    : Object.keys(unit.autoSkills).find((k) => unit.autoSkills[k].action === actionCode) || 'auto';
  const sk = isUb ? unit.ub : (activeStepKey ? getActiveSkillDefForStep(unit, activeStepKey) : unit.autoSkills[skillKey]);
  if (typeof playUnitSkillSfx === 'function') {
    playUnitSkillSfx(unit, skillKey, sk, isUb);
  }

  // Standard PCRD Action TP: 90 * tp_gain_multiplier on every normal attack or active skill cast
  if (!isUb) {
    grantActionTp(unit);
  }

  switch (actionCode) {
    case 'phys_nearest': {
      const [t] = selectTargets(unit, 'nearest', 1);
      if (t) {
        const gsStance = isGsEquipped(unit);
        const isRangedAuto = !gsStance && getUnitRangeCenter(unit) >= 400;
        const autoMarkStacks = sk.markStacks ?? 0;
        const fxColor = gsStance ? '#f97316' : isRangedAuto ? '#38bdf8' : '#fca5a5';
        const fxKind = isRangedAuto ? 'orb' : 'slash';
        const fxKeyOverride = gsStance && typeof resolveActionFxKey === 'function'
          ? resolveActionFxKey(unit, 'slash', true)
          : null;
        spawnFx(fxKind, unit, t, fxColor, fxKeyOverride);
        const hpBeforeHit = t.hp;
        const d = dealDamage(unit, t, sk.mult ?? 1.0, 'physical', {
          baseHitTp: sk.baseHitTp ?? 92,
          label: skillLabel,
          isAutoAttack: !gsStance,
          isSkillOrUb: gsStance,
          markStacks: autoMarkStacks,
        });
        const blockedByShield = Math.max(0, Math.round((hpBeforeHit - t.hp) - d));
        const hitOutcomeText =
          d <= 0 && blockedByShield > 0
            ? `${blockedByShield} BLOCKED`
            : blockedByShield > 0
            ? `${d} DMG (${blockedByShield} BLOCKED)`
            : `${d} DMG`;
        addLog('action', `${unit.name} used ${skillLabel} on ${t.name} for ${hitOutcomeText}.`);
      }      break;
    }    case 'phys_lowest_hp': {      const [t] = selectTargets(unit, 'lowest_hp', 1);
      if (t) {
        const hits = Math.max(1, Math.round(sk.hits ?? 1));
        const hitInterval = sk.hitIntervalSec ?? 0.14;
        const perHitMult = (sk.mult ?? 1.6) / hits;
        const markStacks = sk.markStacks ?? 0;
        let hitIdx = 0;
        scheduleMultiHitWave(unit, hits, hitInterval, false, () => {
          const isFirst = hitIdx++ === 0;
          if (!t.alive || (t.hp ?? 0) <= 0 || battle.ended) return;
          spawnFx('slash', unit, t, '#fb923c');
          const hpBeforeHit = t.hp;
          const d = dealDamage(unit, t, perHitMult, 'physical', {
            baseHitTp: isFirst ? (sk.baseHitTp ?? 118) : 0,
            label: skillLabel,
            isSkillOrUb: true,
            markStacks: isFirst && markStacks > 0 ? markStacks : 0,
          });
          const blockedByShield = Math.max(0, Math.round((hpBeforeHit - t.hp) - d));
          const hitOutcomeText =
            d <= 0 && blockedByShield > 0
              ? `${blockedByShield} BLOCKED`
              : blockedByShield > 0
              ? `${d} DMG (${blockedByShield} BLOCKED)`
              : `${d} DMG`;
          addLog('skill', `${unit.name} cast ${skillLabel} on ${t.name} for ${hitOutcomeText}.`);        });
      }
      break;
    }    case 'phys_def_shred': {
      const [t] = selectTargets(unit, 'nearest', 1);
      if (t) {
        spawnFx('slash', unit, t, '#f59e0b');
        const d = dealDamage(unit, t, sk.mult || 1.4, 'physical', {
          knockbackPos: sk.knockbackPos || 55,
          knockbackPx: sk.knockbackPx || 24,
          knockbackDuration: 0.35,
          silentDisplacementPopup: true,
          baseHitTp: sk.baseHitTp || 115,
          label: skillLabel,
        });
        if (t.alive) {
          t.debuffs.push({ type: 'defDown', val: sk.shredPct ?? 0.2, remaining: sk.durationSec ?? 5 });
        }        addLog('skill', `${unit.name} used ${skillLabel} on ${t.name} (${d} DMG, Knockback & DEF shred).`);
      }
      break;
    }
    case 'phys_pdef_shred': {
      const [t] = selectTargets(unit, 'nearest', 1);
      if (t) {
        const dur = sk.durationSec || 12;
        const shredPct = sk.shredPct || 0.25;
        spawnFx('slash', unit, t, '#f59e0b');
        const d = dealDamage(unit, t, sk.mult || 1.55, 'physical', {
          baseHitTp: sk.baseHitTp || 112,
          label: skillLabel,
        });
        if (t.alive) {
          t.debuffs.push({ type: 'defDown', val: shredPct, remaining: dur });
          spawnPopup(t, `-${Math.round(shredPct * 100)}% PDEF`, 'text-amber-300 font-bold text-xs', -22);
        }
        addLog('skill', `${unit.name} struck ${t.name} with ${skillLabel} (${d} DMG, -${Math.round(shredPct * 100)}% PDEF for ${dur}s).`);
      }
      break;
    }
    case 'buff_self_patk_tpgain': {
      const patkPct = sk.patkPct || 0.32;
      const tpGainPct = sk.tpGainPct || 0.35;
      const selfTpGrant = Number(sk.selfTpGrant || 0);
      const dur = sk.durationSec || 15;
      spawnFx('aoe', unit, unit, '#f59e0b');
      unit.buffs.push({ type: 'patkUp', val: patkPct, remaining: dur });
      unit.buffs.push({ type: 'tpGainUp', val: tpGainPct, remaining: dur });
      if (selfTpGrant > 0) {
        gainTp(unit, selfTpGrant, true);
      }
      spawnPopup(unit, `+PATK & +TP GAIN!`, 'text-amber-300 font-extrabold text-xs', -20);
      addLog(
        'skill',
        `${unit.name} activated ${skillLabel} (+${Math.round(patkPct * 100)}% PATK & +${Math.round(tpGainPct * 100)}% TP Gain for ${dur}s${selfTpGrant > 0 ? `, +${selfTpGrant} base TP` : ''})!`
      );
      break;
    }
    case 'buff_self_patk_crit_haste': {
      const patkPct = sk.patkPct || 0.28;
      const critPct = sk.critPct || 0.30;
      const hastePct = sk.hastePct || 0.20;
      const dur = sk.durationSec || 15;
      spawnFx('aoe', unit, unit, '#f43f5e');
      unit.buffs.push({ type: 'patkUp', val: patkPct, remaining: dur });
      unit.buffs.push({ type: 'critUp', val: critPct, remaining: dur });
      unit.buffs.push({ type: 'haste', val: hastePct, remaining: dur });
      spawnPopup(unit, '+PATK +CRIT +SPD!', 'text-rose-300 font-extrabold text-xs', -20);
      addLog('skill', `${unit.name} activated ${skillLabel} (+${Math.round(patkPct * 100)}% PATK, +${Math.round(critPct * 100)}% Crit Rate & +${Math.round(hastePct * 100)}% SPD for ${dur}s)!`);
      break;
    }
    case 'phys_front_nuke': {
      const [t] = selectTargets(unit, 'nearest', 1);
      if (t) {
        spawnFx('beam', unit, t, '#fb7185');
        const d = dealDamage(unit, t, sk.mult || 1.75, 'physical', {
          baseHitTp: sk.baseHitTp || 115,
          label: skillLabel,
        });
        addLog('skill', `${unit.name} struck ${t.name} with ${skillLabel} for ${d} DMG!`);
      }
      break;
    }
    case 'phys_lifesteal': {
      const [t] = selectTargets(unit, 'nearest', 1);
      if (t) {
        spawnFx('slash', unit, t, '#f87171');
        const d = dealDamage(unit, t, sk.mult || 1.5, 'physical', {
          baseHitTp: sk.baseHitTp || 120,
          label: skillLabel,
        });
        const leech = Math.round(d * (sk.leechPct || 0.35));
        if (leech > 0) healUnit(unit, unit, leech, skillLabel);
        addLog('skill', `${unit.name} drained ${d} DMG with ${skillLabel} (stole ${leech} HP).`);
      }
      break;
    }
    case 'phys_front_aoe_stun': {
      const rangeVal = sk.range ?? 280;
      const stunVal = sk.stunSec ?? 1.5;
      const targets = selectTargets(unit, 'frontline_range', 99, rangeVal);
      for (const t of targets) {
        spawnFx('slash', unit, t, '#f472b6');
        dealDamage(unit, t, sk.mult ?? 1.35, 'physical', {
          ccType: 'stun',
          ccDuration: stunVal,
          baseHitTp: sk.baseHitTp ?? 112,
          label: skillLabel,
        });
      }
      addLog('skill', `${unit.name} unleashed ${skillLabel} across ${targets.length} frontline enemy(s) (${rangeVal} range, Stun ${stunVal}s)!`);
      break;
    }
    case 'phys_front_aoe_stun_kb': {
      const maxRange = sk.range ?? 200;
      const kbPos = sk.knockbackPos ?? 100;
      const kbPx = sk.knockbackPx ?? 36;
      const stunSec = sk.stunSec ?? 4.0;
      const targets = selectTargets(unit, 'frontline_range', 99, maxRange);
      for (const t of targets) {
        spawnFx('slash', unit, t, '#f97316');
        dealDamage(unit, t, sk.mult ?? 1.35, 'physical', {
          knockbackPos: kbPos,
          knockbackPx: kbPx,
          knockbackDuration: sk.knockbackDuration ?? 0.45,
          silentDisplacementPopup: true,
          ccType: 'stun',
          ccDuration: stunSec,
          baseHitTp: sk.baseHitTp ?? 112,
          label: skillLabel,
        });
      }
      addLog('skill', `${unit.name} slammed ${skillLabel} across ${targets.length} enemy(s) (${maxRange} range, Knockback ${kbPos}, Stun ${stunSec}s)!`);
      break;
    }
    case 'phys_front_aoe': {
      const maxRange = sk.range ?? 500;
      const gsStance = isGsEquipped(unit);
      const fxColor = gsStance ? '#f97316' : '#fb923c';
      const fxKeyOverride = gsStance && typeof resolveActionFxKey === 'function'
        ? resolveActionFxKey(unit, 'slash', true)
        : null;
      const targets = selectTargets(unit, 'frontline_range', 99, maxRange);
      for (const t of targets) {
        spawnFx('slash', unit, t, fxColor, fxKeyOverride);
        dealDamage(unit, t, sk.mult ?? 1.50, 'physical', {
          baseHitTp: sk.baseHitTp ?? 115,
          label: skillLabel,
          isSkillOrUb: gsStance,
        });
      }
      addLog('skill', `${unit.name} sent ${skillLabel} across ${targets.length} enemy(s) (${maxRange} range)!`);
      break;
    }    case 'heal_allies_range': {      const rangeVal = sk.range ?? 200;
      const allies = selectAllies(unit, 'allies_in_range', 99, rangeVal);
      if (sk.hotDurationSec && sk.hotDurationSec > 0) {
        const baseStat = unit.matk > 0 ? unit.matk : unit.patk;
        const tickHeal = Math.max(1, Math.round(baseStat * (sk.hotTickMult ?? 0.22)));
        const hotKey = `${unit.uid}_${skillKey}_hot`;
        for (const a of allies) {
          spawnFx('orb', unit, a, '#34d399');
          const existingHot = a.buffs.find((b) => b.type === 'hot' && b.hotKey === hotKey);
          if (existingHot) {
            existingHot.tickHeal = tickHeal;
            existingHot.remaining = sk.hotDurationSec;
          } else {
            a.buffs.push({
              type: 'hot',
              hotKey,
              casterUid: unit.uid,
              tickHeal,
              tickTimer: 1.0,
              remaining: sk.hotDurationSec,
              label: skillLabel,
            });
          }
          spawnPopup(a, '+REGEN', 'text-emerald-300 font-bold text-xs', -20);
        }
        addLog('skill', `${unit.name} granted ${sk.hotDurationSec}s Healing Over Time to ${allies.length} ally(s) within ${rangeVal} range with ${skillLabel}!`);
      } else {
        for (const a of allies) {
          spawnFx('orb', unit, a, '#34d399');
          healUnit(unit, a, (unit.matk > 0 ? unit.matk : unit.patk) * (sk.healMult ?? 1.25), skillLabel);
        }
        addLog('skill', `${unit.name} restored HP to ${allies.length} ally(s) within ${rangeVal} range with ${skillLabel}!`);
      }
      break;
    }
    case 'phys_aoe_750_kill_tp': {
      const targets = selectTargets(unit, 'frontline_range', 99, sk.range ?? 750);
      let killCount = 0;
      for (const t of targets) {
        const wasAlive = t.alive;
        spawnFx('slash', unit, t, '#f97316');
        const d = dealDamage(unit, t, sk.mult ?? 1.45, 'physical', {
          baseHitTp: sk.baseHitTp ?? 105,
          label: skillLabel,
        });
        if (wasAlive && !t.alive) {
          killCount++;
        }
        addLog('skill', `${unit.name} swept ${t.name} with ${skillLabel} for ${d} DMG.`);
      }
      if (killCount > 0) {
        const recovered = gainTp(unit, (sk.killTp ?? 320) * killCount, true);
        addLog('skill', `★ ${unit.name} recovered +${recovered} TP from defeating ${killCount} enemy(s) with ${skillLabel}!`);
      }
      break;
    }
    case 'llima_opening_rush': {
      const [t] = selectTargets(unit, 'frontmost', 1);
      unit.buffs.push({ type: 'pdefUp', val: sk.pdefPct ?? 0.40, remaining: sk.durationSec ?? 7 });
      spawnPopup(unit, '+PDEF', 'text-sky-300 font-bold text-xs', -22);
      if (sk.healHpPct && sk.healHpPct > 0) {
        healUnit(unit, unit, unit.maxHp * sk.healHpPct, skillLabel);
      }
      if (t) {
        moveUnitToTarget(unit, t, { offset: 65, fxColor: '#f472b6', popup: 'CHARGE!', popupClass: 'text-pink-300 font-extrabold text-xs' });
        spawnFx('slash', unit, t, '#f472b6');
        const d = dealDamage(unit, t, sk.mult ?? 1.60, 'physical', {
          knockbackPos: sk.knockbackPos ?? 65,
          knockbackPx: sk.knockbackPx ?? 28,
          knockbackDuration: sk.knockbackDuration ?? 0.35,
          silentDisplacementPopup: true,
          baseHitTp: sk.baseHitTp ?? 125,
          label: skillLabel,
        });
        addLog('skill', `${unit.name} slammed into ${t.name} with ${skillLabel} (${d} DMG, Knockback & +PDEF)!`);
      } else {
        addLog('skill', `${unit.name} charged into the frontline with ${skillLabel} (+PDEF)!`);
      }
      break;
    }
    case 'phys_front_stun': {
      const [t] = selectTargets(unit, 'frontmost', 1);
      const stunVal = sk.stunSec ?? 1.0;
      if (t) {
        spawnFx('slash', unit, t, '#f472b6');
        const d = dealDamage(unit, t, sk.mult ?? 1.45, 'physical', {
          ccType: 'stun',
          ccDuration: stunVal,
          baseHitTp: sk.baseHitTp ?? 112,
          label: skillLabel,
        });
        addLog('skill', `${unit.name} bashed ${t.name} with ${skillLabel} (${d} DMG, Stun ${stunVal}s)!`);
      }
      break;
    }
    case 'phys_front_knockback': {
      const [t] = selectTargets(unit, 'frontmost', 1);
      if (t) {
        spawnFx('slash', unit, t, '#ef4444');
        const kbDist = sk.knockbackPos ?? 180;
        const d = dealDamage(unit, t, sk.mult ?? 1.55, 'physical', {
          baseHitTp: sk.baseHitTp ?? 115,
          label: skillLabel,
        });
        const moved = t.alive
          ? displaceUnit(unit, t, kbDist, {
              knockbackPx: sk.knockbackPx ?? 45,
              ccDuration: sk.knockbackDuration ?? 0.55,
              sourceName: unit.name,
            })
          : 0;
        addLog('skill', `${unit.name} struck ${t.name} with ${skillLabel} (${d} DMG, Knockback ${moved || kbDist})!`);
      }
      break;
    }    case 'phys_highest_matk_debuff': {
      const [t] = selectTargets(unit, 'highest_matk', 1);
      if (t) {
        if (unit.positionZone !== 'backline') {
          moveUnitToTarget(unit, t, { offset: 72, fxColor: '#c084fc', popup: 'POUNCE!', popupClass: 'text-purple-300 font-extrabold text-xs' });
        }
        spawnFx('slash', unit, t, '#c084fc');
        const hpBeforeHit = t.hp;
        const d = dealDamage(unit, t, sk.mult ?? 1.55, 'physical', {
          baseHitTp: sk.baseHitTp ?? 112,
          label: skillLabel,
        });
        if (t.alive) {
          t.debuffs.push({
            type: 'matkDown',
            val: sk.matkShredPct ?? 0.25,
            remaining: sk.durationSec ?? 6,
          });
          spawnPopup(t, '-MATK', 'text-purple-300 font-bold text-xs', -22);
        }
        const pounceBlocked = Math.max(0, Math.round((hpBeforeHit ?? t.hp) - t.hp - d));
        const pounceDmgText =
          d <= 0 && pounceBlocked > 0
            ? `${pounceBlocked} BLOCKED`
            : pounceBlocked > 0
            ? `${d} DMG (${pounceBlocked} BLOCKED)`
            : `${d} DMG`;
        addLog('skill', `${unit.name} pounced on ${t.name} with ${skillLabel} (${pounceDmgText}, -MATK)!`);      }
      break;
    }
    case 'steal_tp_highest_matk': {
      const [t] = selectTargets(unit, 'highest_matk', 1);
      if (t) {
        spawnFx('orb', unit, t, '#a855f7');
        const maxSteal = sk.tpSteal ?? 260;
        const stolen = Math.min(t.tp, maxSteal);
        t.tp = Math.max(0, t.tp - stolen);
        const roundedStolen = Math.round(stolen);
        spawnPopup(t, `-${roundedStolen} TP`, 'text-purple-300 font-extrabold text-xs', -20);
        const selfRecover = Math.round(roundedStolen * 0.5);
        const actualRecovered = Math.round(selfRecover > 0 ? gainTp(unit, selfRecover, true) : 0);
        addLog('skill', `${unit.name} stole ${roundedStolen} TP from ${t.name} with ${skillLabel} (+${actualRecovered} TP self)!`);      }
      break;
    }
    case 'phys_second_nearest_pull': {
      const [t] = selectTargets(unit, 'second_nearest', 1);
      if (t) {
        spawnFx('slash', unit, t, '#fb7185');
        const pullAmt = sk.pullPos ?? 180;
        const d = dealDamage(unit, t, sk.mult ?? 1.50, 'physical', {
          baseHitTp: sk.baseHitTp ?? 112,
          label: skillLabel,
        });
        let moved = 0;
        if (t.alive) {
          moved = displaceUnit(unit, t, -pullAmt, {
            knockbackPx: sk.knockbackPx ?? 42,
            ccDuration: sk.pullDuration ?? 0.45,
            sourceName: unit.name,
            silentPopup: true,
          });
          spawnPopup(t, 'PULL!', 'text-rose-300 font-extrabold text-xs', -18);
        }
        addLog('skill', `${unit.name} snared ${t.name} with ${skillLabel} (${d} DMG, Pull ${moved || pullAmt})!`);
      }
      break;
    }
    case 'phys_aoe_700_slow': {
      const rangeVal = sk.range ?? 700;
      const targets = selectTargets(unit, 'frontline_range', 99, rangeVal);
      const slowPct = sk.slowPct ?? 0.10;
      const slowSec = sk.slowSec ?? 10;
      for (const t of targets) {
        spawnFx('slash', unit, t, '#fb7185');
        dealDamage(unit, t, sk.mult ?? 1.30, 'physical', {
          baseHitTp: sk.baseHitTp ?? 105,
          label: skillLabel,
        });
        if (t.alive) {
          t.debuffs.push({ type: 'slow', val: slowPct, remaining: slowSec });
          spawnPopup(t, '-SPD', 'text-amber-300 font-bold text-xs', -18);
        }
      }
      addLog('skill', `${unit.name} spun ${skillLabel} across ${targets.length} enemy(s) (${rangeVal} range, -${Math.round(slowPct * 100)}% SPD for ${slowSec}s)!`);
      break;
    }
    case 'flank_shred_strike': {
      const [t] = selectTargets(unit, 'flank_or_back', 1);
      if (t) {
        if (unit.positionZone !== 'backline') {
          moveUnitToTarget(unit, t, { offset: 72, behind: true, fxColor: '#22d3ee', popup: 'BLINK!' });
        }
        spawnFx('slash', unit, t, '#22d3ee');
        const d = dealDamage(unit, t, sk.mult ?? 1.3, 'physical', {
          baseHitTp: sk.baseHitTp ?? 112,
          label: skillLabel,
        });
        if (t.alive) {
          t.debuffs.push({ type: 'defDown', val: sk.shredPct ?? 0.22, remaining: sk.durationSec ?? 5 });
        }
        addLog('skill', `${unit.name} flanked ${t.name} with ${skillLabel} (${d} DMG, -DEF).`);
      }
      break;
    }    case 'buff_self_def_shield': {
      spawnFx('aoe', unit, unit, '#38bdf8');
      unit.buffs.push({ type: 'defUp', val: sk.defPct ?? 0.35, remaining: sk.durationSec ?? 6 });
      const shieldFlatBase = sk.shieldFlatBase ?? 180;
      const shieldHpPct = sk.shieldHpPct ?? 0.14;
      const shieldMult = sk.shieldMult ?? 1.3;
      const baseShield =
        unit.matk > 0 ? unit.matk * shieldMult + shieldFlatBase : unit.maxHp * shieldHpPct * shieldMult;
      if (sk.shieldType === 'magic' || unit.damageType === 'magical') {
        grantMagicShield(unit, unit, baseShield, `${skillKey}_buff_self_def_shield`, sk.shieldDuration ?? 14);
      } else {
        grantPhysicalShield(unit, unit, baseShield, `${skillKey}_buff_self_def_shield`, sk.shieldDuration ?? 14);
      }
      const gained = gainTp(unit, sk.tpBoost ?? 110, true);
      if (gained > 0) {
        spawnPopup(unit, `+${Math.round(gained)}tp`, 'text-sky-300 font-extrabold text-xs', -26);
      }
      addLog('skill', `${unit.name} activated ${skillLabel} (+DEF, Shield & TP).`);
      break;
    }    case 'mag_nearest': {
      const [t] = selectTargets(unit, 'nearest', 1);
      if (t) {
        spawnFx('orb', unit, t, '#38bdf8');
        const d = dealDamage(unit, t, sk.mult ?? 1.0, 'magical', {
          baseHitTp: sk.baseHitTp ?? 92,
          label: skillLabel,
        });
        addLog('action', `${unit.name} cast ${skillLabel} on ${t.name} for ${d} MATK DMG.`);
      }
      break;
    }
    case 'mag_front_nuke': {
      const [t] = selectTargets(unit, 'nearest', 1);
      if (t) {
        const totalMult = sk.mult ?? 1.80;
        const splits = Array.isArray(sk.hitSplits) && sk.hitSplits.length > 0 ? sk.hitSplits : [1];
        if (splits.length > 1) {
          const interval = sk.hitIntervalSec ?? 0.16;
          let hitIdx = 0;
          scheduleMultiHitWave(unit, splits.length, interval, true, () => {
            const pct = splits[hitIdx] ?? 1 / splits.length;
            const isFirst = hitIdx === 0;
            hitIdx++;
            if (!t.alive) return;
            spawnFx('beam', unit, t, '#38bdf8');
            dealDamage(unit, t, totalMult * pct, 'magical', {
              baseHitTp: isFirst ? (sk.baseHitTp ?? 112) : 0,
              label: skillLabel,
            });
          });
          addLog(
            'skill',
            `${unit.name} pierced ${t.name} with ${skillLabel} (${splits.length}-hit wave, ${splits.map((s) => `${Math.round(s * 100)}%`).join(' / ')})!`
          );
        } else {
          spawnFx('beam', unit, t, '#38bdf8');
          const d = dealDamage(unit, t, totalMult * (splits[0] ?? 1), 'magical', {
            baseHitTp: sk.baseHitTp ?? 112,
            label: skillLabel,
          });
          addLog('skill', `${unit.name} pierced ${t.name} with ${skillLabel} for ${d} MATK DMG!`);
        }
      }
      break;
    }
    case 'buff_self_matk': {
      const matkPct = sk.matkPct ?? 0.38;
      const dur = sk.durationSec ?? 9;
      spawnFx('aoe', unit, unit, '#38bdf8');
      unit.buffs.push({ type: 'matkUp', val: matkPct, remaining: dur });
      spawnPopup(unit, `+${Math.round(matkPct * 100)}% MATK!`, 'text-sky-300 font-bold text-xs', -20);
      addLog('skill', `${unit.name} activated ${skillLabel} (+${Math.round(matkPct * 100)}% MATK for ${dur}s)!`);
      break;
    }
    case 'heal_lowest_shield': {
      const [ally] = selectAllies(unit, 'lowest_hp_pct', 1);
      if (ally) {
        spawnFx('orb', unit, ally, '#34d399');
        healUnit(unit, ally, unit.matk * (sk.healMult ?? 1.35), skillLabel);
        grantMagicShield(unit, ally, unit.matk * (sk.shieldMult ?? 1.15), `${skillKey}_heal_lowest_shield`, sk.shieldDuration ?? 14);
        const gained = gainTp(ally, sk.tpBoost ?? 115, true);
        if (gained > 0) {
          spawnPopup(ally, `+${Math.round(gained)}tp`, 'text-sky-300 font-extrabold text-xs', -22);
        }
      }
      break;
    }    case 'buff_ally_haste_tp': {
      const [ally] = selectAllies(unit, 'highest_dps', 1);
      if (ally) {
        spawnFx('orb', unit, ally, '#c084fc');
        ally.buffs.push({
          type: 'haste',
          val: sk.hastePct ?? 0.22,
          remaining: sk.durationSec ?? 5,
        });
        const gained = gainTp(ally, sk.tpGrant ?? 135, true);
        if (gained > 0) {
          spawnPopup(ally, `+${Math.round(gained)}tp`, 'text-sky-300 font-extrabold text-xs', -22);
        }
        spawnPopup(ally, 'HASTE!', 'text-purple-300 font-bold text-xs', -8);
        addLog('skill', `${unit.name} cast ${skillLabel} on ${ally.name} (+Haste & +TP).`);
      }
      break;
    }    case 'buff_all_allies_atk_haste': {
      const allies = selectAllies(unit, 'all_allies');
      const atkPct = sk.atkPct ?? 0.22;
      const hastePct = sk.hastePct ?? 0.50;
      const dur = sk.durationSec ?? 20;
      for (const a of allies) {
        spawnFx('orb', unit, a, '#facc15');
        a.buffs.push({ type: 'atkUp', val: atkPct, remaining: dur });
        a.buffs.push({ type: 'haste', val: hastePct, remaining: dur });
        spawnPopup(a, '+ATK & +SPD!', 'text-amber-300 font-bold text-xs', -12);
      }
      addLog('skill', `${unit.name} rallied all allies with ${skillLabel} (+${Math.round(atkPct * 100)}% PATK/MATK & +${Math.round(hastePct * 100)}% SPD for ${dur}s)!`);
      break;
    }    case 'mag_slow_enemy': {
      const [t] = selectTargets(unit, 'nearest', 1);
      if (t) {
        spawnFx('orb', unit, t, '#a855f7');
        const d = dealDamage(unit, t, sk.mult ?? 1.35, 'magical', {
          baseHitTp: sk.baseHitTp ?? 112,
          label: skillLabel,
        });
        if (t.alive) {
          t.debuffs.push({
            type: 'slow',
            val: sk.slowPct ?? 0.20,
            remaining: sk.durationSec ?? sk.slowDuration ?? 4.5,
          });
        }
        addLog('skill', `${unit.name} cast ${skillLabel} on ${t.name} (${d} DMG, Slowed).`);
      }
      break;
    }
    case 'mag_aoe_burn': {
      const targets = selectTargets(unit, 'nearest', sk.maxTargets ?? 2);
      targets.forEach((t) => {
        spawnFx('orb', unit, t, '#fb923c');
        const d = dealDamage(unit, t, sk.mult ?? 1.45, 'magical', {
          baseHitTp: sk.baseHitTp ?? 114,
          label: skillLabel,
        });
        if (t.alive) {
          const burnSec = Math.round(sk.burnDuration ?? 4);
          t.debuffs.push({
            type: 'burn',
            sourceUid: unit.uid,
            damageType: unit.damageType === 'physical' ? 'physical' : 'magical',
            val: sk.burnVal ?? 0.04,
            remaining: burnSec,
            tickTimer: 1.0,
          });
        }
        addLog('skill', `${unit.name} hit ${t.name} with ${skillLabel} for ${d} DMG + Burn (${Math.round(sk.burnDuration ?? 4)}s).`);
      });
      break;
    }    case 'mag_mdef_shred': {
      const [t] = selectTargets(unit, 'lowest_hp', 1);
      if (t) {
        spawnFx('beam', unit, t, '#f97316');
        const d = dealDamage(unit, t, sk.mult || 1.70, 'magical', {
          baseHitTp: sk.baseHitTp || 122,
          label: skillLabel,
        });
        if (t.alive) {
          t.debuffs.push({ type: 'mdefDown', val: sk.shredPct || 0.20, remaining: sk.durationSec || 5 });
        }
        addLog('skill', `${unit.name} pierced ${t.name} with ${skillLabel} (${d} DMG, -MDEF).`);
      }
      break;
    }
    case 'mag_mdef_shred_nearest': {
      const [t] = selectTargets(unit, 'nearest', 1);
      if (t) {
        const dur = sk.durationSec || 12;
        const shredPct = sk.shredPct || 0.24;
        spawnFx('beam', unit, t, '#c084fc');
        const d = dealDamage(unit, t, sk.mult || 1.55, 'magical', {
          baseHitTp: sk.baseHitTp || 115,
          label: skillLabel,
        });
        if (t.alive) {
          t.debuffs.push({ type: 'mdefDown', val: shredPct, remaining: dur });
          spawnPopup(t, `-${Math.round(shredPct * 100)}% MDEF`, 'text-purple-300 font-bold text-xs', -22);
        }
        addLog('skill', `${unit.name} struck ${t.name} with ${skillLabel} (${d} MATK DMG, -${Math.round(shredPct * 100)}% MDEF for ${dur}s).`);
      }
      break;
    }
    case 'mag_front_aoe_stun': {
      const targets = selectTargets(unit, 'frontline_aoe_50', 99, sk.range || 200);
      const stunSec = sk.stunSec || 0.5;
      for (const t of targets) {
        spawnFx('beam', unit, t, '#e879f9');
        dealDamage(unit, t, sk.mult || 1.40, 'magical', {
          ccType: 'stun',
          ccDuration: stunSec,
          baseHitTp: sk.baseHitTp || 112,
          label: skillLabel,
        });
      }
      addLog('skill', `${unit.name} cast ${skillLabel} across ${targets.length} enemy(s) (${sk.range || 200} range, Stun ${stunSec}s)!`);
      break;
    }
    case 'heal_lowest_tp': {
      const [ally] = selectAllies(unit, 'lowest_hp_pct', 1);
      if (ally) {
        spawnFx('orb', unit, ally, '#2dd4bf');
        healUnit(unit, ally, unit.matk * (sk.healMult || 1.55), skillLabel);
        const gained = gainTp(ally, sk.tpGrant || 110, true);
        if (gained > 0) {
          spawnPopup(ally, `+${Math.round(gained)}tp`, 'text-sky-300 font-extrabold text-xs', -22);
        }
      }
      break;
    }
    case 'shield_lowest_hp': {
      const [ally] = selectAllies(unit, 'lowest_hp_pct', 1);
      if (ally) {
        spawnFx('orb', unit, ally, '#38bdf8');
        if (sk.shieldType === 'magic') {
          grantMagicShield(unit, ally, unit.matk * (sk.shieldMult || 1.40), `${skillKey}_shield_lowest_hp`, sk.shieldDuration || 16);
        } else {
          grantPhysicalShield(unit, ally, unit.matk * (sk.shieldMult || 1.40), `${skillKey}_shield_lowest_hp`, sk.shieldDuration || 16);
        }
        ally.buffs.push({
          type: 'defUp',
          val: sk.defPct ?? 0.20,
          remaining: sk.durationSec ?? sk.defDuration ?? 5,
        });        const gained = gainTp(ally, sk.tpBoost || 95, true);
        if (gained > 0) {
          spawnPopup(ally, `+${Math.round(gained)}tp`, 'text-sky-300 font-extrabold text-xs', -22);
        }
        addLog('skill', `${unit.name} protected ${ally.name} with ${skillLabel} (+Shield & +DEF).`);
      }
      break;
    }    case 'buff_ally_tp': {
      const [ally] = selectAllies(unit, 'lowest_tp', 1);
      if (ally) {
        const rawTp = sk.tpGrant ?? 260;
        spawnFx('orb', unit, ally, '#38bdf8');
        const gained = gainTp(ally, rawTp, true);
        if (gained > 0) {
          spawnPopup(ally, `+${Math.round(gained)}tp`, 'text-sky-300 font-extrabold text-xs', -22);
        }
        addLog('skill', `${unit.name} cast ${skillLabel} on ${ally.name} (+${Math.round(gained)} TP).`);
      }
      break;
    }
    case 'ub_magic_barrier_all': {      const allies = selectAllies(unit, 'all_allies');
      const shieldAmount = unit.ub?.shieldAmount ?? (unit.matk * (unit.ub?.shieldMult ?? 1.50));
      const shieldDur = unit.ub?.shieldDuration ?? 15;
      const mdefPct = unit.ub?.mdefPct ?? 0.25;
      const mdefDur = unit.ub?.mdefDurationSec ?? 12;
      const healFlatBase = unit.ub?.healFlatBase ?? (5 * 101);
      const healMatkMult = unit.ub?.healMatkMult ?? 0.25;
      const rawHeal = healFlatBase + healMatkMult * (unit.matk || 0);
      allies.forEach((a) => {
        spawnFx('orb', unit, a, '#38bdf8');
        grantMagicShield(unit, a, shieldAmount, 'ub_magic_barrier_all', shieldDur);
        if (mdefPct > 0) {
          a.buffs.push({ type: 'mdefUp', val: mdefPct, remaining: mdefDur });
        }
        if (rawHeal > 0) {
          healUnit(unit, a, rawHeal, skillLabel);
        }
      });
      addLog('ub', `★ ${unit.name} deployed ${skillLabel} across all allies (Heal, Magic Barrier & +${Math.round(mdefPct * 100)}% MDEF)!`);
      break;
    }
    case 'jhita_deploy_pirate_zone': {
      const zoneRange = sk.range ?? 200;
      const zoneDur = sk.durationSec ?? 12;
      const patkPct = sk.patkPct ?? 0.16;
      const tpPerSec = sk.tpPerSec ?? 10;      if (!Array.isArray(battle.fields)) battle.fields = [];
      const fieldId = `jhita_zone_${unit.uid}`;
      const existingField = battle.fields.find((f) => f.id === fieldId);
      if (existingField) {
        existingField.kind = 'jhita_pirate_zone';
        existingField.sourceUid = unit.uid;
        existingField.side = unit.side;
        existingField.label = skillLabel;
        existingField.x = unit.posX ?? 0;
        existingField.range = zoneRange;
        existingField.remaining = zoneDur;
        existingField.patkPct = patkPct;
        existingField.tpPerSec = tpPerSec;
        existingField.tpTickTimer = 1.0;
      } else {
        battle.fields.push({
          id: fieldId,
          kind: 'jhita_pirate_zone',
          sourceUid: unit.uid,
          side: unit.side,
          label: skillLabel,
          x: unit.posX ?? 0,
          range: zoneRange,
          remaining: zoneDur,
          patkPct,
          tpPerSec,
          tpTickTimer: 1.0,
        });
      }
      spawnFx('aoe', unit, unit, '#38bdf8');
      addLog('skill', `${unit.name} deployed ${skillLabel} (${zoneRange} range, ${zoneDur}s) for allies!`);
      break;
    }
    case 'jhita_target_phys_tp': {
      const [t] = selectTargets(unit, 'nearest', 1);
      if (t) {
        spawnFx('slash', unit, t, '#f59e0b');
        const d = dealDamage(unit, t, sk.mult ?? 1.55, 'physical', {
          baseHitTp: sk.baseHitTp ?? 115,
          label: skillLabel,
        });
        const bonusTp = sk.tpGrant ?? 0;
        const gained = gainTp(unit, bonusTp, true);
        if (gained > 0) {
          spawnPopup(unit, `+${Math.round(gained)}tp`, 'text-sky-300 font-extrabold text-xs', -26);
        }
        addLog('skill', `${unit.name} struck ${t.name} with ${skillLabel} (${d} DMG, +${Math.round(gained)} TP).`);
      }
      break;
    }    case 'ub_jhita_leon_sky_slashes': {
      const patkPct = unit.ub?.patkPct ?? 0.30;
      const patkDur = unit.ub?.patkDurationSec ?? 18;
      const totalMult = unit.ub?.mult ?? 5.0;
      const hits = 4;
      const fourthShare = unit.ub?.fourthHitShare ?? 0.50;
      const firstThreeTotal = totalMult * (1 - fourthShare);
      const firstThreePerHit = firstThreeTotal / 3;
      const fourthMult = totalMult * fourthShare;
      const hitInterval = unit.ub?.hitIntervalSec ?? 0.16;

      unit.buffs.push({ type: 'patkUp', val: patkPct, remaining: patkDur });
      spawnPopup(unit, `+${Math.round(patkPct * 100)}% PATK (${patkDur}s)!`, 'text-amber-300 font-extrabold text-xs', -20);
      let slashIdx = 0;
      scheduleMultiHitWave(unit, hits, hitInterval, true, () => {
        const idx = slashIdx++;
        const [t] = selectTargets(unit, 'nearest', 1);
        if (!t || !t.alive) return;
        const stepMult = idx === 3 ? fourthMult : firstThreePerHit;
        spawnFx('slash', unit, t, idx === 3 ? '#f97316' : '#38bdf8');
        dealDamage(unit, t, stepMult, 'physical', {
          bonusCrit: idx === 3 ? 0.25 : 0,
        });
      });

      addLog('ub', `★ ${unit.name} unleashed ${skillLabel} (+PATK for ${patkDur}s & 4 slashes, 4th hit 50%)!`);
      break;
    }
    case 'fanggyi_allies_def_shield': {
      const dur = sk.shieldDurationSec ?? 12;
      const defMult = sk.shieldDefMult ?? 6.75;
      const selfTpGrant = sk.selfTpGrant ?? 75;
      const fortressAllyTpGrant = sk.fortressAllyTpGrant ?? 45;
      const allies = selectAllies(unit, 'all_allies');
      const effStats = typeof getEffectiveStats === 'function' ? getEffectiveStats(unit) : null;
      const effectivePdef = effStats ? effStats.pdef : (unit.pdef || 0);
      const shieldVal = Math.max(40, Math.round(effectivePdef * defMult));      for (const a of allies) {
        if (!a || !a.alive) continue;
        spawnFx('orb', unit, a, '#38bdf8');
        grantPhysicalShield(unit, a, shieldVal, 'fanggyi_rampart_aegis', dur);
      }
      let selfGained = 0;
      if (!unit.fortressActive && selfTpGrant > 0) {
        selfGained = gainTp(unit, selfTpGrant, true);
        if (selfGained > 0) {
          spawnPopup(unit, `+${Math.round(selfGained)}tp`, 'text-sky-300 font-extrabold text-xs', -26);
        }
      }
      let fortressBuffedCount = 0;
      if (unit.fortressActive && fortressAllyTpGrant > 0) {
        const zoneRange = unit.ub?.fortressRange ?? 400;
        const fx = unit.posX ?? 0;
        const zoneAllies = getLivingUnits(unit.side).filter(
          (a) =>
            !a.enteringBattle &&
            !a.hiddenUntilLateEntry &&
            !a.exitedForUbRejoin &&
            Math.abs((a.posX ?? 0) - fx) <= zoneRange
        );
        for (const a of zoneAllies) {
          if (!a || !a.alive) continue;
          const gained = gainTp(a, fortressAllyTpGrant, true);
          if (gained > 0) {
            fortressBuffedCount += 1;
            spawnPopup(a, `+${Math.round(gained)}tp`, 'text-sky-300 font-extrabold text-xs', -22);
          }
        }
      }
      addLog(
        'skill',
        `${unit.name} cast ${skillLabel} (${shieldVal} P.WARD for ${dur}s to ${allies.length} ally(s)${
          selfGained > 0 ? `, +${Math.round(selfGained)} self TP` : ''
        }${fortressBuffedCount > 0 ? `, +${fortressAllyTpGrant} TP to ${fortressBuffedCount} Fortress ally(s)` : ''
        })!`
      );
      break;
    }
    case 'fanggyi_smart_brick_aoe': {
      const foes = getLivingUnits(unit.side === 'player' ? 'enemy' : 'player').filter(
        (e) => !e.enteringBattle && !e.hiddenUntilLateEntry && !e.exitedForUbRejoin
      );
      const radius = sk.aoeRadius ?? 200;
      const mult = sk.mult ?? 1.35;
      const defShred = sk.defShredPct ?? 0.12;
      const dur = sk.durationSec ?? 8;
      const fortressStunSec = sk.fortressStunSec ?? 0.5;
      if (foes.length > 0) {
        let bestAnchor = foes[0];
        let bestCluster = [];
        for (const candidate of foes) {
          const cx = candidate.posX ?? 0;
          const cluster = foes.filter((f) => Math.abs((f.posX ?? 0) - cx) <= radius);
          if (
            cluster.length > bestCluster.length ||
            (cluster.length === bestCluster.length && (candidate.hp || 0) > (bestAnchor.hp || 0))
          ) {
            bestAnchor = candidate;
            bestCluster = cluster;
          }
        }
        for (const t of bestCluster) {
          if (!t.alive) continue;
          spawnFx('slash', unit, t, '#f59e0b');
          dealDamage(unit, t, mult, 'physical', {
            baseHitTp: sk.baseHitTp ?? 112,
            label: skillLabel,
          });
          if (t.alive && defShred > 0) {
            t.debuffs.push({ type: 'defDown', val: defShred, remaining: dur });
            spawnPopup(t, `-${Math.round(defShred * 100)}% DEF`, 'text-amber-300 font-bold text-xs', -20);
          }
          if (t.alive && unit.fortressActive && fortressStunSec > 0) {
            applyCcDebuff(t, 'stun', fortressStunSec, unit.name);
          }
        }
        addLog(
          'skill',
          `${unit.name} threw ${skillLabel} at ${bestAnchor.name}'s cluster (${bestCluster.length} hit in ${radius} range, -${Math.round(
            defShred * 100
          )}% DEF ${dur}s${unit.fortressActive ? `, Stun ${fortressStunSec}s` : ''})!`
        );
      }
      break;
    }    case 'ub_fanggyi_fortress_state': {
      const zoneRange = unit.ub?.fortressRange ?? 400;
      const pdefPct = unit.ub?.pdefPct ?? 0.24;
      const mdefPct = unit.ub?.mdefPct ?? 0.24;
      const buffDur = unit.ub?.buffDurationSec ?? 12;
      const avGainPct = unit.ub?.actionValueGainPct ?? 20;
      const shieldDefMult = unit.ub?.shieldDefMult ?? 13.25;
      const shieldDur = unit.ub?.shieldDurationSec ?? 12;
      const effStats = typeof getEffectiveStats === 'function' ? getEffectiveStats(unit) : null;
      const effectivePdef = effStats ? effStats.pdef : (unit.pdef || 0);
      const shieldVal = Math.max(50, Math.round(effectivePdef * shieldDefMult));      const fx = unit.posX ?? 0;

      unit.fortressActive = true;
      unit.fortressLoopIndex = 0;
      unit.fortressFollowUpCount = 0;
      unit.baseActionSpeed = unit.baseActionSpeed ?? unit.actionSpeed ?? 2.34;      unit.actionSpeed = unit.ub?.fortressActionSpeed ?? unit.fortressActionSpeed ?? 3.45;
      unit.tp = Math.max(1, unit.tp || MAX_TP);
      if (!Array.isArray(battle.fields)) battle.fields = [];
      const fieldId = `fanggyi_fortress_${unit.uid}`;
      const existingField = battle.fields.find((f) => f.id === fieldId);
      const fieldPayload = {
        id: fieldId,
        kind: 'fanggyi_fortress_zone',
        sourceUid: unit.uid,
        side: unit.side,
        label: skillLabel,
        x: fx,
        range: zoneRange,
        pdefPct,
        mdefPct,
        knockbackCooldownSec: unit.ub?.entryKnockbackCooldownSec ?? 12,
        knockbackMargin: unit.ub?.entryKnockbackMargin ?? 18,
        entryKnockbackCooldowns: existingField?.entryKnockbackCooldowns instanceof Map
          ? existingField.entryKnockbackCooldowns
          : new Map(),
        remaining: 9999,
        tpDrainPerSec: unit.ub?.fortressTpDrainPerSec ?? 60,
        tpExtendRatio: unit.ub?.fortressTpExtendRatio ?? 1.0,
        triggeredAllyUids: new Set(),
      };
      if (existingField) {
        Object.assign(existingField, fieldPayload);
      } else {
        battle.fields.push(fieldPayload);
      }

      const zoneAllies = getLivingUnits(unit.side).filter(
        (a) => !a.enteringBattle && !a.hiddenUntilLateEntry && !a.exitedForUbRejoin && Math.abs((a.posX ?? 0) - fx) <= zoneRange
      );
      for (const a of zoneAllies) {
        spawnFx('orb', unit, a, '#38bdf8');
        a.actionGauge = Math.min(100, (a.actionGauge || 0) + avGainPct);
        grantPhysicalShield(unit, a, shieldVal, 'ub_fanggyi_fortress_shield', shieldDur);
        spawnPopup(a, `+${avGainPct}% AV & +${Math.round(pdefPct * 100)}% DEF`, 'text-sky-300 font-extrabold text-xs', -20);
      }
      const otherZoneAllies = zoneAllies.filter((a) => a.uid !== unit.uid);
      for (const ally of otherZoneAllies) {
        if (!ally.alive) continue;
        const [ft] = selectTargets(ally, 'nearest', 1);
        if (ft) {
          const aaMult = ally.autoSkills?.auto?.mult ?? 1.0;
          const aaType = ally.damageType === 'magical' ? 'magical' : 'physical';
          const prevStep = ally.lastExecutedStepKey;
          ally.lastExecutedStepKey = 'auto';
          spawnFx(aaType === 'magical' ? 'beam' : 'slash', ally, ft, '#38bdf8');
          dealDamage(ally, ft, aaMult, aaType, {
            baseHitTp: ally.autoSkills?.auto?.baseHitTp ?? 90,
            label: `${ally.autoSkills?.auto?.name || 'Auto Attack'} (Fortress)`,
            skipFollowUp: true,
          });
          ally.lastExecutedStepKey = prevStep;
          triggerFanggyiFollowUpAutoOnTargets(ally, [ft], false, true);
        }
      }      addLog('ub', `★ ${unit.name} entered ${skillLabel} (${zoneRange} range moving zone, +${Math.round(pdefPct * 100)}% P/MDEF, +${avGainPct}% AV, ${shieldVal} Shield & ${otherZoneAllies.length} ally follow-up AA(s))!`);      break;
    }
    case 'dummy_vent': {
      spawnFx('aoe', unit, unit, '#94a3b8');
      const gained = gainTp(unit, sk.tpBoost ?? 90, true);
      if (gained > 0) {
        spawnPopup(unit, `+${Math.round(gained)}tp`, 'text-sky-300 font-extrabold text-xs', -26);
      }
      addLog('action', `${unit.name} vented charge (${skillLabel}).`);
      break;
    }
    case 'ub_aegis_cataclysm': {
      const targets = selectTargets(unit, 'nearest', unit.ub?.maxTargets ?? 3);
      const hasStun =
        typeof unit.ub?.hasStun === 'boolean'
          ? unit.ub.hasStun
          : Boolean(unit.ub?.desc && unit.ub.desc.toLowerCase().includes('stun'));
      const ubMult = unit.ub?.mult ?? 2.25;
      const stunSec = unit.ub?.stunSec ?? 1.1;
      const shieldHpPct = unit.ub?.shieldHpPct ?? 0.21;
      const tauntSec = unit.ub?.tauntDuration ?? 4.5;
      spawnFx('aoe', unit, targets[0] || unit, '#f59e0b');
      targets.forEach((t, idx) => {
        dealDamage(unit, t, ubMult, 'physical', {
          ccType: hasStun && idx === 0 ? 'stun' : null,
          ccDuration: stunSec,
        });
      });
      grantShield(unit, unit, unit.maxHp * shieldHpPct, 'ub_aegis_cataclysm', unit.ub?.shieldDuration ?? 20);
      unit.buffs.push({ type: 'taunt', val: 1, remaining: tauntSec });
      addLog(
        'ub',
        `★ ${unit.name} unleashed ${skillLabel} (AOE DMG${hasStun ? ', Stun' : ''}, Barrier & Taunt)!`
      );
      break;
    }    case 'ub_crimson_eclipse': {
      const [t] = selectTargets(unit, 'nearest', 1);
      if (t) {
        const atkPct = unit.ub?.atkPct ?? 0.20;
        const atkDur = unit.ub?.atkDurationSec ?? 6;
        const hits = unit.ub?.hits ?? 2;
        const hitInterval = unit.ub?.hitIntervalSec ?? 0.18;
        const perHitMult = unit.ub?.perHitMult ?? 1.35;
        const bonusCrit = unit.ub?.bonusCrit ?? 0.30;
        const leechPct = unit.ub?.leechPct ?? 0.45;
        unit.buffs.push({ type: 'atkUp', val: atkPct, remaining: atkDur });
        scheduleMultiHitWave(unit, hits, hitInterval, true, () => {
          if (!t.alive) return;
          spawnFx('slash', unit, t, '#ef4444');
          const d = dealDamage(unit, t, perHitMult, 'physical', { bonusCrit });
          if (d > 0 && unit.alive) {
            healUnit(unit, unit, d * leechPct, skillLabel);
          }
        });
        addLog('ub', `★ ${unit.name} executed ${skillLabel} (${hits}-hit wave) on ${t.name}!`);
      }
      break;
    }
    case 'ub_karina_crit_ward': {
      const allies = selectAllies(unit, 'all_allies');
      const critPct = Number(unit.ub?.critRatePct ?? 0.30);
      const shieldAmt = Number(unit.ub?.shieldAmount ?? ((unit.matk || 0) * (unit.ub?.shieldMult ?? 1.40)));
      const dur = Number(unit.ub?.durationSec ?? 18);
      for (const a of allies) {
        if (!a || !a.alive) continue;
        spawnFx('orb', unit, a, '#38bdf8');
        a.buffs.push({ type: 'critRateUp', val: critPct, remaining: dur });
        if (shieldAmt > 0) {
          grantMagicShield(unit, a, shieldAmt, 'ub_karina_crit_ward', dur);
        }
        spawnPopup(a, `+${Math.round(critPct * 100)}% CRIT`, 'text-amber-300 font-extrabold text-xs', -18);
      }
      addLog('ub', `★ ${unit.name} cast ${skillLabel}: +${Math.round(critPct * 100)}% Crit Rate & Shield to all allies for ${dur}s!`);
      break;
    }
    case 'karina_special_auto_role_buff': {
      const allies = selectAllies(unit, 'all_allies');
      const dur = Number(sk.durationSec ?? 12);
      const tankDefPct = Number(sk.tankDefPct ?? 0.25);
      const dpsDmgPct = Number(sk.dpsDmgPct ?? 0.20);
      const supTpGainPct = Number(sk.supportTpGainPct ?? 0.30);
      const supTpGrant = Number(sk.supportTpGrant ?? 80);
      for (const a of allies) {
        if (!a || !a.alive) continue;
        spawnFx('orb', unit, a, '#34d399');
        const zone = String(a.positionZone || '').toLowerCase();
        const isTank = zone === 'vanguard' || (a.maxHp >= 33000 && a.pdef >= 520);
        const isSupport = !isTank && (zone === 'support' || a.uid === unit.uid);
        if (isTank) {
          a.buffs.push({ type: 'pdefUp', val: tankDefPct, remaining: dur });
          a.buffs.push({ type: 'mdefUp', val: tankDefPct, remaining: dur });
          spawnPopup(a, `+${Math.round(tankDefPct * 100)}% P/MDEF`, 'text-sky-300 font-bold text-xs', -18);
        } else if (isSupport) {
          a.buffs.push({ type: 'tpGainUp', val: supTpGainPct, remaining: dur });
          if (supTpGrant > 0) gainTp(a, supTpGrant, true);
          spawnPopup(a, `+${Math.round(supTpGainPct * 100)}% TP GAIN`, 'text-emerald-300 font-bold text-xs', -18);
        } else {
          a.buffs.push({ type: 'physDmgUp', val: dpsDmgPct, remaining: dur });
          a.buffs.push({ type: 'magDmgUp', val: dpsDmgPct, remaining: dur });
          spawnPopup(a, `+${Math.round(dpsDmgPct * 100)}% P/MDMG`, 'text-amber-300 font-bold text-xs', -18);
        }
      }
      addLog('skill', `${unit.name} cast ${skillLabel} on all allies (0 DMG, ${dur}s role buffs).`);
      break;
    }
    case 'karina_skill1_surge': {
      const allies = selectAllies(unit, 'all_allies');
      const dur = Number(sk.durationSec ?? 12);
      const physPct = Number(sk.physDmgPct ?? 0.22);
      const magPct = Number(sk.magDmgPct ?? 0.22);
      const hastePct = Number(sk.allyHastePct ?? 0.50);
      for (const a of allies) {
        if (!a || !a.alive) continue;
        spawnFx('orb', unit, a, '#c084fc');
        if (physPct > 0) a.buffs.push({ type: 'physDmgUp', val: physPct, remaining: dur });
        if (magPct > 0) a.buffs.push({ type: 'magDmgUp', val: magPct, remaining: dur });
        if (a.uid !== unit.uid && hastePct > 0) {
          a.buffs.push({ type: 'haste', val: hastePct, remaining: dur });
          spawnPopup(a, `+${Math.round(hastePct * 100)}% AV SPD!`, 'text-purple-300 font-extrabold text-xs', -16);
        } else {
          spawnPopup(a, `+P/MDMG!`, 'text-amber-300 font-bold text-xs', -16);
        }
      }
      addLog('skill', `${unit.name} cast ${skillLabel} (+P/MDMG to all allies & +${Math.round(hastePct * 100)}% AV speed to allies except self for ${dur}s)!`);
      break;
    }
    case 'karina_skill2_front_blast': {
      const maxRange = Number(sk.range ?? 200);
      const mult = Number(sk.mult ?? 1.45);
      const kbPos = Number(sk.knockbackPos ?? 200);
      const frontTargets = selectTargets(unit, 'frontline_range', 99, maxRange);
      const mainTarget = frontTargets[0] || selectTargets(unit, 'nearest', 1)[0];
      if (frontTargets.length > 0) {
        for (let idx = 0; idx < frontTargets.length; idx++) {
          const ft = frontTargets[idx];
          if (!ft || !ft.alive) continue;
          const isMain = mainTarget && ft.uid === mainTarget.uid;
          spawnFx('beam', unit, ft, '#a855f7');
          dealDamage(unit, ft, mult, 'magical', {
            baseHitTp: idx === 0 ? (sk.baseHitTp ?? 110) : 0,
            label: skillLabel,
            knockbackPos: isMain ? kbPos : 0,
          });
        }
        addLog('skill', `${unit.name} cast ${skillLabel} on ${frontTargets.length} front target(s) (${kbPos} knockback on ${mainTarget?.name || 'main target'})!`);
      }
      break;
    }
    case 'ub_karina_crit_ward': {
      const allies = selectAllies(unit, 'all_allies');
      const critPct = Number(unit.ub?.critRatePct ?? 0.30);
      const shieldAmt = Number(unit.ub?.shieldAmount ?? ((unit.matk || 0) * (unit.ub?.shieldMult ?? 1.40)));
      const dur = Number(unit.ub?.durationSec ?? 18);
      for (const a of allies) {
        if (!a || !a.alive) continue;
        spawnFx('orb', unit, a, '#38bdf8');
        a.buffs.push({ type: 'critRateUp', val: critPct, remaining: dur });
        if (shieldAmt > 0) {
          grantMagicShield(unit, a, shieldAmt, 'ub_karina_crit_ward', dur);
        }
        spawnPopup(a, `+${Math.round(critPct * 100)}% CRIT`, 'text-amber-300 font-extrabold text-xs', -18);
      }
      addLog('ub', `★ ${unit.name} cast ${skillLabel}: +${Math.round(critPct * 100)}% Crit Rate & Shield to all allies for ${dur}s!`);
      break;
    }
    case 'karina_special_auto_role_buff': {
      const allies = selectAllies(unit, 'all_allies');
      const dur = Number(sk.durationSec ?? 12);
      const tankDefPct = Number(sk.tankDefPct ?? 0.25);
      const dpsDmgPct = Number(sk.dpsDmgPct ?? 0.20);
      const supTpGainPct = Number(sk.supportTpGainPct ?? 0.30);
      const supTpGrant = Number(sk.supportTpGrant ?? 80);
      for (const a of allies) {
        if (!a || !a.alive) continue;
        spawnFx('orb', unit, a, '#34d399');
        const zone = String(a.positionZone || '').toLowerCase();
        const isTank = zone === 'vanguard' || (a.maxHp >= 33000 && a.pdef >= 520);
        const isSupport = !isTank && (zone === 'support' || a.uid === unit.uid);
        if (isTank) {
          a.buffs.push({ type: 'pdefUp', val: tankDefPct, remaining: dur });
          a.buffs.push({ type: 'mdefUp', val: tankDefPct, remaining: dur });
          spawnPopup(a, `+${Math.round(tankDefPct * 100)}% P/MDEF`, 'text-sky-300 font-bold text-xs', -18);
        } else if (isSupport) {
          a.buffs.push({ type: 'tpGainUp', val: supTpGainPct, remaining: dur });
          if (supTpGrant > 0) gainTp(a, supTpGrant, true);
          spawnPopup(a, `+${Math.round(supTpGainPct * 100)}% TP GAIN`, 'text-emerald-300 font-bold text-xs', -18);
        } else {
          a.buffs.push({ type: 'physDmgUp', val: dpsDmgPct, remaining: dur });
          a.buffs.push({ type: 'magDmgUp', val: dpsDmgPct, remaining: dur });
          spawnPopup(a, `+${Math.round(dpsDmgPct * 100)}% P/MDMG`, 'text-amber-300 font-bold text-xs', -18);
        }
      }
      addLog('skill', `${unit.name} cast ${skillLabel} on all allies (0 DMG, ${dur}s role buffs).`);
      break;
    }
    case 'karina_skill1_surge': {
      const allies = selectAllies(unit, 'all_allies');
      const dur = Number(sk.durationSec ?? 12);
      const physPct = Number(sk.physDmgPct ?? 0.22);
      const magPct = Number(sk.magDmgPct ?? 0.22);
      const hastePct = Number(sk.allyHastePct ?? 0.50);
      for (const a of allies) {
        if (!a || !a.alive) continue;
        spawnFx('orb', unit, a, '#c084fc');
        if (physPct > 0) a.buffs.push({ type: 'physDmgUp', val: physPct, remaining: dur });
        if (magPct > 0) a.buffs.push({ type: 'magDmgUp', val: magPct, remaining: dur });
        if (a.uid !== unit.uid && hastePct > 0) {
          a.buffs.push({ type: 'haste', val: hastePct, remaining: dur });
          spawnPopup(a, `+${Math.round(hastePct * 100)}% AV SPD!`, 'text-purple-300 font-extrabold text-xs', -16);
        } else {
          spawnPopup(a, `+P/MDMG!`, 'text-amber-300 font-bold text-xs', -16);
        }
      }
      addLog('skill', `${unit.name} cast ${skillLabel} (+P/MDMG to all allies & +${Math.round(hastePct * 100)}% AV speed to allies except self for ${dur}s)!`);
      break;
    }
    case 'karina_skill2_front_blast': {
      const maxRange = Number(sk.range ?? 200);
      const mult = Number(sk.mult ?? 1.45);
      const kbPos = Number(sk.knockbackPos ?? 200);
      const frontTargets = selectTargets(unit, 'frontline_range', 99, maxRange);
      const mainTarget = frontTargets[0] || selectTargets(unit, 'nearest', 1)[0];
      if (frontTargets.length > 0) {
        for (let idx = 0; idx < frontTargets.length; idx++) {
          const ft = frontTargets[idx];
          if (!ft || !ft.alive) continue;
          const isMain = mainTarget && ft.uid === mainTarget.uid;
          spawnFx('beam', unit, ft, '#a855f7');
          dealDamage(unit, ft, mult, 'magical', {
            baseHitTp: idx === 0 ? (sk.baseHitTp ?? 110) : 0,
            label: skillLabel,
            knockbackPos: isMain ? kbPos : 0,
          });
        }
        addLog('skill', `${unit.name} cast ${skillLabel} on ${frontTargets.length} front target(s) (${kbPos} knockback on ${mainTarget?.name || 'main target'})!`);
      }
      break;
    }
    case 'ub_christina_number_avalon': {
      const [t] = selectTargets(unit, 'nearest', 1);
      const immuneSec = unit.ub?.immuneSec ?? 4;
      unit.buffs.push({ type: 'physImmune', val: 1, remaining: immuneSec });
      spawnPopup(unit, `PHYS IMMUNE (${immuneSec}s)`, 'text-amber-300 font-extrabold text-xs', -24);
      if (t) {
        spawnFx('slash', unit, t, '#f59e0b');
        const d = dealDamage(unit, t, unit.ub?.mult ?? 4, 'physical', {
          guaranteedHit: true,
          guaranteedCrit: true,
          ignoreShields: Boolean(unit.ub?.ignoreShields),
        });
        addLog(
          'ub',
          `★ ${unit.name} unleashed ${skillLabel} on ${t.name} for ${d} GUARANTEED CRIT DMG${unit.ub?.ignoreShields ? ' (SHIELD-PIERCE)' : ''} (+${immuneSec}s Physical Immunity)!`
        );
      }
      break;
    }    case 'ub_neneka_mirror_field': {
      const fieldRange = unit.ub?.fieldRange ?? 400;
      const fieldDur = unit.ub?.fieldDuration ?? 18;
      const matkPct = unit.ub?.matkPct ?? 0.40;
      const tpGainPct = unit.ub?.tpGainPct ?? 0.30;
      // Refresh or create Magic ATK + TP Gain Rate field centered on Neneka
      if (!Array.isArray(battle.fields)) battle.fields = [];
      const existingField = battle.fields.find((f) => f.sourceUid === unit.uid);
      if (existingField) {
        existingField.x = unit.posX ?? 0;
        existingField.range = fieldRange;
        existingField.remaining = fieldDur;
        existingField.matkPct = matkPct;
        existingField.tpGainPct = tpGainPct;
      } else {
        battle.fields.push({
          id: `field_${unit.uid}`,
          sourceUid: unit.uid,
          side: unit.side,
          label: skillLabel,
          x: unit.posX ?? 0,
          range: fieldRange,
          remaining: fieldDur,
          matkPct,
          tpGainPct,
        });
      }

      // Summon a clone, or heal existing clone by 50% Max HP while refreshing the zone
      const dir = unit.side === 'player' ? 1 : -1;
      const cloneX = Math.max(-920, Math.min(920, (unit.posX ?? 0) + dir * 65));
      const existingClone = battle.units.find((u) => u.isSummon && u.summonerUid === unit.uid && u.alive);
      if (existingClone) {
        const halfHeal = Math.round(existingClone.maxHp * 0.5);
        const beforeHp = existingClone.hp;
        existingClone.hp = Math.min(existingClone.maxHp, existingClone.hp + halfHeal);
        const actualHeal = existingClone.hp - beforeHp;
        spawnFx('aoe', unit, existingClone, '#e879f9');
        spawnPopup(existingClone, `+${actualHeal}`, 'pcrd-num-heal font-mono-num text-xl sm:text-2xl', -20);
      } else {
        const clone = createCombatUnit(unit.templateId, unit.side, unit.slotIndex + 0.35);
        clone.name = `${unit.name.split(' ')[0]} (Clone)`;
        clone.isSummon = true;
        clone.summonerUid = unit.uid;
        clone.posX = cloneX;
        clone.visualX = Math.max(10, Math.min(90, 50 + (cloneX / 1000) * 40));
        clone.targetVisualX = clone.visualX;
        clone.facingDir = unit.facingDir ?? dir;
        battle.units.push(clone);
        spawnFx('aoe', unit, clone, '#e879f9');
        spawnPopup(clone, 'MIRROR CLONE!', 'text-fuchsia-300 font-extrabold text-xs', -22);
      }

      spawnFx('aoe', unit, unit, '#c084fc');
      spawnPopup(unit, `MIRROR FIELD (${fieldDur}s)`, 'text-fuchsia-200 font-extrabold text-xs', -26);
      addLog(
        'ub',
        `★ ${unit.name} cast ${skillLabel} — summoned a Mirror Clone and deployed a ${fieldRange}-range +${Math.round(matkPct * 100)}% MATK / +${Math.round(tpGainPct * 100)}% TP Gain field (${fieldDur}s)!`
      );
      break;
    }
    case 'ub_nozomi_idol_stage': {
      const allies = selectAllies(unit, 'all_allies');
      const allyPatk = unit.ub?.patkPct ?? 0.28;
      const allyBuffDur = unit.ub?.buffDurationSec ?? 10;
      const defPct = unit.ub?.defPct ?? 0.45;
      const tauntDur = unit.ub?.tauntDuration || 10;
      const tauntRange = unit.ub?.tauntRange || 250;
      for (const a of allies) {
        spawnFx('orb', unit, a, '#facc15');
        a.buffs.push({ type: 'patkUp', val: allyPatk, remaining: allyBuffDur });
      }
      unit.buffs.push({ type: 'defUp', val: defPct, remaining: tauntDur });
      unit.buffs.push({ type: 'taunt', val: 1, remaining: tauntDur, range: tauntRange });
      spawnPopup(unit, 'TAUNT & +DEF!', 'text-amber-300 font-extrabold text-xs', -22);
      addLog('ub', `★ ${unit.name} activated ${skillLabel} (+PATK to allies, +PDEF/MDEF & ${tauntRange}-range Taunt for ${tauntDur}s)!`);
      break;
    }
    case 'ub_llima_frontline_aoe': {
      const lineTargets = selectTargets(unit, 'all_enemies')
        .filter((t) => t && t.alive)
        .sort((a, b) => Math.abs((a.posX ?? 0) - (unit.posX ?? 0)) - Math.abs((b.posX ?? 0) - (unit.posX ?? 0)));
      const mult = unit.ub?.mult ?? 2.35;
      const defPct = unit.ub?.defPct ?? 0.45;
      const defDur = unit.ub?.defDurationSec ?? 12;
      lineTargets.forEach((t, idx) => {
        if (!t.alive) return;
        spawnFx('slash', unit, t, '#f472b6');
        const damageMultFactor = Math.max(0, 1 - 0.2 * idx);
        dealDamage(unit, t, mult * damageMultFactor, 'physical');
      });
      unit.buffs.push({ type: 'pdefUp', val: defPct, remaining: defDur });

      // Exit off-screen after UB, wait for next action gauge, then rejoin and cast Skill 1
      unit.exitedForUbRejoin = true;
      unit.rejoinActionGauge = 0;
      unit.rejoinCastSkill1OnArrival = false;
      unit.enteringBattle = false;
      unit.actionPhase = 'IDLE';
      unit.queuedAction = null;
      unit.phaseTimer = 0;
      unit.phaseDuration = 0;
      unit.actionGauge = 0;
      unit.activeAnimKey = 'idle';
      unit.animProgress = 0;
      unit.lungeOffset = 0;
      unit.knockbackOffset = 0;
      unit.inOpening = Array.isArray(unit.openingLoop) && unit.openingLoop.length > 0;
      unit.loopIndex = 0;
      unit.posX = unit.side === 'player' ? -1350 : 1350;
      unit.visualX = unit.side === 'player' ? -22 : 122;
      unit.targetVisualX = unit.visualX;
      unit.animState = 'idle';

      addLog('ub', `🐑 ${unit.name} hit ${lineTargets.length} target(s) in a line (-20% per hit) and exited to rejoin on her next action with Skill 1!`);
      break;
    }
    case 'ub_phantom_severance': {
      const [t] = selectTargets(unit, 'lowest_hp', 1);
      if (t) {
        const mult = unit.ub?.mult ?? 2.90;
        const bonusCrit = unit.ub?.bonusCrit ?? 0.30;
        const silenceSec = unit.ub?.silenceSec ?? 2.0;
        const shredPct = unit.ub?.shredPct ?? 0.30;
        const shredDur = unit.ub?.shredDurationSec ?? 6;
        moveUnitToTarget(unit, t, { offset: 68, behind: true, fxColor: '#22d3ee', popup: 'SHADOW BLINK!' });
        spawnFx('beam', unit, t, '#22d3ee');
        const d = dealDamage(unit, t, mult, 'physical', {
          bonusCrit,
          ccType: 'silence',
          ccDuration: silenceSec,
        });
        if (t.alive) {
          t.debuffs.push({ type: 'defDown', val: shredPct, remaining: shredDur });
        }
        addLog('ub', `★ ${unit.name} struck ${t.name} with ${skillLabel} for ${d} DMG (-${Math.round(shredPct * 100)}% DEF & Silence)!`);
      }
      break;
    }
    case 'ub_tamaki_cat_strike': {
      const [t] = selectTargets(unit, 'highest_matk', 1);
      if (t) {
        const mult = unit.ub?.mult ?? 3.05;
        const bonusCrit = unit.ub?.bonusCrit ?? 0.30;
        const shredDur = unit.ub?.shredDurationSec ?? 6;
        moveUnitToTarget(unit, t, { offset: 68, fxColor: '#c084fc', popup: 'POUNCE!', popupClass: 'text-purple-300 font-extrabold text-xs' });
        spawnFx('beam', unit, t, '#c084fc');
        const d = dealDamage(unit, t, mult, 'physical', {
          bonusCrit,
        });
        if (t.alive) {
          t.debuffs.push({ type: 'matkDown', val: unit.ub?.matkShredPct ?? 0.28, remaining: shredDur });
          spawnPopup(t, '-MATK', 'text-purple-300 font-bold text-xs', -22);
        }
        addLog('ub', `★ ${unit.name} unleashed ${skillLabel} on ${t.name} for ${d} DMG & -MATK!`);
      }
      break;
    }    case 'ub_dawnstar_judgment': {
      const targets = selectTargets(unit, 'nearest', unit.ub?.maxTargets || 2);
      const dmgMult = unit.ub?.mult ?? 2.50;
      const healMult = unit.ub?.healMult ?? 1.05;
      const shieldMult = unit.ub?.shieldMult ?? 0.375;
      targets.forEach((t) => {
        spawnFx('beam', unit, t, '#fbbf24');
        dealDamage(unit, t, dmgMult, 'magical');
      });
      const allies = selectAllies(unit, 'all_allies');
      allies.forEach((a) => {
        healUnit(unit, a, unit.matk * healMult, skillLabel);
        grantShield(unit, a, unit.matk * shieldMult, 'ub_dawnstar_judgment', unit.ub?.shieldDuration || 9);
      });
      addLog('ub', `★ ${unit.name} invoked ${skillLabel} (Light strike + team heal & shield)!`);
      break;
    }
    case 'ub_hourglass_paradox': {
      const allies = selectAllies(unit, 'all_allies');
      const hastePct = unit.ub?.hastePct ?? 0.25;
      const hasteDur = unit.ub?.hasteDurationSec ?? 6;
      const tpGrant = unit.ub?.tpGrant ?? 220;
      const slowPct = unit.ub?.slowPct ?? 0.25;
      const slowDur = unit.ub?.slowDurationSec ?? 5;
      const shredPct = unit.ub?.shredPct ?? 0.22;
      const shredDur = unit.ub?.shredDurationSec ?? 5;
      allies.forEach((a) => {
        a.buffs.push({ type: 'haste', val: hastePct, remaining: hasteDur });
        gainTp(a, tpGrant, true);
        spawnFx('orb', unit, a, '#c084fc');
      });
      const enemies = selectTargets(unit, 'all_enemies');
      enemies.forEach((e) => {
        e.debuffs.push({ type: 'slow', val: slowPct, remaining: slowDur });
        e.debuffs.push({ type: 'mdefDown', val: shredPct, remaining: shredDur });
      });
      addLog('ub', `★ ${unit.name} warped time with ${skillLabel} (+Haste & +${tpGrant} TP to allies, Slow/MDEF break to foes)!`);
      break;
    }
    case 'ub_cataclysmic_meteor': {
      const enemies = selectTargets(unit, 'all_enemies');
      const mult = unit.ub?.mult ?? 2.40;
      const bonusCrit = unit.ub?.bonusCrit ?? 0.30;
      const shredPct = unit.ub?.shredPct ?? 0.25;
      const shredDur = unit.ub?.shredDurationSec ?? 6;
      const burnVal = unit.ub?.burnVal ?? 0.04;
      const burnDur = Math.max(1, Number(unit.ub?.burnDuration) || 5);
      const zoneRange = unit.ub?.fieldRange || 240;
      const anchorEnemy = enemies.find((e) => e && e.alive) || enemies[0] || null;
      const impactX = anchorEnemy && typeof anchorEnemy.posX === 'number'
        ? anchorEnemy.posX
        : (unit.side === 'player' ? 220 : -220);

      enemies.forEach((e) => {
        spawnFx('aoe', unit, e, '#f97316');
        dealDamage(unit, e, mult, 'magical', { bonusCrit });
        if (e.alive) {
          e.debuffs.push({ type: 'mdefDown', val: shredPct, remaining: shredDur });
        }
      });

      if (!Array.isArray(battle.fields)) battle.fields = [];
      const fieldId = `burn_field_${unit.uid}`;
      const existingBurnField = battle.fields.find((f) => f.id === fieldId);
      if (existingBurnField) {
        existingBurnField.kind = 'burn';
        existingBurnField.sourceUid = unit.uid;
        existingBurnField.side = unit.side;
        existingBurnField.label = 'Scorch Zone';
        existingBurnField.x = impactX;
        existingBurnField.range = zoneRange;
        existingBurnField.remaining = burnDur;
        existingBurnField.burnVal = burnVal;
      } else {
        battle.fields.push({
          id: fieldId,
          kind: 'burn',
          sourceUid: unit.uid,
          side: unit.side,
          label: 'Scorch Zone',
          x: impactX,
          range: zoneRange,
          remaining: burnDur,
          burnVal,
        });
      }

      addLog('ub', `★ ${unit.name} dropped ${skillLabel}, leaving a burning zone for ${burnDur}s!`);
      break;
    }
    case 'ub_kyouka_cosmo_flash': {
      const [t] = selectTargets(unit, 'nearest', 1);
      if (t) {
        const totalMult = unit.ub?.mult ?? 3.25;
        const hits = Math.max(1, Math.round(unit.ub?.hits ?? 1));
        const perHitMult = totalMult / hits;
        const hitInterval = unit.ub?.hitIntervalSec ?? 0.15;
        const bonusCrit = unit.ub?.bonusCrit ?? 0.30;
        const critOverride = unit.ub?.critMultOverride || 4.0;

        if (hits > 1) {
          let cosmoPulseIndex = 0;
          scheduleMultiHitWave(unit, hits, hitInterval, true, () => {
            const currentPulse = cosmoPulseIndex++;
            if (battle.cutscene && battle.cutscene.casterUid === unit.uid) {
              battle.cutscene.volleyPulse = currentPulse + 1;
              battle.cutscene.volleyPulseAge = 0;
              battle.cutscene.dimensionRemaining = Math.max(battle.cutscene.dimensionRemaining || 0, 0.55);
            }
            if (!t.alive) return;
            spawnFx('beam', unit, t, '#38bdf8');
            dealDamage(unit, t, perHitMult, 'magical', {
              bonusCrit,
              critMultOverride: critOverride,
            });
          });
          addLog('ub', `★ ${unit.name} unleashed ${skillLabel} (${hits}-hit wave, x${critOverride} Crit Multiplier) on ${t.name}!`);
        } else {
          if (battle.cutscene && battle.cutscene.casterUid === unit.uid) {
            battle.cutscene.volleyPulse = 1;
            battle.cutscene.volleyPulseAge = 0;
            battle.cutscene.dimensionRemaining = Math.max(battle.cutscene.dimensionRemaining || 0, 0.55);
          }
          spawnFx('beam', unit, t, '#38bdf8');
          const d = dealDamage(unit, t, totalMult, 'magical', {
            bonusCrit,
            critMultOverride: critOverride,
          });
          addLog('ub', `★ ${unit.name} unleashed ${skillLabel} on ${t.name} for ${d} MATK DMG (x${critOverride} Crit Multiplier)!`);
        }
      }
      break;
    }
    case 'ub_tsumugi_capture_web': {
      const maxRange = unit.ub?.range || 900;
      const shiftAmt = unit.ub?.shiftRange || 300;
      const stunSec = unit.ub?.stunSec || 2.5;
      const mult = unit.ub?.mult ?? 2.15;
      const targets = selectTargets(unit, 'frontline_range', 99, maxRange);

      for (const t of targets) {
        spawnFx('slash', unit, t, '#fb7185');
        dealDamage(unit, t, mult, 'physical', {
          ccType: 'stun',
          ccDuration: stunSec,
        });
      }

      const livingInRange = targets.filter((t) => t.alive && typeof t.posX === 'number');
      if (livingInRange.length > 0) {
        const nearest = livingInRange[0];
        const farthest = livingInRange[livingInRange.length - 1];

        displaceUnit(unit, nearest, shiftAmt, {
          knockbackPx: 55,
          ccDuration: 0,
          sourceName: unit.name,
          silentPopup: true,
        });
        spawnPopup(nearest, `PUSH ${shiftAmt}!`, 'text-amber-300 font-extrabold text-xs', -24);

        if (farthest.uid !== nearest.uid) {
          displaceUnit(unit, farthest, -shiftAmt, {
            knockbackPx: 55,
            ccDuration: 0,
            sourceName: unit.name,
            silentPopup: true,
          });
          spawnPopup(farthest, `PULL ${shiftAmt}!`, 'text-rose-300 font-extrabold text-xs', -24);
        }
      }

      addLog('ub', `★ ${unit.name} unleashed ${skillLabel} (${targets.length} enemy(s) in ${maxRange} range, ${stunSec}s Stun, Pull farthest ${shiftAmt} / Push nearest ${shiftAmt})!`);
      break;
    }
    case 'ub_tempest_piercer': {
      const targets = selectTargets(unit, 'nearest', unit.ub?.maxTargets ?? 2);
      const mult = unit.ub?.mult ?? 3.10;
      const bonusCrit = unit.ub?.bonusCrit ?? 0.30;
      targets.forEach((t) => {
        spawnFx('beam', unit, t, '#34d399');
        dealDamage(unit, t, mult, 'physical', { bonusCrit });
      });
      addLog('ub', `★ ${unit.name} fired ${skillLabel} for massive piercing physical damage!`);
      break;
    }
    case 'ub_monica_frontline_aoe': {
      const maxRange = unit.ub?.range ?? 720;
      const mult = unit.ub?.mult ?? 1.45;
      const targets = selectTargets(unit, 'frontline_range', 99, maxRange);
      targets.forEach((t) => {
        spawnFx('slash', unit, t, '#c084fc');
        dealDamage(unit, t, mult, 'physical');
      });
      addLog('ub', `★ ${unit.name} unleashed ${skillLabel} across ${targets.length} enemy(s) in ${maxRange} range!`);
      break;
    }    case 'ub_ninon_frontline_aoe': {      const maxRange = unit.ub?.range || 750;
      const hits = unit.ub?.hits || 4;
      const perHitMult = unit.ub?.perHitMult || 0.64;
      const targets = selectTargets(unit, 'frontline_range', 99, maxRange);
      scheduleMultiHitWave(unit, hits, 0.16, true, () => {
        for (const t of targets) {
          if (!t.alive) continue;
          spawnFx('slash', unit, t, '#f97316');
          dealDamage(unit, t, perHitMult, 'physical');
        }
      });
      addLog(
        'ub',
        `★ ${unit.name} unleashed ${skillLabel} (${hits}-hit barrage) across ${targets.length} enemy(s) in ${maxRange} range!`
      );
      break;
    }
    case 'ub_rino_arrow_rain': {
      const maxRange = unit.ub?.range || 1150;
      const hits = unit.ub?.hits || 4;
      const hitInterval = unit.ub?.hitIntervalSec ?? 0.16;
      const perHitMult = unit.ub?.perHitMult || 0.72;
      const critMultOverride = unit.ub?.critMultOverride || 3;
      const targets = selectTargets(unit, 'frontline_range', 99, maxRange);
      let volleyIndex = 0;
      scheduleMultiHitWave(unit, hits, hitInterval, true, () => {
        const currentVolley = volleyIndex++;
        if (battle.cutscene && battle.cutscene.customCutsceneStyle === 'rino_arrow_rain') {
          battle.cutscene.volleyPulse = currentVolley + 1;
          battle.cutscene.volleyPulseAge = 0;
          battle.cutscene.dimensionRemaining = Math.max(battle.cutscene.dimensionRemaining || 0, 0.55);
        }
        for (const t of targets) {
          if (!t.alive) continue;
          spawnFx('aoe', unit, t, '#fb7185');
          dealDamage(unit, t, perHitMult, 'physical', {
            critMultOverride,
          });
        }
      });
      addLog(
        'ub',
        `★ ${unit.name} unleashed ${skillLabel} (${hits}-hit volley, ${critMultOverride}x Crit DMG) across ${targets.length} enemy(s) in ${maxRange} range!`
      );
      break;
    }
    case 'ub_lyra_piercing_arrow': {
      const maxRange = unit.ub?.range ?? 1400;
      const baseMult = unit.ub?.mult ?? 3.1;
      const falloffPerHit = unit.ub?.falloffPerHit ?? 0.2;
      const bonusCrit = unit.ub?.bonusCrit ?? 0.3;
      const ubMarkStacks = unit.ub?.markStacks ?? 5;
      if (battle.cutscene && battle.cutscene.casterUid === unit.uid) {
        battle.cutscene.volleyPulse = 1;
        battle.cutscene.volleyPulseAge = 0;
        battle.cutscene.dimensionRemaining = Math.max(battle.cutscene.dimensionRemaining || 0, 0.75);
      }
      const targets = selectTargets(unit, 'frontline_range', 99, maxRange)
        .filter((t) => t && t.alive)
        .sort((a, b) => Math.abs((a.posX ?? 0) - (unit.posX ?? 0)) - Math.abs((b.posX ?? 0) - (unit.posX ?? 0)));

      targets.forEach((t, idx) => {
        if (!t.alive) return;
        const dmgScale = Math.max(0.2, 1 - falloffPerHit * idx);
        spawnFx('aoe', unit, t, '#4ade80');
        dealDamage(unit, t, baseMult * dmgScale, 'physical', {
          bonusCrit,
          isSkillOrUb: true,
          markStacks: ubMarkStacks,
        });
      });

      addLog(
        'ub',
        `★ ${unit.name} fired ${skillLabel} in a straight line across ${targets.length} enemy(s) with ${(falloffPerHit * 100).toFixed(0)}% per-hit falloff!`
      );
      break;
    }    case 'ub_inori_forge_breaker': {
      const [t] = selectTargets(unit, 'nearest', 1);
      if (t) {
        const burnSec = Math.round(unit.ub?.burnDuration || 4);
        const stunSec = unit.ub?.stunSec || 4.0;
        const kbPos = unit.ub?.knockbackPos || 1400;
        const kbPx = unit.ub?.knockbackPx || 65;
        spawnFx('aoe', unit, t, '#f97316');
        const d = dealDamage(unit, t, unit.ub?.mult || 2.85, 'physical', {
          knockbackPos: kbPos,
          knockbackPx: kbPx,
          knockbackDuration: 0.65,
          silentDisplacementPopup: true,
          ccType: 'stun',
          ccDuration: stunSec,
        });
        if (t.alive) {
          t.debuffs.push({
            type: 'burn',
            sourceUid: unit.uid,
            damageType: unit.damageType === 'magical' ? 'magical' : 'physical',
            val: 0.04,
            remaining: burnSec,
            tickTimer: 1.0,
          });
          spawnPopup(t, `LAUNCH ${kbPos}!`, 'text-orange-300 font-extrabold text-xs', -26);
        }
        addLog(
          'ub',
          `★ ${unit.name} crushed ${t.name} with ${skillLabel} for ${d} DMG (Burn ${burnSec}s, Stun ${stunSec}s & Knockback ${kbPos})!`
        );
      }
      break;
    }
    case 'ub_sanctuary_dew': {
      const allies = selectAllies(unit, 'all_allies');
      const healMult = unit.ub?.healMult ?? 1.90;
      const shieldMult = unit.ub?.shieldMult ?? 0.825;
      allies.forEach((a) => {
        spawnFx('orb', unit, a, '#2dd4bf');
        healUnit(unit, a, unit.matk * healMult, skillLabel);
        grantShield(unit, a, unit.matk * shieldMult, 'ub_sanctuary_dew', unit.ub?.shieldDuration || 20);
        a.debuffs = a.debuffs.filter((d) => d?.nonRemovable || !['burn', 'poison', 'bleed', 'windShear', 'defDown', 'mdefDown', 'slow', 'silence'].includes(d.type));      });
      addLog('ub', `★ ${unit.name} blessed the team with ${skillLabel} (Mass heal, barrier & cleanse)!`);
      break;
    }
    case 'buff_self_taunt_pdef': {
      const tauntDur = sk.durationSec ?? sk.tauntDuration ?? 12;
      const tauntRange = sk.tauntRange ?? 999;
      const pdefPct = sk.pdefPct ?? 0.40;
      spawnFx('aoe', unit, unit, '#f472b6');
      unit.buffs.push({ type: 'pdefUp', val: pdefPct, remaining: tauntDur });
      unit.buffs.push({ type: 'taunt', val: 1, remaining: tauntDur, range: tauntRange });
      spawnPopup(unit, 'TAUNT & +PDEF!', 'text-pink-300 font-extrabold text-xs', -20);
      addLog('skill', `${unit.name} activated ${skillLabel} (Taunt all & +${Math.round(pdefPct * 100)}% PDEF for ${tauntDur}s)!`);
      break;
    }
    case 'buff_self_mdef': {
      const mdefPct = sk.mdefPct ?? 0.40;
      const dur = sk.durationSec ?? 12;
      spawnFx('aoe', unit, unit, '#c084fc');
      unit.buffs.push({ type: 'mdefUp', val: mdefPct, remaining: dur });
      spawnPopup(unit, `+${Math.round(mdefPct * 100)}% MDEF!`, 'text-purple-300 font-extrabold text-xs', -20);
      addLog('skill', `${unit.name} activated ${skillLabel} (+${Math.round(mdefPct * 100)}% MDEF for ${dur}s)!`);
      break;
    }
    case 'ub_kuki_succubus_ward': {
      const healFlatBase = unit.ub?.healFlatBase ?? 600;
      const healMatkMult = unit.ub?.healMatkMult ?? 1.25;
      const rawHeal = healFlatBase + healMatkMult * (unit.matk || 0);
      const shieldAmount = unit.ub?.shieldAmount ?? ((unit.matk || unit.maxHp * 0.12) * (unit.ub?.shieldMult ?? 1.80));
      const shieldDur = unit.ub?.shieldDuration ?? 15;
      const magicRedPct = unit.ub?.magicDmgReductionPct ?? 0.25;
      const magicRedDur = unit.ub?.magicDmgReductionDur ?? 15;

      spawnFx('aoe', unit, unit, '#e879f9');
      if (rawHeal > 0) {
        healUnit(unit, unit, rawHeal, skillLabel);
      }
      grantMagicShield(unit, unit, shieldAmount, 'ub_kuki_succubus_ward', shieldDur);
      if (magicRedPct > 0) {
        unit.buffs.push({ type: 'magicDmgReduction', val: magicRedPct, remaining: magicRedDur });
      }
      addLog('ub', `★ ${unit.name} unleashed ${skillLabel} (Self Heal, Magic Absorb Barrier & Magic DMG Reduction)!`);
      break;
    }
    case 'phys_aoe_low_hp_scale': {
      const maxRange = sk.range ?? 500;
      const baseMult = sk.mult ?? 1.55;
      const floorPct = Math.max(0.01, Math.min(0.99, sk.lowHpFloorPct ?? 0.10));
      const maxBonusMult = Math.max(1.0, sk.maxLowHpBonusMult ?? 2.0);
      const hpPct = Math.max(0, Math.min(1, (unit.hp || 0) / Math.max(1, unit.maxHp || 1)));
      const missingSpan = Math.max(0, 1 - floorPct);
      const lowHpProgress = missingSpan > 0 ? Math.max(0, Math.min(1, (1 - hpPct) / missingSpan)) : 0;
      const lowHpScale = 1 + (maxBonusMult - 1) * lowHpProgress;
      const targets = selectTargets(unit, 'frontline_range', 99, maxRange);
      for (const t of targets) {
        if (!t.alive) continue;
        spawnFx('slash', unit, t, '#fb7185');
        dealDamage(unit, t, baseMult * lowHpScale, 'physical', {
          baseHitTp: sk.baseHitTp ?? 115,
          label: skillLabel,
        });
      }
      addLog('skill', `${unit.name} unleashed ${skillLabel} (${lowHpScale.toFixed(2)}x low-HP scale) across ${targets.length} enemy(s)!`);
      break;
    }
    case 'ally_nearest_tp_cleanse_extend': {
      const allies = getLivingUnits(unit.side).filter((a) => !a.enteringBattle && !a.hiddenUntilLateEntry && !a.exitedForUbRejoin);
      const otherAllies = allies.filter((a) => a.uid !== unit.uid);
      const candidatePool = otherAllies.length > 0 ? otherAllies : allies;
      const sortedNearest = [...candidatePool].sort(
        (a, b) => Math.abs((a.posX ?? 0) - (unit.posX ?? 0)) - Math.abs((b.posX ?? 0) - (unit.posX ?? 0))
      );
      const targetAlly = otherAllies.length > 0 ? sortedNearest[0] : (allies.length === 0 ? unit : null);
      if (targetAlly) {
        const flatTpPct = sk.tpGrantFlatPct ?? 0.50;
        const flatTpAmt = Math.round((typeof MAX_TP === 'number' ? MAX_TP : 1000) * flatTpPct);
        const extendRatio = sk.buffExtendRatio ?? 0.50;
        spawnFx('orb', unit, targetAlly, '#38bdf8');
        if (flatTpAmt > 0 && !targetAlly.isSummon) {
          const beforeTp = targetAlly.tp;
          targetAlly.tp = Math.min(MAX_TP, targetAlly.tp + flatTpAmt);
          const actualFlat = Math.round(targetAlly.tp - beforeTp);
          targetAlly.statsTracked.tpGained += actualFlat;
          if (actualFlat > 0) {
            spawnPopup(targetAlly, `+${actualFlat} TP`, 'pcrd-num-tp font-mono-num text-base sm:text-lg', -42);
          }
        }
        if (Array.isArray(targetAlly.debuffs)) {
          targetAlly.debuffs = targetAlly.debuffs.filter((d) => Boolean(d?.nonRemovable));
        }
        if (Array.isArray(targetAlly.buffs) && extendRatio > 0) {
          for (const b of targetAlly.buffs) {
            if (typeof b.remaining === 'number' && b.remaining < 500) {
              b.remaining = b.remaining * (1 + extendRatio);
            }
          }
        }
        spawnPopup(targetAlly, 'CLEANSED & +BUFF DUR!', 'text-sky-300 font-extrabold text-xs', -20);
        addLog('skill', `${unit.name} used ${skillLabel} on ${targetAlly.name} (+${Math.round(flatTpPct * 100)}% flat TP, cleansed debuffs & +${Math.round(extendRatio * 100)}% buff duration)!`);
      }
      break;
    }
    case 'ub_serena_low_hp_aoe_buff': {
      const maxRange = unit.ub?.range ?? 900;
      const baseMult = unit.ub?.mult ?? 2.35;
      const floorPct = Math.max(0.01, Math.min(0.99, unit.ub?.lowHpFloorPct ?? 0.10));
      const maxBonusMult = Math.max(1.0, unit.ub?.maxLowHpBonusMult ?? 2.0);
      const hpPct = Math.max(0, Math.min(1, (unit.hp || 0) / Math.max(1, unit.maxHp || 1)));
      const missingSpan = Math.max(0, 1 - floorPct);
      const lowHpProgress = missingSpan > 0 ? Math.max(0, Math.min(1, (1 - hpPct) / missingSpan)) : 0;
      const lowHpScale = 1 + (maxBonusMult - 1) * lowHpProgress;
      const targets = selectTargets(unit, 'frontline_range', 99, maxRange);
      for (const t of targets) {
        if (!t.alive) continue;
        spawnFx('slash', unit, t, '#f43f5e');
        dealDamage(unit, t, baseMult * lowHpScale, 'physical');
      }
      const allyAtkPct = unit.ub?.allyAtkPct ?? 0.25;
      const buffDur = unit.ub?.buffDurationSec ?? 12;
      const excludeSelf = unit.ub?.excludeSelfBuff !== false;
      const allies = selectAllies(unit, 'all_allies').filter((a) => !excludeSelf || a.uid !== unit.uid);
      for (const a of allies) {
        spawnFx('orb', unit, a, '#facc15');
        a.buffs.push({ type: 'atkUp', val: allyAtkPct, remaining: buffDur });
        spawnPopup(a, `+${Math.round(allyAtkPct * 100)}% P/M DMG!`, 'text-amber-300 font-bold text-xs', -14);
      }
      addLog('ub', `★ ${unit.name} unleashed ${skillLabel} (${lowHpScale.toFixed(2)}x low-HP AoE DMG & +${Math.round(allyAtkPct * 100)}% P/M DMG to ${allies.length} ally(s))!`);
      break;
    }
    case 'mag_target_aoe_atk_down': {
      const [anchor] = selectTargets(unit, 'nearest', 1);
      if (anchor) {
        const aoeRadius = sk.aoeRadius ?? sk.range ?? 100;
        const mult = sk.mult ?? 1.50;
        const atkDownPct = sk.atkDownPct ?? 0.22;
        const dur = sk.durationSec ?? 6;
        const pool = getLivingUnits(anchor.side).filter((e) => !e.enteringBattle);
        const splashTargets = pool.filter(
          (e) => Math.abs((e.posX ?? 0) - (anchor.posX ?? 0)) <= aoeRadius
        );
        const affected = splashTargets.length > 0 ? splashTargets : [anchor];
        affected.forEach((t, idx) => {
          spawnFx('beam', unit, t, '#c084fc');
          dealDamage(unit, t, mult, 'magical', {
            baseHitTp: idx === 0 ? (sk.baseHitTp ?? 115) : 0,
            label: skillLabel,
          });
          if (t.alive) {
            t.debuffs.push({ type: 'atkDown', val: atkDownPct, remaining: dur });
            spawnPopup(t, `-${Math.round(atkDownPct * 100)}% ATK`, 'text-purple-300 font-bold text-xs', -20);
          }
        });
        addLog('skill', `${unit.name} cast ${skillLabel} (${affected.length} target(s) within ${aoeRadius} range, -${Math.round(atkDownPct * 100)}% P/M DMG for ${dur}s)!`);
      }
      break;
    }
    case 'steal_tp_random_enemy': {
      const foes = getLivingUnits(unit.side === 'player' ? 'enemy' : 'player').filter((e) => !e.enteringBattle);
      if (foes.length > 0) {
        const t = foes[Math.floor(Math.random() * foes.length)];
        spawnFx('orb', unit, t, '#a855f7');
        const maxSteal = sk.tpSteal ?? 240;
        const stolen = Math.min(t.tp, maxSteal);
        t.tp = Math.max(0, t.tp - stolen);
        spawnPopup(t, `-${Math.round(stolen)} TP`, 'text-purple-300 font-extrabold text-xs', -20);
        const recoverRatio = sk.selfRecoverRatio ?? 0.50;
        const selfRecover = Math.round(stolen * recoverRatio);
        const actualRecovered = selfRecover > 0 ? gainTp(unit, selfRecover, true) : 0;
        addLog('skill', `${unit.name} targeted ${t.name} at random with ${skillLabel}, stealing ${Math.round(stolen)} TP (+${Math.round(actualRecovered)} TP self)!`);
      }
      break;
    }
    case 'ub_lowan_charm_jam': {
      const enemies = getLivingUnits(unit.side === 'player' ? 'enemy' : 'player').filter((e) => !e.enteringBattle);
      const mult = unit.ub?.mult ?? 2.35;
      const tpDrain = unit.ub?.tpDrain ?? 280;
      const tpGainDownPct = unit.ub?.tpGainDownPct ?? 0.35;
      const jamDur = unit.ub?.tpJamDurationSec ?? 18;
      const charmDur = unit.ub?.charmDurationSec ?? 5;
      enemies.forEach((e) => {
        if (!e.alive) return;
        spawnFx('beam', unit, e, '#f472b6');
        dealDamage(unit, e, mult, 'magical');
        if (!e.alive) return;
        const drained = Math.min(e.tp, tpDrain);
        e.tp = Math.max(0, e.tp - drained);
        if (drained > 0) {
          spawnPopup(e, `-${Math.round(drained)} TP`, 'text-fuchsia-300 font-extrabold text-xs', -24);
        }
        e.debuffs.push({ type: 'tpGainDown', val: tpGainDownPct, remaining: jamDur });
        applyCcDebuff(e, 'charm', charmDur, unit.name);
      });
      addLog('ub', `★ ${unit.name} unleashed ${skillLabel} across ${enemies.length} enemy(s) (Magic DMG, -TP & -TP Gain ${jamDur}s, Charm ${charmDur}s)!`);
      break;
    }
    case 'mag_aoe_curse_bloom': {
      const maxRange = sk.range ?? 500;
      const mult = sk.mult ?? 1.35;
      const addStacks = Math.max(1, Math.round(sk.curseStacks ?? 2));
      const targets = selectTargets(unit, 'frontline_range', 99, maxRange);
      targets.forEach((t, idx) => {
        if (!t.alive) return;
        spawnFx('beam', unit, t, '#c084fc');
        dealDamage(unit, t, mult, 'magical', {
          baseHitTp: idx === 0 ? (sk.baseHitTp ?? 112) : 0,
          label: skillLabel,
        });
        if (t.alive) {
          applyCurseBloomStacks(t, unit, addStacks);
        }
      });
      addLog('skill', `${unit.name} cast ${skillLabel} across ${targets.length} enemy(s) within ${maxRange} range (+${addStacks} Curse Bloom)!`);
      break;
    }
    case 'ub_plume_strip_curse': {
      const hits = Math.max(1, Math.round(unit.ub?.hits ?? 3));
      const hitInterval = unit.ub?.hitIntervalSec ?? 0.16;
      const totalMult = unit.ub?.mult ?? 1.05;
      const perHitMult = totalMult / hits;
      const defShredPct = unit.ub?.defShredPct ?? 0.25;
      const mdefShredPct = unit.ub?.mdefShredPct ?? 0.25;
      const shredDur = unit.ub?.shredDurationSec ?? 16;
      const weaknessPct = unit.ub?.weaknessPct ?? 0.25;
      const weaknessDur = unit.ub?.weaknessDurationSec ?? 16;
      const stripPerHit = Math.max(1, Math.round(unit.ub?.stripPerHit ?? 1));
      const curseStacks = Math.max(1, Math.round(unit.ub?.curseStacks ?? 3));
      const targets = selectTargets(unit, 'all_enemies').filter((t) => t && t.alive);
      const debuffedTargets = new Set();

      let hitIdx = 0;
      scheduleMultiHitWave(unit, hits, hitInterval, true, () => {
        hitIdx++;
        for (const t of targets) {
          if (!t.alive) continue;
          spawnFx('beam', unit, t, '#e879f9');
          if (Array.isArray(t.buffs) && t.buffs.length > 0) {
            for (let s = 0; s < stripPerHit; s++) {
              const dispellable = t.buffs.filter((b) => b && !b.nonRemovable);
              if (!dispellable.length) break;
              const picked = dispellable[Math.floor(Math.random() * dispellable.length)];
              const idxInBuffs = t.buffs.indexOf(picked);
              if (idxInBuffs < 0) break;
              const [stripped] = t.buffs.splice(idxInBuffs, 1);
              if (stripped) {
                if (stripped.type === 'shield') {
                  dispelShieldBuffEntry(t, stripped);
                  spawnPopup(t, 'SHIELD DISPELLED!', 'text-fuchsia-300 font-extrabold text-xs', -26);
                } else {
                  spawnPopup(t, 'DISPELLED!', 'text-fuchsia-300 font-extrabold text-xs', -26);
                }
              }
            }
          }
          dealDamage(unit, t, perHitMult, 'magical');
          if (t.alive && !debuffedTargets.has(t.uid)) {
            debuffedTargets.add(t.uid);
            t.debuffs.push({ type: 'defDown', val: defShredPct, remaining: shredDur });
            t.debuffs.push({ type: 'mdefDown', val: mdefShredPct, remaining: shredDur });
            t.debuffs.push({ type: 'weakness', val: weaknessPct, remaining: weaknessDur });
            applyCurseBloomStacks(t, unit, curseStacks);
          }
        }
      });

      addLog(
        'ub',
        `★ ${unit.name} unleashed ${skillLabel} (${hits}x hits, ${Math.round(totalMult * 100)}% MATK, ${hits * stripPerHit}x Random Buff/Shield Dispel, DEF/MDEF Down & Weakness ${shredDur}s + ${curseStacks} Curse Bloom)!`
      );
      break;
    }    case 'muimi_kick_stun_kb': {
      const [t] = selectTargets(unit, 'nearest', 1);
      if (t) {
        const stunSec = sk.stunSec ?? 1.5;
        const kbPos = sk.knockbackPos ?? 200;
        const kbPx = sk.knockbackPx ?? 50;
        spawnFx('slash', unit, t, '#fb923c');
        const d = dealDamage(unit, t, sk.mult ?? 1.35, 'physical', {
          knockbackPos: kbPos,
          knockbackPx: kbPx,
          knockbackDuration: sk.knockbackDuration ?? 0.50,
          ccType: 'stun',
          ccDuration: stunSec,
          baseHitTp: sk.baseHitTp ?? 112,
          label: skillLabel,
        });
        addLog('skill', `${unit.name} kicked ${t.name} with ${skillLabel} (${d} DMG, Stun ${stunSec}s & Knockback ${kbPos})!`);
      }
      break;
    }
    case 'phys_aoe_def_shred': {
      const maxRange = sk.range ?? 280;
      const shredPct = sk.shredPct ?? 0.25;
      const dur = sk.durationSec ?? 8;
      const targets = selectTargets(unit, 'frontline_range', 99, maxRange);
      for (const t of targets) {
        if (!t.alive) continue;
        spawnFx('slash', unit, t, '#f59e0b');
        dealDamage(unit, t, sk.mult ?? 1.25, 'physical', {
          baseHitTp: sk.baseHitTp ?? 110,
          label: skillLabel,
        });
        if (t.alive) {
          t.debuffs.push({ type: 'defDown', val: shredPct, remaining: dur });
          spawnPopup(t, `-${Math.round(shredPct * 100)}% PDEF`, 'text-amber-300 font-bold text-xs', -20);
        }
      }
      addLog('skill', `${unit.name} cast ${skillLabel} across ${targets.length} enemy(s) (${maxRange} range, -${Math.round(shredPct * 100)}% PDEF for ${dur}s)!`);
      break;
    }
    case 'ub_muimi_greatsword_stance': {
      const [t] = selectTargets(unit, 'nearest', 1);
      if (t) {
        spawnFx('slash', unit, t, '#f97316');
        const d = dealDamage(unit, t, unit.ub?.mult ?? 2.40, 'physical');
        addLog('ub', `★ ${unit.name} struck ${t.name} with ${skillLabel} for ${d} DMG and equipped the Great Sword!`);
      }
      unit.gsEquipped = true;
      unit.gsLoop = Array.isArray(unit.ub?.gsLoop) && unit.ub.gsLoop.length > 0
        ? [...unit.ub.gsLoop]
        : Array.isArray(unit.gsLoop) && unit.gsLoop.length > 0
        ? [...unit.gsLoop]
        : ['skill1', 'skill2'];
      unit.gsLoopIndex = 0;
      unit.gsTpDrainPerSec = unit.ub?.gsTpDrainPerSec ?? 60;
      unit.gsTpExtendRatio = unit.ub?.gsTpExtendRatio ?? 1.0;
      unit.gsExtensionTpBonus = 0;
      spawnPopup(unit, 'GREAT SWORD EQUIPPED!', 'text-amber-300 font-extrabold text-xs', -24);      break;
    }
    case 'mag_two_nearest_strip': {
      const maxTargets = sk.maxTargets ?? 2;
      const mult = sk.mult ?? 1.45;
      const stripCount = Math.max(1, Math.round(sk.stripCount ?? 1));
      const targets = selectTargets(unit, 'nearest', maxTargets);
      let strippedTotal = 0;
      targets.forEach((t, idx) => {
        if (!t.alive) return;
        spawnFx('beam', unit, t, '#a855f7');
        dealDamage(unit, t, mult, 'magical', {
          baseHitTp: idx === 0 ? (sk.baseHitTp ?? 115) : 0,
          label: skillLabel,
        });
        if (t.alive && Array.isArray(t.buffs) && t.buffs.length > 0) {
          let strippedOnTarget = 0;
          for (let s = 0; s < stripCount; s++) {
            const dispellable = t.buffs.filter((b) => b && !b.nonRemovable);
            if (!dispellable.length) break;
            const picked = dispellable[Math.floor(Math.random() * dispellable.length)];
            const idxInBuffs = t.buffs.indexOf(picked);
            if (idxInBuffs < 0) break;
            const [stripped] = t.buffs.splice(idxInBuffs, 1);
            if (stripped) {
              if (stripped.type === 'shield' && typeof removeShieldByBuffEntry === 'function') {
                removeShieldByBuffEntry(t, stripped);
              }
              strippedTotal++;
              strippedOnTarget++;
            }
          }
          if (strippedOnTarget > 0) {
            spawnPopup(t, 'DISPEL', 'text-fuchsia-300 font-extrabold text-xs', -22);
          }
        }
      });
      addLog('skill', `${unit.name} cast ${skillLabel} on ${targets.length} enemy(s)${strippedTotal > 0 ? ` (stripped ${strippedTotal} buff(s))` : ''}!`);
      break;
    }
    case 'ub_sharon_buff_block': {
      const mult = unit.ub?.mult ?? 2.05;
      const blockDur = unit.ub?.buffBlockDurationSec ?? 9;
      const enemies = selectTargets(unit, 'all_enemies');
      enemies.forEach((e, idx) => {
        if (!e.alive) return;
        spawnFx('aoe', unit, e, '#a855f7');
        dealDamage(unit, e, mult, 'magical', {
          baseHitTp: idx === 0 ? 0 : 0,
          label: skillLabel,
        });
        if (e.alive) {
          const existing = e.debuffs.find((d) => d.type === 'buffBlock');
          if (existing) {
            existing.remaining = Math.max(existing.remaining, blockDur);
          } else {
            e.debuffs.push({ type: 'buffBlock', val: 1, remaining: blockDur });
          }
          spawnPopup(e, 'BUFF BLOCK', 'text-fuchsia-300 font-extrabold text-xs', -24);
        }
      });
      addLog('ub', `★ ${unit.name} unleashed ${skillLabel} across ${enemies.length} enemy(s) (Magic DMG & ${blockDur}s Buff Block)!`);
      break;
    }
    case 'phys_nearest_range': {
      const maxRange = sk.range ?? 250;
      const candidates = selectTargets(unit, 'frontline_range', 99, maxRange);
      let t = candidates[0] || selectTargets(unit, 'nearest', 1)[0];
      if (candidates.length > 1) {
        let bestStacks = -1;
        for (const cand of candidates) {
          const mark = Array.isArray(cand?.debuffs)
            ? cand.debuffs.find((d) => d && d.type === 'mentalFocusMark' && d.sourceUid === unit.uid)
            : null;
          const stCount = mark
            ? Math.max(Number(mark.stacks || 0), Array.isArray(mark.stackTimers) ? mark.stackTimers.length : 0)
            : 0;
          if (stCount > bestStacks) {
            bestStacks = stCount;
            t = cand;
          }
        }
      }
      if (t) {
        spawnFx('slash', unit, t, '#f97316');
        const d = dealDamage(unit, t, sk.mult ?? 1.35, 'physical', {
          baseHitTp: sk.baseHitTp ?? 112,
          label: skillLabel,
        });
        addLog('skill', `${unit.name} struck ${t.name} with ${skillLabel} for ${d} DMG!`);
      }
      break;
    }
    case 'ub_kaori_ramping_barrage': {
      const castCount = Number(unit._kaoriUbCastCount || 0);
      const basePct = Number(unit.ub?.atkBuffBasePct ?? unit.ub?.selfAtkBuffPct ?? 0.12);
      const stepPct = Number(unit.ub?.atkBuffStepPct ?? 0.06);
      const atkPct = basePct + castCount * stepPct;
      unit._kaoriUbCastCount = castCount + 1;
      const hitMults = Array.isArray(unit.ub?.hitMults) && unit.ub.hitMults.length
        ? unit.ub.hitMults
        : [0.25, 0.25, 0.25, 0.25, 1.20];
      const hitInterval = Number(unit.ub?.hitIntervalSec ?? 0.11);
      unit.buffs.push({
        type: 'patkUp',
        val: atkPct,
        remaining: 9999,
        nonRemovable: true,
      });
      spawnPopup(unit, `+${Math.round(atkPct * 100)}% ATK`, 'text-amber-300 font-extrabold text-xs', -26);

      const [initialTarget] = selectTargets(unit, 'nearest', 1);
      let hitIdx = 0;
      scheduleMultiHitWave(unit, hitMults.length, hitInterval, true, () => {
        const mult = Number(hitMults[hitIdx] ?? 0.25);
        hitIdx++;
        const target = initialTarget && initialTarget.alive ? initialTarget : selectTargets(unit, 'nearest', 1)[0];
        if (!target || !target.alive) return;
        spawnFx('slash', unit, target, hitIdx === hitMults.length ? '#ef4444' : '#f97316');
        dealDamage(unit, target, mult, 'physical', {
          baseHitTp: 0,
          label: skillLabel,
        });
      });
      addLog(
        'ub',
        `★ ${unit.name} unleashed ${skillLabel} (+${Math.round(atkPct * 100)}% permanent ATK, ${hitMults.length}-hit combo for ${Math.round(hitMults.reduce((s, v) => s + v, 0) * 100)}% PATK)!`
      );
      break;
    }
    case 'dummy_shockwave': {
      const mult = unit.ub?.mult ?? 0.85;
      const enemies = selectTargets(unit, 'all_enemies');
      enemies.forEach((e) => {
        spawnFx('aoe', unit, e, '#f59e0b');
        dealDamage(unit, e, mult, 'magical');
      });
      addLog('action', `${unit.name} emitted ${skillLabel}.`);
      break;
    }  }
  if (unit && unit.alive && Array.isArray(unit.passives)) {
    const poisonPassive = unit.passives.find((p) => p && p.type === 'post_action_poison_all');
    if (poisonPassive) {
      const everyN = Math.max(1, Math.round(poisonPassive.everyNActions ?? 1));
      unit._poisonActionCount = (unit._poisonActionCount || 0) + 1;
      if (unit._poisonActionCount % everyN === 0) {
        const poisonDur = poisonPassive.poisonDurationSec ?? 4;
        const enemies = selectTargets(unit, 'all_enemies');
        for (const e of enemies) {
          if (!e.alive) continue;
          const existingPoison = e.debuffs.find((d) => d.type === 'poison');
          if (existingPoison) {
            if (!existingPoison.sourceUid) existingPoison.sourceUid = unit.uid;
            if (!existingPoison.damageType) existingPoison.damageType = unit.damageType === 'physical' ? 'physical' : 'magical';
            existingPoison.remaining = Math.max(existingPoison.remaining, poisonDur);
          } else {
            e.debuffs.push({
              type: 'poison',
              sourceUid: unit.uid,
              damageType: unit.damageType === 'physical' ? 'physical' : 'magical',
              val: 0.04,
              tickTimer: 1.0,
              remaining: poisonDur,
            });
          }
          spawnPopup(e, 'POISON', 'text-emerald-400 font-bold text-[11px]', -14);
        }
      }
    }
  }
  battle.activeUbPopupScale = false;}
function triggerMonicaDeathAutoSkill1(defeatedUnit) {
  if (!battle || !Array.isArray(battle.units) || !defeatedUnit) return;
  for (const u of battle.units) {
    if (!u || !u.alive || u.templateId !== 'monica') continue;
    if (u.monicaAutoSkill1Active) continue;
    const sk1 = u.autoSkills?.skill1;
    if (!sk1) continue;
    u.monicaAutoSkill1Active = true;
    const ftDur = Math.max(0.2, Number(sk1.followThroughSec ?? 0.36));
    u.monicaAutoSkill1Timer = ftDur;
    const prevStep = u.lastExecutedStepKey;
    u.lastExecutedStepKey = 'skill1';
    executeActionCode(u, sk1.action || 'buff_all_allies_atk_haste', sk1.name || 'Wings of Encouragement', false);
    u.lastExecutedStepKey = prevStep;
    addLog('skill', `⚔️ ${u.name} auto-triggered ${sk1.name || 'Skill 1'} on ${defeatedUnit.name}'s fall without interrupting her action gauge!`);
  }
}

function findCurseBloomPassiveForTarget(target) {  if (!target || !Array.isArray(battle?.units)) return null;
  for (const u of battle.units) {
    if (!u || !u.alive || u.side === target.side) continue;
    const p = Array.isArray(u.passives)
      ? u.passives.find((item) => item && item.type === 'on_enemy_debuff_inflicted')
      : null;
    if (p) return { sourceUnit: u, passive: p };
  }
  return null;
}

function applyCurseBloomStacks(target, sourceUnit, addStacks = 1, passiveCfg = null) {
  if (!target || !target.alive) return 0;
  const count = Math.max(0, Math.round(Number(addStacks) || 0));
  if (count <= 0) return 0;
  const maxStacks = Math.max(1, Math.round(Number(passiveCfg?.maxStacks) || 10));
  const stackPct = Number(passiveCfg?.stackPct ?? 0.03);
  const slowPct = Number(passiveCfg?.slowPct ?? 0.03);
  if (!Array.isArray(target.debuffs)) target.debuffs = [];
  let entry = target.debuffs.find((d) => d && d.type === 'curseBloom');
  if (!entry) {
    entry = {
      type: 'curseBloom',
      sourceUid: sourceUnit?.uid || null,
      stacks: 0,
      stackPct,
      slowPct,
      val: 0,
      remaining: 9999,
      nonRemovable: true,
    };
    target.debuffs.push(entry);
  }
  const prevStacks = Math.max(0, Math.round(Number(entry.stacks) || 0));
  entry.stacks = Math.min(maxStacks, prevStacks + count);
  entry.stackPct = stackPct;
  entry.slowPct = slowPct;
  entry.val = entry.stacks * stackPct;
  entry.remaining = 9999;
  entry.nonRemovable = true;
  const applied = entry.stacks - prevStacks;
  if (applied > 0) {
    spawnPopup(target, `+${applied} CURSE (${entry.stacks}/${maxStacks})`, 'text-fuchsia-300 font-extrabold text-xs', -24);
  }
  return applied;
}

function triggerCurseBloomOnDebuffInflicted(target, debuffType) {
  if (!target || !target.alive || !debuffType || debuffType === 'curseBloom') return;
  const match = findCurseBloomPassiveForTarget(target);
  if (!match) return;
  applyCurseBloomStacks(target, match.sourceUnit, 1, match.passive);
}function scheduleMultiHitWave(caster, hits, intervalSec, isUb, waveFn) {
  const totalHits = Math.max(1, Math.round(hits || 1));
  waveFn(0);
  if (totalHits <= 1) return;
  if (!Array.isArray(battle.pendingHits)) battle.pendingHits = [];
  for (let h = 1; h < totalHits; h++) {
    battle.pendingHits.push({
      casterUid: caster?.uid || null,
      delay: h * intervalSec,
      isUb: Boolean(isUb),
      waveIndex: h,
      run: () => waveFn(h),
    });
  }
}

function updateBuffsAndDebuffs(unit, dt) {
  if (!unit.alive) return;

  if (Array.isArray(unit._rampStacks) && unit._rampStacks.length > 0) {
    unit._rampStacks = unit._rampStacks.filter((st) => {
      st.remaining -= dt;
      return st.remaining > 0;
    });
  }
  if (Array.isArray(unit.debuffs) && unit.debuffs.length > 0) {
    const focusPassive = Array.isArray(unit.passives)
      ? unit.passives.find((p) => p && p.type === 'same_target_ramp_stacks')
      : null;
    const maxFocus = Math.max(1, Math.round(focusPassive?.maxStacks ?? 5));
    const sustainRed = Number(focusPassive?.sustainReductionAtMax ?? 0.30);
    const tpMult = Number(focusPassive?.hitTpMult ?? 2.0);
    for (const d of unit.debuffs) {
      if (d && d.type === 'mentalFocusMark' && Array.isArray(d.stackTimers)) {
        d.stackTimers = d.stackTimers.filter((rem) => {
          const nextRem = rem - dt;
          return nextRem > 0;
        }).map((rem) => rem - dt);
        d.stacks = d.stackTimers.length;
        const isMax = d.stacks >= maxFocus;
        d.healShieldReduction = isMax ? sustainRed : 0;
        d.hitTpMult = isMax ? tpMult : 1;
        d.remaining = d.stacks > 0 ? Math.max(...d.stackTimers) : 0;
      }
    }
  }

  for (let i = unit.buffs.length - 1; i >= 0; i--) {
    const b = unit.buffs[i];
    if (b.type === 'hot') {
      b.tickTimer = (b.tickTimer ?? 1.0) - dt;
      if (b.tickTimer <= 0) {
        b.tickTimer += 1.0;
        const caster = battle.units?.find((u) => u.uid === b.casterUid) || unit;
        healUnit(caster, unit, b.tickHeal || 0, b.label || 'Regen');
      }
    }
    b.remaining -= dt;
    if (b.remaining <= 0) {
      unit.buffs.splice(i, 1);
    }
  }

  if (Array.isArray(unit.shieldEntries) && unit.shieldEntries.length > 0) {
    let changed = false;
    for (let i = unit.shieldEntries.length - 1; i >= 0; i--) {
      unit.shieldEntries[i].remaining -= dt;
      if (unit.shieldEntries[i].remaining <= 0 || unit.shieldEntries[i].amount <= 0) {
        unit.shieldEntries.splice(i, 1);
        changed = true;
      }
    }
    if (changed) syncUnitShieldTotals(unit);
  }

  const DOT_META = {
    burn: { label: 'BURN', name: 'Burn', defaultType: 'magical', cls: 'text-orange-400 font-bold text-[11px]' },
    poison: { label: 'POISON', name: 'Poison', defaultType: 'magical', cls: 'text-emerald-400 font-bold text-[11px]' },
    bleed: { label: 'BLEED', name: 'Bleed', defaultType: 'physical', cls: 'text-rose-400 font-bold text-[11px]' },
    windShear: { label: 'WIND SHEAR', name: 'Wind Shear', defaultType: 'physical', cls: 'text-teal-300 font-bold text-[11px]' },
  };

  for (let i = unit.debuffs.length - 1; i >= 0; i--) {
    const d = unit.debuffs[i];
    const dotInfo = DOT_META[d.type];
    if (dotInfo) {
      d.tickTimer = (d.tickTimer ?? 1.0) - dt;
      if (d.tickTimer <= 0) {
        d.tickTimer += 1.0;
        // All DoTs deal a fixed 4% of the target's current HP per 1s tick
        const dotDmg = Math.max(1, Math.round(unit.hp * 0.04));
        unit.hp = Math.max(0, unit.hp - dotDmg);
        const dotDmgType = d.damageType === 'physical' || d.damageType === 'magical'
          ? d.damageType
          : dotInfo.defaultType;
        const dotSourceUid = d.sourceUid ?? d.casterUid ?? d.attackerUid ?? null;
        const dotSrc = dotSourceUid ? battle.units?.find((u) => u && u.uid === dotSourceUid) : null;
        if (unit.statsTracked) {
          unit.statsTracked.damageTaken = (Number(unit.statsTracked.damageTaken) || 0) + dotDmg;
          if (dotDmgType === 'magical') {
            unit.statsTracked.magicalDamageTaken = (Number(unit.statsTracked.magicalDamageTaken) || 0) + dotDmg;
          } else {
            unit.statsTracked.physicalDamageTaken = (Number(unit.statsTracked.physicalDamageTaken) || 0) + dotDmg;
          }
        }
        if (dotSrc && dotSrc.statsTracked) {
          dotSrc.statsTracked.damageDealt = (Number(dotSrc.statsTracked.damageDealt) || 0) + dotDmg;
          if (dotDmgType === 'magical') {
            dotSrc.statsTracked.magicalDamageDealt = (Number(dotSrc.statsTracked.magicalDamageDealt) || 0) + dotDmg;
          } else {
            dotSrc.statsTracked.physicalDamageDealt = (Number(dotSrc.statsTracked.physicalDamageDealt) || 0) + dotDmg;
          }
        }
        spawnPopup(unit, `${dotDmg} ${dotInfo.label}`, dotInfo.cls, 6);
        if (unit.hp <= 0 && unit.alive) {
          unit.alive = false;
          unit.actionPhase = 'IDLE';
          unit.queuedAction = null;
          unit.speechBubble = null;
          spawnPopup(unit, 'KO!', 'text-red-500 font-extrabold text-sm', -18);
          addLog('ko', `💀 ${unit.name} succumbed to ${dotInfo.name}!`);
          triggerMonicaDeathAutoSkill1(unit);
        }      }
    }
    if (d.type === 'mentalFocusMark' && Array.isArray(d.stackTimers)) {
      if (d.stackTimers.length <= 0) {
        unit.debuffs.splice(i, 1);
      }
      continue;
    }
    d.remaining -= dt;
    if (d.remaining <= 0) {
      unit.debuffs.splice(i, 1);
    }
  }

  if (!unit.alive) return;

  for (const p of unit.passives) {
    if (p.type === 'periodic_aura') {
      const intervalSec = p.intervalSec ?? 6.2;
      unit.auraTimer += dt;
      if (unit.auraTimer >= intervalSec) {
        unit.auraTimer -= intervalSec;
        if (typeof p.tpGrant === 'number' && p.tpGrant > 0) {
          const tpTarget =
            p.tpTarget === 'front_ally'
              ? [...getLivingUnits(unit.side)].sort((a, b) => a.zoneIndex - b.zoneIndex)[0]
              : unit;
          if (tpTarget) {
            const gained = gainTp(tpTarget, p.tpGrant, true);
            if (gained > 0) {
              spawnPopup(tpTarget, `+${Math.round(gained)}tp`, 'text-sky-300 font-extrabold text-xs', -22);
            }
          }
        }
        if (typeof p.shieldMult === 'number' && p.shieldMult > 0) {
          const shieldTarget =
            p.shieldTarget === 'front_ally'
              ? [...getLivingUnits(unit.side)].sort((a, b) => a.zoneIndex - b.zoneIndex)[0]
              : unit;
          if (shieldTarget) {
            grantMagicShield(unit, shieldTarget, unit.matk * p.shieldMult, 'passive_aura', p.shieldDuration ?? 12);
          }
        }
        if (p.buff && p.buff.type) {
          unit.buffs.push({
            type: p.buff.type,
            val: p.buff.val ?? 0,
            remaining: p.buff.durationSec ?? 3.5,
          });
        }
      }
    }
  }}

function updateBattle(rawDt) {
if (!battle.running || battle.ended || state.paused) return;

if (battle.entranceTimer > 0) {
  battle.entranceTimer = Math.max(0, battle.entranceTimer - rawDt);
  for (const u of battle.units) {
    if (u.alive) {
      u.activeAnimKey = 'walk';
      u.rigIdleTime = (u.rigIdleTime || 0) + rawDt * 2.4;
    }
  }
  updateFrontShiftAndVisualPositions(rawDt, true);
  return;
}

if (battle.cutscene && battle.cutscene.remaining > 0) {
  battle.cutscene.remaining = Math.max(0, battle.cutscene.remaining - rawDt);
  if (battle.cutscene.remaining === 0) {
    const el = document.getElementById('ub-cutin-container');
    if (el) {
      el.innerHTML = '';
      el.classList.add('hidden');
    }
  }
  return;
}

if (battle.cutscene && battle.cutscene.dimensionRemaining > 0) {
  battle.cutscene.dimensionRemaining = Math.max(0, battle.cutscene.dimensionRemaining - rawDt);
  if (battle.cutscene.dimensionRemaining === 0 && state.ubPauseRemaining <= 0) {
    battle.cutscene = null;
  }
}

if (battle.hitstopTimer > 0) {
battle.hitstopTimer -= rawDt;
updateFrontShiftAndVisualPositions(rawDt * 0.25);
return;
}

if (state.ubPauseRemaining > 0) {
  state.ubPauseRemaining = Math.max(0, state.ubPauseRemaining - rawDt);

  // Advance multi-hit UB damage waves while all other combatants remain paused
  if (Array.isArray(battle.pendingHits) && battle.pendingHits.length > 0) {
    for (let i = battle.pendingHits.length - 1; i >= 0; i--) {
      const wave = battle.pendingHits[i];
      if (!wave.isUb) continue;
      wave.delay -= rawDt;
      if (wave.delay <= 0) {
        battle.pendingHits.splice(i, 1);
        const prevUbScale = battle.activeUbPopupScale;
        battle.activeUbPopupScale = true;
        wave.run();
        battle.activeUbPopupScale = prevUbScale;
        checkBattleEnd();
        if (battle.ended) break;
      }
    }
  }

  const hasRemainingUbWaves = Array.isArray(battle.pendingHits) && battle.pendingHits.some((w) => w && w.isUb);
  if (hasRemainingUbWaves) {
    state.ubPauseRemaining = Math.max(state.ubPauseRemaining, 0.28);
    if (battle.cutscene) {
      battle.cutscene.dimensionRemaining = Math.max(battle.cutscene.dimensionRemaining || 0, 0.32);
    }
  }

  // While UB emphasis hold is active, only advance the UB caster's windup/followthrough & popups/FX
  for (const u of battle.units) {
    if (!u.alive) continue;
    if (u.speechBubble) {
      u.speechBubble.ttl -= rawDt * 0.5;
      if (u.speechBubble.ttl <= 0) u.speechBubble = null;
    }
    if (u.queuedAction?.kind === 'ub' && u.actionPhase === 'WINDUP') {
      u.phaseTimer += rawDt * 0.65;
      u.animProgress = u.phaseDuration > 0 ? Math.min(0.5, (u.phaseTimer / u.phaseDuration) * 0.5) : 0;
      if (u.phaseTimer >= u.phaseDuration && u.queuedAction) {
        const act = u.queuedAction;
        u.speechBubble = {
          text: act.callout || act.label,
          isUb: true,
          ttl: act.followThroughSec + 0.65,
        };
        state.ubPauseRemaining = 0;
        executeActionCode(u, act.skillDef.action, act.label, true);
        u.actionPhase = 'FOLLOWTHROUGH';
        u.phaseTimer = 0;
        u.phaseDuration = act.followThroughSec;
        u.animProgress = 0.5;
        u.queuedAction = null;
        checkBattleEnd();
      }
    } else if (battle.cutscene?.casterUid === u.uid && u.actionPhase === 'FOLLOWTHROUGH') {
      u.phaseTimer += rawDt;
      u.animProgress = u.phaseDuration > 0 ? Math.min(1, 0.5 + (u.phaseTimer / u.phaseDuration) * 0.5) : 1;
      if (u.phaseTimer >= u.phaseDuration && !hasRemainingUbWaves) {
        u.actionPhase = 'IDLE';
        u.phaseTimer = 0;
        u.phaseDuration = 0;
        u.actionGauge = 0;
        u.activeAnimKey = 'idle';
        u.animProgress = 0;
      }
    }
  }

  for (let i = battle.popups.length - 1; i >= 0; i--) {
    battle.popups[i].age += rawDt;
    if (battle.popups[i].age >= battle.popups[i].duration) {
      battle.popups.splice(i, 1);
    }
  }

  for (let i = battle.fxList.length - 1; i >= 0; i--) {
    battle.fxList[i].age += rawDt;
    if (battle.fxList[i].age >= battle.fxList[i].duration) {
      battle.fxList.splice(i, 1);
    }
  }

  updateFrontShiftAndVisualPositions(rawDt * 0.35);
  return;
}

const dt = rawDt * state.speed;
battle.elapsedSec = (Number(battle.elapsedSec) || 0) + dt;
battle.timeRemaining = battle.elapsedSec;
const currentStallTier = getAntiStallTier();
if (currentStallTier > (battle.antiStallTier ?? battle.antiStallMinute ?? 0)) {
  battle.antiStallTier = currentStallTier;
  battle.antiStallMinute = currentStallTier;
  battle.antiStallPulse = 1.0;
  const sustainPct = Math.round(getAntiStallSustainMultiplier() * 100);
  const dealtPct = Math.round(getAntiStallDamageDealtMultiplier() * 100);
  const takenPct = Math.round(getAntiStallDamageTakenMultiplier() * 100);
  addLog(
    'system',
    `🔥 Anti-Stall Lv.${currentStallTier} (${currentStallTier * ANTI_STALL_INTERVAL_SEC}s): Heal/Shield ${sustainPct}% (-25%/30s), DMG Dealt ${dealtPct}% (+25%/30s), DMG Taken ${takenPct}% (+10%/30s) — Arena intensifies!`
  );
}
if ((battle.antiStallPulse || 0) > 0) {
  battle.antiStallPulse = Math.max(0, (battle.antiStallPulse || 0) - dt * 1.4);
}
for (const u of battle.units) {
  if (
    u &&
    u.alive &&
    !u.isSummon &&
    typeof u.lateEntranceTimerSec === 'number' &&
    !u.lateEntranceTriggered &&
    battle.elapsedSec >= u.lateEntranceTimerSec
  ) {
    u.lateEntranceTriggered = true;
    u.hiddenUntilLateEntry = false;
    u.enteringBattle = true;
    u.actionPhase = 'IDLE';
    u.queuedAction = null;
    u.phaseTimer = 0;
    u.phaseDuration = 0;
    u.actionGauge = 0;
    u.posX = u.side === 'player' ? -1050 : 1050;
    u.targetVisualX = 50 + (u.posX / 1000) * 40;
    u.visualX = u.targetVisualX;
    u.animState = 'walk';
    if (u.autoSkills?.skill1) {
      const s1Def = u.autoSkills.skill1;
      const baseWindup = s1Def.windupSec ?? 0.34;
      const baseFollow = s1Def.followThroughSec ?? 0.38;
      const windupSec = Math.max(PACE_CONFIG.minWindupSec, baseWindup * PACE_CONFIG.phaseDurationMultiplier);
      const followThroughSec = Math.max(PACE_CONFIG.minFollowThroughSec, baseFollow * PACE_CONFIG.phaseDurationMultiplier);
      u.inOpening = false;
      u.loopIndex = 0;
      u.queuedAction = {
        kind: 'skill',
        stepKey: 'skill1',
        skillDef: s1Def,
        label: s1Def.name,
        callout: s1Def.callout || s1Def.name,
        windupSec,
        followThroughSec,
      };
      u.actionPhase = 'WINDUP';
      u.phaseTimer = 0;
      u.phaseDuration = windupSec;
      u.activeAnimKey = 'skill1';
      setUnitAnim(u, 'windup', windupSec);
    }
    addLog('skill', `💨 ${u.name} entered the battle at 01:24 with ${u.autoSkills?.skill1?.name || 'Skill 1'}!`);
  }
}

if (Array.isArray(battle.fields) && battle.fields.length > 0) {
  for (let i = battle.fields.length - 1; i >= 0; i--) {
    const f = battle.fields[i];
    if (f && f.kind === 'fanggyi_fortress_zone') {
      const owner = battle.units.find((u) => u.uid === f.sourceUid);
      if (!owner || !owner.alive || !owner.fortressActive) {
        battle.fields.splice(i, 1);
        continue;
      }
      f.x = owner.posX ?? f.x;
      const zoneRange = f.range ?? 400;
      const drainRate = f.tpDrainPerSec ?? 60;
      const extendRatio = f.tpExtendRatio ?? 1.0;
      if (!f.triggeredAllyUids) f.triggeredAllyUids = new Set();

      if ((dt || 0) > 0 && (owner.tp || 0) > 0) {
        owner.tp = Math.max(0, (owner.tp || 0) - drainRate * dt);
        if (owner.tp <= 0) {
          owner.tp = 0;
          owner.fortressActive = false;
          owner.fortressLoopIndex = 0;
          owner.fortressFollowUpCount = 0;
          owner.actionSpeed = owner.baseActionSpeed || 2.34;
          battle.fields.splice(i, 1);
          addLog('ub', `◆ ${owner.name}'s ${f.label || 'Bastion Fortress'} ended as TP ran out.`);
          continue;
        }
      }
      if (!(f.entryKnockbackCooldowns instanceof Map)) {
        f.entryKnockbackCooldowns = new Map();
      }
      for (const [uidKey, cdVal] of f.entryKnockbackCooldowns.entries()) {
        const nextCd = Math.max(0, Number(cdVal || 0) - dt);
        if (nextCd <= 0) {
          f.entryKnockbackCooldowns.delete(uidKey);
        } else {
          f.entryKnockbackCooldowns.set(uidKey, nextCd);
        }
      }

      const kbCooldownSec = Number(f.knockbackCooldownSec ?? 12);
      const kbMargin = Number(f.knockbackMargin ?? 18);
      const enteringEnemies = getLivingUnits().filter(
        (e) =>
          e &&
          e.alive &&
          e.side !== owner.side &&
          !e.enteringBattle &&
          !e.hiddenUntilLateEntry &&
          !e.exitedForUbRejoin &&
          Math.abs((e.posX ?? 0) - f.x) <= zoneRange
      );
      for (const enemy of enteringEnemies) {
        if ((f.entryKnockbackCooldowns.get(enemy.uid) || 0) > 0) continue;
        f.entryKnockbackCooldowns.set(enemy.uid, kbCooldownSec);
        const enemyX = typeof enemy.posX === 'number' ? enemy.posX : 0;
        const pushDir = enemyX >= f.x ? 1 : -1;
        const targetX = Math.max(-920, Math.min(920, f.x + pushDir * (zoneRange + kbMargin)));
        const deltaWorld = pushDir * Math.max(0, Math.abs(targetX - enemyX));
        if (deltaWorld > 0 && typeof displaceUnit === 'function') {
          const forwardDir = owner.side === 'player' ? 1 : -1;
          displaceUnit(owner, enemy, deltaWorld * forwardDir, {
            sourceName: `${owner.name} (${f.label || 'Bastion Fortress'})`,
            ccDuration: 0.35,
          });
          addLog('skill', `🛡️ ${enemy.name} entered ${owner.name}'s Fortress and was knocked back outside range (${kbCooldownSec}s CD).`);
        }
      }
      const eligibleAllies = getLivingUnits(owner.side).filter(
        (a) =>
          a.uid !== owner.uid &&
          !a.enteringBattle &&
          !a.hiddenUntilLateEntry &&
          !a.exitedForUbRejoin &&
          Math.abs((a.posX ?? 0) - f.x) <= zoneRange
      );
      for (const ally of eligibleAllies) {
        if (f.triggeredAllyUids.has(ally.uid)) continue;
        f.triggeredAllyUids.add(ally.uid);
        const [ft] = selectTargets(ally, 'nearest', 1);
        if (ft) {
          const aaMult = ally.autoSkills?.auto?.mult ?? 1.0;
          const aaType = ally.damageType === 'magical' ? 'magical' : 'physical';
          const prevStep = ally.lastExecutedStepKey;
          ally.lastExecutedStepKey = 'auto';
          spawnFx(aaType === 'magical' ? 'beam' : 'slash', ally, ft, '#38bdf8');
          dealDamage(ally, ft, aaMult, aaType, {
            baseHitTp: ally.autoSkills?.auto?.baseHitTp ?? 90,
            label: `${ally.autoSkills?.auto?.name || 'Auto Attack'} (Fortress)`,
            skipFollowUp: true,
          });
          ally.lastExecutedStepKey = prevStep;
          triggerFanggyiFollowUpAutoOnTargets(ally, [ft], false, true);
        }
        owner.tp = Math.min(MAX_TP, owner.tp + drainRate * extendRatio * 0.5);
      }      continue;    }
    if (f && f.kind === 'jhita_pirate_zone') {
      f.tpTickTimer = (f.tpTickTimer ?? 1.0) - dt;
      if (f.tpTickTimer <= 0) {
        f.tpTickTimer += 1.0;
        const centerX = typeof f.x === 'number' ? f.x : 0;
        const zoneRange = f.range || 200;
        const tpAmt = f.tpPerSec ?? 10;
        for (const u of battle.units) {
          if (!u || !u.alive || u.side !== f.side) continue;
          if (Math.abs((u.posX ?? 0) - centerX) <= zoneRange) {
            const gained = gainTp(u, tpAmt, false);
            if (gained > 0) {
              spawnPopup(u, `+${Math.round(gained)}tp`, 'text-sky-300 font-extrabold text-xs', -22);
            }
          }
        }
      }
    }    f.remaining -= dt;    if (f.remaining > 0 && f.kind === 'burn') {
      for (const target of battle.units) {
        if (
          !target ||
          !target.alive ||
          target.side === f.side ||
          target.hiddenUntilLateEntry ||
          target.exitedForUbRejoin
        ) {
          continue;
        }
        const inZone = Math.abs((target.posX ?? 0) - (f.x ?? 0)) <= (f.range ?? 240);
        if (!inZone) continue;
        if (!Array.isArray(target.debuffs)) target.debuffs = [];
        const existingBurn = target.debuffs.find((d) => d && d.type === 'burn');
        const burnSourceUnit = f.sourceUid ? battle.units?.find((u) => u && u.uid === f.sourceUid) : null;
        const burnDamageType = burnSourceUnit?.damageType === 'physical' ? 'physical' : 'magical';
        if (existingBurn) {
          if (!existingBurn.sourceUid && f.sourceUid) existingBurn.sourceUid = f.sourceUid;
          if (!existingBurn.damageType) existingBurn.damageType = burnDamageType;
          existingBurn.val = Math.max(existingBurn.val ?? 0, f.burnVal ?? 0.04);
          existingBurn.remaining = Math.max(existingBurn.remaining ?? 0, 1.1);
          if (typeof existingBurn.tickTimer !== 'number') {
            existingBurn.tickTimer = 1.0;
          }
        } else {
          target.debuffs.push({
            type: 'burn',
            sourceUid: f.sourceUid || null,
            damageType: burnDamageType,
            val: f.burnVal ?? 0.04,
            remaining: 1.1,
            tickTimer: 1.0,
          });
        }
      }
    }
    if (f.remaining <= 0) {
      battle.fields.splice(i, 1);
    }
  }
}

if (Array.isArray(battle.pendingHits) && battle.pendingHits.length > 0) {
  for (let i = battle.pendingHits.length - 1; i >= 0; i--) {
    const wave = battle.pendingHits[i];
    wave.delay -= dt;
    if (wave.delay <= 0) {
      battle.pendingHits.splice(i, 1);
      const prevUbScale = battle.activeUbPopupScale;
      if (wave.isUb) battle.activeUbPopupScale = true;
      wave.run();
      battle.activeUbPopupScale = prevUbScale;
      checkBattleEnd();
      if (battle.ended) break;
    }
  }
}

if (state.autoUb && !isUbSequenceLocked()) {
  for (const u of battle.units) {
    if (isUbSequenceLocked()) break;
    if (u.alive && u.ub && !isGsEquipped(u) && !u.fortressActive && u.tp >= MAX_TP && u.actionPhase === 'IDLE' && !isUnitIncapacitated(u) && !isUnitSilenced(u) && !isUnitCharmed(u)) {      triggerUnionBurst(u);
    }
  }
}
const isDummyMode = state.mode === 'dummy';
const sandbox = isDummyMode ? state.sandboxSettings : null;

for (const u of battle.units) {
  if (sandbox?.noDeaths) {
    if (!u.alive) u.alive = true;
    if (u.hp <= 0) u.hp = Math.max(1, Math.round(u.maxHp * 0.25));
  }
  if (sandbox?.infiniteTp && u.alive) {
    u.tp = MAX_TP;
  }
  if (u.alive && (u.gsSkillFocusTimer || 0) > 0) {
    u.gsSkillFocusTimer = Math.max(0, (u.gsSkillFocusTimer || 0) - dt);
  }
  if (u.alive && isGsEquipped(u)) {
    const drainRate = Number(u.gsTpDrainPerSec ?? u.ub?.gsTpDrainPerSec ?? 60);    if (drainRate > 0) {
      let remainingDrain = drainRate * dt;
      if ((u.gsExtensionTpBonus || 0) > 0) {
        const absorbed = Math.min(u.gsExtensionTpBonus, remainingDrain);
        u.gsExtensionTpBonus = Math.max(0, u.gsExtensionTpBonus - absorbed);
        remainingDrain -= absorbed;
      }
      if (remainingDrain > 0) {
        u.tp = Math.max(0, (u.tp || 0) - remainingDrain);
      }
    }
    if ((u.tp || 0) <= 0 && (u.gsExtensionTpBonus || 0) <= 0) {
      u.tp = 0;
      u.gsExtensionTpBonus = 0;
      u.gsEquipped = false;
      u.gsLoopIndex = 0;
      u.actionGauge = 0;
      spawnPopup(u, 'GS UNEQUIPPED', 'text-slate-300 font-extrabold text-xs', -20);
      addLog('system', `${u.name}'s TP reached 0 — Great Sword unequipped!`);
    }
  }  if (!u.alive || u.hiddenUntilLateEntry) continue;
  if (u.exitedForUbRejoin) {
    updateBuffsAndDebuffs(u, dt);
    if (!u.alive) continue;
    u.posX = u.side === 'player' ? -1350 : 1350;
    u.visualX = u.side === 'player' ? -22 : 122;
    u.targetVisualX = u.visualX;
    if (!isUnitIncapacitated(u)) {
      const effRejoin = getEffectiveStats(u);
      const atkInterval = Math.max(0.5, u.actionSpeed || 2.0);
      u.rejoinActionGauge = (u.rejoinActionGauge || 0) + (100 / atkInterval) * effRejoin.hasteMult * dt * PACE_CONFIG.idleGaugeMultiplier;
      if (u.rejoinActionGauge >= 100) {
        u.rejoinActionGauge = 0;
        u.exitedForUbRejoin = false;
        u.enteringBattle = true;
        u.rejoinCastSkill1OnArrival = true;
        u.inOpening = false;
        u.loopIndex = 0;
        u.queuedAction = null;
        u.actionPhase = 'IDLE';
        u.phaseTimer = 0;
        u.phaseDuration = 0;
        u.actionGauge = 0;
        u.posX = u.side === 'player' ? -1250 : 1250;
        u.visualX = u.side === 'player' ? -20 : 120;
        u.targetVisualX = 50 + (u.posX / 1000) * 40;
        u.activeAnimKey = 'walk';
        u.animState = 'walk';
        addLog('skill', `💨 ${u.name} finished her action gauge off-screen and is rushing back in with ${u.autoSkills?.skill1?.name || 'Skill 1'}!`);
      }
    }
    continue;
  }

  if (u.enteringBattle) continue;
  updateBuffsAndDebuffs(u, dt);
  if (!u.alive) {
    if (sandbox?.noDeaths) {
      u.alive = true;
      u.hp = Math.max(1, Math.round(u.maxHp * 0.25));
    } else {
      continue;
    }
  }

  if (u.monicaAutoSkill1Timer && u.monicaAutoSkill1Timer > 0) {
    u.monicaAutoSkill1Timer = Math.max(0, u.monicaAutoSkill1Timer - dt);
    if (u.monicaAutoSkill1Timer === 0) {
      u.monicaAutoSkill1Active = false;
    }
  }
    if (isUnitIncapacitated(u)) {
      interruptActiveWindupIfAny(u, getActiveCcLabel(u) || 'Crowd Control');
      if (u.actionPhase === 'FOLLOWTHROUGH') {
        u.phaseTimer += dt * 0.25;
      }
      continue;
    }

    const eff = getEffectiveStats(u);

    if (u.actionPhase === 'IDLE') {
      u.activeAnimKey = u.animState === 'walk' ? 'walk' : 'idle';
      u.animProgress = 0;
      u.rigIdleTime = (u.rigIdleTime || 0) + dt * 2.4;

      // Trigger immediately when gauge is already at 100, or charge when a target is in range
      if (u.actionGauge >= 100 && isTargetInRange(u)) {
        u.actionGauge = 0;
        stepPredeterminedLoop(u);
      } else if (isTargetInRange(u)) {
        const atkInterval = Math.max(0.5, u.actionSpeed || 2.0);
        u.actionGauge += (100 / atkInterval) * eff.hasteMult * dt * PACE_CONFIG.idleGaugeMultiplier;
        if (u.actionGauge >= 100) {
          u.actionGauge = 0;
          stepPredeterminedLoop(u);
        }
      }    } else if (u.actionPhase === 'WINDUP') {
      const windupRate = Math.max(
        PACE_CONFIG.windupMinRate,
        PACE_CONFIG.windupBaseRate + (eff.hasteMult - 1) * 0.4
      );
      u.phaseTimer += dt * windupRate;
      u.animProgress = u.phaseDuration > 0 ? Math.min(0.5, (u.phaseTimer / u.phaseDuration) * 0.5) : 0;

      if (u.phaseTimer >= u.phaseDuration && u.queuedAction) {
        const act = u.queuedAction;
        if (act.kind !== 'auto' && isGsEquipped(u)) {
          const focusDur = 0.58;
          u.gsSkillFocusTimer = focusDur;
          u.gsSkillFocusDuration = focusDur;
        }
        u.lastExecutedStepKey = act.stepKey || null;
        executeActionCode(u, act.skillDef.action, act.label, act.kind === 'ub');
        u.lastExecutedStepKey = null;        if (!battle.running || !u.alive) break;
        u.actionPhase = 'FOLLOWTHROUGH';
        u.phaseTimer = 0;
        u.phaseDuration = act.followThroughSec;
        u.animProgress = 0.5;
        u.queuedAction = null;
        checkBattleEnd();
      }
    } else if (u.actionPhase === 'FOLLOWTHROUGH') {
      u.phaseTimer += dt;
      u.animProgress = u.phaseDuration > 0 ? Math.min(1, 0.5 + (u.phaseTimer / u.phaseDuration) * 0.5) : 1;
      if (u.phaseTimer >= u.phaseDuration) {
        u.actionPhase = 'IDLE';
        u.phaseTimer = 0;
        u.phaseDuration = 0;
        u.actionGauge = 0;
        u.activeAnimKey = 'idle';
        u.animProgress = 0;
      }    }
  }

  updateFrontShiftAndVisualPositions(dt);

  for (let i = battle.popups.length - 1; i >= 0; i--) {
    battle.popups[i].age += dt;
    if (battle.popups[i].age >= battle.popups[i].duration) {
      battle.popups.splice(i, 1);
    }
  }

  for (let i = battle.fxList.length - 1; i >= 0; i--) {
    battle.fxList[i].age += dt;
    if (battle.fxList[i].age >= battle.fxList[i].duration) {
      battle.fxList.splice(i, 1);
    }
  }

  checkBattleEnd();
}

function checkBattleEnd() {
  if (battle.ended) return;
  if (state.mode === 'dummy' && state.sandboxSettings?.noDeaths) {
    for (const u of battle.units) {
      if (u.hp <= 0) u.hp = Math.max(1, Math.round(u.maxHp * 0.25));
      u.alive = true;
    }
    return;
  }
  const playerAlive = getLivingUnits('player').filter((u) => !u.isSummon).length;
  const enemyAlive = getLivingUnits('enemy').filter((u) => !u.isSummon).length;

  if (enemyAlive === 0) {
    finishBattle('VICTORY', 'Your Squad Prevails!', 'All opposing targets have been defeated.');
  } else if (playerAlive === 0) {
    finishBattle('DEFEAT', 'Squad Fallen', 'Your entire 4-unit lineup was defeated.');
  }
}

function sumHpPct(side) {
  const sideUnits = battle.units.filter((u) => u.side === side);
  if (!sideUnits.length) return 0;
  const totalPct = sideUnits.reduce((acc, u) => acc + Math.max(0, u.hp) / u.maxHp, 0);
  return (totalPct / sideUnits.length) * 100;
}

function finishBattle(badge, title, subtitle) {
  battle.ended = true;
  battle.running = false;
  battle.cutscene = null;
  battle.pendingHits = [];
  battle.hitstopTimer = 0;
  battle.entranceTimer = 0;
  state.ubPauseRemaining = 0;

  const cutinEl = document.getElementById('ub-cutin-container');
  if (cutinEl) {
    cutinEl.innerHTML = '';
    cutinEl.classList.add('hidden');
  }

  const isWin = badge.includes('VICTORY');
  recordReplayActionSnapshot(`End: ${isWin ? 'WIN' : 'LOSE'}`);
  if (typeof playBattleResultBgm === 'function') {
    playBattleResultBgm(isWin);
  }
  setBattleStatus(badge, 'bg-amber-400/20 text-amber-300 border-amber-400/40');
  addLog('system', `🏁 ${title} — ${subtitle}`);
  const badgeEl = document.getElementById('result-badge');
  const titleEl = document.getElementById('result-title');
  const subtitleEl = document.getElementById('result-subtitle');
  const stripEl = document.getElementById('result-lineup-strip');
  const overlayEl = document.getElementById('battle-result-overlay');
  const nextRoundBtn = document.getElementById('overlay-next-round-btn');

  if (nextRoundBtn) {
    nextRoundBtn.classList.toggle('hidden', !isWin);
  }
  if (overlayEl) overlayEl.classList.remove('hidden');
  if (badgeEl) badgeEl.textContent = badge;
  if (titleEl) {
    titleEl.textContent = isWin ? 'WIN!' : 'LOSE';
    titleEl.className = `pcrd-result-banner font-display text-5xl sm:text-7xl font-extrabold tracking-wider uppercase ${
      isWin ? 'is-win' : 'is-lose'
    }`;
  }
  if (subtitleEl) subtitleEl.textContent = subtitle;
  if (stripEl) {
    const squad = battle.units.filter((u) => u.side === 'player');
    stripEl.innerHTML = squad
      .map(
        (u) => `
        <div class="flex flex-col items-center ${u.alive ? '' : 'opacity-85 grayscale-[45%]'}">
          <div class="chibi-closeup-sprite ${u.alive ? 'anim-idle' : ''}">
            ${renderCharacterSpriteSVG(u, isWin && u.alive)}
          </div>
          <span class="mt-1 px-2.5 py-0.5 rounded-full bg-slate-950/90 border border-slate-600 text-[11px] font-bold text-white">
            ${u.name.split(' ')[0]}${u.alive ? '' : ' (KO)'}
          </span>
        </div>
      `
      )
      .join('');
  }
  document.getElementById('result-combat-log-box')?.remove();
  renderResultDamageSummary('player');
}

function renderResultCombatLogsTabContent() {
  const entries = Array.isArray(battle?.logs) ? [...battle.logs].reverse() : [];
  const rowsHtml = entries.length
    ? entries
        .map(
          (e) =>
            `<div class="leading-snug py-0.5 border-b border-slate-800/60 last:border-b-0"><span class="text-slate-400">[${e.time || '00:00'}]</span> ${e.message}</div>`
        )
        .join('')
    : '<div class="text-slate-400">No combat logs recorded.</div>';

  return `
    <div class="rounded-xl bg-slate-900/90 border border-slate-800 p-2.5">
      <div class="flex items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-slate-800">
        <span class="text-[10px] font-extrabold uppercase tracking-wider text-amber-300">Combat Log</span>
        <span class="text-[10px] font-mono-num text-slate-400">${entries.length} lines</span>
      </div>
      <div class="max-h-36 overflow-y-auto space-y-0.5 text-[10px] font-mono-num text-slate-200 pr-1">
        ${rowsHtml}
      </div>
    </div>
  `;
}

function renderResultDamageSummary(activeTab = 'player') {
  const summaryEl = document.getElementById('result-damage-summary');
  if (!summaryEl) return;

  const isLogsTab = activeTab === 'logs';
  const activeSide = activeTab === 'enemy' ? 'enemy' : 'player';
  const squad = battle.units.filter((u) => u.side === activeSide);
  const maxVal = Math.max(
    1,
    ...squad.flatMap((u) => {
      const st = u.statsTracked || {};
      const phyDmg = Number(st.physicalDamageDealt || 0);
      const magDmg = Number(st.magicalDamageDealt || 0);
      const totalDmg = Math.max(Number(st.damageDealt || 0), phyDmg + magDmg);

      const phyTaken = Number(st.physicalDamageTaken || 0);
      const magTaken = Number(st.magicalDamageTaken || 0);
      const totalTaken = Math.max(Number(st.damageTaken || 0), phyTaken + magTaken);

      const healVal = Number(st.healingDone || 0);
      const allShieldVal = Number(st.allShieldGranted ?? st.shieldGranted ?? 0);
      const phyShieldVal = Number(st.physicalShieldGranted || 0);
      const magShieldVal = Number(st.magicalShieldGranted || 0);
      const totalSupport = healVal + allShieldVal + phyShieldVal + magShieldVal;

      return [totalDmg, totalTaken, totalSupport];
    })
  );

  summaryEl.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2 mb-2.5">
      <div class="flex items-center gap-1.5 bg-slate-900 p-1 rounded-xl border border-slate-700">
        <button data-report-tab="player" class="px-3 py-1 rounded-lg text-[11px] font-extrabold transition ${
          activeTab === 'player'
            ? 'bg-sky-500 text-slate-950 shadow'
            : 'text-slate-300 hover:text-white'
        }">My Team</button>
        <button data-report-tab="enemy" class="px-3 py-1 rounded-lg text-[11px] font-extrabold transition ${
          activeTab === 'enemy'
            ? 'bg-rose-500 text-white shadow'
            : 'text-slate-300 hover:text-white'
        }">Enemy Team</button>
        <button data-report-tab="logs" class="px-3 py-1 rounded-lg text-[11px] font-extrabold transition ${
          isLogsTab
            ? 'bg-amber-400 text-slate-950 shadow'
            : 'text-slate-300 hover:text-white'
        }">Combat Log</button>
      </div>
      ${
        isLogsTab
          ? ''
          : `
      <div class="flex flex-wrap items-center gap-2.5 text-[10px] font-bold text-slate-300">
        <span class="inline-flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-red-500"></span>Phy DMG</span>
        <span class="inline-flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-purple-500"></span>Mag DMG</span>
        <span class="inline-flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-gradient-to-r from-sky-400 to-red-500"></span>Phy Taken</span>
        <span class="inline-flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-gradient-to-r from-sky-400 to-purple-500"></span>Mag Taken</span>
        <span class="inline-flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-emerald-400"></span>Heal</span>
        <span class="inline-flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-slate-300"></span>All Shield</span>
        <span class="inline-flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-red-500"></span>Phy Shield</span>
        <span class="inline-flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-purple-500"></span>Mag Shield</span>
      </div>
      `
      }
    </div>
    ${
      isLogsTab
        ? renderResultCombatLogsTabContent()
        : `
    <div class="space-y-2.5">
      ${squad
        .map((u) => {
          const st = u.statsTracked || {};
          let phyDmg = Math.round(Number(st.physicalDamageDealt || 0));
          let magDmg = Math.round(Number(st.magicalDamageDealt || 0));
          const rawDealt = Math.round(Number(st.damageDealt || 0));
          if (phyDmg + magDmg === 0 && rawDealt > 0) {
            if (u.damageType === 'magical') magDmg = rawDealt;
            else phyDmg = rawDealt;
          }
          const dealt = phyDmg + magDmg;

          let phyTaken = Math.round(Number(st.physicalDamageTaken || 0));
          let magTaken = Math.round(Number(st.magicalDamageTaken || 0));
          const rawTaken = Math.round(Number(st.damageTaken || 0));
          if (phyTaken + magTaken === 0 && rawTaken > 0) {
            phyTaken = rawTaken;
          }
          const taken = phyTaken + magTaken;

          const healVal = Math.round(Number(st.healingDone || 0));
          const allShieldVal = Math.round(Number(st.allShieldGranted ?? st.shieldGranted ?? 0));
          const phyShieldVal = Math.round(Number(st.physicalShieldGranted || 0));
          const magShieldVal = Math.round(Number(st.magicalShieldGranted || 0));
          const support = healVal + allShieldVal + phyShieldVal + magShieldVal;

          const phyDmgPct = dealt > 0 ? (phyDmg / maxVal) * 100 : 0;
          const magDmgPct = dealt > 0 ? (magDmg / maxVal) * 100 : 0;

          const phyTakenPct = taken > 0 ? (phyTaken / maxVal) * 100 : 0;
          const magTakenPct = taken > 0 ? (magTaken / maxVal) * 100 : 0;

          const healPct = support > 0 ? (healVal / maxVal) * 100 : 0;
          const allShieldPct = support > 0 ? (allShieldVal / maxVal) * 100 : 0;
          const phyShieldPct = support > 0 ? (phyShieldVal / maxVal) * 100 : 0;
          const magShieldPct = support > 0 ? (magShieldVal / maxVal) * 100 : 0;

          return `
            <div class="grid grid-cols-[76px_1fr] items-center gap-2.5">
              <div class="text-xs font-bold text-slate-100 truncate">${u.name.split(' ')[0]}</div>
              <div class="space-y-1">
                <div class="flex items-center gap-2">
                  <div class="flex-1 h-2 rounded-full bg-slate-800 overflow-hidden flex">
                    <div class="h-full bg-red-500 transition-all duration-150" style="width:${phyDmgPct.toFixed(1)}%"></div>
                    <div class="h-full bg-purple-500 transition-all duration-150" style="width:${magDmgPct.toFixed(1)}%"></div>
                  </div>
                  <span class="w-24 text-right font-mono-num text-[10px] font-bold text-slate-200 whitespace-nowrap">
                    <span class="text-red-400">${phyDmg.toLocaleString()}</span>/<span class="text-purple-400">${magDmg.toLocaleString()}</span>
                  </span>
                </div>
                <div class="flex items-center gap-2">
                  <div class="flex-1 h-2 rounded-full bg-slate-800 overflow-hidden flex">
                    <div class="h-full bg-gradient-to-r from-sky-400 to-red-500 transition-all duration-150" style="width:${phyTakenPct.toFixed(1)}%"></div>
                    <div class="h-full bg-gradient-to-r from-sky-400 to-purple-500 transition-all duration-150" style="width:${magTakenPct.toFixed(1)}%"></div>
                  </div>
                  <span class="w-24 text-right font-mono-num text-[10px] font-bold text-slate-200 whitespace-nowrap">
                    <span class="text-red-300">${phyTaken.toLocaleString()}</span>/<span class="text-purple-300">${magTaken.toLocaleString()}</span>
                  </span>
                </div>
                <div class="flex items-center gap-2">
                  <div class="flex-1 h-2 rounded-full bg-slate-800 overflow-hidden flex">
                    <div class="h-full bg-emerald-400 transition-all duration-150" style="width:${healPct.toFixed(1)}%"></div>
                    <div class="h-full bg-slate-300 transition-all duration-150" style="width:${allShieldPct.toFixed(1)}%"></div>
                    <div class="h-full bg-red-500 transition-all duration-150" style="width:${phyShieldPct.toFixed(1)}%"></div>
                    <div class="h-full bg-purple-500 transition-all duration-150" style="width:${magShieldPct.toFixed(1)}%"></div>
                  </div>
                  <span class="w-28 text-right font-mono-num text-[10px] font-bold text-slate-200 whitespace-nowrap">
                    <span class="text-emerald-400">${healVal.toLocaleString()}</span>/<span class="text-slate-300">${allShieldVal.toLocaleString()}</span>/<span class="text-red-400">${phyShieldVal.toLocaleString()}</span>/<span class="text-purple-400">${magShieldVal.toLocaleString()}</span>
                  </span>
                </div>
              </div>
            </div>
          `;
        })
        .join('')}
    </div>
    `
    }
  `;
  summaryEl.querySelectorAll('[data-report-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      renderResultDamageSummary(btn.getAttribute('data-report-tab') || 'player');
    });
  });
}
function setBattleStatus(text, classes) {
  const pill = document.getElementById('battle-status-pill');
  pill.textContent = text;
  pill.className = `px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${classes}`;
}
