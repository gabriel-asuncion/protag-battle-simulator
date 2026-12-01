// 9-Battle Simulator Controller, Drafting Page & Post-Battle Result Screen

(function () {
  const STORAGE_KEY = 'aetherion_sim9_draft';
  let savedDraft = null;
  try {
    savedDraft = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null');
  } catch (_) {}

  const simState = {
    battles: [],
    unifiedLogs: [],
    selectedBattleId: 1,
    paused: false,
    speed: 1,
    draft: {
      pinnedUnitId: savedDraft?.pinnedUnitId || null,
      sideMode: savedDraft?.sideMode || 'any'
    }
  };

  const els = {
    draftPanel: document.getElementById('draft-panel'),
    btnToggleDraft: document.getElementById('btn-toggle-draft'),
    btnClearDraft: document.getElementById('btn-clear-draft'),
    draftSideMode: document.getElementById('draft-side-mode'),
    rosterDraftGrid: document.getElementById('roster-draft-grid'),
    battlesGrid: document.getElementById('battles-grid'),
    unifiedLogStream: document.getElementById('unified-log-stream'),
    logTotalBadge: document.getElementById('log-total-badge'),
    filterBattle: document.getElementById('filter-battle'),
    filterCategory: document.getElementById('filter-category'),
    chkAutoscroll: document.getElementById('chk-autoscroll'),
    btnStart9: document.getElementById('btn-start-9'),
    btnPauseResume: document.getElementById('btn-pause-resume'),
    btnCopyLogs: document.getElementById('btn-copy-logs'),
    btnClearLogs: document.getElementById('btn-clear-logs'),
    btnOpenResults: document.getElementById('btn-open-results'),
    btnCloseResults: document.getElementById('btn-close-results'),
    btnDownloadResultLog: document.getElementById('btn-download-result-log'),
    resultModal: document.getElementById('result-modal'),
    resultBattleSelect: document.getElementById('result-battle-select'),
    resultSummaryCards: document.getElementById('result-summary-cards'),
    resultLogTitle: document.getElementById('result-log-title'),
    resultLogCount: document.getElementById('result-log-count'),
    resultLogPre: document.getElementById('result-log-pre'),
    statActiveCount: document.getElementById('stat-active-count'),
    statPinnedUnit: document.getElementById('stat-pinned-unit'),
    statAnomalyCount: document.getElementById('stat-anomaly-count')
  };

  function renderDraftGrid() {
    const pinnedId = simState.draft.pinnedUnitId;
    const pinnedObj = typeof ROSTER_POOL !== 'undefined' ? ROSTER_POOL.find((u) => u.id === pinnedId) : null;
    if (els.statPinnedUnit) {
      els.statPinnedUnit.textContent = pinnedObj ? `${pinnedObj.name} (${pinnedObj.role})` : 'None (Pure Random)';
    }

    if (!els.rosterDraftGrid || typeof ROSTER_POOL === 'undefined') return;

    els.rosterDraftGrid.innerHTML = ROSTER_POOL.map((unit) => {
      const active = unit.id === pinnedId;
      return `
        <button
          type="button"
          data-unit-id="${unit.id}"
          class="draft-unit-btn text-left p-2 rounded-xl border transition ${
            active
              ? 'bg-amber-500/20 border-amber-400 text-amber-200 shadow-md shadow-amber-500/10'
              : 'bg-slate-950/80 border-slate-800 hover:border-slate-600 text-slate-300'
          }"
        >
          <div class="text-xs font-extrabold truncate">${unit.name}</div>
          <div class="text-[10px] text-slate-400 flex items-center justify-between mt-0.5">
            <span>${unit.role}</span>
            <span class="${unit.dmgType === 'magical' ? 'text-sky-400' : 'text-rose-400'} font-mono-num">
              ${unit.dmgType === 'magical' ? 'MATK' : 'PATK'}
            </span>
          </div>
        </button>
      `;
    }).join('');

    els.rosterDraftGrid.querySelectorAll('.draft-unit-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const clickedId = btn.getAttribute('data-unit-id');
        simState.draft.pinnedUnitId = simState.draft.pinnedUnitId === clickedId ? null : clickedId;
        renderDraftGrid();
      });
    });
  }

  function appendLogEntryToDom(entry) {
    if (!els.unifiedLogStream) return;
    const selectedBattle = els.filterBattle ? els.filterBattle.value : 'ALL';
    const selectedCat = els.filterCategory ? els.filterCategory.value : 'ALL';

    if (selectedBattle !== 'ALL' && Number(selectedBattle) !== entry.battleId) return;
    if (selectedCat === 'anomaly' && !entry.isAnomaly) return;
    if (selectedCat !== 'ALL' && selectedCat !== 'anomaly' && entry.category !== selectedCat) return;

    const colorClass = entry.isAnomaly
      ? 'text-rose-300 bg-rose-950/40 border-l-2 border-rose-500 px-1.5 py-0.5 rounded'
      : entry.category === 'ko'
      ? 'text-amber-300 font-semibold'
      : entry.category === 'ub'
      ? 'text-sky-300'
      : 'text-slate-300';

    const div = document.createElement('div');
    div.className = colorClass;
    div.textContent = entry.line;
    els.unifiedLogStream.appendChild(div);

    if (!els.chkAutoscroll || els.chkAutoscroll.checked) {
      els.unifiedLogStream.scrollTop = els.unifiedLogStream.scrollHeight;
    }
  }

  function rebuildUnifiedLogDom() {
    if (!els.unifiedLogStream) return;
    els.unifiedLogStream.innerHTML = '';
    for (const entry of simState.unifiedLogs) {
      appendLogEntryToDom(entry);
    }
    if (els.logTotalBadge) {
      els.logTotalBadge.textContent = `${simState.unifiedLogs.length} lines`;
    }
    if (els.statAnomalyCount) {
      const totalAnomalies = simState.battles.reduce((sum, b) => sum + b.anomalies.length, 0);
      els.statAnomalyCount.textContent = String(totalAnomalies);
    }
  }

  function startNineBattles() {
    simState.battles = [];
    simState.unifiedLogs = [];
    simState.paused = false;
    if (els.btnPauseResume) els.btnPauseResume.textContent = 'Pause';
    if (els.unifiedLogStream) els.unifiedLogStream.innerHTML = '';

    for (let i = 1; i <= 9; i++) {
      const b = createBattleInstance(i, simState.draft, (entry) => {
        simState.unifiedLogs.push(entry);
        if (els.logTotalBadge) {
          els.logTotalBadge.textContent = `${simState.unifiedLogs.length} lines`;
        }
        if (entry.isAnomaly && els.statAnomalyCount) {
          const totalAnomalies = simState.battles.reduce((sum, item) => sum + item.anomalies.length, 0);
          els.statAnomalyCount.textContent = String(totalAnomalies);
        }
        appendLogEntryToDom(entry);
      });
      simState.battles.push(b);
    }

    renderBattleGrid();
  }

  function renderBattleGrid() {
    if (!els.battlesGrid) return;
    const activeCount = simState.battles.filter((b) => !b.ended).length;
    if (els.statActiveCount) {
      els.statActiveCount.textContent = `${activeCount} / 9`;
    }

    els.battlesGrid.innerHTML = simState.battles
      .map((b) => {
        const pAlive = b.units.filter((u) => u.side === 'player' && u.alive && u.hp > 0);
        const eAlive = b.units.filter((u) => u.side === 'enemy' && u.alive && u.hp > 0);
        const isSelected = simState.selectedBattleId === b.id;
        const lastLog = b.logs[b.logs.length - 1]?.message || 'Waiting...';

        const renderSideRows = (side) =>
          b.units
            .filter((u) => u.side === side)
            .map((u) => {
              const hpPct = Math.max(0, Math.min(100, Math.round((u.hp / u.maxHp) * 100)));
              const tpPct = Math.max(0, Math.min(100, Math.round(((u.tp || 0) / MAX_TP) * 100)));
              const isPinned = simState.draft.pinnedUnitId === u.id;
              return `
                <div class="text-[10px] ${u.alive ? 'opacity-100' : 'opacity-40 line-through'}">
                  <div class="flex items-center justify-between gap-1">
                    <span class="truncate font-semibold ${isPinned ? 'text-amber-300' : 'text-slate-200'}">
                      ${isPinned ? '★ ' : ''}${u.name}
                    </span>
                    <span class="font-mono-num text-slate-400">${Math.round(u.hp)}</span>
                  </div>
                  <div class="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden mt-0.5">
                    <div class="h-full ${side === 'player' ? 'bg-emerald-400' : 'bg-rose-500'}" style="width:${hpPct}%"></div>
                  </div>
                  <div class="w-full h-1 bg-slate-900 rounded-full overflow-hidden mt-0.5">
                    <div class="h-full bg-amber-400" style="width:${tpPct}%"></div>
                  </div>
                </div>
              `;
            })
            .join('');

        return `
          <div
            data-battle-id="${b.id}"
            class="battle-card cursor-pointer rounded-xl border p-2.5 transition ${
              isSelected
                ? 'bg-slate-900 border-amber-400/80 shadow-lg shadow-amber-500/10'
                : 'bg-slate-900/75 border-slate-800 hover:border-slate-700'
            }"
          >
            <div class="flex items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-slate-800/80">
              <div class="flex items-center gap-1.5">
                <span class="text-xs font-extrabold text-amber-300 font-mono-num">#${b.id}</span>
                <span class="text-[11px] font-mono-num text-slate-400">${formatBattleClock(b.elapsed)}</span>
              </div>
              <span class="px-1.5 py-0.5 rounded text-[10px] font-bold ${
                b.ended
                  ? b.winnerSide === 'player'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-rose-500/20 text-rose-300'
                  : 'bg-sky-500/15 text-sky-300'
              }">
                ${b.ended ? b.outcome : `${pAlive.length}v${eAlive.length} LIVE`}
              </span>
            </div>

            <div class="grid grid-cols-2 gap-2">
              <div class="space-y-1">${renderSideRows('player')}</div>
              <div class="space-y-1">${renderSideRows('enemy')}</div>
            </div>

            <div class="mt-2 pt-1.5 border-t border-slate-800/70 flex items-center justify-between gap-2 text-[10px] text-slate-400">
              <span class="truncate">${lastLog}</span>
              ${b.ended ? '<span class="text-amber-300 font-bold shrink-0">View Result →</span>' : ''}
            </div>
          </div>
        `;
      })
      .join('');

    els.battlesGrid.querySelectorAll('.battle-card').forEach((card) => {
      card.addEventListener('click', () => {
        const id = Number(card.getAttribute('data-battle-id'));
        simState.selectedBattleId = id;
        if (els.filterBattle) els.filterBattle.value = String(id);
        rebuildUnifiedLogDom();
        renderBattleGrid();
      });
    });
  }

  function openResultScreen(battleFilterValue = 'ALL') {
    if (!els.resultModal) return;
    if (els.resultBattleSelect) els.resultBattleSelect.value = String(battleFilterValue);
    renderResultScreenContent();
    els.resultModal.classList.remove('hidden');
  }

  function renderResultScreenContent() {
    if (!els.resultSummaryCards || !els.resultLogPre) return;
    const selected = els.resultBattleSelect ? els.resultBattleSelect.value : 'ALL';

    els.resultSummaryCards.innerHTML = simState.battles
      .map((b) => {
        const topDmgUnit = [...b.units].sort((a, z) => z.stats.damageDealt - a.stats.damageDealt)[0];
        return `
          <div class="p-3 rounded-xl bg-slate-950/80 border border-slate-800 flex flex-col justify-between gap-1.5">
            <div class="flex items-center justify-between">
              <span class="text-xs font-extrabold text-amber-300">Battle #${b.id} (${formatBattleClock(b.elapsed)})</span>
              <span class="text-[10px] font-bold px-2 py-0.5 rounded ${
                b.ended
                  ? b.winnerSide === 'player'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-rose-500/20 text-rose-300'
                  : 'bg-slate-800 text-slate-300'
              }">${b.outcome}</span>
            </div>
            <div class="text-[11px] text-slate-400">
              Top DMG: <strong class="text-slate-200">${topDmgUnit ? topDmgUnit.name : '-'}</strong>
              (${topDmgUnit ? topDmgUnit.stats.damageDealt : 0}) · Flags: ${b.anomalies.length}
            </div>
          </div>
        `;
      })
      .join('');

    const lines =
      selected === 'ALL'
        ? simState.unifiedLogs.map((e) => e.line)
        : (simState.battles.find((b) => String(b.id) === selected)?.logs || []).map((e) => e.line);

    if (els.resultLogTitle) {
      els.resultLogTitle.textContent =
        selected === 'ALL' ? 'Unified Combat Log — All 9 Battles' : `Combat Log — Battle #${selected}`;
    }
    if (els.resultLogCount) {
      els.resultLogCount.textContent = `${lines.length} entries`;
    }
    els.resultLogPre.textContent = lines.length ? lines.join('\n') : 'No combat log lines recorded yet.';
  }

  els.btnToggleDraft?.addEventListener('click', () => {
    els.draftPanel?.classList.toggle('hidden');
  });

  els.btnClearDraft?.addEventListener('click', () => {
    simState.draft.pinnedUnitId = null;
    renderDraftGrid();
  });

  els.draftSideMode?.addEventListener('change', () => {
    simState.draft.sideMode = els.draftSideMode.value;
  });

  els.btnStart9?.addEventListener('click', startNineBattles);

  els.btnPauseResume?.addEventListener('click', () => {
    simState.paused = !simState.paused;
    if (els.btnPauseResume) els.btnPauseResume.textContent = simState.paused ? 'Resume' : 'Pause';
  });

  document.querySelectorAll('.speed-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      simState.speed = Number(btn.getAttribute('data-speed')) || 1;
      document.querySelectorAll('.speed-btn').forEach((b) => {
        b.className = 'speed-btn px-2 py-1 rounded-md font-bold text-slate-400 hover:text-slate-200';
      });
      btn.className = 'speed-btn px-2 py-1 rounded-md font-bold bg-amber-500/20 text-amber-300';
    });
  });

  els.filterBattle?.addEventListener('change', rebuildUnifiedLogDom);
  els.filterCategory?.addEventListener('change', rebuildUnifiedLogDom);

  els.btnCopyLogs?.addEventListener('click', () => {
    const text = simState.unifiedLogs.map((e) => e.line).join('\n');
    navigator.clipboard?.writeText(text).catch(() => {});
  });

  els.btnClearLogs?.addEventListener('click', () => {
    simState.unifiedLogs = [];
    rebuildUnifiedLogDom();
  });

  els.btnOpenResults?.addEventListener('click', () => openResultScreen('ALL'));
  els.btnCloseResults?.addEventListener('click', () => els.resultModal?.classList.add('hidden'));
  els.resultBattleSelect?.addEventListener('change', renderResultScreenContent);

  els.btnDownloadResultLog?.addEventListener('click', () => {
    const content = els.resultLogPre?.textContent || '';
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aetherion-9battle-logs-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  });

  let lastTs = performance.now();
  let uiAccum = 0;

  function tick(now) {
    const rawDt = Math.min(0.1, Math.max(0, (now - lastTs) / 1000));
    lastTs = now;

    if (!simState.paused) {
      const effectiveDt = rawDt * simState.speed;
      for (const b of simState.battles) {
        stepBattle(b, effectiveDt);
      }
    }

    uiAccum += rawDt;
    if (uiAccum >= 0.12) {
      uiAccum = 0;
      renderBattleGrid();
    }

    requestAnimationFrame(tick);
  }

  renderDraftGrid();
  startNineBattles();
  requestAnimationFrame(tick);
})();
