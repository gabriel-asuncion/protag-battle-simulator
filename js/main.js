// =========================================================================
// FULL-SCREEN BATTLE CONTROLS, MENU MODAL, NAVIGATION & RAF LOOP
// =========================================================================
const SPEED_STEPS = [0.5, 1, 2, 3];

document.querySelectorAll('.page-nav-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const targetPage = btn.getAttribute('data-page') || 'battle';
    document.getElementById('hud-menu-modal')?.classList.add('hidden');
    navigateToPage(targetPage);
  });
});

document.getElementById('lobby-go-draft-btn')?.addEventListener('click', () => {
  navigateToPage('draft');
});

document.getElementById('lobby-quick-battle-btn')?.addEventListener('click', () => {
  state.mode = '4v4';
  navigateToPage('battle');
});

document.getElementById('lobby-quick-dummy-btn')?.addEventListener('click', () => {
  state.mode = 'dummy';
  if (!Array.isArray(state.playerSelection) || state.playerSelection.length === 0) {
    state.playerSelection = ['orin_pyrecaster'];
  }
  navigateToPage('dummy');
});

document.getElementById('draft-mode-4v4-btn')?.addEventListener('click', () => {
  state.mode = '4v4';
  renderTeamBuilders();
  renderPageViews();
});

document.getElementById('draft-mode-dummy-btn')?.addEventListener('click', () => {
  state.mode = 'dummy';
  renderTeamBuilders();
  renderPageViews();
});


document.getElementById('draft-cancel-btn')?.addEventListener('click', () => {
  navigateToPage('lobby');
});

document.querySelectorAll('.draft-filter-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.draftFilter = btn.getAttribute('data-draft-filter') || 'all';
    renderPageViews();
  });
});

document.getElementById('draft-launch-battle-btn')?.addEventListener('click', (e) => {
  if (!state.playerSelection.length) {
    e.preventDefault();
    return;
  }
  if (typeof persistState === 'function') persistState();
  if (state.mode === 'dummy') {
    e.preventDefault();
    navigateToPage('dummy_live');
    return;
  }
  e.preventDefault();
  navigateToPage('battle');
});

window.addEventListener('pagehide', () => {
  if (typeof persistState === 'function') persistState();
});
window.addEventListener('beforeunload', () => {
  if (typeof persistState === 'function') persistState();
});

document.getElementById('dummy-count-select')?.addEventListener('change', (e) => {
  state.dummyCount = Number(e.target.value) || 4;
  renderTeamBuilders();
  initBattle({ autoStart: false });
});

document.getElementById('hud-menu-btn')?.addEventListener('click', () => {
  renderUnitInspector();
  renderBattleLog();
  document.getElementById('hud-menu-modal')?.classList.remove('hidden');
});

document.getElementById('close-hud-menu-btn')?.addEventListener('click', () => {
  document.getElementById('hud-menu-modal')?.classList.add('hidden');
});

document.getElementById('menu-toggle-mode-btn')?.addEventListener('click', () => {
  state.mode = state.mode === '4v4' ? 'dummy' : '4v4';
  renderTeamBuilders();
  if (typeof renderPageViews === 'function') {
    renderPageViews();
  }
  if (typeof initBattle === 'function') {
    initBattle({ autoStart: state.page === 'battle' });
  }
  if (typeof renderAllUI === 'function') {
    renderAllUI();
  }
});


document.getElementById('pause-toggle-btn')?.addEventListener('click', (e) => {
  state.paused = !state.paused;
  e.target.textContent = state.paused ? 'Resume' : 'Pause';
  if (!battle.ended) {
    setBattleStatus(
      state.paused ? 'PAUSED' : 'LIVE',
      state.paused
        ? 'bg-amber-500/20 text-amber-300 border-amber-400/40'
        : 'bg-slate-950/75 text-emerald-300 border-emerald-400/35'
    );
  }
});

function applySpeedSelection(newSpeed) {
  state.speed = newSpeed;
  document.querySelectorAll('.speed-btn').forEach((b) => {
    const active = Number(b.getAttribute('data-speed')) === state.speed;
    b.className = `speed-btn px-2.5 py-1 rounded-lg text-xs font-mono-num font-bold ${
      active ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:text-white'
    }`;
  });
  renderPageViews();
}

document.querySelectorAll('.speed-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    applySpeedSelection(Number(btn.getAttribute('data-speed')) || 1);
  });
});

document.getElementById('speed-cycle-btn')?.addEventListener('click', () => {
  const curIdx = SPEED_STEPS.indexOf(state.speed);
  const nextSpeed = SPEED_STEPS[(curIdx + 1) % SPEED_STEPS.length];
  applySpeedSelection(nextSpeed);
});

document.getElementById('prev-action-btn')?.addEventListener('click', () => {
  stepPrevActionSnapshot();
});

document.getElementById('next-action-btn')?.addEventListener('click', () => {
  if (state.page !== 'battle') navigateToPage('battle');
  jumpToNextWindupAction();
});

document.getElementById('auto-ub-btn')?.addEventListener('click', () => {
  state.autoUb = !state.autoUb;
  renderPageViews();
});

document.getElementById('reset-battle-btn')?.addEventListener('click', () => {
  document.getElementById('hud-menu-modal')?.classList.add('hidden');
  if (state.mode === '4v4' && typeof applySmartEnemyStrategy === 'function') {
    applySmartEnemyStrategy();
  }
  initBattle({ autoStart: true });
});

document.getElementById('overlay-restart-btn')?.addEventListener('click', () => {
  if (typeof startExactFightReplay === 'function') {
    startExactFightReplay();
  } else {
    initBattle({ autoStart: true });
  }
});

document.getElementById('overlay-next-round-btn')?.addEventListener('click', () => {
  if (state.mode === '4v4' && typeof applySmartEnemyStrategy === 'function') {
    applySmartEnemyStrategy();
  }
  const bar = document.getElementById('replay-timeline-bar');
  if (bar) bar.classList.add('hidden');
  initBattle({ autoStart: true });
  if (typeof syncBgmForPage === 'function') {
    syncBgmForPage(state.page, { newBattle: true });
  }
});

function findReplayLogJumpIndex(direction) {
  if (typeof battle === 'undefined' || !Array.isArray(battle.replaySnapshots) || !battle.replaySnapshots.length) {
    return null;
  }
  const snaps = battle.replaySnapshots;
  const slider = document.getElementById('replay-timeline-slider');
  const curIdx = Math.max(0, Math.min(snaps.length - 1, Number(slider?.value) || 0));
  const curLogCount = Array.isArray(snaps[curIdx]?.logs) ? snaps[curIdx].logs.length : 0;

  if (direction < 0) {
    for (let i = curIdx - 1; i >= 0; i--) {
      const c = Array.isArray(snaps[i]?.logs) ? snaps[i].logs.length : 0;
      if (c !== curLogCount) return i;
    }
    return Math.max(0, curIdx - 1);
  }

  for (let i = curIdx + 1; i < snaps.length; i++) {
    const c = Array.isArray(snaps[i]?.logs) ? snaps[i].logs.length : 0;
    if (c !== curLogCount) return i;
  }
  return Math.min(snaps.length - 1, curIdx + 1);
}

function stepReplayToNextLog(direction) {
  if (typeof battle === 'undefined' || !Array.isArray(battle.replaySnapshots) || !battle.replaySnapshots.length) {
    return;
  }
  const targetIdx = findReplayLogJumpIndex(direction);
  if (targetIdx === null || typeof scrubReplayToIndex !== 'function') return;
  const slider = document.getElementById('replay-timeline-slider');
  if (slider) slider.value = String(targetIdx);
  scrubReplayToIndex(targetIdx);
}

document.getElementById('replay-timeline-prev-btn')?.addEventListener('click', () => {
  stepReplayToNextLog(-1);
});

document.getElementById('replay-timeline-next-btn')?.addEventListener('click', () => {
  stepReplayToNextLog(1);
});

const replayTimelineSlider = document.getElementById('replay-timeline-slider');
if (replayTimelineSlider) {
  replayTimelineSlider.addEventListener('pointerdown', () => {
    if (typeof battle !== 'undefined') {
      battle.replayMode = true;
      battle.running = false;
      if (typeof state !== 'undefined') state.paused = true;
      const playBtn = document.getElementById('replay-timeline-play-btn');
      if (playBtn) playBtn.textContent = 'Play';
    }
  });
  replayTimelineSlider.addEventListener('input', (e) => {
    const nextIdx = Number(e.target.value) || 0;
    if (typeof scrubReplayToIndex === 'function') {
      scrubReplayToIndex(nextIdx);
    }
  });
}document.getElementById('replay-timeline-play-btn')?.addEventListener('click', () => {
  if (typeof battle === 'undefined' || !battle.replayMode) return;
  battle.running = !battle.running;
  state.paused = !battle.running;
  const btn = document.getElementById('replay-timeline-play-btn');
  if (btn) btn.textContent = battle.running ? 'Pause' : 'Play';
  const pauseBtn = document.getElementById('pause-toggle-btn');
  if (pauseBtn) pauseBtn.textContent = state.paused ? 'Resume' : 'Pause';
});
document.getElementById('overlay-draft-btn')?.addEventListener('click', (e) => {
  if (typeof persistState === 'function') persistState();
  if (e.currentTarget?.tagName === 'A') return;
  navigateToPage(state.mode === 'dummy' ? 'dummy' : 'draft');
});

document.getElementById('clear-log-btn')?.addEventListener('click', () => {
  battle.logs = [];
  renderBattleLog();
});

document.getElementById('copy-log-btn')?.addEventListener('click', async (e) => {
  const btn = e.currentTarget;
  const copied = typeof copyBattleLogsToClipboard === 'function' && (await copyBattleLogsToClipboard());
  if (btn) {
    const prevText = btn.textContent;
    btn.textContent = copied ? 'Copied!' : 'Empty';
    setTimeout(() => {
      btn.textContent = prevText || 'Copy Logs';
    }, 1200);
  }
});
document.getElementById('draft-strategy-pick-btn')?.addEventListener('click', () => {
  const strat = document.getElementById('draft-strategy-select')?.value || 'balanced';
  state.playerSelection = buildStrategyTeam(strat);
  if (state.mode === '4v4' && typeof applySmartEnemyStrategy === 'function') {
    applySmartEnemyStrategy();
  }
  renderTeamBuilders();
  renderPageViews();
});

document.querySelectorAll('.open-codex-trigger').forEach((btn) => {
  btn.addEventListener('click', () => {
    openCharacterViewer();
  });
});

document.getElementById('close-character-viewer-btn')?.addEventListener('click', () => {
  if (characterViewerState.mode === 'detail') {
    characterViewerState.mode = 'grid';
    renderCharacterViewer();
  } else {
    closeCharacterViewer();
  }
});

document.getElementById('viewer-grid-btn')?.addEventListener('click', () => {
  characterViewerState.mode = 'grid';
  renderCharacterViewer();
});

document.getElementById('close-skill-preview-btn')?.addEventListener('click', () => {
  closeSkillPreview();
});

document.getElementById('replay-skill-preview-btn')?.addEventListener('click', () => {
  playSkillPreviewAnimation();
});

document.getElementById('close-codex-btn')?.addEventListener('click', () => {
  document.getElementById('codex-modal')?.classList.add('hidden');
});

window.addEventListener('keydown', (e) => {
  const previewModal = document.getElementById('skill-preview-modal');
  if (previewModal && !previewModal.classList.contains('hidden')) {
    if (e.key === 'Escape') closeSkillPreview();
    return;
  }
  const viewerModal = document.getElementById('character-viewer-modal');
  if (viewerModal && !viewerModal.classList.contains('hidden')) {
    if (e.key === 'Escape') {
      if (characterViewerState.mode === 'detail') {
        characterViewerState.mode = 'grid';
        renderCharacterViewer();
      } else {
        closeCharacterViewer();
      }
    } else if (characterViewerState.mode === 'detail' && e.key === 'ArrowLeft') {
      stepCharacterViewer(-1);
    } else if (characterViewerState.mode === 'detail' && e.key === 'ArrowRight') {
      stepCharacterViewer(1);
    }
    return;
  }
  if (state.page !== 'battle') return;
  if (['1', '2', '3', '4'].includes(e.key)) {
    const idx = Number(e.key) - 1;
    const playerUnits = battle.units.filter((u) => u.side === 'player');
    if (playerUnits[idx]) {
      state.selectedUnitId = playerUnits[idx].uid;
      triggerUnionBurst(playerUnits[idx]);
      renderAllUI();
    }
  } else if (e.code === 'Space') {
    e.preventDefault();
    document.getElementById('pause-toggle-btn')?.click();
  }
});

function normalizeInitialPage(rawPage) {
  const map = {
    lobby: 'lobby',
    character: 'viewer',
    viewer: 'viewer',
    battle_draft: 'draft',
    draft: 'draft',
    battle_live: 'battle',
    battle: 'battle',
    dummy_draft: 'draft',
    dummy_live: 'dummy',
    dummy: 'dummy',
  };
  return map[rawPage] || 'lobby';
}

let lastTimestamp = performance.now();
function mainLoop(now) {
  const rawDt = Math.min(0.05, Math.max(0, (now - lastTimestamp) / 1000));
  lastTimestamp = now;

  try {
    if (state.page === 'battle' || state.page === 'dummy') {
      updateBattle(rawDt);
      renderArena();
      renderUbDeck();
    }

    if (typeof updatePreviewAndViewerRigs === 'function') {
      updatePreviewAndViewerRigs(rawDt);
    }
  } catch (err) {
    console.error('[mainLoop]', err);
  }

  requestAnimationFrame(mainLoop);
}

function initDummySandboxControls() {
  const selectorsWrap = document.getElementById('sandbox-enemy-selectors');
  const slotCountSel = document.getElementById('sandbox-slot-count');
  const roundLabel = document.getElementById('sandbox-round-label');
  if (roundLabel) roundLabel.textContent = String(state.sandboxSettings?.roundNumber || 1);

  if (selectorsWrap && Array.isArray(CHARACTER_TEMPLATES)) {
    const count = Math.max(1, Math.min(4, Number(state.dummyCount) || 4));
    const opts = CHARACTER_TEMPLATES.map((t) => `<option value="${t.id}">${t.name}</option>`).join('');
    selectorsWrap.innerHTML = Array.from({ length: count }, (_, i) => `
      <div class="bg-slate-950/80 border border-slate-800 rounded-xl px-2.5 py-2 flex items-center justify-between gap-2">
        <span class="text-[11px] font-extrabold text-slate-400">Slot ${i + 1}</span>
        <select data-dummy-slot="${i}" class="bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 text-xs font-bold text-white">${opts}</select>
      </div>
    `).join('');
    selectorsWrap.querySelectorAll('[data-dummy-slot]').forEach((sel) => {
      const idx = Number(sel.getAttribute('data-dummy-slot'));
      sel.value = state.dummyEnemySelection?.[idx] || 'training_dummy';
      sel.onchange = () => {
        state.dummyEnemySelection[idx] = sel.value;
        if (typeof persistState === 'function') persistState();
        if (typeof renderTeamBuilders === 'function') renderTeamBuilders();
      };
    });
  }

  if (slotCountSel) {
    slotCountSel.value = String(state.dummyCount || 4);
    slotCountSel.onchange = (e) => {
      state.dummyCount = Math.max(1, Math.min(4, Number(e.target.value) || 4));
      if (typeof persistState === 'function') persistState();
      initDummySandboxControls();
      if (typeof renderTeamBuilders === 'function') renderTeamBuilders();
    };
  }

  const bindChk = (id, key, restartLive = false) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.checked = Boolean(state.sandboxSettings?.[key]);
    el.onchange = () => {
      state.sandboxSettings[key] = el.checked;
      if (typeof persistState === 'function') persistState();
      if (restartLive && state.page === 'dummy') {
        initBattle({ autoStart: true });
      }
    };
  };
  bindChk('sandbox-disable-ub', 'disableUb', true);
  bindChk('sandbox-boss-mode', 'bossMode', true);
  bindChk('sandbox-no-deaths', 'noDeaths', false);
  bindChk('sandbox-infinite-tp', 'infiniteTp', false);

  const nextRoundBtn = document.getElementById('sandbox-next-round-btn');
  if (nextRoundBtn) {
    nextRoundBtn.onclick = () => {
      state.sandboxSettings.roundNumber = (state.sandboxSettings.roundNumber || 1) + 1;
      if (typeof persistState === 'function') persistState();
      if (roundLabel) roundLabel.textContent = String(state.sandboxSettings.roundNumber);
      if (state.page === 'dummy') {
        initBattle({ autoStart: true });
      }
    };
  }
}

let startupInitialized = false;
function startAppOnce() {
  if (startupInitialized) return;
  startupInitialized = true;

  const rawInitial =
    typeof window !== 'undefined' && window.__INITIAL_PAGE__
      ? window.__INITIAL_PAGE__
      : 'lobby';
  const resolvedPage = normalizeInitialPage(rawInitial);
  state.page = resolvedPage;

  if (rawInitial === 'dummy_draft' || rawInitial === 'dummy_live' || rawInitial === 'dummy') {
    state.mode = 'dummy';
  } else if (rawInitial === 'battle_draft' || rawInitial === 'battle_live' || rawInitial === 'battle') {
    state.mode = '4v4';
  }

  if (
    resolvedPage === 'draft' &&
    state.mode === '4v4' &&
    (!Array.isArray(state.enemySelection) || !state.enemySelection.length) &&
    typeof applySmartEnemyStrategy === 'function'
  ) {
    applySmartEnemyStrategy();
  }

  initDummySandboxControls();
  if (typeof renderTeamBuilders === 'function') {
    renderTeamBuilders();
  }

  const autoStart = resolvedPage === 'battle' || resolvedPage === 'dummy';
  if (typeof initBattle === 'function') {
    initBattle({ autoStart });
  }

  if (resolvedPage === 'viewer' && typeof openCharacterViewer === 'function') {
    openCharacterViewer();
  }

  renderAllUI({ immediate: true });
  if (typeof syncBgmForPage === 'function') {
    syncBgmForPage(resolvedPage, { newBattle: autoStart });
    const resumeBgmOnGesture = () => {
      syncBgmForPage(state.page, { newBattle: false });
    };
    window.addEventListener('pointerdown', resumeBgmOnGesture, { once: true });
    window.addEventListener('keydown', resumeBgmOnGesture, { once: true });
  }
  requestAnimationFrame(mainLoop);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', startAppOnce, { once: true });
} else {
  startAppOnce();
}