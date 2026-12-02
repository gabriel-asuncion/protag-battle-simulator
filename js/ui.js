// =========================================================================
// FULL-SCREEN PCRD BATTLE UI & LOBBY/DRAFT VIEWS
// =========================================================================
function renderPageViews() {
  const nonBattleHeader = document.getElementById('non-battle-header');
  const lobbyView = document.getElementById('lobby-view');
  const draftView = document.getElementById('draft-view');
  const battleView = document.getElementById('battle-view');

  const isBattle = state.page === 'battle' || state.page === 'dummy';
  if (nonBattleHeader) {
    nonBattleHeader.classList.toggle('hidden', isBattle);
  }
  if (lobbyView) {
    lobbyView.classList.toggle('hidden', state.page !== 'lobby');
    lobbyView.style.display = state.page === 'lobby' ? 'flex' : 'none';
  }
  if (draftView) {
    draftView.classList.toggle('hidden', state.page !== 'draft');
    draftView.style.display = state.page === 'draft' ? 'flex' : 'none';
  }
  if (battleView) {
    battleView.classList.toggle('hidden', !isBattle);
    battleView.style.display = isBattle ? 'flex' : 'none';
  }

  document.querySelectorAll('.page-nav-btn').forEach((btn) => {
    const active = btn.getAttribute('data-page') === state.page;
    btn.className = `page-nav-btn px-3 py-1.5 rounded-lg text-xs font-bold transition ${
      active ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300 hover:text-white'
    }`;
  });

  const d4 = document.getElementById('draft-mode-4v4-btn');
  const dd = document.getElementById('draft-mode-dummy-btn');
  if (d4 && dd) {
    d4.className = `px-3 py-1.5 rounded-lg text-xs font-bold ${
      state.mode === '4v4' ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:text-white'
    }`;
    dd.className = `px-3 py-1.5 rounded-lg text-xs font-bold ${
      state.mode === 'dummy' ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:text-white'
    }`;
  }

  const modeHud = document.getElementById('hud-mode-label');
  if (modeHud) {
    modeHud.textContent = state.mode === '4v4' ? '4v4' : `4v${state.dummyCount}`;
  }

  const menuModeBtn = document.getElementById('menu-toggle-mode-btn');
  if (menuModeBtn) {
    menuModeBtn.textContent = state.mode === '4v4' ? 'Mode: 4v4' : `Mode: ${state.dummyCount} Dummy`;
  }

  const autoBtn = document.getElementById('auto-ub-btn');
  if (autoBtn) {
    autoBtn.classList.toggle('is-active', Boolean(state.autoUb));
    autoBtn.textContent = state.autoUb ? 'AUTO' : 'MANUAL';
  }

  const speedBtn = document.getElementById('speed-cycle-btn');
  if (speedBtn) {
    speedBtn.classList.toggle('is-active', state.speed !== 1);
    speedBtn.textContent = state.speed === 1 ? '▶▶' : `${state.speed}x`;
  }

  const showcase = document.getElementById('lobby-showcase-sprites');
  if (showcase && state.page === 'lobby' && showcase.dataset.rendered !== '1') {
    const sampleIds = [
      'bram_ironclad',
      'vespera_nightstep',
      'mirella_hexthread',
      'orin_pyrecaster',
      'lyra_windpiercer',
      'talia_dewsong',
    ];
    showcase.innerHTML = sampleIds
      .map((id) => {
        const tpl = getTemplateById(id);
        return `
          <div class="bg-slate-950/75 border border-slate-800 rounded-2xl p-2.5 flex flex-col items-center text-center">
            <div class="anim-idle">${renderCharacterSpriteSVG({ templateId: id, side: 'player' }, false)}</div>
            <div class="text-[10px] font-bold text-slate-200 mt-1 truncate max-w-[78px]">${tpl.name.split(' ')[0]}</div>
          </div>
        `;
      })
      .join('');
    showcase.dataset.rendered = '1';
  }

  const draftFilter = state.draftFilter || 'all';
  document.querySelectorAll('.draft-filter-btn').forEach((btn) => {
    const active = btn.getAttribute('data-draft-filter') === draftFilter;
    btn.className = `draft-filter-btn px-3.5 py-1 rounded-full text-xs font-extrabold transition ${
      active
        ? 'bg-blue-600 text-white shadow-sm'
        : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50'
    }`;
  });

  const draftCards = document.getElementById('draft-roster-cards');
  if (draftCards && state.page === 'draft') {
    const zoneGroup = (z) =>
      z === 'vanguard' || z === 'frontline'
        ? 'front'
        : z === 'flank' || z === 'center' || z === 'pivot'
        ? 'middle'
        : 'back';

    const filteredRoster = CHARACTER_TEMPLATES.filter(
      (c) => draftFilter === 'all' || zoneGroup(c.positionZone) === draftFilter
    );
    const draftSig = `${draftFilter}|${CHARACTER_TEMPLATES.length}|${state.playerSelection.join(',')}`;

    if (draftCards.dataset.draftSig !== draftSig) {
      draftCards.dataset.draftSig = draftSig;
      draftCards.innerHTML = filteredRoster
        .map((c) => {
          const inPlayer = state.playerSelection.includes(c.id);
          const grp = zoneGroup(c.positionZone).toUpperCase();
          return `
            <button data-draft-id="${c.id}" title="${c.name} (${c.positionZone})" class="relative aspect-square rounded-2xl border-2 ${
              inPlayer ? 'border-amber-400 ring-2 ring-amber-300/70' : 'border-slate-300 hover:border-sky-400'
            } bg-gradient-to-b from-blue-900 to-indigo-950 overflow-hidden transition active:scale-95">
              <div class="pcrd-head-portrait ${inPlayer ? 'brightness-75' : ''}">
                ${renderCharacterHeadSprite({ templateId: c.id, name: c.name })}
              </div>
              <span class="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-slate-950/80 text-[9px] font-extrabold text-amber-200">${grp}</span>
              ${
                inPlayer
                  ? `<span class="absolute top-1 right-1 w-6 h-6 rounded-full bg-amber-400 border-2 border-white text-slate-950 font-black text-xs flex items-center justify-center shadow">✓</span>`
                  : ''
              }
              <div class="absolute inset-x-0 bottom-0 bg-slate-950/80 text-[10px] font-bold text-white truncate px-1 py-0.5 text-center">
                ${c.name.split(' ')[0]}
              </div>
            </button>
          `;
        })
        .join('');

      draftCards.querySelectorAll('[data-draft-id]').forEach((btn) => {
        const id = btn.getAttribute('data-draft-id');
        const tpl = getTemplateById(id);
        if (tpl) bindCharacterTooltip(btn, tpl);
        btn.addEventListener('click', () => {
          hideCharacterTooltip();
          const existingIdx = state.playerSelection.indexOf(id);
          if (existingIdx >= 0) {
            state.playerSelection.splice(existingIdx, 1);
          } else if (state.playerSelection.length < 4) {
            state.playerSelection.push(id);
          }
          // Auto-arrange: left = furthest back (highest rangeCenter/distance), right = closest to center
          state.playerSelection.sort((a, b) => {
            const ta = getTemplateById(a);
            const tb = getTemplateById(b);
            const za = ta.distance ?? POSITION_ZONES.find((p) => p.id === ta.positionZone)?.rangeCenter ?? 465;
            const zb = tb.distance ?? POSITION_ZONES.find((p) => p.id === tb.positionZone)?.rangeCenter ?? 465;
            return zb - za;
          });
          renderTeamBuilders();
          renderAllUI();
        });
      });
    }

  }
}

function renderWindupSpeechBubbles() {
  const layer = document.getElementById('speech-bubbles-layer');
  if (!layer) return;

  const activeSpeakers = battle.units.filter((u) => u.alive && !u.hiddenUntilLateEntry && !u.exitedForUbRejoin && u.speechBubble);
  layer.innerHTML = activeSpeakers
    .map((u) => {
      const yStagger = (u.slotIndex - 1.5) * 14;
      const totalOffsetPx = u.lungeOffset + u.knockbackOffset;
      const bubbleStyle = u.speechBubble.isUb
        ? 'bg-amber-300 text-slate-950 border-2 border-white font-extrabold'
        : 'bg-white text-slate-950 border-2 border-slate-800 font-extrabold';

      const bubbleOffsetPx = typeof hasActionFrames === 'function' && hasActionFrames(u.templateId) ? 114 : 88;
      return `
        <div class="windup-speech-bubble absolute ${bubbleStyle} rounded-full px-3 py-1 text-[11px] sm:text-xs leading-tight shadow-xl" data-bubble-left="${u.visualX.toFixed(2)}% + ${totalOffsetPx.toFixed(1)}px" data-bubble-top="calc(64% + ${yStagger}px - ${bubbleOffsetPx}px)">
          ${u.speechBubble.text}
        </div>
      `;
    })
    .join('');

  layer.querySelectorAll('[data-bubble-left]').forEach((el) => {
    const leftExpr = el.getAttribute('data-bubble-left') || '50% + 0px';
    el.style.left = `calc(${leftExpr})`;
    el.style.top = el.getAttribute('data-bubble-top') || '42%';
  });
}

function formatBattleLogsText() {
  if (!battle || !Array.isArray(battle.logs) || !battle.logs.length) return '';
  return [...battle.logs]
    .reverse()
    .map((entry) => `[${entry.time}] ${entry.message}`)
    .join('\n');
}

async function copyBattleLogsToClipboard() {
  const text = formatBattleLogsText();
  if (!text) return false;
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    await navigator.clipboard.writeText(text);
    return true;
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  const ok = document.execCommand('copy');
  document.body.removeChild(textarea);
  return ok;
}

function addLog(category, message) {
  if (!battle) return;
  if (!Array.isArray(battle.logs)) battle.logs = [];
  const secElapsed = Math.max(0, Math.floor(Number(battle.elapsedSec) || 0));
  const mins = String(Math.floor(secElapsed / 60)).padStart(2, '0');
  const secs = String(secElapsed % 60).padStart(2, '0');
  battle.logs.unshift({ category, time: `${mins}:${secs}`, message });
  renderBattleLog();
}
function getUnifiedActionBarPct(unit) {
  if (!unit.alive) return 0;
  if (unit.actionPhase === 'IDLE') {
    const idleNorm = Math.max(0, Math.min(100, unit.actionGauge)) / 100;
    return idleNorm * 64;
  }
  if (unit.actionPhase === 'WINDUP') {
    const windNorm = unit.phaseDuration > 0 ? Math.max(0, Math.min(1, unit.phaseTimer / unit.phaseDuration)) : 0;
    return 64 + windNorm * 20;
  }
  const followNorm = unit.phaseDuration > 0 ? Math.max(0, Math.min(1, unit.phaseTimer / unit.phaseDuration)) : 0;
  return 84 + followNorm * 16;
}

function renderArena() {
  const cutinEl = document.getElementById('ub-cutin-container');
  const dimEl = document.getElementById('ub-dimension-backdrop');
  const ubCameraActive = Boolean(
    battle.cutscene &&
      (battle.cutscene.remaining > 0 || battle.cutscene.dimensionRemaining > 0 || state.ubPauseRemaining > 0)
  );
  if (cutinEl && (!battle.cutscene || battle.cutscene.remaining <= 0)) {
    cutinEl.innerHTML = '';
    cutinEl.classList.add('hidden');
  }
  if (dimEl) {
    if (ubCameraActive && battle.cutscene) {
      const theme = battle.cutscene.dimensionTheme || 'theme-crimson';
      const dimKey = `${battle.cutscene.casterUid}_${battle.cutscene.ubName}`;
      if (dimEl.dataset.dimKey !== dimKey || dimEl.classList.contains('hidden')) {
        dimEl.dataset.dimKey = dimKey;
        dimEl.className = `ub-dimension-backdrop ${theme}`;
        dimEl.innerHTML = `
          <div class="ub-dimension-rays"></div>
          <div class="ub-dimension-floor"></div>
          <div class="ub-dimension-flash"></div>
          <div class="ub-dimension-banner">★ ${battle.cutscene.ubName || 'UNION BURST'}</div>
        `;
      }
    } else if (!dimEl.classList.contains('hidden')) {
      dimEl.classList.add('hidden');
      dimEl.innerHTML = '';
      delete dimEl.dataset.dimKey;
    }
  }

  const stallTier = typeof getAntiStallTier === 'function' ? getAntiStallTier() : 0;
  const stallIntensity = typeof getAntiStallArenaIntensity === 'function' ? getAntiStallArenaIntensity() : Math.min(1, stallTier * 0.16);
  const stallPulse = Number(battle?.antiStallPulse || 0);

  let stallOverlay = document.getElementById('anti-stall-intensity-layer');
  if (!stallOverlay && document.getElementById('arena-stage')?.parentElement) {
    stallOverlay = document.createElement('div');
    stallOverlay.id = 'anti-stall-intensity-layer';
    stallOverlay.className = 'absolute inset-0 pointer-events-none z-[18] transition-all duration-300';
    document.getElementById('arena-stage').parentElement.appendChild(stallOverlay);
  }
  if (stallOverlay) {
    if (stallTier > 0 && (state.page === 'battle' || state.page === 'dummy')) {
      const vigAlpha = Math.min(0.62, 0.14 + stallIntensity * 0.42 + stallPulse * 0.16).toFixed(2);
      const glowAlpha = Math.min(0.38, 0.06 + stallIntensity * 0.25 + stallPulse * 0.14).toFixed(2);
      stallOverlay.style.opacity = '1';
      stallOverlay.style.background = `radial-gradient(circle at 50% 58%, rgba(239, 68, 68, ${glowAlpha}) 0%, rgba(127, 29, 29, ${(vigAlpha * 0.45).toFixed(2)}) 58%, rgba(24, 9, 14, ${vigAlpha}) 100%)`;
      stallOverlay.style.boxShadow = `inset 0 0 ${Math.round(36 + stallTier * 18 + stallPulse * 24)}px rgba(248, 113, 113, ${Math.min(0.65, 0.18 + stallTier * 0.08 + stallPulse * 0.2).toFixed(2)})`;
    } else {
      stallOverlay.style.opacity = '0';
      stallOverlay.style.background = 'transparent';
      stallOverlay.style.boxShadow = 'none';
    }
  }

  // Dynamic Camera Zoom & Framing during UB Cutscene / Impact or Active Battle Framing
  const arenaStage = document.getElementById('arena-stage');
  const activeGsFocusForCamera = battle.units.find(
    (unit) => unit && unit.alive && isGsEquipped(unit) && (unit.gsSkillFocusTimer || 0) > 0
  );
  const gsCameraBoost = activeGsFocusForCamera
    ? Math.sin(
        Math.max(
          0,
          Math.min(
            1,
            (activeGsFocusForCamera.gsSkillFocusTimer || 0) /
              Math.max(0.1, activeGsFocusForCamera.gsSkillFocusDuration || 0.58)
          )
        ) * Math.PI
      ) * 0.08
    : 0;

  if (arenaStage) {
    const stallZoom = stallTier > 0 ? Math.min(1.08, 1 + stallIntensity * 0.07 + stallPulse * 0.025) : 1;
    const stallContrast = (1 + stallIntensity * 0.16 + stallPulse * 0.08).toFixed(2);
    const stallSaturate = (1 + stallIntensity * 0.35 + stallPulse * 0.18).toFixed(2);
    arenaStage.style.filter = stallTier > 0 ? `contrast(${stallContrast}) saturate(${stallSaturate})` : '';
    if (ubCameraActive) {
      const originX = battle.cutscene.cameraOriginX ?? 50;
      const scale = Math.max(battle.cutscene.cameraScale ?? 1.22, (battle.cutscene.cameraScale ?? 1.22) * stallZoom);
      arenaStage.style.transformOrigin = `${originX.toFixed(1)}% 62%`;
      arenaStage.style.transform = `scale(${scale.toFixed(2)})`;
    } else {
      const framedUnits = battle.units.filter(
        (u) => u && u.alive && !u.hiddenUntilLateEntry && !u.exitedForUbRejoin && !u.enteringBattle
      );
      if (framedUnits.length > 0) {
        const xs = framedUnits.map((u) => (Number.isFinite(u.visualX) ? u.visualX : 50));
        const minX = Math.min(...xs);
        const maxX = Math.max(...xs);
        const rawSpan = Math.max(8, maxX - minX);
        const paddedSpan = rawSpan + 28;
        const fitScale = Math.max(0.80, Math.min(1.22, 68 / paddedSpan));
        const effectiveGsBoost = gsCameraBoost * 1.5;
        const maxSafeScale = Math.max(0.86, Math.min(1.28, fitScale + 0.14));
        const dynamicScale = Math.max(0.80, Math.min(maxSafeScale, fitScale * stallZoom + effectiveGsBoost));
        const centerX = activeGsFocusForCamera && Number.isFinite(activeGsFocusForCamera.visualX)
          ? (minX + maxX) * 0.35 + activeGsFocusForCamera.visualX * 0.3
          : (minX + maxX) / 2;
        const panPct = Math.max(-10, Math.min(10, (50 - centerX) * 0.45));
        const originX = activeGsFocusForCamera && Number.isFinite(activeGsFocusForCamera.visualX)
          ? Math.max(20, Math.min(80, activeGsFocusForCamera.visualX))
          : 50;
        arenaStage.style.transformOrigin = `${originX.toFixed(1)}% 64%`;
        arenaStage.style.transform = `translate3d(${panPct.toFixed(2)}%, 0, 0) scale(${dynamicScale.toFixed(3)})`;
      } else {        arenaStage.style.transformOrigin = '50% 62%';
        arenaStage.style.transform = `scale(${stallZoom.toFixed(3)})`;
      }
    }
  }  const timerEl = document.getElementById('battle-timer');
  if (timerEl) {
    const totalElapsedSec = Math.max(0, Math.floor(Number(battle.elapsedSec ?? battle.timeRemaining) || 0));
    const mins = String(Math.floor(totalElapsedSec / 60)).padStart(2, '0');
    const secs = String(totalElapsedSec % 60).padStart(2, '0');
    timerEl.textContent = `${mins}:${secs}`;
  }

  const fxLayer = document.getElementById('fx-layer');
  if (fxLayer) {
    let customUbFxLayer = document.getElementById('ub-custom-fx-layer');
    if (!customUbFxLayer && fxLayer.parentElement) {
      customUbFxLayer = document.createElement('div');
      customUbFxLayer.id = 'ub-custom-fx-layer';
      customUbFxLayer.className = 'absolute inset-0 pointer-events-none overflow-visible z-[26]';
      fxLayer.parentElement.insertBefore(customUbFxLayer, fxLayer.nextSibling);
    }

    fxLayer.innerHTML = battle.fxList
      .map((fx) => {
        const p = Math.min(1, fx.age / fx.duration);
        const opacity = Math.max(0.12, 1 - p * 0.85).toFixed(2);
        const flipClass = fx.side === 'enemy' ? '-scale-x-100' : '';
        const spriteSrc = typeof getActionFxSpriteSrc === 'function' ? getActionFxSpriteSrc(fx.fxKey) : null;
        const xPos =
          fx.kind === 'orb'
            ? fx.fromX + (fx.toX - fx.fromX) * Math.min(1, p * 1.35)
            : fx.toX;
        const fxScale = (0.9 + p * 0.5).toFixed(2);

        if (spriteSrc) {
          return `
            <div class="absolute pointer-events-none" data-fx-left="${xPos.toFixed(2)}%" data-fx-opacity="${opacity}" data-fx-scale="${fxScale}">
              <img src="${spriteSrc}" alt="" draggable="false" class="w-28 h-28 sm:w-32 sm:h-32 object-contain drop-shadow-[0_4px_12px_rgba(0,0,0,0.45)] ${flipClass}" />
            </div>
          `;
        }

        // High-visibility action FX fallback when action_fx_grid.png is not yet in assets/
        if (fx.kind === 'slash') {
          return `
            <div class="absolute pointer-events-none" data-fx-left="${xPos.toFixed(2)}%" data-fx-opacity="${opacity}" data-fx-scale="${fxScale}">
              <svg viewBox="0 0 80 80" class="w-24 h-24 overflow-visible ${flipClass}">
                <path d="M12 64 Q42 18 70 12 Q46 36 20 70 Z" fill="${fx.color}" stroke="#0f172a" stroke-width="2"/>
                <path d="M20 50 Q46 24 66 22" stroke="#ffffff" stroke-width="3" fill="none" stroke-linecap="round"/>
              </svg>
            </div>
          `;
        }

        return `
          <div class="absolute pointer-events-none" data-fx-left="${xPos.toFixed(2)}%" data-fx-opacity="${opacity}" data-fx-scale="${fxScale}">
            <svg viewBox="0 0 96 72" class="w-28 h-24 overflow-visible">
              <ellipse cx="48" cy="38" rx="30" ry="13" fill="${fx.color}" fill-opacity="0.32" stroke="${fx.color}" stroke-width="3.5"/>
              <circle cx="48" cy="38" r="10" fill="#ffffff" fill-opacity="0.75"/>
            </svg>
          </div>
        `;
      })
      .join('');

    fxLayer.querySelectorAll('[data-fx-left]').forEach((el) => {
      el.style.left = el.getAttribute('data-fx-left') || '50%';
      el.style.top = '64%';
      const sc = el.getAttribute('data-fx-scale') || '1';
      el.style.transform = `translate(-50%, -50%) scale(${sc})`;
      el.style.opacity = el.getAttribute('data-fx-opacity') || '1';
    });

    if (customUbFxLayer) {
      let desiredUbKey = '';
      let desiredUbHtml = '';

      const inCustomUbDim = Boolean(
        battle.cutscene &&
          (battle.cutscene.remaining || 0) <= 0 &&
          (battle.cutscene.dimensionRemaining || 0) > 0 &&
          battle.cutscene.strikeStarted
      );

      if (inCustomUbDim) {
        const caster = battle.units.find((x) => x.uid === battle.cutscene.casterUid);
        const target =
          battle.units.find((x) => Array.isArray(battle.cutscene.affectedUids) && battle.cutscene.affectedUids.includes(x.uid) && x.alive) ||
          battle.units.find((x) => x.alive && !x.enteringBattle && x.side !== caster?.side) ||
          caster;
        const tx = Number.isFinite(target?.visualX) ? target.visualX : 72;
        const cx = Number.isFinite(caster?.visualX) ? caster.visualX : 28;
        const isEnemyCaster = caster?.side === 'enemy';
        const styleKey = battle.cutscene.customMagicUbStyle;

        if (styleKey === 'hydro_beam') {
          const pulseNum = Math.max(1, battle.cutscene.volleyPulse || 1);
          const leftPct = Math.max(8, Math.min(86, Math.min(cx, tx) + 3));
          const widthPct = Math.max(16, Math.min(82, Math.abs(tx - cx) + 10));
          const pumpX = Math.max(12, Math.min(84, cx + (isEnemyCaster ? -6 : 6)));
          const splashX = Math.max(18, Math.min(92, tx + ((pulseNum % 3) - 1) * 3));
          const jetOrigin = isEnemyCaster ? 'transform-origin:right center;' : 'transform-origin:left center;';
          desiredUbKey = `hydro_${battle.cutscene.casterUid}_${pulseNum}`;
          desiredUbHtml = `<div class="ub-cosmo-pump-fx" data-cosmo-pulse="${pulseNum}"><div class="ub-cosmo-pump-source" style="left:${pumpX.toFixed(1)}%;"></div><div class="ub-cosmo-stream-jet" style="left:${leftPct.toFixed(1)}%;width:${widthPct.toFixed(1)}%;${jetOrigin}"></div><div class="ub-cosmo-splash-ring" style="left:${splashX.toFixed(1)}%;"></div></div>`;
        } else if (styleKey === 'sky_heat') {
          desiredUbKey = `skyheat_${battle.cutscene.casterUid}`;
          desiredUbHtml = `<div class="ub-dim-custom-fx"><div class="ub-dim-sky-heat" style="left:${tx.toFixed(1)}%;"></div></div>`;
        } else if (styleKey === 'meteor') {
          const foes = battle.units.filter((x) => x.alive && !x.enteringBattle && x.side !== caster?.side);
          const anchorEnemy = foes[0] || target;
          const impactX = Number.isFinite(anchorEnemy?.visualX) ? anchorEnemy.visualX : tx;
          const zoneWidthPct = Math.max(24, Math.min(56, ((battle.cutscene?.aoeRange || 400) / 1000) * 44));
          desiredUbKey = `meteor_${battle.cutscene.casterUid}`;
          desiredUbHtml = `<div class="ub-dim-custom-fx" style="z-index:26;"><div class="ub-orin-burn-zone" style="left:${impactX.toFixed(1)}%;width:${zoneWidthPct.toFixed(1)}%;"></div><div class="ub-dim-meteor" style="left:${impactX.toFixed(1)}%;"></div></div>`;
        } else if (battle.cutscene.customCutsceneStyle === 'rino_arrow_rain' && (battle.cutscene.volleyPulse || 0) > 0) {
          const pulseNum = battle.cutscene.volleyPulse || 1;
          const foes = battle.units.filter((x) => x.alive && !x.enteringBattle && x.side !== caster?.side);
          const centerPct = foes.length
            ? foes.reduce((acc, f) => acc + (Number.isFinite(f.visualX) ? f.visualX : 72), 0) / foes.length
            : tx;
          const spanWidthPct = foes.length > 1
            ? Math.max(26, Math.min(54, Math.abs(foes[foes.length - 1].visualX - foes[0].visualX) + 24))
            : 32;
          const offsets = [-18, -13, -8, -4, 0, 4, 8, 13, 18];
          const shafts = offsets
            .map((offset, idx) => {
              const jitter = ((pulseNum * 3 + idx * 5) % 4) - 1.5;
              const leftVal = Math.max(14, Math.min(94, centerPct + offset + jitter));
              const delayMs = idx * 18;
              return `<div class="ub-arrow-shaft" style="left:${leftVal.toFixed(1)}%;animation-delay:${delayMs}ms;"></div>`;
            })
            .join('');
          const flashes = [-12, -2, 8, 16]
            .map((offset, idx) => {
              const leftVal = Math.max(16, Math.min(92, centerPct + offset + ((pulseNum + idx) % 2 === 0 ? 2 : -2)));
              const delayMs = 95 + idx * 28;
              return `<div class="ub-arrow-impact-flash" style="left:${leftVal.toFixed(1)}%;animation-delay:${delayMs}ms;"></div>`;
            })
            .join('');
          desiredUbKey = `rino_${battle.cutscene.casterUid}_${pulseNum}`;
          desiredUbHtml = `<div class="ub-arrow-volley-rain" data-volley-pulse="${pulseNum}"><div class="ub-arrow-fire-glow" style="left:${centerPct.toFixed(1)}%;width:${spanWidthPct.toFixed(1)}%;"></div>${shafts}${flashes}</div>`;
        } else if (battle.cutscene.customCutsceneStyle === 'lyra_piercing_arrow') {
          const foes = battle.units.filter((x) => x.alive && !x.enteringBattle && x.side !== caster?.side);
          const farthestX = foes.length
            ? (isEnemyCaster
                ? Math.min(...foes.map((f) => (Number.isFinite(f.visualX) ? f.visualX : 28)))
                : Math.max(...foes.map((f) => (Number.isFinite(f.visualX) ? f.visualX : 72))))
            : tx;
          const lineStart = isEnemyCaster ? Math.max(8, Math.min(cx - 6, farthestX - 10)) : Math.max(10, Math.min(84, cx + 6));
          const lineEnd = isEnemyCaster ? Math.min(92, Math.max(lineStart + 14, cx - 6)) : Math.max(lineStart + 14, Math.min(94, farthestX + 12));
          const ringLeft = isEnemyCaster ? Math.max(14, cx - 10) : Math.min(86, cx + 10);
          const beamOrigin = isEnemyCaster ? 'transform-origin:right center;' : 'transform-origin:left center;';
          desiredUbKey = `lyra_${battle.cutscene.casterUid}_${battle.cutscene.volleyPulse || 1}`;
          desiredUbHtml = `<div class="ub-pierce-line-fx"><div class="ub-pierce-wind-ring" style="left:${ringLeft.toFixed(1)}%;"></div><div class="ub-pierce-arrow-beam" style="left:${lineStart.toFixed(1)}%;width:${(lineEnd - lineStart).toFixed(1)}%;${beamOrigin}"></div></div>`;
        }
      }

      if (customUbFxLayer.dataset.ubFxKey !== desiredUbKey) {
        customUbFxLayer.dataset.ubFxKey = desiredUbKey;
        customUbFxLayer.innerHTML = desiredUbHtml;
      }
    }
  }

  const unitsLayer = document.getElementById('arena-units-layer');
  if (!unitsLayer) return;

  // Persistent ground buff/debuff zones (e.g., Neneka's Mirror Field)
  let fieldLayer = document.getElementById('field-zones-layer');
  if (!fieldLayer && unitsLayer.parentElement) {
    fieldLayer = document.createElement('div');
    fieldLayer.id = 'field-zones-layer';
    fieldLayer.className = 'absolute inset-0 pointer-events-none z-[4] overflow-hidden';
    unitsLayer.parentElement.insertBefore(fieldLayer, unitsLayer);
  }

  if (fieldLayer) {
    const activeFields = Array.isArray(battle.fields) ? battle.fields.filter((f) => f.remaining > 0) : [];
    fieldLayer.innerHTML = activeFields
      .map((f) => {
        const centerXPct = Math.max(8, Math.min(92, 50 + ((f.x ?? 0) / 1000) * 40));
        const widthPct = Math.max(18, Math.min(82, ((f.range || 400) * 2 / 1000) * 40));
        const isBurnZone = f.kind === 'burn';
        const isPlayer = f.side === 'player';
        const bg = isBurnZone
          ? 'rgba(249, 115, 22, 0.24)'
          : (isPlayer ? 'rgba(192, 132, 252, 0.24)' : 'rgba(244, 63, 94, 0.22)');
        const border = isBurnZone
          ? 'rgba(251, 146, 60, 0.9)'
          : (isPlayer ? 'rgba(232, 121, 249, 0.85)' : 'rgba(251, 113, 133, 0.85)');
        const glow = isBurnZone
          ? 'rgba(234, 88, 12, 0.48)'
          : (isPlayer ? 'rgba(192, 132, 252, 0.45)' : 'rgba(244, 63, 94, 0.42)');
        const pillBg = isBurnZone
          ? 'bg-orange-950/90 border-orange-400/75 text-orange-100'
          : (isPlayer ? 'bg-fuchsia-950/90 border-fuchsia-400/70 text-fuchsia-100' : 'bg-rose-950/90 border-rose-400/70 text-rose-100');
        return `
          <div
            class="absolute -translate-x-1/2 -translate-y-1/2 rounded-full flex items-center justify-center"
            style="
              left: ${centerXPct.toFixed(2)}%;
              top: 68%;
              width: ${widthPct.toFixed(2)}%;
              height: 92px;
              background: radial-gradient(ellipse at center, ${bg} 0%, rgba(15, 23, 42, 0.04) 75%);
              border: 2px solid ${border};
              box-shadow: 0 0 24px ${glow}, inset 0 0 20px ${glow};
            "
          >
            <span class="absolute -bottom-5 px-2 py-0.5 rounded-full border text-[10px] font-extrabold whitespace-nowrap shadow ${pillBg}">
              ✦ ${f.label || 'Buff Zone'} • ${Math.ceil(f.remaining)}s
            </span>
          </div>
        `;
      })
      .join('');
  }

  // Ground AoE warning telegraphs (40% opacity red circle on the target floor during windup)
  let telegraphLayer = document.getElementById('aoe-telegraph-layer');
  if (!telegraphLayer && unitsLayer.parentElement) {
    telegraphLayer = document.createElement('div');
    telegraphLayer.id = 'aoe-telegraph-layer';
    telegraphLayer.className = 'absolute inset-0 pointer-events-none z-[5] overflow-hidden';
    unitsLayer.parentElement.insertBefore(telegraphLayer, unitsLayer);
  }

  if (telegraphLayer) {
    const AOE_ALL_ACTIONS = new Set(['ub_hourglass_paradox']);
    const AOE_NEAR_ACTIONS = new Set(['mag_aoe_burn', 'ub_aegis_cataclysm', 'ub_dawnstar_judgment']);
    const AOE_RANGE_ACTIONS = new Set([
      'ub_cataclysmic_meteor',
      'phys_aoe_750_kill_tp',
      'ub_ninon_frontline_aoe',
      'phys_front_aoe_stun',
      'phys_front_aoe_stun_kb',
      'phys_front_aoe',
      'ub_monica_frontline_aoe',
      'phys_aoe_700_slow',
      'ub_tsumugi_capture_web',
      'ub_rino_arrow_rain',
      'ub_lyra_piercing_arrow',
    ]);
    const AOE_FRONT_50_ACTIONS = new Set(['ub_llima_frontline_aoe', 'mag_front_aoe_stun']);

    const telegraphs = [];
    for (const caster of battle.units) {
      if (!caster.alive || caster.hiddenUntilLateEntry || caster.exitedForUbRejoin || caster.enteringBattle || caster.actionPhase !== 'WINDUP' || !caster.queuedAction) continue;

      const qa = caster.queuedAction;
      let actionCode = qa.actionCode || qa.action || '';
      if (!actionCode && qa.kind === 'ub' && caster.ub) {
        actionCode = caster.ub.action || '';
      }
      if (!actionCode && caster.autoSkills) {
        const matched = Object.values(caster.autoSkills).find((s) => s && s.name === qa.label);
        if (matched) actionCode = matched.action || '';
      }

      const isAllAoe = AOE_ALL_ACTIONS.has(actionCode);
      const isNearAoe = AOE_NEAR_ACTIONS.has(actionCode);
      const isRangeAoe = AOE_RANGE_ACTIONS.has(actionCode);
      const isFront50Aoe = AOE_FRONT_50_ACTIONS.has(actionCode);
      if (!isAllAoe && !isNearAoe && !isRangeAoe && !isFront50Aoe) continue;

      const foes = battle.units
        .filter((t) => t.alive && !t.enteringBattle && t.side !== caster.side)
        .sort((a, b) => Math.abs(a.visualX - caster.visualX) - Math.abs(b.visualX - caster.visualX));
      if (!foes.length) continue;

      let affected = foes;
      if (isFront50Aoe) {
        const frontX = foes[0].posX ?? 0;
        const maxRange = qa.skillDef?.aoeRange || 50;
        const inFront = foes.filter((t) => Math.abs((t.posX ?? 0) - frontX) <= maxRange);
        affected = inFront.length > 0 ? inFront : foes.slice(0, 1);
      } else if (isRangeAoe) {
        const maxRange = qa.skillDef?.range || 750;
        const inRange = foes.filter(
          (t) => Math.abs((t.posX ?? 0) - (caster.posX ?? 0)) <= maxRange
        );
        affected = inRange.length > 0 ? inRange : foes.slice(0, 1);
      } else if (!isAllAoe) {
        affected = foes.slice(0, 2);
      }
      const xs = affected.map((t) => t.visualX);
      const minX = Math.min(...xs);
      const maxX = Math.max(...xs);
      const centerX = (minX + maxX) / 2;
      const widthPct = Math.max(18, maxX - minX + 14);
      const progress =
        caster.phaseDuration > 0
          ? Math.max(0.08, Math.min(1, caster.phaseTimer / caster.phaseDuration))
          : 0.5;
      const label = qa.label || (qa.kind === 'ub' ? caster.ub?.name : 'AoE') || 'AoE';

      telegraphs.push({
        centerX,
        widthPct,
        progress,
        label,
        isUb: qa.kind === 'ub',
      });
    }

    telegraphLayer.innerHTML = telegraphs
      .map(
        (tg) => `
        <div
          class="absolute -translate-x-1/2 -translate-y-1/2 rounded-full flex items-center justify-center"
          style="
            left: ${tg.centerX.toFixed(2)}%;
            top: 68%;
            width: ${tg.widthPct.toFixed(2)}%;
            height: ${tg.isUb ? '86px' : '68px'};
            background: rgba(239, 68, 68, 0.40);
            border: 2px solid rgba(252, 165, 165, 0.92);
            box-shadow: 0 0 22px rgba(239, 68, 68, 0.45), inset 0 0 18px rgba(185, 28, 28, 0.45);
          "
        >
          <div
            class="w-full h-full rounded-full"
            style="
              background: rgba(239, 68, 68, 0.35);
              border: 1.5px solid rgba(254, 202, 202, 0.85);
              transform: scale(${tg.progress.toFixed(3)});
            "
          ></div>
          <span
            class="absolute -bottom-5 px-2 py-0.5 rounded-full bg-red-950/90 border border-red-400/70 text-[10px] font-extrabold text-red-100 whitespace-nowrap shadow"
          >
            ⚠ ${tg.label}
          </span>
        </div>
      `
      )
      .join('');
  }

  const existingMap = new Map();
  unitsLayer.querySelectorAll('[data-uid]').forEach((el) => {
    existingMap.set(el.getAttribute('data-uid'), el);
  });

  const activeIds = new Set(battle.units.map((u) => u.uid));
  existingMap.forEach((el, uid) => {
    if (!activeIds.has(uid)) el.remove();
  });

  const activeGsFocusUnit = battle.units.find(
    (unit) => unit && unit.alive && isGsEquipped(unit) && (unit.gsSkillFocusTimer || 0) > 0
  );
  let gsOverlayEl = unitsLayer.querySelector('[data-gs-focus-overlay="1"]');
  if (activeGsFocusUnit) {
    if (!gsOverlayEl) {
      gsOverlayEl = document.createElement('div');
      gsOverlayEl.setAttribute('data-gs-focus-overlay', '1');
      gsOverlayEl.className = 'gs-skill-focus-overlay pointer-events-none fixed inset-0 z-10';
      unitsLayer.prepend(gsOverlayEl);
    }
    const dur = Math.max(0.1, activeGsFocusUnit.gsSkillFocusDuration || 0.58);
    const ratio = Math.max(0, Math.min(1, (activeGsFocusUnit.gsSkillFocusTimer || 0) / dur));
    const pulseAlpha = Math.sin(ratio * Math.PI);
    gsOverlayEl.style.opacity = (pulseAlpha * 0.85).toFixed(3);
  } else if (gsOverlayEl) {
    gsOverlayEl.remove();
  }  for (const u of battle.units) {
    let spriteNode = existingMap.get(u.uid);    if (!spriteNode) {
      spriteNode = document.createElement('div');
      spriteNode.setAttribute('data-uid', u.uid);
      spriteNode.className = 'absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer transition-opacity duration-200';
      spriteNode.addEventListener('click', () => {
        state.selectedUnitId = u.uid;
        if (u.side === 'player' && u.tp >= MAX_TP && u.alive) {
          triggerUnionBurst(u);
        }
        renderAllUI();
      });
      unitsLayer.appendChild(spriteNode);
    }

    const isWindup = u.alive && u.actionPhase === 'WINDUP';
    const isSelected = state.selectedUnitId === u.uid;
    const inDimensionPhase = Boolean(
      battle.cutscene &&
        (battle.cutscene.remaining || 0) <= 0 &&
        (battle.cutscene.dimensionRemaining || 0) > 0
    );
    const isCutsceneCaster = Boolean(ubCameraActive && battle.cutscene?.casterUid === u.uid);
    const isAffectedTarget = Boolean(
      ubCameraActive &&
        Array.isArray(battle.cutscene?.affectedUids) &&
        battle.cutscene.affectedUids.includes(u.uid)
    );
    const isEnemyInDimension = Boolean(
      inDimensionPhase &&
        battle.cutscene?.isSupportUb &&
        battle.cutscene?.hasDebuff &&
        u.side !== battle.units.find((x) => x.uid === battle.cutscene?.casterUid)?.side &&
        u.alive
    );
    const isUbSpotlight = Boolean(isCutsceneCaster || isAffectedTarget || isEnemyInDimension);
    const dimForUb = Boolean(ubCameraActive && !isUbSpotlight);

    // Grounded on the stone colosseum floor inside the full-height #arena-stage
    const yStaggerPx = (u.slotIndex - 1.5) * 16;
    const totalOffsetPx = u.lungeOffset + u.knockbackOffset;
    const dirSign = u.side === 'player' ? 1 : -1;

    let displayXPct = u.visualX;
    let displayTopExpr = `calc(64% + ${yStaggerPx}px)`;

    if (inDimensionPhase && battle.cutscene) {
      const dimDur = Math.max(0.2, battle.cutscene.dimensionDuration || 2.1);
      const dimProgress = Math.max(0, Math.min(1, 1 - (battle.cutscene.dimensionRemaining || 0) / dimDur));

      if (battle.cutscene.isPhysicalDashUb && isCutsceneCaster) {
        // Aesthetic dash across the UB range after manga cut-in, then return to position
        const dashCurve = dimProgress < 0.65 ? Math.sin((dimProgress / 0.65) * (Math.PI / 2)) : Math.max(0, 1 - (dimProgress - 0.65) / 0.35);
        displayXPct = Math.max(12, Math.min(88, u.visualX + dirSign * (battle.cutscene.dashRangePct || 22) * dashCurve));
      } else if (battle.cutscene.isSupportUb) {
        // Place caster at center of dimension stage; frame allies in front/back (and debuffed foes if present)
        if (isCutsceneCaster) {
          displayXPct = 50;
        } else if (isAffectedTarget) {
          const affList = battle.cutscene.affectedUids || [];
          const affIdx = Math.max(0, affList.indexOf(u.uid));
          const span = affList.length > 1 ? (affIdx / (affList.length - 1) - 0.5) * 28 : 0;
          displayXPct = Math.max(18, Math.min(82, 50 + span));
        } else if (isEnemyInDimension) {
          const foes = battle.units.filter((f) => f.uid !== battle.cutscene.casterUid && f.side !== u.side && f.alive);
          const fIdx = Math.max(0, foes.findIndex((f) => f.uid === u.uid));
          displayXPct = Math.max(24, Math.min(86, 68 + fIdx * 8));
        }
      }
    }

    spriteNode.style.left = `calc(${displayXPct.toFixed(2)}% + ${totalOffsetPx.toFixed(1)}px)`;
    spriteNode.style.top = displayTopExpr;
    spriteNode.style.opacity = !u.alive ? '0.28' : dimForUb ? '0' : '1';
    spriteNode.style.filter = dimForUb ? 'brightness(0.45)' : '';
    spriteNode.style.zIndex = isUbSpotlight ? '28' : isWindup ? '24' : isSelected ? '20' : '12';

    const usesRig = typeof hasCharacterRig === 'function' && hasCharacterRig(u.templateId);
    const animClass = !u.alive
      ? 'anim-defeated'
      : u.animState === 'hit'
      ? 'anim-hit'
      : u.animState === 'knockback'
      ? 'anim-knockback'
      : usesRig
      ? ''
      : u.animState === 'windup' || isWindup
      ? 'anim-windup'
      : u.animState === 'strike'
      ? 'anim-strike'
      : u.animState === 'walk'
      ? 'anim-walk'
      : 'anim-idle';

    const koRotDeg = -28 * dirSign;
    const spriteStyleVars = `--windup-x:${-7 * dirSign}px; --windup-rot:${-9 * dirSign}deg; --strike-x:${16 * dirSign}px; --strike-rot:${12 * dirSign}deg; --recoil-x:${-10 * dirSign}px; --recoil-rot:${-8 * dirSign}deg; --kb-x:${-15 * dirSign}px; --kb-rot:${-12 * dirSign}deg; --ko-rot:${koRotDeg}deg;`;

    const univShield = Math.max(0, u.shield || 0);
    const magicShield = Math.max(0, u.magicShield || 0);
    const physShield = Math.max(0, u.physicalShield || 0);
    const totalShield = univShield + magicShield + physShield;
    const shieldDomeClass =
      totalShield <= 0
        ? ''
        : magicShield >= physShield && magicShield >= univShield && magicShield > 0
        ? 'is-magic'
        : physShield >= univShield && physShield > 0
        ? 'is-physical'
        : 'is-universal';

    const statusIconsHtml = u.alive ? renderStatusIconsHtml(u.buffs, u.debuffs) : '';

    const hasGsStance = Boolean(u.alive && u.gsEquipped);
    const hasFortressStance = Boolean(u.alive && u.fortressActive);
    const gsFocusRemaining = hasGsStance ? Math.max(0, u.gsSkillFocusTimer || 0) : 0;
    const gsFocusDur = Math.max(0.1, u.gsSkillFocusDuration || 0.58);
    const gsFocusRatio = hasGsStance ? Math.max(0, Math.min(1, gsFocusRemaining / gsFocusDur)) : 0;
    const gsZoomCurve = gsFocusRatio > 0 ? Math.sin(gsFocusRatio * Math.PI) : 0;
    const gsZoomScale = gsZoomCurve > 0 ? (1 + gsZoomCurve * 0.18).toFixed(3) : '1';
    const gsZoomStyle = gsZoomCurve > 0
      ? `transform: scale(${gsZoomScale}); transition: transform 140ms cubic-bezier(0.22, 1, 0.36, 1);`
      : `transform: scale(1); transition: transform 180ms ease-out;`;
    if (gsZoomCurve > 0) {
      spriteNode.style.zIndex = '27';
    }
    const gsBadgeHtml = hasGsStance
      ? `<div class="gs-stance-pill mb-0.5 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider text-amber-100 shadow-lg pointer-events-none">⚔️ GS STANCE</div>`
      : hasFortressStance
      ? `<div class="gs-stance-pill mb-0.5 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider text-sky-100 shadow-lg pointer-events-none">🏰 FORTRESS MODE</div>`
      : '';
    // Borderless close-up chibi character sprite grounded on the stone arena floor
    spriteNode.innerHTML = `
      <div class="chibi-closeup-sprite relative flex flex-col items-center justify-center ${
        hasGsStance ? 'gs-equipped-aura' : ''
      } ${gsZoomCurve > 0 ? 'gs-skill-zoom-active' : ''} ${
        isUbSpotlight ? 'scale-115 drop-shadow-[0_0_22px_rgba(253,224,71,0.95)]' : ''
      } ${isWindup ? 'unit-windup-glow' : ''} ${
        isSelected ? 'drop-shadow-[0_0_10px_rgba(255,255,255,0.85)]' : ''
      }" style="${gsZoomStyle}" data-sprite-vars="${spriteStyleVars}">        ${gsBadgeHtml}
        ${statusIconsHtml}
        <div class="${animClass}" data-sprite-vars="${spriteStyleVars}">
          ${renderCharacterSpriteSVG(u, battle.ended && u.alive)}
        </div>
        ${u.alive && totalShield > 0 ? `<div class="unit-shield-bubble ${shieldDomeClass}"></div>` : ''}
        <div class="unit-ground-shadow"></div>
      </div>
    `;

  }

  const popupsLayer = document.getElementById('popups-layer');
  if (popupsLayer) {
    popupsLayer.innerHTML = battle.popups
      .map((p) => {
        const progress = Math.min(1, p.age / p.duration);
        const driftY = progress * 38;
        const opacity = progress < 0.72 ? 1 : Math.max(0, 1 - (progress - 0.72) / 0.28);
        const scale = progress < 0.14 ? 0.85 + (progress / 0.14) * 0.25 : 1.05 - progress * 0.1;
        const baseTop = Number.isFinite(p.baseTopPct) ? p.baseTopPct : 60;
        return `<div class="pcrd-popup-item absolute z-30 ${p.className}" data-popup-left="${p.xPct.toFixed(2)}%" data-popup-base-top="${baseTop.toFixed(2)}" data-popup-offset="${(p.offsetY - driftY).toFixed(1)}" data-popup-opacity="${opacity.toFixed(2)}" data-popup-scale="${scale.toFixed(2)}">${p.text}</div>`;
      })
      .join('');

    popupsLayer.querySelectorAll('[data-popup-left]').forEach((el) => {
      el.style.left = el.getAttribute('data-popup-left') || '50%';
      const baseTop = Number(el.getAttribute('data-popup-base-top') || '60');
      const topPx = Number(el.getAttribute('data-popup-offset') || '0');
      const sc = el.getAttribute('data-popup-scale') || '1';
      el.style.top = `calc(${baseTop}% + ${topPx.toFixed(1)}px)`;
      el.style.transform = `translate(-50%, -50%) scale(${sc})`;
      el.style.opacity = el.getAttribute('data-popup-opacity') || '1';
    });
  }

  renderWindupSpeechBubbles();

  document.getElementById('live-battle-mini-stats')?.remove();

  if (typeof window.__tftCombatHudOpen !== 'boolean') {
    window.__tftCombatHudOpen = true;
  }
  if (!['dealt', 'taken', 'heals'].includes(window.__tftCombatHudTab)) {
    window.__tftCombatHudTab = 'dealt';
  }

  let hudRoot = document.getElementById('tft-combat-stats-hud');
  if (!hudRoot && document.body) {
    hudRoot = document.createElement('div');
    hudRoot.id = 'tft-combat-stats-hud';
    hudRoot.className = 'fixed top-1/2 -translate-y-1/2 right-2 sm:right-3 z-[90] pointer-events-auto flex items-center select-none';
    hudRoot.style.transform = 'translateY(-50%)';
    const handleHudActivate = (ev) => {
      const toggleBtn = ev.target.closest('[data-tft-toggle]');
      if (toggleBtn) {
        ev.preventDefault();
        ev.stopPropagation();
        window.__tftCombatHudOpen = !window.__tftCombatHudOpen;
        renderArena();
        return;
      }
      const tabBtn = ev.target.closest('[data-tft-tab]');
      if (tabBtn) {
        ev.preventDefault();
        ev.stopPropagation();
        const nextTab = tabBtn.getAttribute('data-tft-tab');
        if (nextTab && ['dealt', 'taken', 'heals'].includes(nextTab)) {
          window.__tftCombatHudTab = nextTab;
          renderArena();
        }
      }
    };
    hudRoot.addEventListener('pointerdown', handleHudActivate);
    hudRoot.addEventListener('click', (ev) => {
      if (ev.target.closest('[data-tft-toggle], [data-tft-tab]')) {
        ev.preventDefault();
        ev.stopPropagation();
      }
    });
    document.body.appendChild(hudRoot);
  }

  if (hudRoot) {

    const activeTab = window.__tftCombatHudTab;
    const isOpen = window.__tftCombatHudOpen;

    const fmtNum = (n) => {
      const v = Math.round(Number(n) || 0);
      if (Math.abs(v) >= 1000000) return `${(v / 1000000).toFixed(1)}M`;
      if (Math.abs(v) >= 10000) return `${(v / 1000).toFixed(1)}k`;
      return v.toLocaleString();
    };

    const getBreakdown = (u, tabKey) => {
      const st = u?.statsTracked || {};
      if (tabKey === 'taken') {
        let phy = Math.round(Number(st.physicalDamageTaken || 0));
        let mag = Math.round(Number(st.magicalDamageTaken || 0));
        const totalRaw = Math.round(Number(st.damageTaken || 0));
        if (phy + mag === 0 && totalRaw > 0) phy = totalRaw;
        return {
          total: phy + mag,
          segments: [
            { val: phy, barClass: 'bg-gradient-to-r from-sky-400 to-red-500', textClass: 'text-red-700' },
            { val: mag, barClass: 'bg-gradient-to-r from-sky-400 to-purple-500', textClass: 'text-purple-700' },
          ],
        };
      }
      if (tabKey === 'heals') {
        const heal = Math.round(Number(st.healingDone || 0));
        const allShield = Math.round(Number(st.allShieldGranted ?? st.shieldGranted ?? 0));
        const phyShield = Math.round(Number(st.physicalShieldGranted || 0));
        const magShield = Math.round(Number(st.magicalShieldGranted || 0));
        return {
          total: heal + allShield + phyShield + magShield,
          segments: [
            { val: heal, barClass: 'bg-emerald-500', textClass: 'text-emerald-700' },
            { val: allShield, barClass: 'bg-slate-400', textClass: 'text-slate-700' },
            { val: phyShield, barClass: 'bg-red-500', textClass: 'text-red-700' },
            { val: magShield, barClass: 'bg-purple-500', textClass: 'text-purple-700' },
          ],
        };
      }
      let phy = Math.round(Number(st.physicalDamageDealt || 0));
      let mag = Math.round(Number(st.magicalDamageDealt || 0));
      const totalRaw = Math.round(Number(st.damageDealt || 0));
      if (phy + mag === 0 && totalRaw > 0) {
        if (u?.damageType === 'magical') mag = totalRaw;
        else phy = totalRaw;
      }
      return {
        total: phy + mag,
        segments: [
          { val: phy, barClass: 'bg-red-500', textClass: 'text-red-700' },
          { val: mag, barClass: 'bg-purple-500', textClass: 'text-purple-700' },
        ],
      };
    };

    const resolvedTab = activeTab === 'taken' || activeTab === 'heals' ? activeTab : 'dealt';
    const allUnits = Array.isArray(battle.units) ? battle.units.filter((u) => u && !u.isSummon) : [];
    const sortedUnits = [...allUnits].sort((a, b) => getBreakdown(b, resolvedTab).total - getBreakdown(a, resolvedTab).total);
    const maxVal = Math.max(1, ...sortedUnits.map((u) => getBreakdown(u, resolvedTab).total));

    const rowsHtml = sortedUnits
      .map((u) => {
        const bd = getBreakdown(u, resolvedTab);
        const sideDot = u.side === 'player' ? 'border-sky-500' : 'border-rose-500';
        const barSegmentsHtml = bd.segments
          .filter((seg) => seg.val > 0)
          .map((seg) => {
            const segPct = Math.max(0, Math.min(100, (seg.val / maxVal) * 100));
            return `<div class="h-full ${seg.barClass} transition-all duration-150" style="width: ${segPct.toFixed(1)}%"></div>`;
          })
          .join('');
        const valTextHtml = bd.segments
          .filter((seg) => seg.val > 0)
          .map((seg) => `<span class="${seg.textClass}">${fmtNum(seg.val)}</span>`)
          .join('<span class="text-slate-400">/</span>');

        return `
          <div class="flex items-center gap-2 py-1 px-1.5 rounded-lg bg-slate-50 border border-slate-200 ${!u.alive ? 'opacity-50' : ''}">
            <div class="w-8 h-8 rounded-lg overflow-hidden border ${sideDot} bg-white shrink-0 flex items-center justify-center">
              <div class="scale-[0.42] origin-center pointer-events-none">
                ${renderCharacterHeadSprite(u)}
              </div>
            </div>
            <div class="flex-1 min-w-0">
              <div class="flex items-center justify-between gap-1 text-[10px] leading-tight mb-0.5">
                <span class="font-bold text-slate-800 truncate">${u.name}</span>
                <span class="font-extrabold tabular-nums whitespace-nowrap">${valTextHtml || `<span class="text-slate-600">0</span>`}</span>
              </div>
              <div class="w-full h-2 rounded-full bg-slate-200 border border-slate-300 overflow-hidden flex">
                ${barSegmentsHtml}
              </div>
            </div>
          </div>
        `;      })
      .join('');

    hudRoot.innerHTML = `
      <div class="flex items-start gap-1 pointer-events-auto">
        <button
          type="button"
          data-tft-toggle="1"
          title="${isOpen ? 'Hide Combat Stats' : 'Show Combat Stats'}"
          class="px-2 py-2 rounded-l-xl bg-white hover:bg-slate-100 border border-r-0 border-slate-300 text-slate-900 text-[10px] font-extrabold tracking-wide shadow-lg cursor-pointer flex flex-col items-center gap-1 pointer-events-auto"
        >
          <span>${isOpen ? '›' : '‹'}</span>
          <span class="[writing-mode:vertical-rl] rotate-180 uppercase tracking-wider">Stats</span>
        </button>
        ${
          isOpen
            ? `
          <div class="w-44 sm:w-52 rounded-r-xl rounded-bl-xl bg-white text-slate-900 border border-slate-300 p-2 shadow-2xl pointer-events-auto">
            <div class="grid grid-cols-3 gap-1 mb-1.5 bg-slate-100 p-0.5 rounded-lg border border-slate-200">
              <button type="button" data-tft-tab="dealt" class="py-1 rounded-md text-[10px] font-extrabold cursor-pointer transition pointer-events-auto ${
                activeTab === 'dealt' ? 'bg-rose-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }">Dealt</button>
              <button type="button" data-tft-tab="taken" class="py-1 rounded-md text-[10px] font-extrabold cursor-pointer transition pointer-events-auto ${
                activeTab === 'taken' ? 'bg-amber-500 text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }">Taken</button>
              <button type="button" data-tft-tab="heals" class="py-1 rounded-md text-[10px] font-extrabold cursor-pointer transition pointer-events-auto ${
                activeTab === 'heals' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }">Heals</button>
            </div>
            <div class="flex flex-col gap-1 max-h-64 overflow-y-auto pr-0.5">
              ${rowsHtml || `<div class="text-[10px] text-slate-500 text-center py-3">No combat data yet</div>`}
            </div>
          </div>
        `
            : ''
        }
      </div>
    `;
  }

  unitsLayer.querySelectorAll('[data-sprite-vars]').forEach((el) => {    const rawVars = el.getAttribute('data-sprite-vars') || '';
    rawVars.split(';').forEach((pair) => {
      const idx = pair.indexOf(':');
      if (idx > 0) {
        const prop = pair.slice(0, idx).trim();
        const val = pair.slice(idx + 1).trim();
        if (prop.startsWith('--') && val) el.style.setProperty(prop, val);
      }
    });
  });
}

// PCRD-style bottom portrait cards with HP bar, TP bar, and compact segmented action bar
function renderUbDeck() {
  const deck = document.getElementById('ub-deck');
  if (!deck) return;
  const playerUnits = battle.units.filter((u) => u.side === 'player' && !u.isSummon);

  deck.innerHTML = playerUnits
    .map((u, idx) => {
      const curHp = Math.max(0, u.hp);
      const univShield = Math.max(0, u.shield || 0);
      const magicShield = Math.max(0, u.magicShield || 0);
      const physShield = Math.max(0, u.physicalShield || 0);
      const totalShield = univShield + magicShield + physShield;
      const barCap = Math.max(u.maxHp, curHp + totalShield);
      const hpPct = Math.max(0, Math.min(100, (curHp / barCap) * 100));
      const univPct = Math.max(0, Math.min(100 - hpPct, (univShield / barCap) * 100));
      const magicPct = Math.max(0, Math.min(100 - hpPct - univPct, (magicShield / barCap) * 100));
      const physPct = Math.max(0, Math.min(100 - hpPct - univPct - magicPct, (physShield / barCap) * 100));
      const hpTooltip = `HP: ${Math.ceil(curHp)}/${u.maxHp}${
        univShield > 0 ? ` • Universal Shield: ${Math.ceil(univShield)}` : ''
      }${magicShield > 0 ? ` • Magic Shield: ${Math.ceil(magicShield)}` : ''}${
        physShield > 0 ? ` • Physical Shield: ${Math.ceil(physShield)}` : ''
      }`;
      const tpPct = Math.max(0, Math.min(100, (u.tp / MAX_TP) * 100));
      const actPct = getUnifiedActionBarPct(u);
      const gsActive = Boolean(u.alive && u.gsEquipped);
      const fortressActive = Boolean(u.alive && u.fortressActive);
      const stanceActive = gsActive || fortressActive;
      const ready = Boolean(u.ub) && !stanceActive && u.alive && u.tp >= MAX_TP && battle.running && !battle.ended;
      const tpBarClass = stanceActive
        ? 'bg-gradient-to-r from-rose-500 via-orange-400 to-amber-300 animate-pulse'
        : ready
        ? 'bg-amber-300'
        : 'bg-sky-400';
      const phaseColor =
        u.actionPhase === 'WINDUP'
          ? 'bg-sky-300'
          : u.actionPhase === 'FOLLOWTHROUGH'
          ? 'bg-amber-400'
          : 'bg-emerald-400';

      return `
        <div class="flex flex-col items-center gap-1.5 shrink-0">
          <button data-ub-uid="${u.uid}" title="[${idx + 1}] ${u.name} — ${
            gsActive
              ? 'Great Sword Equipped (Draining TP)'
              : fortressActive
              ? 'Fortress Mode Active (Draining TP)'
              : u.ub?.name || 'UB Disabled'
          }" class="pcrd-portrait-card ${
            stanceActive ? 'gs-portrait-active ring-2 ring-orange-400 border-orange-400' : ready ? 'ub-ready cursor-pointer' : 'cursor-pointer'
          } ${!u.alive ? 'opacity-35 grayscale' : ''} relative w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden flex items-center justify-center transition">            <div class="pcrd-head-portrait">
              ${renderCharacterHeadSprite(u)}
            </div>
            ${gsActive ? `<span class="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-gradient-to-r from-red-600 to-amber-500 text-white font-black text-[9px] shadow">GS</span>` : ''}
            ${ready ? `<span class="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-amber-300 text-slate-950 font-extrabold text-[9px] shadow">UB</span>` : ''}
          </button>          <!-- HP Bar + Color-Coded Shield Segments (Gray: Universal, Purple: Magic, Maroon: Physical) -->
          <div title="${hpTooltip}" class="w-20 sm:w-24 h-2.5 rounded-full bg-slate-900/95 border border-slate-700 overflow-hidden p-[1px] flex items-center">
            <div class="h-full bg-lime-400 transition-all duration-100 shrink-0 ${totalShield <= 0 ? 'rounded-full' : 'rounded-l-full'}" data-ub-hp="${hpPct.toFixed(1)}%"></div>
            ${univPct > 0 ? `<div class="h-full shield-seg-universal transition-all duration-100 shrink-0 ${magicPct <= 0 && physPct <= 0 ? 'rounded-r-full' : ''}" data-ub-shield="${univPct.toFixed(1)}%"></div>` : ''}
            ${magicPct > 0 ? `<div class="h-full shield-seg-magic transition-all duration-100 shrink-0 ${physPct <= 0 ? 'rounded-r-full' : ''}" data-ub-shield="${magicPct.toFixed(1)}%"></div>` : ''}
            ${physPct > 0 ? `<div class="h-full shield-seg-physical rounded-r-full transition-all duration-100 shrink-0" data-ub-shield="${physPct.toFixed(1)}%"></div>` : ''}
          </div>
          <!-- TP Bar -->
          <div class="w-20 sm:w-24 h-2.5 rounded-full bg-slate-900/95 border border-slate-700 overflow-hidden p-[1px]">
            <div class="h-full rounded-full ${tpBarClass} transition-all duration-100" data-ub-tp="${tpPct.toFixed(1)}%"></div>
          </div>
          <!-- Single Segmented Action Bar (Idle / Windup / Follow) -->
          <div class="action-track-segmented w-20 sm:w-24 h-1.5 rounded-full overflow-hidden">
            <div class="h-full ${phaseColor} transition-all duration-75" data-ub-act="${actPct.toFixed(1)}%"></div>
          </div>
        </div>
      `;
    })
    .join('');

  deck.querySelectorAll('[data-ub-hp]').forEach((el) => {
    el.style.width = el.getAttribute('data-ub-hp') || '0%';
  });
  deck.querySelectorAll('[data-ub-shield]').forEach((el) => {
    el.style.width = el.getAttribute('data-ub-shield') || '0%';
  });
  deck.querySelectorAll('[data-ub-tp]').forEach((el) => {
    el.style.width = el.getAttribute('data-ub-tp') || '0%';
  });
  deck.querySelectorAll('[data-ub-act]').forEach((el) => {
    el.style.width = el.getAttribute('data-ub-act') || '0%';
  });

  deck.querySelectorAll('[data-ub-uid]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const uid = btn.getAttribute('data-ub-uid');
      state.selectedUnitId = uid;
      const unit = battle.units.find((x) => x.uid === uid);
      if (unit && unit.tp >= MAX_TP && unit.alive) {
        triggerUnionBurst(unit);
      }
      renderAllUI();
    });
  });

  // Enemy AI Profile Strip (visible only in offline/AI battles; hidden when state.isOnlineBattle is true)
  const enemyWrap = document.getElementById('enemy-ub-deck-wrap');
  const enemyDeck = document.getElementById('enemy-ub-deck');
  if (enemyWrap && enemyDeck) {
    const showEnemyProfiles = !state.isOnlineBattle;
    enemyWrap.classList.toggle('hidden', !showEnemyProfiles);
    if (!showEnemyProfiles) {
      enemyDeck.innerHTML = '';
      return;
    }

    const enemyUnits = battle.units.filter((u) => u.side === 'enemy' && !u.isSummon);
    enemyDeck.innerHTML = enemyUnits
      .map((u) => {
        const curHp = Math.max(0, u.hp);
        const univShield = Math.max(0, u.shield || 0);
        const magicShield = Math.max(0, u.magicShield || 0);
        const physShield = Math.max(0, u.physicalShield || 0);
        const totalShield = univShield + magicShield + physShield;
        const barCap = Math.max(u.maxHp, curHp + totalShield);
        const hpPct = Math.max(0, Math.min(100, (curHp / barCap) * 100));
        const univPct = Math.max(0, Math.min(100 - hpPct, (univShield / barCap) * 100));
        const magicPct = Math.max(0, Math.min(100 - hpPct - univPct, (magicShield / barCap) * 100));
        const physPct = Math.max(0, Math.min(100 - hpPct - univPct - magicPct, (physShield / barCap) * 100));
        const hpTooltip = `${u.name} • HP: ${Math.ceil(curHp)}/${u.maxHp}${
          univShield > 0 ? ` • Universal Shield: ${Math.ceil(univShield)}` : ''
        }${magicShield > 0 ? ` • Magic Shield: ${Math.ceil(magicShield)}` : ''}${
          physShield > 0 ? ` • Physical Shield: ${Math.ceil(physShield)}` : ''
        }`;
        const tpPct = Math.max(0, Math.min(100, (u.tp / MAX_TP) * 100));
        const actPct = getUnifiedActionBarPct(u);
        const ready = Boolean(u.ub) && u.alive && u.tp >= MAX_TP && battle.running && !battle.ended;
        const phaseColor =
          u.actionPhase === 'WINDUP'
            ? 'bg-sky-300'
            : u.actionPhase === 'FOLLOWTHROUGH'
            ? 'bg-amber-400'
            : 'bg-rose-400';

        return `
          <div class="flex flex-col items-center gap-1 shrink-0">
            <button data-enemy-profile-uid="${u.uid}" title="${u.name} (AI) — ${u.ub?.name || 'UB Disabled'}" class="pcrd-portrait-card border-rose-400/75 ${
              ready ? 'ub-ready' : ''
            } ${!u.alive ? 'opacity-35 grayscale' : ''} relative w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden flex items-center justify-center transition cursor-pointer">
              <div class="pcrd-head-portrait -scale-x-100">
                ${renderCharacterHeadSprite(u)}
              </div>
              <span class="absolute bottom-0.5 left-0.5 px-1 rounded bg-rose-600/90 text-white font-extrabold text-[8px] leading-tight shadow">AI</span>
              ${ready ? `<span class="absolute top-0.5 right-0.5 px-1 rounded bg-amber-300 text-slate-950 font-extrabold text-[8px] shadow">UB</span>` : ''}
            </button>
            <div title="${hpTooltip}" class="w-14 sm:w-16 h-2 rounded-full bg-slate-900/95 border border-slate-700 overflow-hidden p-[1px] flex items-center">
              <div class="h-full bg-rose-400 transition-all duration-100 shrink-0 ${totalShield <= 0 ? 'rounded-full' : 'rounded-l-full'}" data-ub-hp="${hpPct.toFixed(1)}%"></div>
              ${univPct > 0 ? `<div class="h-full shield-seg-universal transition-all duration-100 shrink-0 ${magicPct <= 0 && physPct <= 0 ? 'rounded-r-full' : ''}" data-ub-shield="${univPct.toFixed(1)}%"></div>` : ''}
              ${magicPct > 0 ? `<div class="h-full shield-seg-magic transition-all duration-100 shrink-0 ${physPct <= 0 ? 'rounded-r-full' : ''}" data-ub-shield="${magicPct.toFixed(1)}%"></div>` : ''}
              ${physPct > 0 ? `<div class="h-full shield-seg-physical rounded-r-full transition-all duration-100 shrink-0" data-ub-shield="${physPct.toFixed(1)}%"></div>` : ''}
            </div>
            <div class="w-14 sm:w-16 h-2 rounded-full bg-slate-900/95 border border-slate-700 overflow-hidden p-[1px]">
              <div class="h-full rounded-full ${ready ? 'bg-amber-300' : 'bg-sky-400'} transition-all duration-100" data-ub-tp="${tpPct.toFixed(1)}%"></div>
            </div>
            <div class="action-track-segmented w-14 sm:w-16 h-1.5 rounded-full overflow-hidden">
              <div class="h-full ${phaseColor} transition-all duration-75" data-ub-act="${actPct.toFixed(1)}%"></div>
            </div>
          </div>
        `;
      })
      .join('');

    enemyDeck.querySelectorAll('[data-ub-hp]').forEach((el) => {
      el.style.width = el.getAttribute('data-ub-hp') || '0%';
    });
    enemyDeck.querySelectorAll('[data-ub-shield]').forEach((el) => {
      el.style.width = el.getAttribute('data-ub-shield') || '0%';
    });
    enemyDeck.querySelectorAll('[data-ub-tp]').forEach((el) => {
      el.style.width = el.getAttribute('data-ub-tp') || '0%';
    });
    enemyDeck.querySelectorAll('[data-ub-act]').forEach((el) => {
      el.style.width = el.getAttribute('data-ub-act') || '0%';
    });

    enemyDeck.querySelectorAll('[data-enemy-profile-uid]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedUnitId = btn.getAttribute('data-enemy-profile-uid');
        renderAllUI();
      });
    });
  }
}

function renderUnitInspector() {
  const box = document.getElementById('unit-inspector');
  if (!box) return;
  const unit = battle.units.find((u) => u.uid === state.selectedUnitId) || battle.units[0];
  if (!unit) return;

  box.innerHTML = `
    <div class="flex items-center justify-between gap-2 mb-2">
      <div class="flex items-center gap-2.5">
        <div class="w-11 h-11 rounded-xl bg-slate-900 border border-slate-700 flex items-center justify-center shrink-0">
          ${renderCharacterSpriteSVG(unit, false)}
        </div>
        <div>
          <div class="font-display text-sm font-extrabold text-white flex items-center gap-1.5">
            <span>${unit.name}</span>
            ${
              unit.gsEquipped
                ? `<span class="px-1.5 py-0.5 rounded bg-orange-500/25 border border-orange-400 text-amber-200 text-[9px] font-black uppercase">⚔️ GS Equipped</span>`
                : unit.fortressActive
                ? `<span class="px-1.5 py-0.5 rounded bg-sky-500/25 border border-sky-400 text-sky-200 text-[9px] font-black uppercase">🏰 Fortress Mode</span>`
                : ''
            }
          </div>          <div class="text-[11px] text-slate-400">${unit.title} • <span class="text-amber-300 uppercase">${unit.positionZone}</span></div>
        </div>      </div>
      <div class="text-right font-mono-num text-[11px]">
        <div class="text-emerald-300 font-bold">${Math.ceil(unit.hp)} / ${unit.maxHp} HP</div>
        ${
          (unit.shield || 0) + (unit.magicShield || 0) + (unit.physicalShield || 0) > 0
            ? `<div class="text-[10px] font-bold text-slate-200">${
                unit.shield > 0 ? `<span class="text-gray-300">U:${Math.ceil(unit.shield)}</span> ` : ''
              }${
                unit.magicShield > 0 ? `<span class="text-purple-300">M:${Math.ceil(unit.magicShield)}</span> ` : ''
              }${
                unit.physicalShield > 0 ? `<span class="text-rose-400">P:${Math.ceil(unit.physicalShield)}</span>` : ''
              }</div>`
            : ''
        }
        <div class="text-amber-300 font-bold">${Math.floor(unit.tp)} / ${MAX_TP} TP</div>
      </div>
    </div>
    <div class="text-[11px] text-amber-200 bg-amber-500/10 border border-amber-400/30 rounded-xl p-2">
      <strong>★ UB (${unit.ub.name}):</strong> ${unit.ub.desc}
    </div>
  `;
}

function renderBattleLog() {
  const logEl = document.getElementById('battle-log');
  if (!logEl) return;
  const logs = Array.isArray(battle?.logs) ? battle.logs : [];
  logEl.innerHTML = logs
    .map(
      (entry) => `
      <div class="leading-snug border-b border-slate-800/50 pb-1 text-slate-300">
        <span class="text-slate-500">[${entry.time}]</span> ${entry.message}
      </div>
    `
    )
    .join('');
}
function computeCharacterPower(c) {
  if (!c || !c.stats) return 0;
  const s = c.stats;
  const raw =
    (s.maxHp || 0) * 0.1 +
    ((s.patk || 0) + (s.matk || 0)) +
    ((s.pdef || 0) + (s.mdef || 0)) * 4.5 +
    (s.waveHpRecovery || 0) * 0.1 +
    (s.waveTpRecovery || 0) * 0.3 +
    (s.dodge || 0) * 6 +
    (s.hpReduceRate || 0) * 4.5 +
    (s.hpRecoveryRate || 0) * 1 +
    (s.tpRecoveryRate || 0) * 1.5 +
    (s.tpReduceRate || 0) * 3 +
    (s.accuracy || 0) * 2 +
    4000;
  return Math.round(raw);
}

function computePartyPower(ids) {
  return ids.reduce((sum, id) => {
    const c = getTemplateById(id);
    if (!c) return sum;
    return sum + computeCharacterPower(c);
  }, 0);
}

function renderTeamBuilders() {
  const playerContainer = document.getElementById('player-team-builder');
  const enemyContainer = document.getElementById('enemy-team-builder');
  const dummySelect = document.getElementById('dummy-count-select');
  const enemyLabel = document.getElementById('enemy-builder-label');
  const playerPowerEl = document.getElementById('player-party-power');
  const enemyPowerEl = document.getElementById('enemy-party-power');
  if (!playerContainer || !enemyContainer) return;

  // Ensure player squad is always sorted Back (left) -> Front (right) with no duplicates
  state.playerSelection = [...new Set(state.playerSelection)].slice(0, 4).sort((a, b) => {
    const ta = getTemplateById(a);
    const tb = getTemplateById(b);
    const za = ta.distance ?? POSITION_ZONES.find((p) => p.id === ta.positionZone)?.rangeCenter ?? 465;
    const zb = tb.distance ?? POSITION_ZONES.find((p) => p.id === tb.positionZone)?.rangeCenter ?? 465;
    return zb - za;
  });

  if (playerPowerEl) playerPowerEl.textContent = String(computePartyPower(state.playerSelection));

  const slots = [0, 1, 2, 3];
  playerContainer.innerHTML = slots
    .map((slotIdx) => {
      const tplId = state.playerSelection[slotIdx];
      if (!tplId) {
        return `<div class="w-16 h-16 sm:w-18 sm:h-18 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-200/70 flex items-center justify-center text-[10px] font-bold text-slate-400">Empty</div>`;
      }
      const c = getTemplateById(tplId);
      return `
        <button data-remove-player-id="${tplId}" title="Click to remove ${c.name}" class="relative w-16 h-16 sm:w-18 sm:h-18 rounded-2xl border-2 border-amber-400 bg-gradient-to-b from-blue-900 to-indigo-950 overflow-hidden shadow hover:brightness-110 transition">
          <div class="pcrd-head-portrait">${renderCharacterHeadSprite({ templateId: tplId, name: c.name })}</div>
          <span class="absolute inset-x-0 bottom-0 bg-slate-950/80 text-[9px] font-bold text-white truncate px-1">${c.name.split(' ')[0]}</span>
        </button>
      `;
    })
    .join('');

  playerContainer.querySelectorAll('[data-remove-player-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-remove-player-id');
      state.playerSelection = state.playerSelection.filter((x) => x !== id);
      renderTeamBuilders();
      renderPageViews();
    });
  });

  const launchBtn = document.getElementById('draft-launch-battle-btn');
  if (launchBtn) {
    const empty = state.playerSelection.length === 0;
    launchBtn.disabled = empty;
    launchBtn.classList.toggle('opacity-50', empty);
    launchBtn.classList.toggle('cursor-not-allowed', empty);
  }

  if (state.mode === 'dummy') {
    if (dummySelect) {
      dummySelect.classList.remove('hidden');
      dummySelect.value = String(state.dummyCount);
    }
    if (enemyLabel) enemyLabel.textContent = `Training Dummies (${state.dummyCount})`;
    if (enemyPowerEl) enemyPowerEl.textContent = String(state.dummyCount * 4200);
    enemyContainer.innerHTML = Array.from({ length: state.dummyCount })
      .map(
        (_, idx) => `
        <div class="w-14 h-14 rounded-xl border-2 border-amber-400 bg-slate-900 flex flex-col items-center justify-center text-[10px] font-extrabold text-amber-300 shadow">
          <span>D#${idx + 1}</span>
        </div>
      `
      )
      .join('');
  } else {
    if (dummySelect) dummySelect.classList.add('hidden');
    if (enemyLabel) enemyLabel.textContent = "Opponent's Party";
    state.enemySelection = [...new Set(state.enemySelection)].slice(0, 4).sort((a, b) => {
      const ta = getTemplateById(a);
      const tb = getTemplateById(b);
      const za = ta.distance ?? POSITION_ZONES.find((p) => p.id === ta.positionZone)?.rangeCenter ?? 465;
      const zb = tb.distance ?? POSITION_ZONES.find((p) => p.id === tb.positionZone)?.rangeCenter ?? 465;
      return za - zb;
    });
    if (enemyPowerEl) enemyPowerEl.textContent = String(computePartyPower(state.enemySelection));

    enemyContainer.innerHTML = state.enemySelection
      .map((tplId) => {
        const c = getTemplateById(tplId);
        return `
          <div title="${c.name} (${c.positionZone})" class="relative w-14 h-14 rounded-xl border-2 border-rose-400 bg-gradient-to-b from-slate-800 to-slate-950 overflow-hidden shadow">
            <div class="pcrd-head-portrait">${renderCharacterHeadSprite({ templateId: tplId, name: c.name })}</div>
          </div>
        `;
      })
      .join('');
  }
}

const STATUS_ICON_META = {
  patkUp: { icon: '⚔️', label: 'PATK Up', isDebuff: false },
  matkUp: { icon: '✨', label: 'MATK Up', isDebuff: false },
  atkUp: { icon: '⚔️', label: 'ATK Up', isDebuff: false },
  pdefUp: { icon: '🛡️', label: 'PDEF Up', isDebuff: false },
  mdefUp: { icon: '🔮', label: 'MDEF Up', isDebuff: false },
  defUp: { icon: '🛡️', label: 'DEF Up', isDebuff: false },
  haste: { icon: '⚡', label: 'Haste', isDebuff: false },
  healUp: { icon: '💚', label: 'Heal Up', isDebuff: false },
  critUp: { icon: '🎯', label: 'Crit Up', isDebuff: false },
  tpGainUp: { icon: '🔋', label: 'TP Gain Up', isDebuff: false },
  physImmune: { icon: '✨', label: 'Phys Immune', isDebuff: false },
  taunt: { icon: '💢', label: 'Taunt', isDebuff: false },
  stun: { icon: '💫', label: 'Stun', isDebuff: true },
  knockback: { icon: '💥', label: 'Knockback', isDebuff: true },
  silence: { icon: '🔇', label: 'Silence', isDebuff: true },
  defDown: { icon: '💔', label: 'DEF Down', isDebuff: true },
  mdefDown: { icon: '📉', label: 'MDEF Down', isDebuff: true },
  matkDown: { icon: '⬇️', label: 'MATK Down', isDebuff: true },
  slow: { icon: '❄️', label: 'Slow', isDebuff: true },
  burn: { icon: '🔥', label: 'Burn', isDebuff: true },
  poison: { icon: '☠️', label: 'Poison', isDebuff: true },
  bleed: { icon: '🩸', label: 'Bleed', isDebuff: true },
  windShear: { icon: '🌪️', label: 'Wind Shear', isDebuff: true },
  blind: { icon: '👁️', label: 'Blind', isDebuff: true },
  miss: { icon: '❌', label: 'Miss', isDebuff: true },
  charm: { icon: '💘', label: 'Charm', isDebuff: true },
  tpGainDown: { icon: '🪫', label: 'TP Gain Down', isDebuff: true },
  atkDown: { icon: '📉', label: 'ATK Down', isDebuff: true },
  lyraMark: { icon: '🏹', label: 'Wind Mark', isDebuff: true },
  curseBloom: { icon: '🥀', label: 'Curse Bloom', isDebuff: true },
  weakness: { icon: '⛓️', label: 'Weakness', isDebuff: true },
};function renderStatusIconsHtml(buffs = [], debuffs = []) {
  const merged = new Map();
  const collect = (list, fallbackDebuff) => {
    for (const item of list || []) {
      if (!item || !item.type) continue;
      const rem = typeof item.remaining === 'number' ? item.remaining : 999;
      if (rem <= 0) continue;
      const key = `${fallbackDebuff ? 'd' : 'b'}:${item.type}`;
      const addStacks = Math.max(1, Math.round(Number(item.stacks) || 1));
      const existing = merged.get(key);
      if (!existing) {
        merged.set(key, {
          type: item.type,
          remaining: rem,
          stacks: typeof item.stacks === 'number' ? addStacks : 1,
          hasExplicitStacks: typeof item.stacks === 'number',
          nonRemovable: Boolean(item.nonRemovable),
          fallbackDebuff,
        });
      } else {
        existing.stacks = existing.hasExplicitStacks
          ? Math.max(existing.stacks, addStacks)
          : existing.stacks + 1;
        existing.nonRemovable = existing.nonRemovable || Boolean(item.nonRemovable);
        if (rem > existing.remaining) {
          existing.remaining = rem;
        }
      }
    }
  };
  collect(buffs, false);
  collect(debuffs, true);
  if (merged.size === 0) return '';

  const badges = [];
  for (const entry of merged.values()) {
    const meta = STATUS_ICON_META[entry.type] || {
      icon: entry.fallbackDebuff ? '!' : '+',
      label: entry.type,
      isDebuff: entry.fallbackDebuff,
    };
    const isExpiring = entry.remaining <= 3 && entry.remaining < 100 && !entry.nonRemovable;
    // Logarithmic blink speed: slows near 3s (~0.65s cycle) and accelerates rapidly as remaining -> 0 (~0.10s)
    const blinkDur = isExpiring
      ? Math.max(0.1, 0.1 + 0.55 * (Math.log(1 + Math.max(0, entry.remaining)) / Math.log(4)))
      : 0;
    const styleAttr = isExpiring ? `style="animation-duration:${blinkDur.toFixed(3)}s;"` : '';
    const stackCount = Math.max(1, Math.round(entry.stacks || 1));
    const stackBadgeHtml =
      stackCount > 1
        ? `<span class="debuff-stack-counter">${stackCount}</span>`
        : '';
    const durLabel = entry.remaining >= 100 ? 'Permanent' : `${entry.remaining.toFixed(1)}s`;
    const stackTitle = stackCount > 1 ? ` • ${stackCount} stacks` : '';
    badges.push(
      `<span class="status-icon-badge ${meta.isDebuff ? 'is-debuff' : 'is-buff'} ${
        isExpiring ? 'is-expiring' : ''
      }" ${styleAttr} title="${meta.label}${stackTitle} (${durLabel})">${meta.icon}${stackBadgeHtml}</span>`
    );
  }
  return `<div class="unit-status-icons">${badges.join('')}</div>`;
}
const CHARACTER_CLASS_MAP = {
  bram_ironclad: 'General Tank',
  garrick_stoneguard: 'Physical Tank',
  kuki_shinomiya: 'Tank Succubus',
  llima: 'Vanguard Tank',
  nozomi: 'Taunt Tank',  kaelen_ashblade: 'Frontline Bruiser',
  seraphina_dawnblade: 'Valkyrie Bruiser',
  christina_kimura: 'Vanguard Striker',
  tamaki: 'Mage-Killer Assassin',
  tsumugi: 'Disruptor / Puller',
  vespera_nightstep: 'Assassin',
  zephyr_shadowstep: 'Assassin',
  ninon: 'AoE Cleaver',
  monica: 'Haste Sub-DPS',
  muimi: 'Greatsword User',  sylas_sunweaver: 'Paladin Support',
  aurelia_starcaller: 'Shield Support',
  yukari: 'Magic-Ward Support',
  mirella_hexthread: 'Chrono Support',
  corvus_voidweaver: 'Debuff Mage',
  sharon: 'Debuff Mage',
  kaori: 'Brawler',
  lowan: 'Jammer',
  orin_pyrecaster: 'AoE Burn Mage',
  plume: 'Stripper / Debuff',  ignis_emberheart: 'AoE Burn Mage',
  kyouka: 'Single-Target Mage',
  lyra_windpiercer: 'Marksman',
  sylvia_frostbow: 'Marksman',
  talia_dewsong: 'Healer',
  elara_moonbloom: 'Healer / Haste',
};

function formatZoneLabel(zone) {
  if (!zone) return 'Frontline';
  return zone.charAt(0).toUpperCase() + zone.slice(1);
}

function getCharacterTooltipHtml(tpl) {
  const roleLabel = CHARACTER_CLASS_MAP[tpl.id] || tpl.title || 'Fighter';
  const dmgLabel = tpl.damageType === 'magical' ? 'Magical' : 'Physical';
  const zoneLabel = formatZoneLabel(tpl.positionZone);
  const power = computeCharacterPower(tpl);
  return `
    <div class="text-xs font-extrabold text-amber-300 leading-tight mb-1">${tpl.name}</div>
    <div class="text-[11px] text-slate-200 leading-snug"><span class="text-slate-400 font-bold">Class:</span> ${roleLabel}, ${dmgLabel}, ${zoneLabel}</div>
    <div class="text-[11px] text-slate-200 leading-snug mt-0.5"><span class="text-slate-400 font-bold">Power:</span> <span class="font-mono-num font-extrabold text-sky-300">${power.toLocaleString()}</span></div>
  `;
}

function getOrCreateCharTooltipEl() {
  let el = document.getElementById('char-hover-tooltip');
  if (!el) {
    el = document.createElement('div');
    el.id = 'char-hover-tooltip';
    el.className = 'char-hover-tooltip hidden';
    document.body.appendChild(el);
  }
  return el;
}

function positionCharacterTooltip(e) {
  const el = document.getElementById('char-hover-tooltip');
  if (!el || el.classList.contains('hidden')) return;
  const pad = 14;
  const rect = el.getBoundingClientRect();
  let left = e.clientX + pad;
  let top = e.clientY + pad;
  if (left + rect.width > window.innerWidth - 8) {
    left = Math.max(8, e.clientX - rect.width - pad);
  }
  if (top + rect.height > window.innerHeight - 8) {
    top = Math.max(8, e.clientY - rect.height - pad);
  }
  el.style.left = `${left}px`;
  el.style.top = `${top}px`;
}

function hideCharacterTooltip() {
  document.getElementById('char-hover-tooltip')?.classList.add('hidden');
}

function bindCharacterTooltip(el, tpl) {
  if (!el || !tpl) return;
  el.removeAttribute('title');
  el.addEventListener('mouseenter', (e) => {
    const tip = getOrCreateCharTooltipEl();
    tip.innerHTML = getCharacterTooltipHtml(tpl);
    tip.classList.remove('hidden');
    positionCharacterTooltip(e);
  });
  el.addEventListener('mousemove', positionCharacterTooltip);
  el.addEventListener('mouseleave', hideCharacterTooltip);
}

function buildStrategyTeam(strategy = 'balanced') {
  const pickRandom = (pool, count, excludeSet) => {
    const avail = pool.filter((id) => !excludeSet.has(id) && getTemplateById(id));
    for (let i = avail.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [avail[i], avail[j]] = [avail[j], avail[i]];
    }
    const chosen = avail.slice(0, count);
    chosen.forEach((id) => excludeSet.add(id));
    return chosen;
  };

  const tanks = ['bram_ironclad', 'garrick_stoneguard', 'kuki_shinomiya', 'llima', 'nozomi'];  const bruisers = ['kaelen_ashblade', 'seraphina_dawnblade', 'tsumugi', 'ninon', 'christina_kimura', 'muimi'];  const assassins = ['vespera_nightstep', 'zephyr_shadowstep', 'tamaki'];
  const physDps = ['lyra_windpiercer', 'sylvia_frostbow', 'ninon', 'kaelen_ashblade', 'seraphina_dawnblade', 'serena', 'monica', 'christina_kimura', 'rino_ikeda', 'inori_sakamoto'];
  const mages = ['orin_pyrecaster', 'ignis_emberheart', 'kyouka', 'corvus_voidweaver', 'sharon', 'lowan', 'plume'];
  const supports = ['talia_dewsong', 'elara_moonbloom', 'yukari', 'sylas_sunweaver', 'aurelia_starcaller', 'mirella_hexthread', 'monica', 'serena', 'lowan', 'plume'];  const healers = ['talia_dewsong', 'elara_moonbloom', 'yukari', 'sylas_sunweaver', 'aurelia_starcaller'];  const allIds = CHARACTER_TEMPLATES.map((c) => c.id);
  const used = new Set();
  const team = [];

  if (strategy === 'aggro_dive') {
    team.push(...pickRandom(tanks, 1, used));
    team.push(...pickRandom([...bruisers, ...assassins], 2, used));
    team.push(...pickRandom(['monica', ...assassins, ...physDps], 1, used));
  } else if (strategy === 'magic_burst') {
    team.push(...pickRandom(tanks, 1, used));
    team.push(...pickRandom(mages, 2, used));
    team.push(...pickRandom(['mirella_hexthread', 'yukari', 'elara_moonbloom', 'monica'], 1, used));
  } else if (strategy === 'sustain_stall') {
    team.push(...pickRandom(tanks, 2, used));
    team.push(...pickRandom(healers, 2, used));
  } else if (strategy === 'anti_mage') {
    team.push(...pickRandom(tanks, 1, used));
    team.push(...pickRandom(['tamaki', 'yukari', 'tsumugi'], 2, used));
    team.push(...pickRandom([...assassins, ...supports], 1, used));
  } else if (strategy === 'random') {
    team.push(...pickRandom(allIds, 4, used));
  } else {
    // Balanced: 1 Tank + 1 Front/Mid DPS + 1 Backline DPS + 1 Support/Healer
    team.push(...pickRandom(tanks, 1, used));
    team.push(...pickRandom([...bruisers, ...assassins], 1, used));
    team.push(...pickRandom([...mages, 'lyra_windpiercer', 'sylvia_frostbow'], 1, used));
    team.push(...pickRandom(supports, 1, used));
  }

  if (team.length < 4) {
    team.push(...pickRandom(allIds, 4 - team.length, used));
  }
  return team.slice(0, 4);
}

const characterViewerState = {
  mode: 'grid',
  filter: 'all',
  index: 0,
  tab: 'skills',
};

const skillPreviewState = {
  character: null,
  skillKey: null,
  timers: [],
  casterRig: null,
};

function openCharacterViewer(initialIndex = null) {
  const modal = document.getElementById('character-viewer-modal');
  if (!modal) return;
  const params = new URLSearchParams(window.location.search);
  const queryId = params.get('id');
  const queryIdx = queryId ? CHARACTER_TEMPLATES.findIndex((t) => t.id === queryId) : -1;

  if (typeof initialIndex === 'number' && initialIndex >= 0 && initialIndex < CHARACTER_TEMPLATES.length) {
    characterViewerState.index = initialIndex;
    characterViewerState.mode = 'detail';
  } else if (queryIdx >= 0) {
    characterViewerState.index = queryIdx;
    characterViewerState.mode = 'detail';
  } else if (window.__INITIAL_PAGE__ === 'viewer') {
    characterViewerState.mode = 'detail';
  } else {
    characterViewerState.mode = 'grid';
  }
  modal.classList.remove('hidden');
  if (typeof playCharacterBgm === 'function') {
    playCharacterBgm();
  }
  renderCharacterViewer();
}

function closeCharacterViewer() {
  closeSkillPreview();
  document.getElementById('character-viewer-modal')?.classList.add('hidden');
  if (typeof syncBgmForPage === 'function' && typeof state !== 'undefined') {
    syncBgmForPage(state.page, { newBattle: false });
  }
}
function stepCharacterViewer(delta) {
  const total = CHARACTER_TEMPLATES.length;
  if (!total) return;
  characterViewerState.index = (characterViewerState.index + delta + total) % total;
  renderCharacterViewer();
}

function clearSkillPreviewTimers() {
  skillPreviewState.timers.forEach((t) => clearTimeout(t));
  skillPreviewState.timers = [];
}

function closeSkillPreview() {
  clearSkillPreviewTimers();
  skillPreviewState.casterRig = null;
  document.getElementById('skill-preview-modal')?.classList.add('hidden');
}

function classifySkillPreview(character, skillKey) {
  const isUb = skillKey === 'ub';
  const isPassive = skillKey.startsWith('passive_');
  const passiveIdx = isPassive ? Number(skillKey.split('_')[1] || 0) : -1;
  const skillObj = isUb
    ? character.ub
    : isPassive
    ? (character.passives || [])[passiveIdx]
    : (character.autoSkills || {})[skillKey];

  const action = skillObj?.action || '';
  const desc = (skillObj?.desc || '').toLowerCase();
  const isMagic = character.damageType === 'magical';
  const baseAtk = isMagic ? (character.stats?.matk || 6000) : (character.stats?.patk || 6000);

  if (isPassive) {
    return {
      skillObj,
      badge: 'Passive',
      scenario: 'self',
      fxColor: '#10b981',
      popupText: desc.includes('physical defense')
        ? '+30% PDEF'
        : desc.includes('magic defense')
        ? '+30% MDEF'
        : desc.includes('magic atk')
        ? '+MATK'
        : '+PATK',
      popupClass: 'text-emerald-300 font-extrabold text-lg sm:text-xl',
      grantsShield: null,
      displacement: null,
    };
  }

  const selfActions = new Set(['buff_self_def_shield', 'buff_self_matk', 'buff_self_patk_tpgain', 'buff_self_patk_crit_haste']);
  const allyAoeActions = new Set([
    'ub_sanctuary_dew',
    'ub_magic_barrier_all',
    'ub_hourglass_paradox',
    'ub_nozomi_idol_stage',
    'buff_all_allies_atk_haste',
    'heal_allies_range',
  ]);
  const allySingleActions = new Set([
    'heal_lowest_hp',
    'heal_lowest_tp',
    'heal_lowest_shield',
    'shield_lowest_hp',
    'buff_ally_haste_tp',
    'buff_ally_tp',
  ]);
  const enemyAoeActions = new Set([
    'ub_aegis_cataclysm',
    'ub_cataclysmic_meteor',
    'ub_dawnstar_judgment',
    'ub_ninon_frontline_aoe',
    'ub_llima_frontline_aoe',
    'ub_monica_frontline_aoe',
    'ub_tsumugi_capture_web',
    'ub_lyra_piercing_arrow',
    'phys_aoe_750_kill_tp',
    'phys_aoe_700_slow',
    'phys_front_aoe_stun',
    'mag_aoe_burn',
  ]);

  let scenario = 'enemy_single';
  if (selfActions.has(action)) scenario = 'self';
  else if (allyAoeActions.has(action)) scenario = 'ally_aoe';
  else if (allySingleActions.has(action)) scenario = 'ally_single';
  else if (enemyAoeActions.has(action)) scenario = 'enemy_aoe';

  const grantsShield =
    action === 'ub_magic_barrier_all'
      ? 'magic'
      : action === 'buff_self_def_shield' ||
        action === 'heal_lowest_shield' ||
        action === 'shield_lowest_hp' ||
        action === 'ub_sanctuary_dew' ||
        action === 'ub_dawnstar_judgment'
      ? 'universal'
      : null;

  const grantsSelfShield =
    action === 'buff_self_def_shield' || action === 'ub_aegis_cataclysm' ? 'universal' : null;

  const displacement =
    action === 'ub_tsumugi_capture_web'
      ? 'tsumugi_ub'
      : action === 'phys_second_nearest_pull'
      ? 'pull'
      : action === 'phys_front_knockback' || (action === 'phys_def_shred' && Boolean(skillObj?.knockbackPos))
      ? 'knockback'
      : null;

  const mult = skillObj?.mult ?? (isUb ? 2.4 : 1.35);
  const estVal = Math.round(baseAtk * mult * 0.42);

  let popupText = `${estVal.toLocaleString()}`;
  let popupClass = isMagic
    ? 'pcrd-num-magic font-mono-num text-2xl sm:text-3xl'
    : 'pcrd-num-phys font-mono-num text-2xl sm:text-3xl';
  let fxColor = isMagic ? '#c084fc' : '#f43f5e';

  if (scenario === 'self') {
    fxColor = action === 'buff_self_patk_tpgain' ? '#f59e0b' : '#38bdf8';
    popupText =
      action === 'buff_self_matk'
        ? `+${Math.round((skillObj?.matkPct ?? 0.38) * 100)}% MATK`
        : action === 'buff_self_patk_tpgain'
        ? `+${Math.round((skillObj?.patkPct ?? 0.32) * 100)}% PATK & +TP GAIN`
        : `+${Math.round((skillObj?.defPct ?? 0.35) * 100)}% DEF & SHIELD`;
    popupClass = action === 'buff_self_patk_tpgain' ? 'pcrd-num-tp font-mono-num text-lg sm:text-xl' : 'pcrd-num-shield font-mono-num text-lg sm:text-xl';
  } else if (scenario === 'ally_single' || scenario === 'ally_aoe') {
    fxColor = action.includes('barrier') || action.includes('shield') ? '#a855f7' : '#4ade80';
    if (action === 'buff_ally_tp') {
      popupText = `+${skillObj?.tpGrant ?? 260} TP`;
      popupClass = 'pcrd-num-tp font-mono-num text-lg sm:text-xl';
    } else if (action === 'buff_ally_haste_tp' || action === 'buff_all_allies_atk_haste' || action === 'ub_hourglass_paradox') {
      popupText = '+HASTE / +ATK';
      popupClass = 'pcrd-num-tp font-mono-num text-lg sm:text-xl';
    } else if (action === 'ub_magic_barrier_all') {
      popupText = `+${Math.round(baseAtk * (skillObj?.shieldMult ?? 1.5)).toLocaleString()} M.WARD`;
      popupClass = 'pcrd-num-shield font-mono-num text-lg sm:text-xl';
    } else if (action === 'ub_nozomi_idol_stage') {
      popupText = `+${Math.round((skillObj?.patkPct ?? 0.28) * 100)}% PATK & TAUNT`;
      popupClass = 'pcrd-num-tp font-mono-num text-lg sm:text-xl';
    } else {
      popupText = `+${Math.round(baseAtk * (skillObj?.healMult ?? 1.4) * 0.55).toLocaleString()}`;
      popupClass = 'pcrd-num-heal font-mono-num text-2xl sm:text-3xl';
    }
  } else if (action === 'steal_tp_highest_matk') {
    fxColor = '#a855f7';
    popupText = `-${skillObj?.tpSteal ?? 260} TP`;
    popupClass = 'pcrd-num-tp font-mono-num text-lg sm:text-xl';
  }

  const targetBuffs = [];
  const targetDebuffs = [];
  const selfBuffs = [];

  if (action === 'buff_self_def_shield' || action === 'ub_llima_frontline_aoe') {
    selfBuffs.push({ type: 'defUp', remaining: skillObj?.durationSec ?? skillObj?.defDurationSec ?? 5 });
  }
  if (action === 'llima_opening_rush') {
    selfBuffs.push({ type: 'pdefUp', remaining: skillObj?.durationSec ?? 5 });
  }
  if (action === 'buff_self_matk') {
    selfBuffs.push({ type: 'matkUp', remaining: skillObj?.durationSec ?? 5 });
  }
  if (action === 'buff_self_patk_tpgain') {
    const dur = skillObj?.durationSec ?? 15;
    selfBuffs.push({ type: 'patkUp', remaining: dur }, { type: 'tpGainUp', remaining: dur });
  }
  if (action === 'ub_christina_number_avalon') {
    selfBuffs.push({ type: 'physImmune', remaining: skillObj?.immuneSec ?? 4 });
  }
  if (action === 'ub_aegis_cataclysm') {
    selfBuffs.push({ type: 'taunt', remaining: skillObj?.tauntDuration ?? 4.5 });
  }
  if (action === 'ub_nozomi_idol_stage') {
    const tauntDur = skillObj?.tauntDuration ?? 6;
    const buffDur = skillObj?.buffDurationSec ?? 6;
    selfBuffs.push({ type: 'defUp', remaining: tauntDur }, { type: 'taunt', remaining: tauntDur });
    targetBuffs.push({ type: 'patkUp', remaining: buffDur });
  }
  if (action === 'buff_ally_haste_tp' || action === 'ub_hourglass_paradox') {
    targetBuffs.push({ type: 'haste', remaining: skillObj?.durationSec ?? skillObj?.hasteDurationSec ?? 5 });
  }
  if (action === 'buff_all_allies_atk_haste') {
    const dur = skillObj?.durationSec ?? 6;
    targetBuffs.push({ type: 'atkUp', remaining: dur }, { type: 'haste', remaining: dur });
  }
  if (action === 'ub_magic_barrier_all') {
    targetBuffs.push({ type: 'mdefUp', remaining: skillObj?.mdefDurationSec ?? 6 });
  }
  if (action === 'shield_lowest_hp') {
    targetBuffs.push({ type: 'defUp', remaining: skillObj?.durationSec ?? skillObj?.defDuration ?? 5 });
  }

  if (
    action === 'phys_front_stun' ||
    action === 'phys_front_aoe_stun' ||
    (action === 'ub_aegis_cataclysm' && desc.includes('stun')) ||
    action === 'ub_tsumugi_capture_web'
  ) {
    targetDebuffs.push({ type: 'stun', remaining: skillObj?.stunSec ?? 2.5 });
  }
  if (displacement) {
    targetDebuffs.push({ type: 'knockback', remaining: skillObj?.knockbackDuration ?? 1.5 });
  }
  if (action === 'ub_phantom_severance') {
    targetDebuffs.push(
      { type: 'silence', remaining: skillObj?.silenceSec ?? 2.0 },
      { type: 'defDown', remaining: skillObj?.shredDurationSec ?? 5 }
    );
  }
  if (action === 'phys_def_shred' || action === 'flank_shred_strike' || action === 'phys_pdef_shred') {
    targetDebuffs.push({ type: 'defDown', remaining: skillObj?.durationSec ?? (action === 'phys_pdef_shred' ? 12 : 5) });
  }
  if (action === 'mag_mdef_shred' || action === 'ub_cataclysmic_meteor') {
    targetDebuffs.push({ type: 'mdefDown', remaining: skillObj?.durationSec ?? skillObj?.shredDurationSec ?? 5 });
  }
  if (action === 'phys_highest_matk_debuff' || action === 'ub_tamaki_cat_strike') {
    targetDebuffs.push({ type: 'matkDown', remaining: skillObj?.durationSec ?? skillObj?.shredDurationSec ?? 5 });
  }
  if (action === 'mag_slow_enemy' || action === 'phys_aoe_700_slow') {
    targetDebuffs.push({ type: 'slow', remaining: skillObj?.durationSec ?? skillObj?.slowSec ?? 5 });
  }
  if (action === 'mag_aoe_burn' || action === 'ub_cataclysmic_meteor') {
    const burnSec = Math.round(skillObj?.burnDuration ?? (action === 'ub_cataclysmic_meteor' ? 5 : 4));
    targetDebuffs.push({ type: 'burn', remaining: burnSec });
  }
  // Determine how many enemy rows (1=Front, 2=Front+Mid, 3=Front+Mid+Back) an AoE reaches
  let aoeTargetCount = 1;
  if (scenario === 'enemy_aoe') {
    if (
      action === 'ub_llima_frontline_aoe' ||
      action === 'ub_ninon_frontline_aoe' ||
      action === 'ub_monica_frontline_aoe' ||
      action === 'phys_front_aoe_stun'
    ) {
      aoeTargetCount = 1;
    } else if (
      action === 'mag_aoe_burn' ||
      action === 'ub_dawnstar_judgment' ||
      action === 'ub_tempest_piercer'
    ) {
      aoeTargetCount = 2;
    } else {
      aoeTargetCount = 3;
    }
  }

  const isSelfDefBuff =
    action === 'buff_self_def_shield' ||
    (isPassive && (desc.includes('physical defense') || desc.includes('magic defense')));

  return {
    skillObj,
    badge: isUb ? 'Union Burst' : skillKey === 'auto' ? 'Auto' : skillKey === 'skill1' ? 'Skill 1' : 'Skill 2',
    scenario,
    fxColor,
    popupText,
    popupClass,
    grantsShield,
    grantsSelfShield,
    displacement,
    selfBuffs,
    targetBuffs,
    targetDebuffs,
    aoeTargetCount,
    isSelfDefBuff,
    mult,
    damageType: isMagic ? 'magical' : 'physical',
  };
}

const PREVIEW_DUMMY_ARCHETYPES = {
  front: { role: 'Tank', maxHp: 36000, patk: 3600, matk: 0, pdef: 660, mdef: 380 },
  middle: { role: 'Support', maxHp: 24000, patk: 0, matk: 6200, pdef: 300, mdef: 460 },
  back: { role: 'DPS', maxHp: 19500, patk: 7600, matk: 0, pdef: 210, mdef: 280 },
};

function computePreviewDamage(attackerStats, targetStats, mult, damageType, shredMult = 1.0, atkBuffMult = 1.0) {
  const isMag = damageType === 'magical';
  const atk = (isMag ? attackerStats?.matk || 6000 : attackerStats?.patk || 6000) * atkBuffMult;
  const pen = isMag ? attackerStats?.mpen || 0 : attackerStats?.ppen || 0;
  const rawDef = (isMag ? targetStats?.mdef || 250 : targetStats?.pdef || 250) * shredMult;
  const effDef = Math.max(0, rawDef - pen);
  const baseDamage = atk * (mult || 1.0);
  return Math.max(1, Math.floor(baseDamage / (1 + effDef / 100)));
}

function openSkillPreview(character, skillKey) {
  skillPreviewState.character = character;
  skillPreviewState.skillKey = skillKey;
  const modal = document.getElementById('skill-preview-modal');
  if (!modal) return;
  modal.classList.remove('hidden');
  playSkillPreviewAnimation();
}

function buildPersonalizedPreviewSteps(c, skillKey) {
  if (skillKey === 'rotation_loop') {
    const opening = (c.openingLoop || []).map((k, i) => ({
      skillKey: k,
      phaseLabel: `INITIAL ${i + 1}`,
      phaseKind: 'opening',
    }));
    const main = (c.mainLoop || []).map((k, i) => ({
      skillKey: k,
      phaseLabel: `LOOP ${i + 1}`,
      phaseKind: 'main',
    }));
    return [...opening, ...main];
  }

  const info = classifySkillPreview(c, skillKey);
  const action = info.skillObj?.action || '';
  const hasDefShred =
    info.targetDebuffs.some((d) => d.type === 'defDown' || d.type === 'mdefDown') ||
    action === 'phys_def_shred' ||
    action === 'flank_shred_strike' ||
    action === 'mag_mdef_shred' ||
    action === 'ub_cataclysmic_meteor' ||
    action === 'ub_phantom_severance';
  const hasSelfAtkBuff =
    info.selfBuffs.some((b) => b.type === 'matkUp' || b.type === 'patkUp' || b.type === 'atkUp') ||
    action === 'buff_self_matk' ||
    action === 'buff_all_allies_atk_haste';

  // Self-buffing defensive skills: Dummy attacks before buff -> Cast buff -> Dummy attacks after buff
  if (info.isSelfDefBuff) {
    return [
      { skillKey: 'dummy_attack', phaseLabel: '1. Incoming Attack (Before Buff)', compareMode: 'def_before' },
      { skillKey, phaseLabel: `2. Cast ${info.skillObj.name}`, compareMode: 'def_apply' },
      { skillKey: 'dummy_attack', phaseLabel: '3. Incoming Attack (After Buff)', compareMode: 'def_after' },
    ];
  }

  // Personalized comparison sequence: Baseline AA -> Debuff/Buff Skill -> Boosted AA
  if (hasDefShred && c.autoSkills?.auto) {
    return [
      { skillKey: 'auto', phaseLabel: '1. Baseline Auto', compareMode: 'before' },
      { skillKey, phaseLabel: `2. Apply ${info.skillObj.name}`, compareMode: 'apply' },
      { skillKey: 'auto', phaseLabel: '3. Auto vs Shredded DEF', compareMode: 'after_shred' },
    ];
  }
  if (hasSelfAtkBuff && c.autoSkills?.auto) {
    return [
      { skillKey: 'auto', phaseLabel: '1. Baseline Auto', compareMode: 'before' },
      { skillKey, phaseLabel: `2. Cast ${info.skillObj.name}`, compareMode: 'apply' },
      { skillKey: 'auto', phaseLabel: '3. Buffed Auto', compareMode: 'after_buff' },
    ];
  }

  return [{ skillKey, phaseLabel: info.badge, compareMode: 'single' }];
}

function playSkillPreviewAnimation() {
  clearSkillPreviewTimers();
  const c = skillPreviewState.character;
  const skillKey = skillPreviewState.skillKey;
  if (!c || !skillKey) return;

  const steps = buildPersonalizedPreviewSteps(c, skillKey);
  if (!steps.length) return;

  const isLoopPreview = skillKey === 'rotation_loop';
  const primaryInfo = isLoopPreview ? null : classifySkillPreview(c, skillKey);
  if (!isLoopPreview && !primaryInfo?.skillObj) return;

  const titleEl = document.getElementById('skill-preview-title');
  const subEl = document.getElementById('skill-preview-subtitle');
  const descEl = document.getElementById('skill-preview-desc');
  const unitsLayer = document.getElementById('skill-preview-units');
  const fxLayer = document.getElementById('skill-preview-fx');
  if (!unitsLayer || !fxLayer) return;

  const stepInfos = steps.map((st) => ({
    ...st,
    info: st.skillKey === 'dummy_attack' ? null : classifySkillPreview(c, st.skillKey),
  }));
  const mainLoopStartIdx = isLoopPreview
    ? Math.max(0, stepInfos.findIndex((s) => s.phaseKind === 'main'))
    : 0;

  const needsEnemy = stepInfos.some(
    (s) => s.skillKey === 'dummy_attack' || s.info?.scenario === 'enemy_single' || s.info?.scenario === 'enemy_aoe'
  );
  const needsEnemyAoe = stepInfos.some((s) => s.info?.scenario === 'enemy_aoe');
  const needsAlly = stepInfos.some((s) => s.info?.scenario === 'ally_single' || s.info?.scenario === 'ally_aoe');
  const needsAllyAoe = stepInfos.some((s) => s.info?.scenario === 'ally_aoe');
  const isPureSelf = !needsEnemy && !needsAlly;

  const isMelee = c.positionZone === 'vanguard' || c.positionZone === 'frontline';
  const isMid = c.positionZone === 'flank' || c.positionZone === 'center' || c.positionZone === 'pivot';

  // Start vs engaged X positions so units walk into battle range accurately
  const casterStartX = isPureSelf ? 50 : needsAlly && !needsEnemy ? (needsAllyAoe ? 20 : 36) : 14;
  const casterEngagedX = isPureSelf
    ? 50
    : needsAlly && !needsEnemy
    ? needsAllyAoe
      ? 24
      : 40
    : isMelee
    ? 40
    : isMid
    ? 30
    : 20;

  const allyDummies = needsAlly
    ? needsAllyAoe && !needsEnemy
      ? [
          { id: 'ally-0', startX: 43, x: 43, y: 60, label: 'Ally #1', side: 'player' },
          { id: 'ally-1', startX: 56, x: 56, y: 66, label: 'Ally #2', side: 'player' },
          { id: 'ally-2', startX: 69, x: 69, y: 62, label: 'Ally #3', side: 'player' },
        ]
      : [{ id: 'ally-0', startX: needsEnemy ? 12 : 58, x: needsEnemy ? 14 : 58, y: 66, label: 'Ally Dummy', side: 'player' }]
    : [];

  const frontEngageX = isMelee ? 54 : 46;
  const enemyDummies = needsEnemy
    ? needsEnemyAoe
      ? [
          { id: 'enemy-0', startX: 78, x: frontEngageX, y: 62, label: 'Front (Tank)', side: 'enemy', stats: PREVIEW_DUMMY_ARCHETYPES.front },
          { id: 'enemy-1', startX: 88, x: Math.min(76, frontEngageX + 18), y: 66, label: 'Middle (Supp)', side: 'enemy', stats: PREVIEW_DUMMY_ARCHETYPES.middle },
          { id: 'enemy-2', startX: 95, x: Math.min(89, frontEngageX + 32), y: 60, label: 'Back (DPS)', side: 'enemy', stats: PREVIEW_DUMMY_ARCHETYPES.back },
        ]
      : [{ id: 'enemy-0', startX: 84, x: frontEngageX, y: 64, label: 'Front (Tank)', side: 'enemy', stats: PREVIEW_DUMMY_ARCHETYPES.front }]
    : [];

  const allDummies = [...allyDummies, ...enemyDummies];
  let currentCasterX = casterStartX;
  const currentDummyX = new Map(allDummies.map((d) => [d.id, d.startX]));

  if (titleEl) {
    titleEl.textContent = isLoopPreview
      ? `${c.name} — Sample Action Loop`
      : `${c.name} — ${primaryInfo.skillObj.name}`;
  }
  if (descEl) {
    descEl.textContent = isLoopPreview
      ? `Initial: ${(c.openingLoop || []).map((k) => k.toUpperCase()).join(' → ')}  |  Main Loop: ${(c.mainLoop || []).map((k) => k.toUpperCase()).join(' → ')} (loops continuously)`
      : primaryInfo.skillObj.desc || '';
  }

  const casterUsesRig = typeof hasCharacterRig === 'function' && hasCharacterRig(c.id);
  skillPreviewState.casterRig = {
    templateId: c.id,
    name: c.name,
    side: 'player',
    activeAnimKey: 'idle',
    animProgress: 0,
    rigIdleTime: 0,
    phase: 'idle',
    phaseElapsed: 0,
    phaseDuration: 0.5,
  };

  const setPreviewCasterState = (cssAnim, rigAnimKey = 'idle', rigPhase = 'idle', durationSec = 0.5) => {
    const casterAnimEl = document.getElementById('preview-caster-anim');
    if (skillPreviewState.casterRig) {
      skillPreviewState.casterRig.animState =
        cssAnim === 'anim-hit' ? 'hit' : cssAnim === 'anim-knockback' ? 'knockback' : rigAnimKey === 'walk' ? 'walk' : 'idle';
      skillPreviewState.casterRig.activeAnimKey = rigAnimKey;
      skillPreviewState.casterRig.phase = rigPhase;
      skillPreviewState.casterRig.phaseElapsed = 0;
      skillPreviewState.casterRig.phaseDuration = Math.max(0.05, durationSec);
      skillPreviewState.casterRig.animProgress = rigPhase === 'strike' ? 0.5 : 0;
    }
    if (!casterAnimEl) return;
    const riggedNow = typeof hasCharacterRig === 'function' && hasCharacterRig(c.id);
    if (riggedNow && cssAnim !== 'anim-hit' && cssAnim !== 'anim-knockback') {
      casterAnimEl.className = '';
    } else {
      casterAnimEl.className = cssAnim;
    }
    if (typeof hasActionFrames === 'function' && hasActionFrames(c.id) && skillPreviewState.casterRig) {
      casterAnimEl.innerHTML = renderCharacterSpriteSVG(skillPreviewState.casterRig, false);
    }
  };

  unitsLayer.innerHTML = `
    <div id="preview-caster" class="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center transition-all duration-500 ease-out" style="left:${casterStartX}%; top:64%;">
      <div id="preview-caster-sprite" class="chibi-closeup-sprite relative flex flex-col items-center justify-center">
        <div id="preview-caster-icons"></div>
        <div id="preview-caster-anim" class="${casterUsesRig ? '' : 'anim-idle'}">
          ${renderCharacterSpriteSVG(skillPreviewState.casterRig, false)}
        </div>
        <div id="preview-caster-shield" class="hidden unit-shield-bubble is-universal"></div>
        <div class="unit-ground-shadow"></div>
      </div>
      <span class="mt-1 px-2 py-0.5 rounded-full bg-slate-950/80 text-[10px] font-bold text-amber-200">${c.name.split(' ')[0]}</span>
    </div>
    ${allDummies
      .map(
        (d) => `
      <div id="preview-dummy-${d.id}" class="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center transition-all duration-500 ease-out" style="left:${d.startX}%; top:${d.y}%;">
        <div class="chibi-closeup-sprite relative flex flex-col items-center justify-center">
          <div id="preview-dummy-icons-${d.id}"></div>
          <div id="preview-dummy-anim-${d.id}" class="anim-idle">
            ${renderCharacterSpriteSVG({ templateId: 'training_dummy', side: d.side }, false)}
          </div>
          <div id="preview-dummy-shield-${d.id}" class="hidden unit-shield-bubble is-universal"></div>
          <div class="unit-ground-shadow"></div>
        </div>
        <span class="mt-1 px-2 py-0.5 rounded-full bg-slate-950/80 text-[10px] font-bold ${d.side === 'player' ? 'text-emerald-300' : 'text-rose-300'}">${d.label}</span>
      </div>
    `
      )
      .join('')}
  `;

  const persistentCasterBuffs = [];
  const persistentAllyBuffs = [];
  const persistentEnemyDebuffs = [];

  function scheduleNextPreviewStep(nextIdx, delayMs = 650) {
    const tNext = setTimeout(() => {
      const modal = document.getElementById('skill-preview-modal');
      if (!modal || modal.classList.contains('hidden')) return;
      runStep(nextIdx);
    }, delayMs);
    skillPreviewState.timers.push(tNext);
  }

  function runStep(stepIdx) {
    if (stepIdx >= stepInfos.length) {
      const replayTimer = setTimeout(() => {
        const modal = document.getElementById('skill-preview-modal');
        if (!modal || modal.classList.contains('hidden')) return;
        if (isLoopPreview) {
          // Sample Action Loop: after Initial + Loop, repeat Main Loop continuously until Replay is clicked
          runStep(mainLoopStartIdx);
        } else {
          playSkillPreviewAnimation();
        }
      }, 1150);
      skillPreviewState.timers.push(replayTimer);
      return;
    }

    const step = stepInfos[stepIdx];
    try {

    // Special step: Front Dummy attacks caster (used for before/after defensive self-buff comparison)
    if (step.skillKey === 'dummy_attack') {
      const attackerDummy = enemyDummies[0];
      const casterAnim = document.getElementById('preview-caster-anim');
      const atkAnim = attackerDummy ? document.getElementById(`preview-dummy-anim-${attackerDummy.id}`) : null;
      const isAfterBuff = step.compareMode === 'def_after';

      if (subEl) {
        subEl.textContent = `${step.phaseLabel} (${stepIdx + 1}/${stepInfos.length}) • Auto-Replays`;
      }
      if (atkAnim) atkAnim.className = 'anim-windup';

      fxLayer.innerHTML = `
        <div class="absolute top-2.5 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-slate-950/85 border border-amber-300/70 text-[11px] font-extrabold text-amber-200 shadow">
          ${step.phaseLabel}
        </div>
      `;

      const tDummyStrike = setTimeout(() => {
        if (atkAnim) atkAnim.className = 'anim-strike';
        if (skillPreviewState.casterRig) {
          skillPreviewState.casterRig.animState = 'hit';
        }
        if (casterAnim) {
          casterAnim.className = 'anim-hit';
          if (typeof hasActionFrames === 'function' && hasActionFrames(c.id)) {
            casterAnim.innerHTML = renderCharacterSpriteSVG(skillPreviewState.casterRig, false);
          }
        }

        const hasShield = !document.getElementById('preview-caster-shield')?.classList.contains('hidden');
        const defMult = isAfterBuff ? 1.35 : 1.0;
        const rawDmg = computePreviewDamage(
          PREVIEW_DUMMY_ARCHETYPES.front,
          { pdef: (c.stats?.pdef || 300) * defMult, mdef: (c.stats?.mdef || 300) * defMult },
          1.15,
          'physical'
        );

        const dmgText = isAfterBuff && hasShield ? 'ABSORBED!' : `${rawDmg.toLocaleString()}`;
        const dmgClass =
          isAfterBuff && hasShield
            ? 'pcrd-num-shield font-mono-num text-lg sm:text-xl'
            : 'pcrd-num-phys font-mono-num text-2xl sm:text-3xl';
        const badgeText = isAfterBuff ? (hasShield ? 'SHIELDED!' : 'REDUCED DMG!') : 'BEFORE BUFF';

        fxLayer.insertAdjacentHTML(
          'beforeend',
          `<div class="floating-popup absolute z-30 ${isAfterBuff ? 'text-sky-300' : 'text-slate-200'} font-extrabold text-xs" style="left:${currentCasterX}%; top:30%;">${badgeText}</div>
           <div class="floating-popup absolute z-30 ${dmgClass}" style="left:${currentCasterX}%; top:42%;">${dmgText}</div>`
        );

        const tDummyEnd = setTimeout(() => {
          if (atkAnim) atkAnim.className = 'anim-idle';
          setPreviewCasterState('anim-idle', 'idle', 'idle', 0.5);
          const tNext = setTimeout(() => runStep(stepIdx + 1), 620);
          skillPreviewState.timers.push(tNext);
        }, 480);
        skillPreviewState.timers.push(tDummyEnd);
      }, 420);
      skillPreviewState.timers.push(tDummyStrike);
      return;
    }

    const info = step.info;
    const isSelfStep = info.scenario === 'self';
    const isAllyStep = info.scenario === 'ally_single' || info.scenario === 'ally_aoe';
    const isAoeStep = info.scenario === 'enemy_aoe' || info.scenario === 'ally_aoe';

    if (subEl) {
      subEl.textContent = isLoopPreview
        ? `${step.phaseLabel}: ${info.skillObj.name} • Loops Main Rotation (Click Replay for Initial)`
        : `${step.phaseLabel}: ${info.skillObj.name} (${stepIdx + 1}/${stepInfos.length}) • Auto-Replays`;
    }

    const paceMult = typeof PACE_CONFIG !== 'undefined' ? PACE_CONFIG.phaseDurationMultiplier : 1;
    const minWindup = typeof PACE_CONFIG !== 'undefined' ? PACE_CONFIG.minWindupSec : 0.2;
    const minFollow = typeof PACE_CONFIG !== 'undefined' ? PACE_CONFIG.minFollowThroughSec : 0.2;
    const actionSpeed = Math.max(0.25, Number(c.stats?.actionSpeed) || 1.0);
    const baseWindup = info.skillObj?.windupSec ?? (step.skillKey === 'auto' ? 0.24 : 0.38);
    const baseFollow = info.skillObj?.followThroughSec ?? (step.skillKey === 'auto' ? 0.24 : 0.42);
    const windupSec = Math.max(minWindup, baseWindup * paceMult);
    const followSec = Math.max(minFollow, baseFollow * paceMult);
    const windupMs = Math.round(windupSec * 1000);
    const followMs = Math.round(followSec * 1000);
    const idleMs = Math.round((1000 / actionSpeed) * 0.65);

    const casterAnim = document.getElementById('preview-caster-anim');
    setPreviewCasterState('anim-windup', step.skillKey, 'windup', windupSec);

    // Red ground warning circle for enemy AoE skills showing exact range coverage
    let aoeWarningHtml = '';
    if (info.scenario === 'enemy_aoe' && enemyDummies.length > 0) {
      if (info.skillObj?.action === 'ub_cataclysmic_meteor') {
        const anchorX = currentDummyX.get(enemyDummies[0].id) ?? enemyDummies[0].x;
        const zoneWidthPct = Math.max(22, Math.min(54, ((info.skillObj?.aoeRange || 400) / 1000) * 44));
        aoeWarningHtml = `<div class="preview-aoe-warning" style="left:${anchorX}%; top:71%; width:${zoneWidthPct}%;"></div>`;
      } else {
        const hitDummies = enemyDummies.slice(0, info.aoeTargetCount || 3);
        const xs = hitDummies.map((d) => currentDummyX.get(d.id) ?? d.x);
        const minX = Math.min(...xs);
        const maxX = Math.max(...xs);
        const centerX = (minX + maxX) / 2;
        const widthPct = Math.max(18, maxX - minX + 18);
        aoeWarningHtml = `<div class="preview-aoe-warning" style="left:${centerX}%; top:71%; width:${widthPct}%;"></div>`;
      }
    }

    const callout = info.skillObj.callout || info.skillObj.name;
    fxLayer.innerHTML = `
      ${aoeWarningHtml}
      <div class="absolute top-2.5 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-slate-950/85 border border-amber-300/70 text-[11px] font-extrabold text-amber-200 shadow">
        ${step.phaseLabel} — ${info.skillObj.name}
      </div>
      <div class="windup-speech-bubble absolute z-30 px-3 py-1 rounded-2xl bg-white text-slate-950 border-2 border-amber-400 text-xs font-extrabold shadow-lg" style="left:${currentCasterX}%; top:26%;">
        "${callout}"
      </div>
    `;

    let stepAdvanced = false;
    const advanceToNextStep = () => {
      if (stepAdvanced) return;
      stepAdvanced = true;
      clearTimeout(fallbackAdvanceTimer);
      const modal = document.getElementById('skill-preview-modal');
      if (!modal || modal.classList.contains('hidden')) return;
      runStep(stepIdx + 1);
    };

    const fallbackAdvanceTimer = setTimeout(() => {
      advanceToNextStep();
    }, windupMs + followMs + idleMs + 2200);
    skillPreviewState.timers.push(fallbackAdvanceTimer);

    const tStrike = setTimeout(() => {
      setPreviewCasterState('anim-strike', step.skillKey, 'strike', followSec);

      if (info.selfBuffs?.length) {
        persistentCasterBuffs.push(...info.selfBuffs);
      }
      if (isSelfStep && !info.selfBuffs?.length && step.skillKey.startsWith('passive_')) {
        const pType = info.popupText.includes('PDEF')
          ? 'pdefUp'
          : info.popupText.includes('MDEF')
          ? 'mdefUp'
          : info.popupText.includes('MATK')
          ? 'matkUp'
          : 'patkUp';
        persistentCasterBuffs.push({ type: pType, remaining: 5 });
      }

      const casterIconsEl = document.getElementById('preview-caster-icons');
      if (casterIconsEl && persistentCasterBuffs.length) {
        casterIconsEl.innerHTML = renderStatusIconsHtml(persistentCasterBuffs, []);
      }

      if (info.grantsSelfShield) {
        document.getElementById('preview-caster-shield')?.classList.remove('hidden');
      }

      const fxItems = [
        `<div class="absolute top-2.5 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-slate-950/85 border border-amber-300/70 text-[11px] font-extrabold text-amber-200 shadow">${step.phaseLabel} — ${info.skillObj.name}</div>`,
      ];

      if (info.grantsSelfShield && !isSelfStep) {
        const shieldVal = Math.round((c.stats?.maxHp || 30000) * 0.28);
        fxItems.push(
          `<div class="floating-popup absolute z-30 pcrd-num-shield font-mono-num text-lg sm:text-xl" style="left:${currentCasterX}%; top:34%;">+${shieldVal.toLocaleString()}</div>`
        );
      }

      let displayPopup = info.popupText;
      let compareBadge = '';
      if (step.compareMode === 'before') {
        compareBadge = 'BASELINE';
      } else if (step.compareMode === 'after_shred' || step.compareMode === 'after_buff') {
        const numeric = Number(String(info.popupText).replace(/,/g, ''));
        if (Number.isFinite(numeric) && numeric > 0) {
          const mult = step.compareMode === 'after_shred' ? 1.28 : 1.35;
          displayPopup = Math.round(numeric * mult).toLocaleString();
          compareBadge = step.compareMode === 'after_shred' ? '+28% VS SHRED!' : '+35% BUFFED!';
        }
      }

      if (isSelfStep) {
        fxItems.push(`
          <div class="preview-fx-ring absolute" style="left:${currentCasterX}%; top:60%; border:4px solid ${info.fxColor}; box-shadow:0 0 24px ${info.fxColor};"></div>
          <div class="floating-popup absolute z-30 ${info.popupClass}" style="left:${currentCasterX}%; top:36%;">${displayPopup}</div>
        `);
        if (info.grantsShield) {
          document.getElementById('preview-caster-shield')?.classList.remove('hidden');
        }
      } else {
        const activeTargets = isAllyStep
          ? isAoeStep
            ? allyDummies
            : allyDummies.slice(0, 1)
          : isAoeStep
          ? enemyDummies.slice(0, info.aoeTargetCount || 3)
          : enemyDummies.slice(0, 1);

        if (activeTargets.length > 0 && !isMelee) {
          const t0 = activeTargets[0];
          const t0X = currentDummyX.get(t0.id) ?? t0.x;
          const beamLeft = Math.min(currentCasterX, t0X) + 4;
          const beamWidth = Math.max(8, Math.abs(t0X - currentCasterX) - 8);
          fxItems.push(`
            <div class="preview-fx-beam absolute" style="left:${beamLeft}%; top:60%; width:${beamWidth}%; background:linear-gradient(90deg, ${info.fxColor}, #ffffff); box-shadow:0 0 18px ${info.fxColor};"></div>
          `);
        }

        if (isAllyStep && info.targetBuffs?.length) {
          persistentAllyBuffs.push(...info.targetBuffs);
        }
        if (!isAllyStep && info.targetDebuffs?.length) {
          persistentEnemyDebuffs.push(...info.targetDebuffs);
        }

        activeTargets.forEach((d, idx) => {
          const dEl = document.getElementById(`preview-dummy-${d.id}`);
          const dAnim = document.getElementById(`preview-dummy-anim-${d.id}`);
          const dIcons = document.getElementById(`preview-dummy-icons-${d.id}`);
          const dShield = document.getElementById(`preview-dummy-shield-${d.id}`);
          let dx = currentDummyX.get(d.id) ?? d.x;

          if (isAllyStep) {
            if (info.grantsShield && dShield) {
              dShield.className = `unit-shield-bubble ${info.grantsShield === 'magic' ? 'is-magic' : 'is-universal'}`;
            }
            if (dIcons && persistentAllyBuffs.length) {
              dIcons.innerHTML = renderStatusIconsHtml(persistentAllyBuffs, []);
            }
          } else {
            if (dAnim) dAnim.className = info.displacement ? 'anim-knockback' : 'anim-hit';
            if (dIcons && persistentEnemyDebuffs.length) {
              dIcons.innerHTML = renderStatusIconsHtml([], persistentEnemyDebuffs);
            }
            if (dEl) {
              if (info.displacement === 'knockback') {
                dx = Math.min(92, dx + 12);
                currentDummyX.set(d.id, dx);
                dEl.style.left = `${dx}%`;
                fxItems.push(`<div class="floating-popup absolute z-30 text-amber-300 font-extrabold text-xs" style="left:${dx}%; top:${d.y - 34}%;">KNOCKBACK!</div>`);
              } else if (info.displacement === 'pull') {
                dx = Math.max(currentCasterX + 12, dx - 16);
                currentDummyX.set(d.id, dx);
                dEl.style.left = `${dx}%`;
                fxItems.push(`<div class="floating-popup absolute z-30 text-rose-300 font-extrabold text-xs" style="left:${dx}%; top:${d.y - 34}%;">PULL!</div>`);
              } else if (info.displacement === 'tsumugi_ub') {
                if (idx === 0) {
                  dx = Math.min(92, dx + 12);
                  currentDummyX.set(d.id, dx);
                  dEl.style.left = `${dx}%`;
                  fxItems.push(`<div class="floating-popup absolute z-30 text-amber-300 font-extrabold text-xs" style="left:${dx}%; top:${d.y - 34}%;">PUSH!</div>`);
                }
                if (idx === activeTargets.length - 1) {
                  dx = Math.max(currentCasterX + 14, dx - 16);
                  currentDummyX.set(d.id, dx);
                  dEl.style.left = `${dx}%`;
                  fxItems.push(`<div class="floating-popup absolute z-30 text-rose-300 font-extrabold text-xs" style="left:${dx}%; top:${d.y - 34}%;">PULL!</div>`);
                }
              }
            }
          }

          if (compareBadge) {
            fxItems.push(
              `<div class="floating-popup absolute z-30 ${
                step.compareMode === 'before' ? 'text-slate-200' : 'text-amber-300'
              } font-extrabold text-xs" style="left:${dx}%; top:${d.y - 36}%;">${compareBadge}</div>`
            );
          }

          // Compute per-dummy damage using each dummy's Tank/Support/DPS stats for offensive hits
          let targetPopup = displayPopup;
          if (!isAllyStep && d.stats && info.skillObj?.action !== 'steal_tp_highest_matk') {
            const shredMult = step.compareMode === 'after_shred' ? 0.72 : 1.0;
            const atkBuffMult = step.compareMode === 'after_buff' ? 1.35 : 1.0;
            const calcDmg = computePreviewDamage(c.stats, d.stats, info.mult, info.damageType, shredMult, atkBuffMult);
            targetPopup = calcDmg.toLocaleString();
          }

          if (info.skillObj?.customCutsceneStyle === 'rino_arrow_rain' && !isAllyStep) {
            const volleyHits = Math.max(1, Math.round(info.skillObj?.hits || 4));
            const perVolleyVal = Math.max(80, Math.round(Number(String(targetPopup).replace(/,/g, '')) / volleyHits));
            const volleyShafts = [-10, -5, 0, 5, 10]
              .map(
                (off, vIdx) =>
                  `<div class="ub-arrow-shaft" style="left:${Math.max(12, Math.min(92, dx + off)).toFixed(1)}%;animation-delay:${vIdx * 20}ms;"></div>`
              )
              .join('');
            fxItems.push(
              `<div class="ub-arrow-volley-rain"><div class="ub-arrow-fire-glow" style="left:${dx}%;width:28%;"></div>${volleyShafts}</div>`
            );
            for (let h = 0; h < volleyHits; h++) {
              const hTimer = setTimeout(() => {
                const modal = document.getElementById('skill-preview-modal');
                if (!modal || modal.classList.contains('hidden')) return;
                const hitNum = (perVolleyVal + h * 17).toLocaleString();
                const hitLeft = Math.max(14, Math.min(92, dx + (h - 1.5) * 3.5));
                const hitTop = Math.max(24, d.y - 16 - h * 7);
                fxLayer.insertAdjacentHTML(
                  'beforeend',
                  `<div class="floating-popup absolute z-30 ${info.popupClass}" style="left:${hitLeft.toFixed(1)}%; top:${hitTop}%;">${hitNum}</div>`
                );
              }, h * 140);
              skillPreviewState.timers.push(hTimer);
            }
          }

          if (info.skillObj?.action === 'ub_lyra_piercing_arrow' && !isAllyStep && idx === 0) {
            const lineStart = Math.max(10, Math.min(84, currentCasterX + 6));
            const lineEnd = Math.max(lineStart + 14, Math.min(94, dx + 18));
            fxItems.push(
              `<div class="ub-pierce-line-fx"><div class="ub-pierce-wind-ring" style="left:${Math.min(86, currentCasterX + 10).toFixed(1)}%;"></div><div class="ub-pierce-arrow-beam" style="left:${lineStart.toFixed(1)}%;width:${(lineEnd - lineStart).toFixed(1)}%;"></div></div>`
            );
          }

          if (info.skillObj?.action === 'ub_kyouka_cosmo_flash' && !isAllyStep) {
            const pumpHits = Math.max(2, Math.round(info.skillObj?.hits || 5));
            const totalNumeric = Number(String(targetPopup).replace(/,/g, ''));
            const perHitVal = Number.isFinite(totalNumeric) && totalNumeric > 0
              ? Math.max(80, Math.round(totalNumeric / pumpHits))
              : null;
            const jetLeft = Math.max(10, Math.min(84, currentCasterX + 5));
            const jetWidth = Math.max(16, Math.min(82, dx - jetLeft + 8));
            const pumpLeft = Math.max(12, Math.min(84, currentCasterX + 6));
            fxItems.push(
              `<div class="ub-cosmo-pump-fx"><div class="ub-cosmo-pump-source" style="left:${pumpLeft.toFixed(1)}%;"></div><div class="ub-cosmo-stream-jet" style="left:${jetLeft.toFixed(1)}%;width:${jetWidth.toFixed(1)}%;"></div><div class="ub-cosmo-splash-ring" style="left:${dx}%;"></div></div>`
            );
            for (let h = 0; h < pumpHits; h++) {
              const hTimer = setTimeout(() => {
                const modal = document.getElementById('skill-preview-modal');
                if (!modal || modal.classList.contains('hidden')) return;
                const pulseLeft = Math.max(14, Math.min(92, dx + ((h % 3) - 1) * 3.2));
                const pulseTop = Math.max(22, d.y - 16 - h * 6);
                const hitLabel = perHitVal !== null ? (perHitVal + h * 13).toLocaleString() : targetPopup;
                fxLayer.insertAdjacentHTML(
                  'beforeend',
                  `<div class="ub-cosmo-pump-fx"><div class="ub-cosmo-pump-source" style="left:${pumpLeft.toFixed(1)}%;"></div><div class="ub-cosmo-stream-jet" style="left:${jetLeft.toFixed(1)}%;width:${jetWidth.toFixed(1)}%;"></div><div class="ub-cosmo-splash-ring" style="left:${pulseLeft.toFixed(1)}%;"></div></div>
                   <div class="floating-popup absolute z-30 ${info.popupClass}" style="left:${pulseLeft.toFixed(1)}%; top:${pulseTop}%;">${hitLabel}</div>`
                );
              }, h * 120);
              skillPreviewState.timers.push(hTimer);
            }
          }

          const falloffPerHit = typeof info.skillObj?.falloffPerHit === 'number' ? info.skillObj.falloffPerHit : 0.2;
          const falloffMult = info.skillObj?.action === 'ub_lyra_piercing_arrow' && !isAllyStep
            ? Math.max(0.2, 1 - falloffPerHit * idx)
            : 1;
          const adjustedPopup = falloffMult < 1 && Number.isFinite(Number(String(targetPopup).replace(/,/g, '')))
            ? Math.max(80, Math.round(Number(String(targetPopup).replace(/,/g, '')) * falloffMult)).toLocaleString()
            : targetPopup;

          if (info.skillObj?.action === 'ub_cataclysmic_meteor' && !isAllyStep) {
            const firstDummy = enemyDummies[0] || d;
            const firstX = currentDummyX.get(firstDummy.id) ?? firstDummy.x;
            const distFromCenter = Math.abs(dx - firstX);
            const zoneFactor = distFromCenter <= 12 ? 1.0 : 0.7;
            const parsedFromAdjusted = Number(String(adjustedPopup ?? '').replace(/[^0-9.]/g, ''));
            const fallbackCalc = d.stats
              ? computePreviewDamage(c.stats, d.stats, info.mult ?? 2.4, info.damageType ?? 'magical', 1.0, 1.0)
              : 2400;
            const baseNum = Number.isFinite(parsedFromAdjusted) && parsedFromAdjusted > 0
              ? parsedFromAdjusted
              : fallbackCalc;
            const zoneDmgPopup = Math.max(80, Math.round(baseNum * zoneFactor)).toLocaleString();

            const zoneWidthPct = Math.max(24, Math.min(56, ((info.skillObj?.aoeRange ?? 400) / 1000) * 44));
            const burnSec = Math.round(info.skillObj?.burnDuration ?? 5);
            const badgeTop = Math.max(16, d.y - 34);
            const dmgTop = Math.max(26, d.y - 16);
            const meteorHtml = idx === 0
              ? `<div class="ub-orin-burn-zone" style="left:${firstX.toFixed(1)}%;top:71%;width:${zoneWidthPct.toFixed(1)}%;"></div>
                 <div class="ub-dim-meteor" style="left:${firstX.toFixed(1)}%;"></div>`
              : '';
            const badgeHtml = `<div class="floating-popup absolute z-40 text-orange-300 font-extrabold text-xs" style="left:${dx}%; top:${badgeTop}%;">${zoneFactor < 1 ? '70% EDGE' : '100% CORE'} • BURN ${burnSec}s</div>`;
            const popupHtml = `<div class="floating-popup absolute z-40 ${info.popupClass || 'pcrd-num-magic font-mono-num text-2xl sm:text-3xl'}" style="left:${dx}%; top:${dmgTop}%;">${zoneDmgPopup}</div>`;
            fxItems.push(
              `${meteorHtml}
               <div class="preview-fx-ring absolute" style="left:${dx}%; top:60%; border:3px solid ${info.fxColor}; box-shadow:0 0 18px ${info.fxColor};"></div>
               ${badgeHtml}
               ${popupHtml}`
            );
          } else {
            fxItems.push(`
              <div class="preview-fx-ring absolute" style="left:${dx}%; top:60%; border:3px solid ${info.fxColor}; box-shadow:0 0 18px ${info.fxColor};"></div>
              <div class="floating-popup absolute z-30 ${info.popupClass}" style="left:${dx}%; top:${d.y - 20}%;">${adjustedPopup}</div>
            `);
          }        });
      }

      fxLayer.innerHTML = fxItems.join('');

      const tRecover = setTimeout(() => {
        setPreviewCasterState('anim-idle', 'idle', 'idle', 0.5);
        allDummies.forEach((d) => {
          const dAnim = document.getElementById(`preview-dummy-anim-${d.id}`);
          if (dAnim) dAnim.className = 'anim-idle';
        });

        // Realistic dummy counter-attack (skip during rotation loop and def_apply comparisons)
        const shouldCounter =
          !isLoopPreview &&
          enemyDummies.length > 0 &&
          step.compareMode !== 'def_apply' &&
          !info.targetDebuffs?.some((deb) => deb.type === 'stun');

        if (shouldCounter) {
          const attackerDummy = enemyDummies[0];
          const atkEl = document.getElementById(`preview-dummy-${attackerDummy.id}`);
          const atkAnim = document.getElementById(`preview-dummy-anim-${attackerDummy.id}`);
          const atkX = currentDummyX.get(attackerDummy.id) ?? attackerDummy.x;

          // If the dummy was knocked back, walk it back into melee range before striking
          const needsWalkBack = atkX - currentCasterX > 22;
          if (needsWalkBack && atkEl && atkAnim) {
            const walkX = Math.max(currentCasterX + 14, frontEngageX);
            currentDummyX.set(attackerDummy.id, walkX);
            atkAnim.className = 'anim-walk';
            atkEl.style.left = `${walkX}%`;
          }

          const tCounterStrike = setTimeout(() => {
            if (atkAnim) atkAnim.className = 'anim-strike';
            if (skillPreviewState.casterRig) {
              skillPreviewState.casterRig.animState = 'hit';
            }
            if (casterAnim) {
              casterAnim.className = 'anim-hit';
              if (typeof hasActionFrames === 'function' && hasActionFrames(c.id)) {
                casterAnim.innerHTML = renderCharacterSpriteSVG(skillPreviewState.casterRig, false);
              }
            }
            const hasShield = !document.getElementById('preview-caster-shield')?.classList.contains('hidden');
            const counterText = hasShield ? 'ABSORBED!' : '420';
            const counterClass = hasShield
              ? 'pcrd-num-shield font-mono-num text-base sm:text-lg'
              : 'pcrd-num-phys font-mono-num text-xl sm:text-2xl';

            fxLayer.insertAdjacentHTML(
              'beforeend',
              `<div class="floating-popup absolute z-30 ${counterClass}" style="left:${currentCasterX}%; top:42%;">${counterText}</div>`
            );

            const tCounterEnd = setTimeout(() => {
              if (atkAnim) atkAnim.className = 'anim-idle';
              setPreviewCasterState('anim-idle', 'idle', 'idle', 0.5);

              const tNext = setTimeout(advanceToNextStep, stepInfos.length > 1 ? idleMs : 350);
              skillPreviewState.timers.push(tNext);
            }, 420);
            skillPreviewState.timers.push(tCounterEnd);
          }, needsWalkBack ? 420 : 120);
          skillPreviewState.timers.push(tCounterStrike);
        } else {
          const tNext = setTimeout(advanceToNextStep, stepInfos.length > 1 ? idleMs : 350);
          skillPreviewState.timers.push(tNext);
        }
      }, followMs);
      skillPreviewState.timers.push(tRecover);
    }, windupMs);

    skillPreviewState.timers.push(tStrike);
    } catch (err) {
      console.warn('Skill preview step error, advancing:', err);
      scheduleNextPreviewStep(stepIdx + 1, 250);
    }
  }

  // Opening walk-in phase so character and dummies walk into realistic engagement range
  const needsWalkIn = !isPureSelf && (casterStartX !== casterEngagedX || enemyDummies.length > 0);
  if (needsWalkIn) {
    const casterEl = document.getElementById('preview-caster');
    if (casterStartX !== casterEngagedX) {
      setPreviewCasterState('anim-walk', 'walk', 'loop', 0.54);
    }
    enemyDummies.forEach((d) => {
      const dAnim = document.getElementById(`preview-dummy-anim-${d.id}`);
      if (dAnim) dAnim.className = 'anim-walk';
    });

    const tMove = setTimeout(() => {
      currentCasterX = casterEngagedX;
      if (casterEl) casterEl.style.left = `${casterEngagedX}%`;
      enemyDummies.forEach((d) => {
        currentDummyX.set(d.id, d.x);
        const dEl = document.getElementById(`preview-dummy-${d.id}`);
        if (dEl) dEl.style.left = `${d.x}%`;
      });

      const tArrived = setTimeout(() => {
        setPreviewCasterState('anim-idle', 'idle', 'idle', 0.5);
        enemyDummies.forEach((d) => {
          const dAnim = document.getElementById(`preview-dummy-anim-${d.id}`);
          if (dAnim) dAnim.className = 'anim-idle';
        });
        runStep(0);
      }, 540);
      skillPreviewState.timers.push(tArrived);
    }, 60);
    skillPreviewState.timers.push(tMove);
  } else {
    runStep(0);
  }
}

function renderCharacterViewer() {
  const body = document.getElementById('character-viewer-body');
  const counter = document.getElementById('viewer-counter-pill');
  const headerTitle = document.getElementById('viewer-header-title');
  const gridBtn = document.getElementById('viewer-grid-btn');
  if (!body || !CHARACTER_TEMPLATES.length) return;

  const total = CHARACTER_TEMPLATES.length;

  // MODE 1: Clean Character Selection Grid (All / Front / Middle / Back)
  if (characterViewerState.mode === 'grid') {
    if (headerTitle) headerTitle.textContent = 'Character Roster';
    if (counter) counter.textContent = `${total} Fighters`;
    if (gridBtn) gridBtn.classList.add('hidden');

    const zoneGroup = (z) =>
      z === 'vanguard' || z === 'frontline'
        ? 'front'
        : z === 'flank' || z === 'center' || z === 'pivot'
        ? 'middle'
        : 'back';

    const activeFilter = characterViewerState.filter || 'all';
    const filtered = CHARACTER_TEMPLATES.map((tpl, idx) => ({ tpl, idx })).filter(
      ({ tpl }) => activeFilter === 'all' || zoneGroup(tpl.positionZone) === activeFilter
    );

    body.innerHTML = `
      <div class="w-full pcrd-viewer-card rounded-3xl p-4 sm:p-6 flex flex-col gap-4 overflow-hidden">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div class="flex items-center gap-1.5 flex-wrap">
            ${['all', 'front', 'middle', 'back']
              .map((f) => {
                const isAct = activeFilter === f;
                const label = f.charAt(0).toUpperCase() + f.slice(1);
                return `<button data-viewer-filter="${f}" class="px-4 py-1.5 rounded-full text-xs font-extrabold transition ${
                  isAct
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50'
                }">${label}</button>`;
              })
              .join('')}
          </div>
          <span class="text-xs font-bold text-slate-500">Click any character to view skills, stats &amp; action previews</span>
        </div>

        <div class="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2.5 sm:gap-3 overflow-y-auto pr-1">
          ${filtered
            .map(({ tpl, idx }) => {
              const grp = zoneGroup(tpl.positionZone).toUpperCase();
              const pwr = computeCharacterPower(tpl);
              return `
                <button data-viewer-char-idx="${idx}" title="${tpl.name} (${tpl.positionZone}) • Power ${pwr.toLocaleString()}" class="relative aspect-square rounded-2xl border-2 border-slate-300 hover:border-blue-500 hover:ring-2 hover:ring-blue-300/70 bg-gradient-to-b from-blue-900 to-indigo-950 overflow-hidden transition active:scale-95">
                  <div class="pcrd-head-portrait">
                    ${renderCharacterHeadSprite({ templateId: tpl.id, name: tpl.name })}
                  </div>
                  <span class="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-slate-950/80 text-[9px] font-extrabold text-amber-200">${grp}</span>
                  <div class="absolute inset-x-0 bottom-0 bg-slate-950/85 text-[10px] font-bold text-white truncate px-1 py-0.5 text-center">
                    ${tpl.name.split(' ')[0]}
                  </div>
                </button>
              `;
            })
            .join('')}
        </div>
      </div>
    `;

    body.querySelectorAll('[data-viewer-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        characterViewerState.filter = btn.getAttribute('data-viewer-filter') || 'all';
        renderCharacterViewer();
      });
    });

    body.querySelectorAll('[data-viewer-char-idx]').forEach((btn) => {
      const idx = Number(btn.getAttribute('data-viewer-char-idx')) || 0;
      const tpl = CHARACTER_TEMPLATES[idx];
      if (tpl) bindCharacterTooltip(btn, tpl);
      btn.addEventListener('click', () => {
        hideCharacterTooltip();
        if (window.__INITIAL_PAGE__ === 'character' && tpl) {
          window.location.href = `character_viewer/?id=${encodeURIComponent(tpl.id)}`;
          return;
        }
        characterViewerState.index = idx;
        characterViewerState.mode = 'detail';
        renderCharacterViewer();
      });
    });
    return;
  }

  // MODE 2: Full-Screen Split Character Detail Viewer
  if (headerTitle) headerTitle.textContent = 'Characters';
  if (gridBtn) gridBtn.classList.remove('hidden');

  characterViewerState.index = ((characterViewerState.index % total) + total) % total;
  const c = CHARACTER_TEMPLATES[characterViewerState.index];
  const s = c.stats || {};
  const power = computeCharacterPower(c);
  const attackRange = typeof c.attackRange === 'number'
    ? c.attackRange
    : (c.distance ?? POSITION_ZONES.find((p) => p.id === c.positionZone)?.rangeCenter ?? 465);

  if (counter) {
    counter.textContent = `${characterViewerState.index + 1} / ${total}`;
  }

  const autoSkillsList = Object.entries(c.autoSkills || {}).map(([key, sk]) => {
    const badgeLabel = key === 'auto' ? 'Auto' : key === 'skill1' ? 'Skill 1' : 'Skill 2';
    return `
      <div data-preview-skill="${key}" class="pcrd-viewer-subcard pcrd-skill-card-interactive rounded-2xl p-3.5 flex flex-col gap-1.5" title="Click to preview ${sk.name}">
        <div class="flex items-center justify-between gap-2">
          <div class="font-extrabold text-sm sm:text-base text-slate-800">${sk.name}</div>
          <div class="flex items-center gap-1.5 shrink-0">
            <span class="px-2 py-0.5 rounded-full bg-sky-100 text-sky-700 font-extrabold text-[10px]">▶ Preview</span>
            <span class="px-2.5 py-0.5 rounded-full bg-amber-400 text-amber-950 font-extrabold text-[11px] shadow-xs">${badgeLabel}</span>
            <span class="px-2 py-0.5 rounded-md bg-blue-500 text-white font-mono-num font-bold text-[11px]">Lvl 100</span>
          </div>
        </div>
        <p class="text-xs text-slate-600 leading-relaxed">${sk.desc}</p>
      </div>
    `;
  }).join('');

  const passivesList = (c.passives || []).map((p, idx) => `
    <div data-preview-skill="passive_${idx}" class="pcrd-viewer-subcard pcrd-skill-card-interactive rounded-2xl p-3.5 flex flex-col gap-1.5" title="Click to preview ${p.name}">
      <div class="flex items-center justify-between gap-2">
        <div class="font-extrabold text-sm sm:text-base text-slate-800">${p.name}</div>
        <div class="flex items-center gap-1.5 shrink-0">
          <span class="px-2 py-0.5 rounded-full bg-sky-100 text-sky-700 font-extrabold text-[10px]">▶ Preview</span>
          <span class="px-2.5 py-0.5 rounded-full bg-emerald-500 text-white font-extrabold text-[11px] shadow-xs">Passive</span>
          <span class="px-2 py-0.5 rounded-md bg-blue-500 text-white font-mono-num font-bold text-[11px]">Lvl 100</span>
        </div>
      </div>
      <p class="text-xs text-slate-600 leading-relaxed">${p.desc}</p>
    </div>
  `).join('');

  const statRows = [
    ['HP', (s.maxHp || 0).toLocaleString()],
    ['Physical Attack', (s.patk || 0).toLocaleString()],
    ['Magic Attack', (s.matk || 0).toLocaleString()],
    ['Critical Rate', '20%'],
    ['Critical Damage', '150%'],
    ['Physical Defense', (s.pdef || 0).toLocaleString()],
    ['Magic Defense', (s.mdef || 0).toLocaleString()],
    ['Physical Penetration', (s.ppen || 0).toLocaleString()],
    ['Magic Penetration', (s.mpen || 0).toLocaleString()],
    ['Normal Attack Speed', `${(s.actionSpeed || 2.0).toFixed(2)}s`],
    ['Dodge', (s.dodge || 0).toLocaleString()],
    ['Accuracy', (s.accuracy || 0).toLocaleString()],
    ['HP Recovery Rate', `${s.hpRecoveryRate || 0}`],
    ['TP Recovery Rate', `${s.tp_recovery_rate ?? s.tpRecoveryRate ?? 0}`],
    ['Wave HP Recovery', (s.waveHpRecovery || 0).toLocaleString()],
    ['Wave TP Recovery', (s.wave_tp_recovery ?? s.waveTpRecovery ?? 0).toLocaleString()],
    ['HP Reduce Rate', `${s.hpReduceRate || 0}`],
    ['TP Reduce Rate', `${s.tp_reduce_rate ?? s.tpReduceRate ?? 0}`],
    ['Attack Range', `${attackRange}`],
    ['Move Speed', `${s.moveSpeed || 240}`],
  ];

  const statsGridHtml = `
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
      ${statRows
        .map(
          ([label, val]) => `
        <div class="pcrd-viewer-subcard rounded-xl px-3 py-2 flex items-center justify-between gap-2">
          <span class="text-xs font-bold text-slate-600">${label}</span>
          <span class="font-mono-num text-xs sm:text-sm font-extrabold text-slate-900">${val}</span>
        </div>
      `
        )
        .join('')}
    </div>
  `;

  const rightPanelContent =
    characterViewerState.tab === 'stats'
      ? `
        <div class="space-y-3">
          <div class="text-xs font-extrabold text-blue-700 uppercase tracking-wider flex items-center gap-1.5">
            <span>♦</span> Character Attributes
          </div>
          ${statsGridHtml}
        </div>
      `
      : `
        <div class="space-y-4">
          <div class="space-y-2">
            <div class="text-xs font-extrabold text-blue-700 uppercase tracking-wider flex items-center gap-1.5">
              <span>♦</span> Union Burst <span class="text-[10px] font-semibold text-slate-400 normal-case">(Click any skill to preview)</span>
            </div>
            <div data-preview-skill="ub" class="pcrd-viewer-subcard pcrd-skill-card-interactive rounded-2xl p-3.5 flex flex-col gap-1.5 border-amber-300/80" title="Click to preview ${c.ub.name}">
              <div class="flex items-center justify-between gap-2">
                <div class="font-extrabold text-sm sm:text-base text-slate-900">${c.ub.name}</div>
                <div class="flex items-center gap-1.5 shrink-0">
                  <span class="px-2 py-0.5 rounded-full bg-sky-100 text-sky-700 font-extrabold text-[10px]">▶ Preview</span>
                  <span class="px-2.5 py-0.5 rounded-full bg-orange-500 text-white font-extrabold text-[11px] shadow-xs">Union Burst</span>
                  <span class="px-2 py-0.5 rounded-md bg-blue-500 text-white font-mono-num font-bold text-[11px]">Lvl 100</span>
                </div>
              </div>
              <p class="text-xs text-slate-600 leading-relaxed">${c.ub.desc}</p>
            </div>
          </div>

          <div class="space-y-2">
            <div class="text-xs font-extrabold text-blue-700 uppercase tracking-wider flex items-center gap-1.5">
              <span>♦</span> Skills
            </div>
            <div class="space-y-2.5">
              ${autoSkillsList}
              ${passivesList}
            </div>
          </div>

          <div class="space-y-2">
            <div class="text-xs font-extrabold text-blue-700 uppercase tracking-wider flex items-center gap-1.5">
              <span>♦</span> Sample Action Loop
            </div>
            <div data-preview-skill="rotation_loop" class="pcrd-viewer-subcard pcrd-skill-card-interactive rounded-2xl p-3.5 flex flex-col gap-2 border-sky-300/80" title="Click to preview the full Initial + Main Loop rotation">
              <div class="flex items-center justify-between gap-2">
                <div class="font-extrabold text-sm text-slate-900">Initial &amp; Main Loop Rotation</div>
                <span class="px-2.5 py-0.5 rounded-full bg-blue-600 text-white font-extrabold text-[11px] shadow-xs">▶ Run Loop</span>
              </div>
              <div class="space-y-1.5 text-[11px]">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-extrabold">Initial:</span>
                  ${(c.openingLoop || [])
                    .map(
                      (k) =>
                        `<span class="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-300 font-bold text-slate-700">${
                          k === 'auto' ? 'AA' : k === 'skill1' ? 'S1' : 'S2'
                        }</span>`
                    )
                    .join('<span class="text-slate-400 font-bold">→</span>')}
                </div>
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="px-2 py-0.5 rounded bg-sky-100 text-sky-800 font-extrabold">Loop:</span>
                  ${(c.mainLoop || [])
                    .map(
                      (k) =>
                        `<span class="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-300 font-bold text-slate-700">${
                          k === 'auto' ? 'AA' : k === 'skill1' ? 'S1' : 'S2'
                        }</span>`
                    )
                    .join('<span class="text-slate-400 font-bold">→</span>')}
                </div>
              </div>
            </div>
          </div>
        </div>
      `;

  body.innerHTML = `
    <!-- LEFT SIDE: Character Model + Bottom Portrait / Level / Power Card -->
    <div class="lg:w-[44%] flex flex-col justify-between items-center gap-4 shrink-0">
      <!-- Name Banner -->
      <div class="flex flex-col items-center gap-1">
        <div class="pcrd-name-banner px-10 py-1.5 rounded-full text-white font-display text-lg sm:text-xl font-extrabold tracking-wide text-center">
          ${c.name}
        </div>
        <div class="text-xs font-bold text-slate-800 bg-white/80 px-3 py-0.5 rounded-full border border-slate-300 shadow-xs">
          ${c.title} • <span class="uppercase text-blue-700">${c.positionZone}</span> • <span class="uppercase ${c.damageType === 'physical' ? 'text-rose-600' : 'text-purple-600'}">${c.damageType}</span>
        </div>
      </div>

      <!-- Center Pedestal + Chibi Model + Prev/Next Arrows -->
      <div class="relative w-full flex-1 min-h-[220px] flex items-center justify-center">
        <button id="viewer-prev-btn" title="Previous Character" class="absolute left-0 sm:left-2 w-11 h-16 rounded-2xl bg-white/85 hover:bg-white border-2 border-sky-300 text-sky-700 font-black text-2xl flex items-center justify-center shadow-lg active:scale-95 transition">
          ‹
        </button>

        <div class="relative flex flex-col items-center justify-center">
          <div id="viewer-rig-stage" data-tpl-id="${c.id}" class="pcrd-viewer-model ${typeof hasCharacterRig === 'function' && hasCharacterRig(c.id) ? 'scale-125 mb-2' : 'anim-idle'} relative z-10 drop-shadow-[0_12px_16px_rgba(15,23,42,0.35)]">
            ${renderCharacterSpriteSVG({ templateId: c.id, side: 'player' }, false)}
          </div>
          <div class="pcrd-pedestal-ring -mt-4"></div>
        </div>
        <button id="viewer-next-btn" title="Next Character" class="absolute right-0 sm:right-2 w-11 h-16 rounded-2xl bg-white/85 hover:bg-white border-2 border-sky-300 text-sky-700 font-black text-2xl flex items-center justify-center shadow-lg active:scale-95 transition">
          ›
        </button>
      </div>

      <!-- Bottom Summary Card: Portrait, Level, Power -->
      <div class="pcrd-viewer-card w-full max-w-md rounded-3xl p-3.5 flex items-center gap-4">
        <div class="w-20 h-20 sm:w-22 sm:h-22 rounded-2xl border-2 border-amber-400 bg-gradient-to-b from-blue-900 to-indigo-950 overflow-hidden shrink-0 shadow-md">
          <div class="pcrd-head-portrait">
            ${renderCharacterHeadSprite({ templateId: c.id, name: c.name })}
          </div>
        </div>
        <div class="flex-1 space-y-2">
          <div class="flex items-center justify-between gap-2 border-b border-slate-200 pb-1.5">
            <span class="pcrd-stat-pill-label px-3 py-0.5 rounded-md text-xs font-extrabold">Level</span>
            <span class="font-mono-num text-base font-extrabold text-slate-800">100</span>
          </div>
          <div class="flex items-center justify-between gap-2">
            <span class="pcrd-stat-pill-label px-3 py-0.5 rounded-md text-xs font-extrabold">Power</span>
            <span class="font-mono-num text-base font-extrabold text-slate-900">${power.toLocaleString()}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- RIGHT SIDE: Tabs (Skills / Stats) + Content Card -->
    <div class="lg:w-[56%] flex flex-col min-h-0">
      <div class="flex items-center gap-2 px-3 mb-2">
        <button data-viewer-tab="skills" class="pcrd-tab-btn ${characterViewerState.tab === 'skills' ? 'is-active' : ''} flex-1 sm:flex-none sm:w-36 py-2 rounded-t-2xl rounded-b-lg font-extrabold text-sm transition">
          Skills
        </button>
        <button data-viewer-tab="stats" class="pcrd-tab-btn ${characterViewerState.tab === 'stats' ? 'is-active' : ''} flex-1 sm:flex-none sm:w-36 py-2 rounded-t-2xl rounded-b-lg font-extrabold text-sm transition">
          Stats
        </button>
      </div>

      <div class="pcrd-viewer-card flex-1 rounded-3xl p-4 sm:p-5 overflow-y-auto">
        ${rightPanelContent}
      </div>
    </div>
  `;

  document.getElementById('viewer-prev-btn')?.addEventListener('click', () => stepCharacterViewer(-1));
  document.getElementById('viewer-next-btn')?.addEventListener('click', () => stepCharacterViewer(1));
  body.querySelectorAll('[data-viewer-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      characterViewerState.tab = btn.getAttribute('data-viewer-tab') || 'skills';
      renderCharacterViewer();
    });
  });
  body.querySelectorAll('[data-preview-skill]').forEach((card) => {
    card.addEventListener('click', () => {
      const skKey = card.getAttribute('data-preview-skill');
      if (skKey) openSkillPreview(c, skKey);
    });
  });
}

function renderCodexModal() {
  const content = document.getElementById('codex-content');
  if (!content) return;
  content.innerHTML = CHARACTER_TEMPLATES.map((c) => {
    const autoEntries = Object.entries(c.autoSkills)
      .map(([k, v]) => `<li><strong class="text-sky-300">${k.toUpperCase()} (${v.name}):</strong> ${v.desc}</li>`)
      .join('');
    const passiveEntries = c.passives
      .map((p) => `<li><strong class="text-emerald-300">Passive (${p.name}):</strong> ${p.desc}</li>`)
      .join('');

    return `
      <div class="bg-slate-950/85 border border-slate-800 rounded-2xl p-3.5 flex flex-col gap-2">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2.5">
            <div class="w-11 h-11 flex items-center justify-center shrink-0">
              ${renderCharacterSpriteSVG({ templateId: c.id, side: 'player' }, false)}
            </div>
            <div>
              <div class="font-display font-bold text-sm text-white">${c.name}</div>
              <div class="text-[11px] text-slate-400">${c.title} • <span class="text-amber-300 uppercase">${c.positionZone}</span></div>
            </div>
          </div>
          <div class="flex items-center gap-1.5">
            <span class="px-2 py-0.5 rounded text-[10px] font-mono-num font-bold bg-amber-500/20 text-amber-300">PWR ${computeCharacterPower(c).toLocaleString()}</span>
            <div class="flex items-center gap-1.5">
              <span class="px-2 py-0.5 rounded text-[10px] font-mono-num font-bold bg-amber-500/20 text-amber-300">PWR ${computeCharacterPower(c).toLocaleString()}</span>
              <span class="px-2 py-0.5 rounded text-[10px] font-bold ${
                c.damageType === 'physical' ? 'bg-rose-500/20 text-rose-300' : 'bg-sky-500/20 text-sky-300'
              }">${c.damageType.toUpperCase()}</span>
            </div>

          </div>
        </div>
        <ul class="text-[11px] text-slate-300 space-y-1 list-disc pl-4">
          <li><strong class="text-amber-300">UB (${c.ub.name}):</strong> ${c.ub.desc}</li>
          ${autoEntries}
          ${passiveEntries}
        </ul>
      </div>
    `;
  }).join('');
}

let viewerIdleClock = 0;

function updatePreviewAndViewerRigs(rawDt) {
  viewerIdleClock += rawDt * 2.4;

  const previewModal = document.getElementById('skill-preview-modal');
  if (previewModal && !previewModal.classList.contains('hidden') && skillPreviewState.casterRig) {
    const rigUnit = skillPreviewState.casterRig;
    if (typeof hasCharacterRig === 'function' && hasCharacterRig(rigUnit.templateId)) {
      rigUnit.rigIdleTime = (rigUnit.rigIdleTime || 0) + rawDt * 2.4;
      if (rigUnit.phase === 'windup') {
        rigUnit.phaseElapsed += rawDt;
        rigUnit.animProgress = Math.min(0.5, (rigUnit.phaseElapsed / rigUnit.phaseDuration) * 0.5);
      } else if (rigUnit.phase === 'strike') {
        rigUnit.phaseElapsed += rawDt;
        rigUnit.animProgress = Math.min(1, 0.5 + (rigUnit.phaseElapsed / rigUnit.phaseDuration) * 0.5);
      } else {
        rigUnit.animProgress = 0;
      }
      const casterAnimEl = document.getElementById('preview-caster-anim');
      if (casterAnimEl) {
        if (!casterAnimEl.classList.contains('anim-hit') && !casterAnimEl.classList.contains('anim-knockback')) {
          casterAnimEl.className = '';
        }
        casterAnimEl.innerHTML = renderCharacterSpriteSVG(rigUnit, false);
      }
    }
  }

  const viewerModal = document.getElementById('character-viewer-modal');
  if (viewerModal && !viewerModal.classList.contains('hidden') && characterViewerState.mode === 'detail') {
    const viewerStage = document.getElementById('viewer-rig-stage');
    const tplId = viewerStage?.getAttribute('data-tpl-id');
    if (viewerStage && tplId && typeof hasCharacterRig === 'function' && hasCharacterRig(tplId)) {
      viewerStage.classList.remove('anim-idle');
      viewerStage.innerHTML = renderCharacterSpriteSVG(
        { templateId: tplId, side: 'player', activeAnimKey: 'idle', rigIdleTime: viewerIdleClock },
        false
      );
    }
  }
}

let _renderAllUiRaf = 0;

function flushRenderAllUI() {
  _renderAllUiRaf = 0;
  renderPageViews();
  if (state.page === 'battle' || state.page === 'dummy') {
    renderArena();
    renderUbDeck();
  }
  if (state.page === 'viewer') {
    const viewerBody = document.getElementById('character-viewer-body');
    if (viewerBody && typeof renderCharacterViewer === 'function') {
      if (!viewerBody.innerHTML.trim() && typeof openCharacterViewer === 'function') {
        openCharacterViewer();
      } else {
        renderCharacterViewer();
      }
    }
  }
  const menuModal = document.getElementById('hud-menu-modal');
  if (menuModal && !menuModal.classList.contains('hidden')) {
    renderUnitInspector();
  }
}

function renderAllUI(options = {}) {
  if (options.immediate) {
    if (_renderAllUiRaf) {
      cancelAnimationFrame(_renderAllUiRaf);
    }
    flushRenderAllUI();
    return;
  }
  if (_renderAllUiRaf) return;
  _renderAllUiRaf = requestAnimationFrame(flushRenderAllUI);
}
