let activeTab = 'global';
let activeWinnerTab = 'global';
let activeSeason = '2';
let playersList = [];
let currentUser = null;
let matchesList = [];
let allMatchesList = [];
let latestCrowns = [];
let currentLeaderboardStats = [];

const SEASON_META = {
  '1': { label: 'Season 1', rangeLabel: 'Beginning – Nov 22, 2026' },
  '2': { label: 'Season 2', rangeLabel: 'Nov 23, 2026 – Present' },
  all: { label: 'All-Time', rangeLabel: 'All Matches' }
};
let sortState = {
  column: null,
  direction: 'none'
};

// Axial coordinates list for standard spiral hex board layout
const hexCoords = [
  { q: 0, r: 0 }, // Center
  // Ring 1 (6 hexes)
  { q: 1, r: -1 }, { q: 1, r: 0 }, { q: 0, r: 1 },
  { q: -1, r: 1 }, { q: -1, r: 0 }, { q: 0, r: -1 },
  // Ring 2 (12 hexes)
  { q: 2, r: -2 }, { q: 2, r: -1 }, { q: 2, r: 0 }, { q: 1, r: 1 },
  { q: 0, r: 2 }, { q: -1, r: 2 }, { q: -2, r: 2 }, { q: -2, r: 1 },
  { q: -2, r: 0 }, { q: -1, r: -1 }, { q: 0, r: -2 }, { q: 1, r: -2 },
  // Ring 3 (18 hexes)
  { q: 3, r: -3 }, { q: 3, r: -2 }, { q: 3, r: -1 }, { q: 3, r: 0 },
  { q: 2, r: 1 }, { q: 1, r: 2 }, { q: 0, r: 3 }, { q: -1, r: 3 },
  { q: -2, r: 3 }, { q: -3, r: 3 }, { q: -3, r: 2 }, { q: -3, r: 1 },
  { q: -3, r: 0 }, { q: -2, r: -1 }, { q: -1, r: -2 }, { q: 0, r: -3 },
  { q: 1, r: -3 }, { q: 2, r: -3 }
];

document.addEventListener('DOMContentLoaded', async () => {
  await initAuth();
  await fetchPlayers();
  setupDivisionSelect();
  setupLeaderboardSortListeners();
  await updateDashboard();
  renderLineage('4'); // Initialize with 4-player division

  // Default date to today
  const dateInput = document.getElementById('matchDate');
  dateInput.value = new Date().toISOString().split('T')[0];

  // Event Listeners
  document.getElementById('divisionSelect').addEventListener('change', setupDivisionSelect);
  document.getElementById('modeDetailed').addEventListener('change', setupDivisionSelect);
  document.getElementById('modeSimple').addEventListener('change', setupDivisionSelect);

  const interimCheckbox = document.getElementById('isInterimMatch');
  const vacantCheckbox = document.getElementById('isVacantMatch');
  if (interimCheckbox && vacantCheckbox) {
    interimCheckbox.addEventListener('change', () => {
      if (interimCheckbox.checked) vacantCheckbox.checked = false;
    });
    vacantCheckbox.addEventListener('change', () => {
      if (vacantCheckbox.checked) interimCheckbox.checked = false;
    });
  }

  const playerForm = document.getElementById('playerForm');
  if (playerForm) {
    playerForm.addEventListener('submit', handlePlayerSubmit);
  }
  document.getElementById('matchForm').addEventListener('submit', handleMatchSubmit);

  const adminDivSelect = document.getElementById('adminDivSelect');
  if (adminDivSelect) {
    adminDivSelect.addEventListener('change', populateAdminGallerySelect);
  }
  const adminPhotoSelect = document.getElementById('adminPhotoSelect');
  if (adminPhotoSelect) {
    adminPhotoSelect.addEventListener('change', updateAdminPhotoPreview);
  }
  const adminPhotoForm = document.getElementById('adminChampionPhotoForm');
  if (adminPhotoForm) {
    adminPhotoForm.addEventListener('submit', handleAdminChampionPhotoSubmit);
  }

  const adminPhotoHeader = document.getElementById('adminChampionPhotoHeader');
  if (adminPhotoHeader) {
    adminPhotoHeader.addEventListener('click', () => {
      const form = document.getElementById('adminChampionPhotoForm');
      const icon = adminPhotoHeader.querySelector('.toggle-icon');
      if (form) {
        const isHidden = form.style.display === 'none' || !form.style.display;
        form.style.display = isHidden ? 'block' : 'none';
        if (icon) {
          icon.textContent = isHidden ? '▼' : '►';
        }
      }
    });
  }

  // Leaderboard Tab buttons
  document.querySelectorAll('.stats-box .tab-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      document.querySelectorAll('.stats-box .tab-btn').forEach(b => b.classList.remove('active'));
      e.target.classList.add('active');
      activeTab = e.target.getAttribute('data-div');
      renderLeaderboard();
    });
  });

  // Winner Tab buttons
  document.querySelectorAll('.winner-tab-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      document.querySelectorAll('.winner-tab-btn').forEach(b => b.classList.remove('active'));
      e.target.classList.add('active');
      activeWinnerTab = e.target.getAttribute('data-winner-div');
      renderWinnerStats();
    });
  });

  // Init Gallery
  initSeasonToggle();
  initGallery();
  initEditMatchModal();
  initDeleteMatchModal();
  initPlayerPhotoModal();

  // Page-level tab navigation
  document.querySelectorAll('.page-tab-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const targetPage = e.target.getAttribute('data-page');

      // Toggle active button
      document.querySelectorAll('.page-tab-btn').forEach(b => b.classList.remove('active'));
      e.target.classList.add('active');

      // Toggle active page content
      document.querySelectorAll('.page-content').forEach(page => page.classList.remove('active'));
      const targetEl = document.getElementById('page-' + targetPage);
      if (targetEl) targetEl.classList.add('active');
    });
  });
});

async function fetchPlayers() {
  try {
    const res = await fetch('/api/players');
    playersList = await res.json();
  } catch (err) {
    console.error('Error fetching players:', err);
  }
}

function setupDivisionSelect() {
  const div = parseInt(document.getElementById('divisionSelect').value, 10);
  const container = document.getElementById('placementInputsContainer');
  const isSimpleMode = document.getElementById('modeSimple').checked;
  container.innerHTML = '';

  const header = document.createElement('div');
  header.className = 'placement-header';

  if (isSimpleMode) {
    header.innerHTML = `
      <span>Role</span>
      <span>Player</span>
    `;
    header.style.gridTemplateColumns = "1fr 2fr";
  } else {
    header.innerHTML = `
      <span>Player</span>
      <span title="Victory Points">VP</span>
      <span title="Settlements">Settlements</span>
      <span title="Cities">Cities</span>
      <span title="Metropolis">Metro</span>
      <span title="Longest Road">Road</span>
    `;
    header.style.gridTemplateColumns = "";
  }
  container.appendChild(header);

  for (let i = 1; i <= div; i++) {
    const row = document.createElement('div');
    row.className = 'placement-row';

    if (isSimpleMode) {
      row.style.gridTemplateColumns = "1fr 2fr";
      const roleLabel = document.createElement('div');
      roleLabel.className = 'rank-label';
      roleLabel.innerText = i === 1 ? 'Winner' : 'Participant';
      row.appendChild(roleLabel);
    } else {
      row.style.gridTemplateColumns = "";
    }

    const playerSelect = document.createElement('select');
    playerSelect.className = 'player-select';
    playerSelect.required = true;
    playerSelect.innerHTML = `<option value="">-- Player --</option>` +
      playersList.map(p => `<option value="${p.id}">${p.name}</option>`).join('');
    row.appendChild(playerSelect);

    if (!isSimpleMode) {
      const vpInput = document.createElement('input');
      vpInput.type = 'number';
      vpInput.placeholder = 'VP';
      vpInput.required = true;
      vpInput.min = '0';
      vpInput.max = '15';
      vpInput.className = 'vp-input';

      const settlementsInput = document.createElement('input');
      settlementsInput.type = 'number';
      settlementsInput.placeholder = 'Set';
      settlementsInput.min = '0';
      settlementsInput.max = '5';
      settlementsInput.className = 'settlements-input';

      const citiesInput = document.createElement('input');
      citiesInput.type = 'number';
      citiesInput.placeholder = 'City';
      citiesInput.min = '0';
      citiesInput.max = '4';
      citiesInput.className = 'cities-input';

      const metropolisInput = document.createElement('input');
      metropolisInput.type = 'number';
      metropolisInput.placeholder = 'Metro';
      metropolisInput.min = '0';
      metropolisInput.max = '3';
      metropolisInput.className = 'metropolis-input';

      const longestRoadCheckbox = document.createElement('input');
      longestRoadCheckbox.type = 'checkbox';
      longestRoadCheckbox.className = 'longest-road-checkbox';

      row.appendChild(vpInput);
      row.appendChild(settlementsInput);
      row.appendChild(citiesInput);
      row.appendChild(metropolisInput);
      row.appendChild(longestRoadCheckbox);
    }

    container.appendChild(row);
  }
}

function getOrdinal(n) {
  if (n === 1) return 'st';
  if (n === 2) return 'nd';
  if (n === 3) return 'rd';
  return 'th';
}

async function updateDashboard() {
  await fetchPlayers();
  setupDivisionSelect();
  await renderLeaderboard();
  await renderMatchHistory();
  await renderCrownsAndLineage();
  const activeLineageTab = document.querySelector('#lineageTabs .tab-btn.active');
  if (activeLineageTab) {
    await renderLineage(activeLineageTab.dataset.div);
  }
  renderHexBoard(playersList);
}

function initSeasonToggle() {
  const buttons = document.querySelectorAll('#seasonToggleGroup .season-btn');
  const rangeEl = document.getElementById('activeSeasonRange');
  if (!buttons || buttons.length === 0) return;

  const updateActiveUi = () => {
    buttons.forEach(btn => {
      btn.classList.toggle('active', btn.dataset.season === activeSeason);
    });
    if (rangeEl && SEASON_META[activeSeason]) {
      rangeEl.textContent = SEASON_META[activeSeason].rangeLabel;
    }
  };

  updateActiveUi();

  buttons.forEach(btn => {
    btn.addEventListener('click', async () => {
      const nextSeason = btn.dataset.season;
      if (!nextSeason || nextSeason === activeSeason) return;
      activeSeason = nextSeason;
      updateActiveUi();
      await updateDashboard();
    });
  });
}

function formatNamesList(names) {
  if (!names || names.length === 0) return '-';
  return names.join(', ');
}

function renderSeasonSummary(summary, seasonMeta) {
  const meta = seasonMeta || SEASON_META[activeSeason] || SEASON_META['2'];
  const titleText = `${meta.label} Stats`;

  const targets = [
    { titleId: 'homeSeasonSummaryTitle', gridId: 'homeSeasonSummaryGrid' },
    { titleId: 'mcSeasonSummaryTitle', gridId: 'mcSeasonSummaryGrid' }
  ];

  const safeSummary = summary || {
    gamesPlayed: 0,
    divisionCounts: { 4: 0, 5: 0, 6: 0 },
    mostWinningPlayer: null,
    highestWinRate: null,
    longestWinStreak: null,
    highestAvgVps: null,
    mostActivePlayer: null
  };

  const divs = safeSummary.divisionCounts || { 4: 0, 5: 0, 6: 0 };
  const topWin = safeSummary.mostWinningPlayer;
  const bestWr = safeSummary.highestWinRate;
  const bestStreak = safeSummary.longestWinStreak;
  const bestVp = safeSummary.highestAvgVps;
  const mostActive = safeSummary.mostActivePlayer;

  const cardsHtml = `
    <div class="season-stat-card">
      <div class="season-stat-label">Games Played</div>
      <div class="season-stat-value">${safeSummary.gamesPlayed}</div>
      <div class="season-stat-sub">4P: ${divs[4] || 0} &bull; 5P: ${divs[5] || 0} &bull; 6P: ${divs[6] || 0}</div>
    </div>
    <div class="season-stat-card">
      <div class="season-stat-label">Most Winning Player</div>
      <div class="season-stat-value">${topWin ? escapeHtml(formatNamesList(topWin.names)) : '-'}</div>
      <div class="season-stat-sub">${topWin ? `${topWin.wins} win${topWin.wins === 1 ? '' : 's'}` : 'No wins recorded'}</div>
    </div>
    <div class="season-stat-card">
      <div class="season-stat-label">Highest Win Rate (&gt;3 Games)</div>
      <div class="season-stat-value">${bestWr ? `${(bestWr.winRate * 100).toFixed(1)}%` : '-'}</div>
      <div class="season-stat-sub">${bestWr ? `${escapeHtml(formatNamesList(bestWr.names))} (${bestWr.wins}/${bestWr.games})` : 'Requires 4+ games'}</div>
    </div>
    <div class="season-stat-card">
      <div class="season-stat-label">Longest Win Streak</div>
      <div class="season-stat-value">${bestStreak ? `${bestStreak.maxStreak}` : '-'}</div>
      <div class="season-stat-sub">${bestStreak ? escapeHtml(formatNamesList(bestStreak.names)) : 'No streaks yet'}</div>
    </div>
    <div class="season-stat-card">
      <div class="season-stat-label">Highest Avg VPs</div>
      <div class="season-stat-value">${bestVp ? escapeHtml(String(bestVp.avgVps)) : '-'}</div>
      <div class="season-stat-sub">${bestVp ? escapeHtml(formatNamesList(bestVp.names)) : 'No detailed VPs'}</div>
    </div>
    <div class="season-stat-card">
      <div class="season-stat-label">Most Games Played</div>
      <div class="season-stat-value">${mostActive ? escapeHtml(formatNamesList(mostActive.names)) : '-'}</div>
      <div class="season-stat-sub">${mostActive ? `${mostActive.games} game${mostActive.games === 1 ? '' : 's'}` : 'No games yet'}</div>
    </div>
  `;

  targets.forEach(({ titleId, gridId }) => {
    const titleEl = document.getElementById(titleId);
    const gridEl = document.getElementById(gridId);
    if (titleEl) titleEl.textContent = titleText;
    if (gridEl) gridEl.innerHTML = cardsHtml;
  });
}

function getStatNumericValue(val) {
  if (val === null || val === undefined || val === '-') return null;
  if (typeof val === 'string') {
    val = val.replace('%', '');
  }
  const num = parseFloat(val);
  return isNaN(num) ? null : num;
}

function compareStatValues(valA, valB, dir) {
  const numA = getStatNumericValue(valA);
  const numB = getStatNumericValue(valB);

  if (numA === null && numB === null) return 0;
  if (numA === null) return 1;
  if (numB === null) return -1;

  const diff = numA - numB;
  return dir === 'desc' ? -diff : diff;
}

function sortLeaderboardData(stats, col, dir) {
  if (!col || dir === 'none' || !stats || stats.length === 0) {
    return [...stats];
  }

  return [...stats].sort((a, b) => {
    let result = 0;
    switch (col) {
      case 'name': {
        const nameA = a.name || '';
        const nameB = b.name || '';
        result = nameA.localeCompare(nameB, undefined, { sensitivity: 'base' });
        if (dir === 'desc') result = -result;
        break;
      }
      case 'wins':
        result = compareStatValues(a.totalWins, b.totalWins, dir);
        break;
      case 'losses':
        result = compareStatValues(a.totalLosses, b.totalLosses, dir);
        break;
      case 'winRate':
        result = compareStatValues(a.winRate, b.winRate, dir);
        break;
      case 'powerScore':
        result = compareStatValues(a.powerScore, b.powerScore, dir);
        break;
      case 'avgOpponentStrength':
        result = compareStatValues(a.avgOpponentStrength, b.avgOpponentStrength, dir);
        break;
      case 'avgWinOpponentStrength':
        result = compareStatValues(a.avgWinOpponentStrength, b.avgWinOpponentStrength, dir);
        break;
      case 'streak': {
        const curA = a.currentStreak || 0;
        const curB = b.currentStreak || 0;
        if (curA !== curB) {
          result = compareStatValues(curA, curB, dir);
        } else {
          result = compareStatValues(a.maxStreak || 0, b.maxStreak || 0, dir);
        }
        break;
      }
      case 'avgVps':
        result = compareStatValues(a.avgVps, b.avgVps, dir);
        break;
      case 'avgWinPointDiff':
        result = compareStatValues(a.avgWinPointDiff, b.avgWinPointDiff, dir);
        break;
      case 'avgMiscPoints':
        result = compareStatValues(a.avgMiscPoints, b.avgMiscPoints, dir);
        break;
      case 'avgSettlements':
        result = compareStatValues(a.avgSettlements, b.avgSettlements, dir);
        break;
      case 'avgCities':
        result = compareStatValues(a.avgCities, b.avgCities, dir);
        break;
      case 'avgMetropolises':
        result = compareStatValues(a.avgMetropolises, b.avgMetropolises, dir);
        break;
      case 'longestRoadRate':
        result = compareStatValues(a.longestRoadRate, b.longestRoadRate, dir);
        break;
      case 'placements': {
        for (let p = 1; p <= 6; p++) {
          const countA = (a.placements && a.placements[p]) || 0;
          const countB = (b.placements && b.placements[p]) || 0;
          if (countA !== countB) {
            result = compareStatValues(countA, countB, dir);
            break;
          }
        }
        break;
      }
      default:
        result = 0;
    }
    return result;
  });
}

function handleSortClick(colKey) {
  const isAscFirst = colKey === 'name';

  if (sortState.column !== colKey) {
    sortState.column = colKey;
    sortState.direction = isAscFirst ? 'asc' : 'desc';
  } else {
    if (isAscFirst) {
      if (sortState.direction === 'asc') {
        sortState.direction = 'desc';
      } else if (sortState.direction === 'desc') {
        sortState.direction = 'none';
        sortState.column = null;
      } else {
        sortState.direction = 'asc';
      }
    } else {
      if (sortState.direction === 'desc') {
        sortState.direction = 'asc';
      } else if (sortState.direction === 'asc') {
        sortState.direction = 'none';
        sortState.column = null;
      } else {
        sortState.direction = 'desc';
      }
    }
  }
  updateSortHeadersUI();
  displayLeaderboardRows();
}

function updateSortHeadersUI() {
  const headers = document.querySelectorAll('#leaderboardTable th.sortable');
  headers.forEach(th => {
    const colKey = th.getAttribute('data-sort-col');
    const icon = th.querySelector('.sort-icon');

    if (colKey === sortState.column && sortState.direction !== 'none') {
      if (sortState.direction === 'asc') {
        th.classList.add('sorted-asc');
        th.classList.remove('sorted-desc');
        if (icon) icon.textContent = '▲';
        th.setAttribute('aria-sort', 'ascending');
      } else {
        th.classList.add('sorted-desc');
        th.classList.remove('sorted-asc');
        if (icon) icon.textContent = '▼';
        th.setAttribute('aria-sort', 'descending');
      }
    } else {
      th.classList.remove('sorted-asc', 'sorted-desc');
      if (icon) icon.textContent = '↕';
      th.setAttribute('aria-sort', 'none');
    }
  });
}

function displayLeaderboardRows() {
  const tbody = document.getElementById('leaderboardBody');
  if (!tbody) return;

  if (!currentLeaderboardStats || currentLeaderboardStats.length === 0) {
    tbody.innerHTML = '<tr><td colspan="16">No matches recorded yet.</td></tr>';
    return;
  }

  const sortedData = sortLeaderboardData(currentLeaderboardStats, sortState.column, sortState.direction);
  const oppScores = currentLeaderboardStats
    .map(p => (p.avgOpponentStrength && p.avgOpponentStrength !== '-' ? parseFloat(p.avgOpponentStrength) : null))
    .filter(v => v !== null && !isNaN(v));
  const leagueAvgOppScore = oppScores.length > 0
    ? oppScores.reduce((sum, v) => sum + v, 0) / oppScores.length
    : null;
  const oppSpread = 2.5;

  tbody.innerHTML = '';
  sortedData.forEach(player => {
    const tr = document.createElement('tr');
    const winRatePct = (player.winRate * 100).toFixed(1) + '%';
    const powerDisplay = (player.powerRank && player.powerScore && player.powerScore !== '-')
      ? `#${player.powerRank} (${player.powerScore})`
      : '-';

    let scheduleLabel = '';
    if (player.avgOpponentStrength && player.avgOpponentStrength !== '-' && leagueAvgOppScore !== null) {
      const s = parseFloat(player.avgOpponentStrength);
      if (s >= leagueAvgOppScore + oppSpread) scheduleLabel = 'Tough';
      else if (s <= leagueAvgOppScore - oppSpread) scheduleLabel = 'Easy';
      else scheduleLabel = 'Avg';
    }

    let winScheduleLabel = '';
    if (player.avgWinOpponentStrength && player.avgWinOpponentStrength !== '-' && player.avgOpponentStrength && player.avgOpponentStrength !== '-') {
      const diff = parseFloat(player.avgWinOpponentStrength) - parseFloat(player.avgOpponentStrength);
      if (diff >= 1.5) winScheduleLabel = 'Harder';
      else if (diff <= -1.5) winScheduleLabel = 'Easier';
      else winScheduleLabel = 'Same';
    }

    const avgOppDisplay = (player.avgOpponentStrength && player.avgOpponentStrength !== '-')
      ? `${player.avgOpponentStrength}${scheduleLabel ? ` <span class="opp-tag opp-tag-${scheduleLabel.toLowerCase()}">${scheduleLabel}</span>` : ''}`
      : '-';
    const winOppDisplay = (player.avgWinOpponentStrength && player.avgWinOpponentStrength !== '-')
      ? `${player.avgWinOpponentStrength}${winScheduleLabel ? ` <span class="opp-tag opp-tag-${winScheduleLabel.toLowerCase()}">${winScheduleLabel}</span>` : ''}`
      : '-';
    const placementStr = Object.entries(player.placements || {})
      .filter(([place, count]) => count > 0)
      .map(([place, count]) => `${place}${getOrdinal(parseInt(place))}: ${count}`)
      .join(', ');
    const avgWinPointDiffDisplay = (player.avgWinPointDiff && player.avgWinPointDiff !== '-')
      ? `<span class="player-hover-target point-diff-value">${player.avgWinPointDiff}</span>`
      : '-';

    tr.innerHTML = `
        <td class="leaderboard-player-cell"><strong class="player-hover-target">${escapeHtml(player.name)}</strong></td>
        <td>${player.totalWins}</td>
        <td>${player.totalLosses}</td>
        <td>${winRatePct}</td>
        <td class="leaderboard-power-cell"><strong class="player-hover-target">${powerDisplay}</strong></td>
        <td class="leaderboard-opp-cell"><span class="player-hover-target">${avgOppDisplay}</span></td>
        <td class="leaderboard-win-opp-cell"><span class="player-hover-target">${winOppDisplay}</span></td>
        <td>${player.currentStreak} (${player.maxStreak})</td>
        <td>${player.avgVps}</td>
        <td class="leaderboard-win-diff-cell">${avgWinPointDiffDisplay}</td>
        <td>${player.avgMiscPoints}</td>
        <td>${player.avgSettlements}</td>
        <td>${player.avgCities}</td>
        <td>${player.avgMetropolises}</td>
        <td>${player.longestRoadRate}</td>
        <td><small>${placementStr || 'None'}</small></td>
      `;

    const nameCell = tr.querySelector('.leaderboard-player-cell');
    if (nameCell) {
      nameCell.addEventListener('mouseenter', (e) => showPlayerOppTooltip(player, e));
      nameCell.addEventListener('mousemove', (e) => positionPlayerOppTooltip(e));
      nameCell.addEventListener('mouseleave', hidePlayerOppTooltip);
    }

    const powerCell = tr.querySelector('.leaderboard-power-cell');
    if (powerCell) {
      powerCell.addEventListener('mouseenter', (e) => showPowerScoreTooltip(player, e));
      powerCell.addEventListener('mousemove', (e) => positionPlayerOppTooltip(e));
      powerCell.addEventListener('mouseleave', hidePlayerOppTooltip);
    }

    const oppCell = tr.querySelector('.leaderboard-opp-cell');
    if (oppCell) {
      oppCell.addEventListener('mouseenter', (e) => showOppScoreTooltip(player, scheduleLabel, leagueAvgOppScore, false, e));
      oppCell.addEventListener('mousemove', (e) => positionPlayerOppTooltip(e));
      oppCell.addEventListener('mouseleave', hidePlayerOppTooltip);
    }

    const winOppCell = tr.querySelector('.leaderboard-win-opp-cell');
    if (winOppCell) {
      winOppCell.addEventListener('mouseenter', (e) => showOppScoreTooltip(player, winScheduleLabel, leagueAvgOppScore, true, e));
      winOppCell.addEventListener('mousemove', (e) => positionPlayerOppTooltip(e));
      winOppCell.addEventListener('mouseleave', hidePlayerOppTooltip);
    }

    const winDiffCell = tr.querySelector('.leaderboard-win-diff-cell');
    if (winDiffCell) {
      winDiffCell.addEventListener('mouseenter', (e) => showWinPointDiffTooltip(player, e));
      winDiffCell.addEventListener('mousemove', (e) => positionPlayerOppTooltip(e));
      winDiffCell.addEventListener('mouseleave', hidePlayerOppTooltip);
    }

    tbody.appendChild(tr);
  });
}

function positionPlayerOppTooltip(e) {
  const tooltip = document.getElementById('playerOppTooltip');
  if (!tooltip || tooltip.style.display === 'none') return;

  const offset = 14;
  const rect = tooltip.getBoundingClientRect();
  let left = e.clientX + offset;
  let top = e.clientY + offset;

  if (left + rect.width > window.innerWidth - 12) {
    left = Math.max(12, e.clientX - rect.width - offset);
  }
  if (top + rect.height > window.innerHeight - 12) {
    top = Math.max(12, e.clientY - rect.height - offset);
  }

  tooltip.style.left = `${left}px`;
  tooltip.style.top = `${top}px`;
}

function showPlayerOppTooltip(player, e) {
  const tooltip = document.getElementById('playerOppTooltip');
  if (!tooltip) return;

  const powerText = (player.powerRank && player.powerScore !== '-')
    ? `#${player.powerRank} (${player.powerScore})`
    : 'Unranked (<4 games)';
  const avgOppText = (player.avgOpponentStrength && player.avgOpponentStrength !== '-')
    ? `${player.avgOpponentStrength}`
    : '-';
  const winOppText = (player.avgWinOpponentStrength && player.avgWinOpponentStrength !== '-')
    ? `${player.avgWinOpponentStrength}`
    : '-';

  const opps = Array.isArray(player.opponentBreakdown) ? player.opponentBreakdown : [];
  const maxShown = 10;
  const shown = opps.slice(0, maxShown);
  const extraCount = opps.length - shown.length;

  const oppRowsHtml = shown.length > 0
    ? shown.map(o => {
      const oppRankStr = o.powerRank ? `#${o.powerRank} (${o.powerScore})` : `Unranked (#${o.globalRank})`;
      const oppWins = o.opponentWinsAgainst || 0;
      return `<div class="opp-tooltip-row">
          <span class="opp-name">${escapeHtml(o.name)}</span>
          <span class="opp-meta">${oppRankStr} &bull; ${o.winsAgainst}-${oppWins} (${o.gamesFaced}g)</span>
        </div>`;
    }).join('') + (extraCount > 0 ? `<div class="opp-tooltip-more">+${extraCount} more opponent${extraCount === 1 ? '' : 's'}</div>` : '')
    : '<div class="opp-tooltip-empty">No opponents faced in this view.</div>';

  tooltip.innerHTML = `
    <div class="opp-tooltip-header">
      <strong>${escapeHtml(player.name)}</strong>
      <span>${powerText}</span>
    </div>
    <div class="opp-tooltip-sub">
      Avg Opp Score: <strong>${avgOppText}</strong> &nbsp;|&nbsp; Win Opp Score: <strong>${winOppText}</strong>
    </div>
    <div class="opp-tooltip-list-title">Head-to-Head vs Opponents (You-Opp):</div>
    <div class="opp-tooltip-list">${oppRowsHtml}</div>
  `;

  tooltip.style.display = 'block';
  positionPlayerOppTooltip(e);
}

function showOppScoreTooltip(player, label, leagueAvgOppScore, isWinOnly, e) {
  const tooltip = document.getElementById('playerOppTooltip');
  if (!tooltip) return;

  const scoreVal = isWinOnly ? player.avgWinOpponentStrength : player.avgOpponentStrength;

  if (!scoreVal || scoreVal === '-') {
    tooltip.innerHTML = `
      <div class="opp-tooltip-header">
        <strong>${escapeHtml(player.name)}</strong>
        <span>${isWinOnly ? 'Win Opp Score' : 'Avg Opp Score'}</span>
      </div>
      <div class="opp-tooltip-empty">${isWinOnly ? 'No wins recorded in this view.' : 'No games recorded in this view.'}</div>
    `;
    tooltip.style.display = 'block';
    positionPlayerOppTooltip(e);
    return;
  }

  let contextLine = '';
  if (isWinOnly) {
    const overall = parseFloat(player.avgOpponentStrength);
    const winScore = parseFloat(scoreVal);
    const delta = winScore - overall;
    if (Math.abs(delta) < 0.2) {
      contextLine = `Same difficulty as your overall schedule (${player.avgOpponentStrength}).`;
    } else if (delta > 0) {
      contextLine = `<strong>+${delta.toFixed(1)} pts harder</strong> than your overall schedule (${player.avgOpponentStrength}).`;
    } else {
      contextLine = `<strong>${Math.abs(delta).toFixed(1)} pts easier</strong> than your overall schedule (${player.avgOpponentStrength}).`;
    }
  } else {
    const leagueAvgStr = leagueAvgOppScore !== null ? leagueAvgOppScore.toFixed(1) : '-';
    contextLine = `League average opponent score: <strong>${leagueAvgStr}</strong>.`;
  }

  tooltip.innerHTML = `
    <div class="opp-tooltip-header">
      <strong>${escapeHtml(player.name)} — ${isWinOnly ? 'Win Opp Score' : 'Avg Opp Score'}</strong>
      <span>${scoreVal}${label ? ` (${label})` : ''}</span>
    </div>
    <div class="opp-tooltip-list">
      <div class="opp-tooltip-row">
        <span class="opp-name">${isWinOnly ? 'Avg Opponent Score in Wins' : 'Avg Opponent Power Score'}</span>
        <span class="opp-meta"><strong>${scoreVal} / 100</strong></span>
      </div>
    </div>
    <div class="opp-tooltip-more" style="margin-top: 6px; font-style: normal; color: #2B2620;">${contextLine}</div>
    <div class="opp-tooltip-more">Higher score = stronger opponents at your table.</div>
  `;

  tooltip.style.display = 'block';
  positionPlayerOppTooltip(e);
}

function hidePlayerOppTooltip() {
  const tooltip = document.getElementById('playerOppTooltip');
  if (tooltip) tooltip.style.display = 'none';
}

function showPowerScoreTooltip(player, e) {
  const tooltip = document.getElementById('playerOppTooltip');
  if (!tooltip) return;

  const pb = player.powerBreakdown;
  if (!pb) {
    tooltip.innerHTML = `
      <div class="opp-tooltip-header">
        <strong>${escapeHtml(player.name)}</strong>
        <span>No Games</span>
      </div>
      <div class="opp-tooltip-empty">Play at least 4 games to qualify for a Power Score.</div>
    `;
    tooltip.style.display = 'block';
    positionPlayerOppTooltip(e);
    return;
  }

  const smoothedPct = (pb.smoothedWinRate * 100).toFixed(1);
  const topSmoothedPct = (pb.topSmoothedWinRate * 100).toFixed(1);
  const avgVpSub = (pb.avgVps !== null && pb.avgVps !== undefined && pb.topAvgVps > 0)
    ? `${pb.avgVps.toFixed(1)} avg vs ${pb.topAvgVps.toFixed(1)}`
    : 'No detailed VP games';
  const headerRight = pb.qualified && player.powerRank
    ? `#${player.powerRank} (${player.powerScore})`
    : `Unranked (${pb.totalScore.toFixed(1)})`;

  tooltip.innerHTML = `
    <div class="opp-tooltip-header">
      <strong>${escapeHtml(player.name)} Power Score</strong>
      <span>${headerRight}</span>
    </div>
    <div class="opp-tooltip-list">
      <div class="opp-tooltip-row">
        <span class="opp-name">Win Rate (${smoothedPct}% vs ${topSmoothedPct}%)</span>
        <span class="opp-meta"><strong>${pb.winRatePts.toFixed(1)} / 60 pts</strong></span>
      </div>
      <div class="opp-tooltip-row">
        <span class="opp-name">Avg VPs (${avgVpSub})</span>
        <span class="opp-meta"><strong>${pb.avgVpsPts.toFixed(1)} / 40 pts</strong></span>
      </div>
      <div class="opp-tooltip-row opp-tooltip-total">
        <span class="opp-name">Total Power Score</span>
        <span class="opp-meta"><strong>${pb.totalScore.toFixed(1)} / 100</strong></span>
      </div>
    </div>
    ${pb.qualified ? '' : '<div class="opp-tooltip-more">Requires 4+ games to appear on the Power Ranking.</div>'}
  `;

  tooltip.style.display = 'block';
  positionPlayerOppTooltip(e);
}

function showOppScoreTooltip(player, label, leagueAvgOppScore, isWinOnly, e) {
  const tooltip = document.getElementById('playerOppTooltip');
  if (!tooltip) return;

  const scoreVal = isWinOnly ? player.avgWinOpponentStrength : player.avgOpponentStrength;

  if (!scoreVal || scoreVal === '-') {
    tooltip.innerHTML = `
      <div class="opp-tooltip-header">
        <strong>${escapeHtml(player.name)}</strong>
        <span>${isWinOnly ? 'Win Opp Score' : 'Avg Opp Score'}</span>
      </div>
      <div class="opp-tooltip-empty">${isWinOnly ? 'No wins recorded in this view.' : 'No games recorded in this view.'}</div>
    `;
    tooltip.style.display = 'block';
    positionPlayerOppTooltip(e);
    return;
  }

  let contextLine = '';
  if (isWinOnly) {
    const overall = parseFloat(player.avgOpponentStrength);
    const winScore = parseFloat(scoreVal);
    const delta = winScore - overall;
    if (Math.abs(delta) < 0.2) {
      contextLine = `Same difficulty as your overall schedule (${player.avgOpponentStrength}).`;
    } else if (delta > 0) {
      contextLine = `<strong>+${delta.toFixed(1)} pts harder</strong> than your overall schedule (${player.avgOpponentStrength}).`;
    } else {
      contextLine = `<strong>${Math.abs(delta).toFixed(1)} pts easier</strong> than your overall schedule (${player.avgOpponentStrength}).`;
    }
  } else {
    const leagueAvgStr = leagueAvgOppScore !== null ? leagueAvgOppScore.toFixed(1) : '-';
    contextLine = `League average opponent score: <strong>${leagueAvgStr}</strong>.`;
  }

  tooltip.innerHTML = `
    <div class="opp-tooltip-header">
      <strong>${escapeHtml(player.name)} — ${isWinOnly ? 'Win Opp Score' : 'Avg Opp Score'}</strong>
      <span>${scoreVal}${label ? ` (${label})` : ''}</span>
    </div>
    <div class="opp-tooltip-list">
      <div class="opp-tooltip-row">
        <span class="opp-name">${isWinOnly ? 'Avg Opponent Score in Wins' : 'Avg Opponent Power Score'}</span>
        <span class="opp-meta"><strong>${scoreVal} / 100</strong></span>
      </div>
    </div>
    <div class="opp-tooltip-more" style="margin-top: 6px; font-style: normal; color: #2B2620;">${contextLine}</div>
    <div class="opp-tooltip-more">Higher score = stronger opponents at your table.</div>
  `;

  tooltip.style.display = 'block';
  positionPlayerOppTooltip(e);
}

function setupLeaderboardSortListeners() {
  const leaderboardTable = document.getElementById('leaderboardTable');
  if (!leaderboardTable) return;
  const headers = leaderboardTable.querySelectorAll('th.sortable');
  headers.forEach(th => {
    th.addEventListener('click', () => {
      const colKey = th.getAttribute('data-sort-col');
      if (colKey) {
        handleSortClick(colKey);
      }
    });
  });
}

function formatSignedPointDiff(val) {
  const num = Number(val);
  if (isNaN(num)) return '-';
  return num >= 0 ? `+${num.toFixed(1)}` : num.toFixed(1);
}

function computePlayerWinPointDiffStats(matches, divisionTab) {
  const targetDiv = divisionTab === 'global' ? null : parseInt(divisionTab, 10);
  const scopedMatches = Array.isArray(matches)
    ? (targetDiv ? matches.filter(m => m.division === targetDiv) : matches)
    : [];

  const winsByPlayer = {};
  scopedMatches.forEach(match => {
    if (!match || match.isSimpleMatch) return;
    const placements = Array.isArray(match.placements) ? match.placements : [];
    const winner = placements.find(p => p.place === 1);
    if (!winner || !winner.playerId) return;

    const rawWinnerVp = winner.victoryPoints;
    if (rawWinnerVp === null || rawWinnerVp === undefined || rawWinnerVp === '') return;
    const winnerVp = Number(rawWinnerVp);
    if (isNaN(winnerVp)) return;

    const others = placements.filter(p => p.playerId !== winner.playerId);
    if (others.length === 0) return;

    const allOthersValid = others.every(p =>
      p.victoryPoints !== null && p.victoryPoints !== undefined && p.victoryPoints !== '' && !isNaN(Number(p.victoryPoints))
    );
    if (!allOthersValid) return;

    const otherAvgVp = others.reduce((sum, p) => sum + Number(p.victoryPoints), 0) / others.length;
    const margin = winnerVp - otherAvgVp;

    if (!winsByPlayer[winner.playerId]) {
      winsByPlayer[winner.playerId] = [];
    }
    winsByPlayer[winner.playerId].push({
      matchId: match.id,
      playedAt: match.playedAt,
      division: match.division,
      winnerVp,
      otherAvgVp,
      margin
    });
  });

  return winsByPlayer;
}

function attachWinPointDiffStatsToLeaderboard(playerStats, matches, divisionTab) {
  const winsByPlayer = computePlayerWinPointDiffStats(matches, divisionTab);
  return (playerStats || []).map(player => {
    const winGames = winsByPlayer[player.id] || [];
    if (winGames.length === 0) {
      return {
        ...player,
        avgWinPointDiff: '-',
        maxWinPointDiff: '-',
        winPointDiffDetails: null
      };
    }

    const avgMargin = winGames.reduce((sum, g) => sum + g.margin, 0) / winGames.length;
    const maxGame = winGames.reduce((best, g) => (g.margin > best.margin ? g : best), winGames[0]);

    return {
      ...player,
      avgWinPointDiff: formatSignedPointDiff(avgMargin),
      maxWinPointDiff: formatSignedPointDiff(maxGame.margin),
      winPointDiffDetails: {
        count: winGames.length,
        avg: avgMargin,
        max: maxGame.margin,
        maxMatchId: maxGame.matchId,
        games: [...winGames].sort((a, b) => new Date(b.playedAt) - new Date(a.playedAt))
      }
    };
  });
}

function showWinPointDiffTooltip(player, e) {
  const tooltip = document.getElementById('playerOppTooltip');
  if (!tooltip) return;

  const details = player.winPointDiffDetails;
  if (!details || !details.games || details.games.length === 0) {
    tooltip.innerHTML = `
      <div class="opp-tooltip-header">
        <strong>${escapeHtml(player.name)}</strong>
        <span>Average Point Differential for a Win</span>
      </div>
      <div class="opp-tooltip-empty">No detailed wins with VP data in this view.</div>
    `;
    tooltip.style.display = 'block';
    positionPlayerOppTooltip(e);
    return;
  }

  const maxShown = 8;
  const shown = details.games.slice(0, maxShown);
  const extraCount = details.games.length - shown.length;

  const rowsHtml = shown.map(g => {
    const dateStr = g.playedAt
      ? new Date(g.playedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
      : 'Match';
    const isBest = g.matchId === details.maxMatchId;
    const bestBadge = isBest ? '<span class="point-diff-max-badge">Best</span>' : '';
    return `<div class="opp-tooltip-row">
      <span class="opp-name">${escapeHtml(dateStr)} &bull; ${g.division}P${bestBadge}</span>
      <span class="opp-meta">${g.winnerVp} vs ${g.otherAvgVp.toFixed(1)} avg (<strong>${formatSignedPointDiff(g.margin)}</strong>)</span>
    </div>`;
  }).join('') + (extraCount > 0 ? `<div class="opp-tooltip-more">+${extraCount} more detailed win${extraCount === 1 ? '' : 's'}</div>` : '');

  tooltip.innerHTML = `
    <div class="opp-tooltip-header">
      <strong>${escapeHtml(player.name)} — Avg Point Differential for a Win</strong>
      <span>${player.avgWinPointDiff} VP</span>
    </div>
    <div class="opp-tooltip-sub">
      Detailed Wins: <strong>${details.count}</strong> &nbsp;|&nbsp; Avg: <strong>${player.avgWinPointDiff}</strong> &nbsp;|&nbsp; Max: <strong>${player.maxWinPointDiff}</strong>
    </div>
    <div class="opp-tooltip-list-title">Recent Win Point Differentials:</div>
    <div class="opp-tooltip-list">${rowsHtml}</div>
    <div class="opp-tooltip-more">1st place VPs minus avg VPs of all other players.</div>
  `;

  tooltip.style.display = 'block';
  positionPlayerOppTooltip(e);
}

async function renderLeaderboard() {
  const baseEndpoint = activeTab === 'global' ? '/api/stats' : `/api/stats/${activeTab}`;
  const endpoint = `${baseEndpoint}?season=${encodeURIComponent(activeSeason)}`;
  const matchesEndpoint = `/api/matches?season=${encodeURIComponent(activeSeason)}`;
  const tbody = document.getElementById('leaderboardBody');
  tbody.innerHTML = '<tr><td colspan="16">Loading stats...</td></tr>';

  try {
    const [statsRes, matchesRes] = await Promise.all([
      fetch(endpoint),
      fetch(matchesEndpoint)
    ]);
    const data = await statsRes.json();
    const seasonMatches = matchesRes.ok ? await matchesRes.json() : matchesList;
    if (Array.isArray(seasonMatches)) {
      matchesList = seasonMatches;
    }

    currentLeaderboardStats = attachWinPointDiffStatsToLeaderboard(
      data.playerStats || [],
      matchesList,
      activeTab
    );

    if (activeTab === 'global' || data.seasonSummary) {
      renderSeasonSummary(data.seasonSummary, data.seasonMeta);
    }

    updateSortHeadersUI();
    displayLeaderboardRows();
  } catch (err) {
    tbody.innerHTML = '<tr><td colspan="16">Error loading leaderboards.</td></tr>';
  }
}

async function renderCrownsAndLineage() {
  const crownsContainer = document.getElementById('crownsContainer');
  const timeline = document.getElementById('lineageTimeline');
  crownsContainer.innerHTML = 'Loading crowns...';
  timeline.innerHTML = 'Loading lineage...';

  try {
    const res = await fetch(`/api/stats?season=${encodeURIComponent(activeSeason)}`);
    const data = await res.json();

    renderSeasonSummary(data.seasonSummary, data.seasonMeta);

    if (galleryImages.length === 0) {
      try {
        const gRes = await fetch('/api/gallery');
        galleryImages = await gRes.json();
      } catch (e) { }
    }
    if (allMatchesList.length === 0) {
      try {
        const mRes = await fetch('/api/matches');
        allMatchesList = await mRes.json();
      } catch (e) { }
    }

    function getPlayerPhotoUrl(playerName) {
      if (!playerName || playerName === 'Vacant') return '';
      const pool = allMatchesList.length > 0 ? allMatchesList : matchesList;
      const wonMatches = pool.filter(m => m.placements[0] && m.placements[0].playerName === playerName);
      wonMatches.sort((a, b) => new Date(b.playedAt) - new Date(a.playedAt));
      for (const m of wonMatches) {
        const photo = galleryImages.find(img => img.matchId === m.id && !img.boardPhoto);
        if (photo) return photo.imageUrl;
      }
      const playedMatches = pool.filter(m => m.placements.some(p => p.playerName === playerName));
      playedMatches.sort((a, b) => new Date(b.playedAt) - new Date(a.playedAt));
      for (const m of playedMatches) {
        const photo = galleryImages.find(img => img.matchId === m.id && !img.boardPhoto);
        if (photo) return photo.imageUrl;
      }
      return '';
    }

    const crowns = data.crowns;
    latestCrowns = crowns;
    const reigns = data.reigns;

    // Render Crown Badges
    crownsContainer.innerHTML = '';
    [4, 5, 6].forEach(div => {
      const crown = crowns.find(c => c.division === div);
      const badge = document.createElement('div');
      badge.className = 'crown-badge';

      const crownImg = div === 4 ? '4-player-victor.png' : `${div}-player-victory.png`;

      if (crown) {
        const holderPlayer = playersList.find(
          p => (crown.currentHolderId && p.id === crown.currentHolderId) ||
            (crown.currentHolderName && p.name.toLowerCase() === crown.currentHolderName.toLowerCase())
        );
        const linkedPlayerPhoto = holderPlayer && holderPlayer.photoUrl ? holderPlayer.photoUrl : '';
        const divisionCustomPhoto = activeSeason === 'all' && crown.customPhotoUrl ? crown.customPhotoUrl : '';
        const photoUrl = linkedPlayerPhoto || divisionCustomPhoto || getPlayerPhotoUrl(crown.currentHolderName);
        const photoHtml = photoUrl ? `<div class="crown-photo-container"><img src="${photoUrl}" class="crown-photo" alt="Champion"></div>` : '';

        badge.innerHTML = `
          ${photoHtml}
          <img src="images/${crownImg}" alt="Crown" class="scroll-img">
          <div class="victory-card-content">
            <div class="victory-header-square">${div}</div>
            <div class="victory-header-rect">Player Victor</div>
            <div class="victory-bottom-text">
              <div class="holder-name">${escapeHtml(crown.currentHolderName)}</div>
              <div class="defenses-info">${crown.defensesCount} Defense${crown.defensesCount !== 1 ? 's' : ''}</div>
            </div>
          </div>
        `;
        crownsContainer.appendChild(badge);

      } else {
        badge.innerHTML = `
          <img src="images/${crownImg}" alt="Crown" class="scroll-img">
          <div class="victory-card-content">
            <div class="victory-header-square">${div}</div>
            <div class="victory-header-rect">Player Victor</div>
            <div class="victory-bottom-text">
              <div class="holder-name vacant-text">Vacant</div>
              <div class="defenses-info">No champion crowned yet</div>
            </div>
          </div>
        `;
        crownsContainer.appendChild(badge);
      }
    });

    // Render Lineage Timeline
    timeline.innerHTML = '';
    if (!reigns || reigns.length === 0) {
      timeline.innerHTML = '<p>No crown reign lineage recorded.</p>';
      return;
    }

    // Sort reigns by start date desc
    const sortedReigns = [...reigns].sort((a, b) => new Date(b.startedAt) - new Date(a.startedAt));

    sortedReigns.forEach(reign => {
      const item = document.createElement('div');
      item.className = 'timeline-item';

      const dateStr = new Date(reign.startedAt).toLocaleDateString();
      const activeLabel = reign.endedAt ? `Reigned until ${new Date(reign.endedAt).toLocaleDateString()}` : 'CURRENT CHAMPION';
      const interimTag = reign.wasInterim ? ' <span class="interim-tag" style="color:#a8b2c1; font-size:0.8em;">(Promoted from Interim)</span>' : '';

      item.innerHTML = `
        <div class="reign-title">${reign.division}-Player ${reign.division === 6 ? 'Belt' : 'Crown'}: ${escapeHtml(reign.playerName)}${interimTag}</div>
        <div class="reign-details">
          Started: ${dateStr} | ${activeLabel} <br>
          Successful Defenses: <strong>${reign.successfulDefenses}</strong>
        </div>
      `;
      timeline.appendChild(item);
    });

  } catch (err) {
    crownsContainer.innerHTML = 'Error loading crowns.';
    timeline.innerHTML = 'Error loading lineage.';
  }
}

async function handlePlayerSubmit(e) {
  e.preventDefault();
  const input = document.getElementById('playerNameInput');
  const name = input.value.trim();
  if (!name) return;

  try {
    const res = await fetch('/api/players', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name })
    });

    if (!res.ok) {
      const errData = await res.json();
      alert(errData.error || 'Failed to create player');
      return;
    }

    input.value = '';
    await updateDashboard();
  } catch (err) {
    alert('Error creating player');
  }
}

async function handleMatchSubmit(e) {
  e.preventDefault();
  const division = parseInt(document.getElementById('divisionSelect').value, 10);
  const rows = document.querySelectorAll('.placement-row');
  const placements = [];
  const chosenPlayerIds = new Set();
  const isSimpleMatch = document.getElementById('modeSimple').checked;

  for (let i = 0; i < rows.length; i++) {
    const select = rows[i].querySelector('.player-select');
    const playerId = select.value;
    const playerName = select.options[select.selectedIndex].text;

    if (!playerId) {
      alert('Please assign a player to all placements');
      return;
    }
    if (chosenPlayerIds.has(playerId)) {
      alert('Each player can only be assigned to one placement per match');
      return;
    }
    chosenPlayerIds.add(playerId);

    if (isSimpleMatch) {
      placements.push({
        playerId,
        playerName,
        place: i === 0 ? 1 : 2,
        victoryPoints: null,
        settlements: null,
        cities: null,
        metropolis: null,
        longestRoad: null
      });
    } else {
      const vpVal = rows[i].querySelector('.vp-input').value;
      const settlementsVal = rows[i].querySelector('.settlements-input').value;
      const citiesVal = rows[i].querySelector('.cities-input').value;
      const metropolisVal = rows[i].querySelector('.metropolis-input').value;
      const longestRoadChecked = rows[i].querySelector('.longest-road-checkbox').checked;

      const hasStats = settlementsVal !== '' || citiesVal !== '' || metropolisVal !== '';

      placements.push({
        playerId,
        playerName,
        victoryPoints: parseInt(vpVal, 10),
        settlements: hasStats ? (parseInt(settlementsVal, 10) || 0) : null,
        cities: hasStats ? (parseInt(citiesVal, 10) || 0) : null,
        metropolis: hasStats ? (parseInt(metropolisVal, 10) || 0) : null,
        longestRoad: hasStats ? longestRoadChecked : null
      });
    }
  }

  if (!isSimpleMatch) {
    // Sort placements dynamically by victory points descending
    placements.sort((a, b) => b.victoryPoints - a.victoryPoints);

    // Assign place values with standard competition ranking
    let currentRank = 1;
    placements.forEach((p, idx) => {
      if (idx > 0 && p.victoryPoints < placements[idx - 1].victoryPoints) {
        currentRank = idx + 1;
      }
      p.place = currentRank;
    });
  }

  const dateVal = document.getElementById('matchDate').value;
  let playedAt;
  if (dateVal) {
    if (dateVal.includes('T')) {
      playedAt = new Date(dateVal).toISOString();
    } else {
      playedAt = new Date(dateVal + 'T12:00:00Z').toISOString();
    }
  }

  const isInterimMatch = !!(document.getElementById('isInterimMatch') && document.getElementById('isInterimMatch').checked);
  const isVacantMatch = !!(document.getElementById('isVacantMatch') && document.getElementById('isVacantMatch').checked);

  try {
    const token = localStorage.getItem('catan_token');
    const headers = { 'Content-Type': 'application/json' };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const res = await fetch('/api/matches', {
      method: 'POST',
      headers,
      body: JSON.stringify({ division, placements, playedAt, isSimpleMatch, isInterimMatch, isVacantMatch })
    });

    if (!res.ok) {
      const errData = await res.json();
      alert(errData.error || 'Failed to record match');
      return;
    }

    if (document.getElementById('isInterimMatch')) document.getElementById('isInterimMatch').checked = false;
    if (document.getElementById('isVacantMatch')) document.getElementById('isVacantMatch').checked = false;

    await updateDashboard();
  } catch (err) {
    alert('Error recording match');
  }
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.innerText = str;
  return div.innerHTML;
}

function renderHexBoard(players) {
  const container = document.getElementById('hexBoardContainer');
  container.innerHTML = '';

  if (players.length === 0) {
    container.innerHTML = '<p style="text-align:center; padding: 20px;">No players registered yet.</p>';
    container.style.width = 'auto';
    container.style.height = 'auto';
    return;
  }

  Promise.all([
    fetch(`/api/stats?season=${encodeURIComponent(activeSeason)}`).then(res => res.json()),
    fetch(`/api/matches?season=${encodeURIComponent(activeSeason)}`).then(res => res.json())
  ])
    .then(([data, matches]) => {
      let stats = data.playerStats || [];

      // Calculate lastPlayedAt timestamp for each player
      stats.forEach(p => {
        const playerMatches = (matches || []).filter(m =>
          m.placements && m.placements.some(pl => pl.playerId === p.id || (pl.playerName && pl.playerName.toLowerCase() === p.name.toLowerCase()))
        );

        if (playerMatches.length > 0) {
          const dates = playerMatches.map(m => new Date(m.playedAt).getTime()).filter(t => !isNaN(t));
          p.lastPlayedAt = dates.length > 0 ? Math.max(...dates) : 0;
        } else {
          p.lastPlayedAt = 0;
        }
      });

      // Filter board players down to max 19
      if (stats.length > 19) {
        const removeCount = stats.length - 19;
        const nonEleriPlayers = stats.filter(p => p.name.trim().toLowerCase() !== 'eleri');
        nonEleriPlayers.sort((a, b) => a.lastPlayedAt - b.lastPlayedAt);
        const toRemoveIds = new Set(nonEleriPlayers.slice(0, removeCount).map(p => p.id));
        stats = stats.filter(p => !toRemoveIds.has(p.id));
      }

      let currentTieRank = 0;
      stats.forEach((p, idx) => {
        if (idx > 0 && p.totalWins < stats[idx - 1].totalWins) {
          currentTieRank++;
        }
        p.tieRank = currentTieRank;
      });

      const hexWidth = 160;
      const hexHeight = hexWidth * (Math.sqrt(3) / 2);
      const renderWidth = hexWidth;
      const renderHeight = hexHeight;

      const neighborDirs = [
        { q: 1, r: -1 }, { q: 1, r: 0 }, { q: 0, r: 1 },
        { q: -1, r: 1 }, { q: -1, r: 0 }, { q: 0, r: -1 }
      ];

      const totalLandHexes = 19; // Standard 19-hex Catan board size

      const allLandHexes = [];
      for (let i = 0; i < totalLandHexes && i < hexCoords.length; i++) {
        const coord = hexCoords[i];
        if (i < stats.length) {
          allLandHexes.push({ player: stats[i], q: coord.q, r: coord.r, type: 'land', rank: i });
        } else {
          allLandHexes.push({ player: null, q: coord.q, r: coord.r, type: 'desert', rank: i });
        }
      }

      const occupiedMap = new Set(allLandHexes.map(h => `${h.q},${h.r}`));
      const waterMap = new Set();
      const waterHexes = [];

      allLandHexes.forEach(h => {
        neighborDirs.forEach(d => {
          const nq = h.q + d.q;
          const nr = h.r + d.r;
          const key = `${nq},${nr}`;
          if (!occupiedMap.has(key) && !waterMap.has(key)) {
            waterMap.add(key);
            waterHexes.push({ q: nq, r: nr, type: 'water' });
          }
        });
      });

      const allHexes = [...allLandHexes, ...waterHexes];

      let minX = Infinity, maxX = -Infinity;
      let minY = Infinity, maxY = -Infinity;

      const colStep = hexWidth * 0.748; // Slight tightening for seamless touch without subpixel gap
      const rowStep = hexHeight * 0.998;

      allHexes.forEach(h => {
        h.x = h.q * colStep;
        h.y = (h.r * rowStep) + (h.q * (rowStep / 2));

        if (h.x < minX) minX = h.x;
        if (h.x > maxX) maxX = h.x;
        if (h.y < minY) minY = h.y;
        if (h.y > maxY) maxY = h.y;
      });

      const paddingX = renderWidth;
      const paddingY = renderHeight;
      const boardWidth = (maxX - minX) + paddingX;
      const boardHeight = (maxY - minY) + paddingY;

      container.style.width = `${boardWidth}px`;
      container.style.height = `${boardHeight}px`;

      const resourceTypes = ['wheat', 'forest', 'clay', 'ore', 'pasture'];

      allHexes.forEach(h => {
        const left = h.x - minX;
        const top = h.y - minY;

        const hex = document.createElement('div');
        hex.className = 'catan-hex';

        if (h.type === 'land') {
          const resource = h.player.tilePreference || resourceTypes[h.rank % resourceTypes.length];
          hex.classList.add(`hex-${resource}`);

          const wins = h.player.totalWins || 0;
          const isRed = h.player.tieRank === 0 || wins >= 5;
          const numClass = isRed ? 'token-number is-red' : 'token-number';
          const dotClass = isRed ? 'token-dot is-red' : 'token-dot';

          const dotCount = wins === 0 ? 0 : Math.max(1, 5 - h.player.tieRank);
          let dotsHtml = '';
          for (let i = 0; i < dotCount; i++) {
            dotsHtml += `<div class="${dotClass}"></div>`;
          }

          hex.innerHTML = `
            <div class="hex-inner">
              <div class="hex-player-name">${escapeHtml(h.player.name)}</div>
              <div class="hex-token">
                <div class="${numClass}">${wins}</div>
                <div class="token-dots">${dotsHtml}</div>
              </div>
            </div>
          `;
        } else if (h.type === 'desert') {
          hex.classList.add('hex-desert');
          hex.innerHTML = `<div class="hex-inner"></div>`;
        } else {
          hex.classList.add('hex-water');
          hex.innerHTML = `<div class="hex-inner"></div>`;
        }

        hex.style.left = `${left}px`;
        hex.style.top = `${top}px`;
        hex.style.width = `${renderWidth}px`;
        hex.style.height = `${renderHeight}px`;

        container.appendChild(hex);
      });
    })
    .catch(err => {
      console.error('Error rendering hex board:', err);
    });
}

function isCurrentUserAdmin() {
  return !!(currentUser && currentUser.user && currentUser.user.isAdmin);
}

async function renderMatchHistory() {
  const tbody = document.getElementById('matchHistoryBody');
  const actionsHeader = document.getElementById('matchHistoryActionsHeader');
  if (!tbody) return;
  const isAdmin = isCurrentUserAdmin();
  const colCount = isAdmin ? 7 : 6;
  if (actionsHeader) {
    actionsHeader.style.display = isAdmin ? '' : 'none';
  }
  tbody.innerHTML = `<tr><td colspan="${colCount}">Loading match history...</td></tr>`;

  try {
    const [seasonRes, allRes] = await Promise.all([
      fetch(`/api/matches?season=${encodeURIComponent(activeSeason)}`),
      fetch('/api/matches')
    ]);
    matchesList = await seasonRes.json();
    allMatchesList = await allRes.json();
    populateGalleryMatchSelect();

    tbody.innerHTML = '';
    if (!matchesList || matchesList.length === 0) {
      tbody.innerHTML = `<tr><td colspan="${colCount}">No matches played yet.</td></tr>`;
      return;
    }

    // Sort matches chronologically desc (most recent first)
    const matches = [...matchesList].sort((a, b) => new Date(b.playedAt) - new Date(a.playedAt));

    matches.forEach(match => {
      const tr = document.createElement('tr');

      const dateStr = new Date(match.playedAt).toLocaleDateString('en-US', {
        year: 'numeric', month: 'short', day: 'numeric'
      });

      const winner = match.placements.find(p => p.place === 1);
      const winnerName = winner ? winner.playerName : 'Unknown';

      // Build placements detailed details (VP, settlements, cities, metros, roads)
      const placementsStr = [...match.placements]
        .sort((a, b) => a.place - b.place)
        .map(p => {
          const stats = [];
          stats.push(`${p.victoryPoints ?? 13}VP`);
          if (p.settlements !== null && p.settlements !== undefined) stats.push(`${p.settlements} Set`);
          if (p.cities !== null && p.cities !== undefined) stats.push(`${p.cities} City`);
          if (p.metropolis !== null && p.metropolis !== undefined) stats.push(`${p.metropolis} Metro`);
          if (p.longestRoad) stats.push(`Road`);
          const placeSuffix = p.place === 1 ? 'st' : p.place === 2 ? 'nd' : p.place === 3 ? 'rd' : 'th';
          return `<strong>${p.place}${placeSuffix}:</strong> ${escapeHtml(p.playerName)} (${stats.join(', ')})`;
        })
        .join('<br>');

      // Find photos linked to this match (excluding board photos)
      const linkedPhotos = galleryImages.filter(img => img.matchId === match.id && !img.boardPhoto);
      let photosTdHtml = '';
      if (linkedPhotos.length > 0) {
        photosTdHtml = `
          <button class="match-photo-btn has-photos" data-match-id="${match.id}">
            📷 ${linkedPhotos.length} Photo${linkedPhotos.length > 1 ? 's' : ''}
          </button>
        `;
      } else {
        photosTdHtml = `
          <button class="match-photo-btn add-photo" data-match-id="${match.id}">
            + Photo
          </button>
        `;
      }

      // Find board photo linked to this match
      const boardPhoto = galleryImages.find(img => img.matchId === match.id && img.boardPhoto === true);
      let boardTdHtml = '';
      if (boardPhoto) {
        boardTdHtml = `
          <div class="board-thumb-container">
            <a href="${boardPhoto.imageUrl}" target="_blank" title="View full board image">
              <img src="${boardPhoto.imageUrl}" alt="Board" class="board-thumb-img">
            </a>
            <button class="board-replace-btn" data-match-id="${match.id}" title="Replace board image">✏️</button>
          </div>
        `;
      } else {
        boardTdHtml = `
          <button class="match-photo-btn add-photo board-upload-btn" data-match-id="${match.id}">
            + Board
          </button>
        `;
      }

      const actionsTdHtml = isAdmin
        ? `<td>
            <div class="match-actions-group">
              <button class="match-photo-btn match-edit-btn" data-match-id="${match.id}" title="Edit match details and stats">✏️ Edit</button>
              <button class="match-photo-btn match-delete-btn" data-match-id="${match.id}" title="Delete match">🗑️ Delete</button>
            </div>
          </td>`
        : '';

      tr.innerHTML = `
        <td>${dateStr}</td>
        <td>${match.division}-Player</td>
        <td><strong>${escapeHtml(winnerName)}</strong></td>
        <td style="text-align: left;"><small>${placementsStr}</small></td>
        <td>${photosTdHtml}</td>
        <td>${boardTdHtml}</td>
        ${actionsTdHtml}
      `;

      // Bind photo button event
      const photoBtn = tr.querySelector('.match-photo-btn:not(.board-upload-btn):not(.match-edit-btn):not(.match-delete-btn)');
      if (photoBtn) {
        photoBtn.addEventListener('click', () => {
          if (linkedPhotos.length > 0) {
            openMatchPhotosModal(match.id);
          } else {
            uploadPhotoForMatch(match.id);
          }
        });
      }

      // Bind board upload button
      const boardUploadBtn = tr.querySelector('.board-upload-btn');
      if (boardUploadBtn) {
        boardUploadBtn.addEventListener('click', () => {
          uploadBoardPhotoForMatch(match.id);
        });
      }

      // Bind board replace button
      const boardReplaceBtn = tr.querySelector('.board-replace-btn');
      if (boardReplaceBtn) {
        boardReplaceBtn.addEventListener('click', () => {
          uploadBoardPhotoForMatch(match.id);
        });
      }

      // Bind admin edit button
      const editBtn = tr.querySelector('.match-edit-btn');
      if (editBtn) {
        editBtn.addEventListener('click', () => {
          openEditMatchModal(match.id);
        });
      }

      // Bind admin delete button
      const deleteBtn = tr.querySelector('.match-delete-btn');
      if (deleteBtn) {
        deleteBtn.addEventListener('click', () => {
          openDeleteMatchModal(match.id);
        });
      }

      tbody.appendChild(tr);
    });

    renderWinnerStats();
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="${colCount}">Error loading match history.</td></tr>`;
  }
}

function renderWinnerStats() {
  const grid = document.getElementById('winnerStatsGrid');
  if (!grid) return;

  const filteredMatches = (matchesList || []).filter(m => {
    if (!m.placements || m.placements.length === 0) return false;
    if (activeWinnerTab === 'global') return true;
    return String(m.division) === String(activeWinnerTab);
  });

  const winningPlacements = [];
  filteredMatches.forEach(m => {
    const winner = m.placements.find(p => p.place === 1);
    if (winner && winner.settlements !== null && winner.settlements !== undefined) {
      winningPlacements.push(winner);
    }
  });

  const count = winningPlacements.length;
  const metaEl = document.getElementById('winnerStatsMeta');
  if (metaEl) {
    metaEl.textContent = count > 0
      ? `Based on ${count} match${count === 1 ? '' : 'es'} with detailed winner stats`
      : 'No detailed match data available for this division.';
  }

  const miscEl = document.getElementById('winnerAvgMiscVps');
  const setEl = document.getElementById('winnerAvgSettlements');
  const cityEl = document.getElementById('winnerAvgCities');
  const metroEl = document.getElementById('winnerAvgMetros');
  const roadEl = document.getElementById('winnerAvgLongestRoad');

  if (count === 0) {
    if (miscEl) miscEl.textContent = '-';
    if (setEl) setEl.textContent = '-';
    if (cityEl) cityEl.textContent = '-';
    if (metroEl) metroEl.textContent = '-';
    if (roadEl) roadEl.textContent = '-';
    return;
  }

  let totalMiscVps = 0;
  let totalSettlements = 0;
  let totalCities = 0;
  let totalMetros = 0;
  let totalLongestRoads = 0;

  winningPlacements.forEach(p => {
    const vp = (p.victoryPoints !== null && p.victoryPoints !== undefined) ? (parseInt(p.victoryPoints, 10) || 0) : 13;
    const settlements = parseInt(p.settlements, 10) || 0;
    const cities = parseInt(p.cities, 10) || 0;
    const metros = typeof p.metropolis === 'boolean' ? (p.metropolis ? 1 : 0) : (parseInt(p.metropolis, 10) || 0);
    const longestRoad = p.longestRoad ? 1 : 0;

    const misc = vp - (settlements + (2 * cities) + (2 * metros) + (2 * longestRoad));

    totalMiscVps += misc;
    totalSettlements += settlements;
    totalCities += cities;
    totalMetros += metros;
    totalLongestRoads += longestRoad;
  });

  if (miscEl) miscEl.textContent = (totalMiscVps / count).toFixed(1);
  if (setEl) setEl.textContent = (totalSettlements / count).toFixed(1);
  if (cityEl) cityEl.textContent = (totalCities / count).toFixed(1);
  if (metroEl) metroEl.textContent = (totalMetros / count).toFixed(1);
  if (roadEl) roadEl.textContent = Math.round((totalLongestRoads / count) * 100) + '%';
}

function populateGalleryMatchSelect() {
  const select = document.getElementById('galleryMatchSelect');
  if (!select) return;
  const currentValue = select.value;
  select.innerHTML = '<option value="">-- None (General Photo) --</option>';

  const pool = allMatchesList.length > 0 ? allMatchesList : matchesList;
  // Sort matches chronologically desc
  const sorted = [...pool].sort((a, b) => new Date(b.playedAt) - new Date(a.playedAt));

  sorted.forEach(m => {
    const dateStr = new Date(m.playedAt).toLocaleDateString('en-US', {
      year: 'numeric', month: 'short', day: 'numeric'
    });
    const winner = m.placements.find(p => p.place === 1);
    const winnerName = winner ? winner.playerName : 'Unknown';
    const opt = document.createElement('option');
    opt.value = m.id;
    opt.textContent = `${dateStr} - ${m.division}-Player (Winner: ${winnerName})`;
    select.appendChild(opt);
  });

  if (currentValue) {
    select.value = currentValue;
  }
}

// ==========================================
// MEMORIES GALLERY CODE
// ==========================================
let galleryImages = [];
let currentSlideIndex = 0;

async function initGallery() {
  const fileInput = document.getElementById('galleryFileInput');
  const fileLabel = document.getElementById('fileNameLabel');
  const dateInput = document.getElementById('galleryDateInput');
  const form = document.getElementById('galleryForm');

  // Modal setup
  const closeMatchModal = document.getElementById('closeMatchPhotosModal');
  const matchModal = document.getElementById('matchPhotosModal');
  if (closeMatchModal && matchModal) {
    closeMatchModal.addEventListener('click', () => {
      matchModal.classList.remove('active');
    });
    matchModal.addEventListener('click', (e) => {
      if (e.target === matchModal) {
        matchModal.classList.remove('active');
      }
    });
  }

  // Set default date to today
  if (dateInput) {
    dateInput.value = new Date().toISOString().split('T')[0];
  }

  // Update file input name label on change
  if (fileInput && fileLabel) {
    fileInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      fileLabel.innerText = file ? file.name : 'No file chosen';
    });
  }

  // Slide navigation
  document.getElementById('galleryPrevBtn')?.addEventListener('click', () => {
    navigateSlider(-1);
  });
  document.getElementById('galleryNextBtn')?.addEventListener('click', () => {
    navigateSlider(1);
  });

  // Handle image upload submission
  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      const fileInput = document.getElementById('galleryFileInput');
      const dateInput = document.getElementById('galleryDateInput');
      const descInput = document.getElementById('galleryDescInput');
      const matchSelect = document.getElementById('galleryMatchSelect');
      const submitBtn = form.querySelector('button[type="submit"]');

      let imageSource = '';

      if (fileInput.files.length > 0) {
        // Read file as base64
        try {
          submitBtn.disabled = true;
          submitBtn.innerText = 'Uploading Photo...';
          imageSource = await readFileAsBase64(fileInput.files[0]);
        } catch (err) {
          alert('Failed to read image file.');
          submitBtn.disabled = false;
          submitBtn.innerText = 'Add to Photos';
          return;
        }
      } else {
        alert('Please choose an image file.');
        return;
      }

      const payload = {
        image: imageSource,
        date: dateInput.value,
        description: descInput.value || '',
        matchId: matchSelect ? (matchSelect.value || null) : null
      };

      try {
        const res = await fetch('/api/gallery', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });

        if (!res.ok) {
          const errData = await res.json();
          throw new Error(errData.error || 'Server error uploading image');
        }

        const newImage = await res.json();

        // Reset form and reload gallery & match history
        form.reset();
        if (fileLabel) fileLabel.innerText = 'No file chosen';
        if (dateInput) dateInput.value = new Date().toISOString().split('T')[0];

        await fetchGalleryImages();
        await renderMatchHistory();

        // Show the newly added slide (which is sorted by date)
        const newIdx = galleryImages.findIndex(img => img.id === newImage.id);
        if (newIdx !== -1) {
          currentSlideIndex = newIdx;
        } else {
          currentSlideIndex = galleryImages.length - 1; // Fallback to end
        }
        renderSlider();
      } catch (err) {
        console.error(err);
        alert(`Error: ${err.message}`);
      } finally {
        submitBtn.disabled = false;
        submitBtn.innerText = 'Add to Photos';
      }
    });
  }

  await fetchGalleryImages();
  renderSlider();
}

async function fetchGalleryImages() {
  try {
    const res = await fetch('/api/gallery');
    galleryImages = await res.json();
    populateAdminGallerySelect();
  } catch (err) {
    console.error('Error fetching gallery images:', err);
  }
}

function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  });
}

function navigateSlider(direction) {
  if (galleryImages.length <= 1) return;
  let newIdx = currentSlideIndex + direction;
  if (newIdx < 0) {
    newIdx = galleryImages.length - 1;
  } else if (newIdx >= galleryImages.length) {
    newIdx = 0;
  }
  showSlide(newIdx);
}

function showSlide(index) {
  if (galleryImages.length === 0) return;
  currentSlideIndex = index;

  // Update slides
  const slides = document.querySelectorAll('.gallery-slide');
  slides.forEach((slide, idx) => {
    if (idx === index) {
      slide.classList.add('active');
    } else {
      slide.classList.remove('active');
    }
  });

  // Update dots
  const dots = document.querySelectorAll('.gallery-dot');
  dots.forEach((dot, idx) => {
    if (idx === index) {
      dot.classList.add('active');
    } else {
      dot.classList.remove('active');
    }
  });
}

function renderSlider() {
  const slider = document.getElementById('gallerySlider');
  const dotsContainer = document.getElementById('galleryDots');
  if (!slider || !dotsContainer) return;

  slider.innerHTML = '';
  dotsContainer.innerHTML = '';

  // Filter out board photos from the main gallery slider
  const sliderImages = galleryImages.filter(img => !img.boardPhoto);

  if (sliderImages.length === 0) {
    slider.innerHTML = `
      <div class="gallery-slide-placeholder">
        <p>No memories logged yet. Add the first picture below!</p>
      </div>
    `;
    return;
  }

  // Cap currentSlideIndex inside valid bounds
  if (currentSlideIndex >= sliderImages.length) {
    currentSlideIndex = Math.max(0, sliderImages.length - 1);
  }

  sliderImages.forEach((img, idx) => {
    const slide = document.createElement('div');
    slide.className = `gallery-slide ${idx === currentSlideIndex ? 'active' : ''}`;

    // Format Date (YYYY-MM-DD to friendly string)
    let friendlyDate = img.date;
    try {
      const parts = img.date.split('-');
      if (parts.length === 3) {
        // Use UTC-friendly date creation to avoid local timezone shifts
        const dateObj = new Date(Date.UTC(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10)));
        friendlyDate = dateObj.toLocaleDateString(undefined, {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
          timeZone: 'UTC'
        });
      }
    } catch (e) {
      // Fallback
    }

    let matchBadgeHtml = '';
    if (img.matchId) {
      const pool = allMatchesList.length > 0 ? allMatchesList : matchesList;
      const match = pool.find(m => m.id === img.matchId);
      if (match) {
        const winner = match.placements.find(p => p.place === 1);
        const winnerName = winner ? winner.playerName : 'Unknown';
        const matchDateStr = new Date(match.playedAt).toLocaleDateString('en-US', {
          year: 'numeric', month: 'short', day: 'numeric'
        });
        matchBadgeHtml = `
          <div class="gallery-slide-match-badge" data-match-id="${escapeHtml(img.matchId)}">
            🏆 Game Photo: ${escapeHtml(matchDateStr)} (${match.division}-Player - Winner: ${escapeHtml(winnerName)})
          </div>
        `;
      }
    }

    slide.innerHTML = `
      <img src="${img.imageUrl}" alt="${escapeHtml(img.description || 'Catan memory')}" onerror="this.src='https://placehold.co/800x400/f7c543/1a1510?text=Image+Load+Failed'">
      <div class="gallery-slide-caption">
        ${matchBadgeHtml}
        <span class="gallery-slide-date">${escapeHtml(friendlyDate)}</span>
        <span class="gallery-slide-desc">${escapeHtml(img.description || 'No caption')}</span>
      </div>
    `;

    const badgeEl = slide.querySelector('.gallery-slide-match-badge');
    if (badgeEl) {
      badgeEl.addEventListener('click', () => {
        openMatchPhotosModal(img.matchId);
      });
    }

    slider.appendChild(slide);

    // Create Dot
    const dot = document.createElement('div');
    dot.className = `gallery-dot ${idx === currentSlideIndex ? 'active' : ''}`;
    dot.addEventListener('click', () => {
      showSlide(idx);
    });
    dotsContainer.appendChild(dot);
  });
}

function openMatchPhotosModal(matchId) {
  const pool = allMatchesList.length > 0 ? allMatchesList : matchesList;
  const match = pool.find(m => m.id === matchId);
  if (!match) return;

  const modal = document.getElementById('matchPhotosModal');
  const title = document.getElementById('matchPhotosModalTitle');
  const subtitle = document.getElementById('matchPhotosSubtitle');
  const body = document.getElementById('matchPhotosBody');
  const uploadBtn = document.getElementById('matchPhotosUploadBtn');

  const dateStr = new Date(match.playedAt).toLocaleDateString('en-US', {
    year: 'numeric', month: 'short', day: 'numeric'
  });
  const winner = match.placements.find(p => p.place === 1);
  const winnerName = winner ? winner.playerName : 'Unknown';

  title.innerText = `${match.division}-Player Game Photos`;
  subtitle.innerHTML = `Date: <strong>${dateStr}</strong> &nbsp;|&nbsp; Winner: <strong>${escapeHtml(winnerName)}</strong>`;

  const linkedPhotos = galleryImages.filter(img => img.matchId === matchId);
  body.innerHTML = '';

  if (linkedPhotos.length === 0) {
    body.innerHTML = '<p class="no-photos-msg">No photos linked to this game yet. Click below to add one!</p>';
  } else {
    const grid = document.createElement('div');
    grid.className = 'match-photos-grid';

    linkedPhotos.forEach(img => {
      const card = document.createElement('div');
      card.className = 'match-photo-card';

      let friendlyDate = img.date;
      try {
        const parts = img.date.split('-');
        if (parts.length === 3) {
          const dateObj = new Date(Date.UTC(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10)));
          friendlyDate = dateObj.toLocaleDateString(undefined, {
            year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC'
          });
        }
      } catch (e) { }

      card.innerHTML = `
        <a href="${img.imageUrl}" target="_blank" title="Click to view full image">
          <img src="${img.imageUrl}" alt="${escapeHtml(img.description || 'Game Photo')}">
        </a>
        <div class="match-photo-info">
          <span class="match-photo-date">${escapeHtml(friendlyDate)}</span>
          <span class="match-photo-desc">${escapeHtml(img.description || 'No caption')}</span>
        </div>
      `;
      grid.appendChild(card);
    });

    body.appendChild(grid);
  }

  if (uploadBtn) {
    uploadBtn.onclick = () => {
      modal.classList.remove('active');
      uploadPhotoForMatch(matchId);
    };
  }

  modal.classList.add('active');
}

function uploadBoardPhotoForMatch(matchId) {
  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.accept = 'image/*';
  fileInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    try {
      const base64 = await readFileAsBase64(file);

      // Get match date for the board photo
      const pool = allMatchesList.length > 0 ? allMatchesList : matchesList;
      const match = pool.find(m => m.id === matchId);
      const date = match ? match.playedAt.split('T')[0] : new Date().toISOString().split('T')[0];

      const payload = {
        image: base64,
        date: date,
        description: 'Board photo',
        matchId: matchId,
        boardPhoto: true
      };

      const res = await fetch('/api/gallery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || 'Server error uploading board image');
      }

      await fetchGalleryImages();
      await renderMatchHistory();
    } catch (err) {
      console.error(err);
      alert(`Error uploading board photo: ${err.message}`);
    }
  });
  fileInput.click();
}

function uploadPhotoForMatch(matchId) {
  // Navigate to Home tab
  document.querySelectorAll('.page-tab-btn').forEach(b => b.classList.remove('active'));
  const homeTabBtn = document.querySelector('.page-tab-btn[data-page="home"]');
  if (homeTabBtn) homeTabBtn.classList.add('active');

  document.querySelectorAll('.page-content').forEach(page => page.classList.remove('active'));
  const homePage = document.getElementById('page-home');
  if (homePage) homePage.classList.add('active');

  // Pre-select match in dropdown
  const select = document.getElementById('galleryMatchSelect');
  if (select) {
    select.value = matchId;
  }

  // Pre-fill date from match if possible
  const pool = allMatchesList.length > 0 ? allMatchesList : matchesList;
  const match = pool.find(m => m.id === matchId);
  if (match) {
    const dateInput = document.getElementById('galleryDateInput');
    if (dateInput && match.playedAt) {
      dateInput.value = match.playedAt.split('T')[0];
    }
  }

  // Scroll gallery form into view smoothly
  const galleryWrapper = document.querySelector('.add-gallery-wrapper');
  if (galleryWrapper) {
    galleryWrapper.scrollIntoView({ behavior: 'smooth' });
  }
}

// --- Authentication Management ---
async function initAuth() {
  const token = localStorage.getItem('catan_token');
  if (token) {
    await fetchCurrentUser();
  } else {
    renderAuthBar();
  }

  // Bind UI buttons
  const showLoginBtn = document.getElementById('showLoginBtn');
  const showRegisterBtn = document.getElementById('showRegisterBtn');
  const loginModal = document.getElementById('loginModal');
  const registerModal = document.getElementById('registerModal');
  const closeLoginModal = document.getElementById('closeLoginModal');
  const closeRegisterModal = document.getElementById('closeRegisterModal');

  if (showLoginBtn) {
    showLoginBtn.addEventListener('click', () => {
      document.getElementById('loginError').style.display = 'none';
      document.getElementById('loginForm').reset();
      loginModal.classList.add('active');
    });
  }

  if (showRegisterBtn) {
    showRegisterBtn.addEventListener('click', async () => {
      document.getElementById('registerError').style.display = 'none';
      document.getElementById('registerForm').reset();
      await populateUnlinkedPlayers();
      registerModal.classList.add('active');
    });
  }

  if (closeLoginModal) {
    closeLoginModal.addEventListener('click', () => {
      loginModal.classList.remove('active');
    });
  }

  if (closeRegisterModal) {
    closeRegisterModal.addEventListener('click', () => {
      registerModal.classList.remove('active');
    });
  }

  // Radio button toggle for register modal
  const linkExistingRadio = document.getElementById('linkExisting');
  const linkNewRadio = document.getElementById('linkNew');
  const existingPlayerGroup = document.getElementById('existingPlayerGroup');
  const newPlayerGroup = document.getElementById('newPlayerGroup');

  if (linkExistingRadio && linkNewRadio) {
    linkExistingRadio.addEventListener('change', () => {
      existingPlayerGroup.style.display = 'block';
      newPlayerGroup.style.display = 'none';
      document.getElementById('registerPlayerSelect').required = true;
      document.getElementById('registerPlayerName').required = false;
    });

    linkNewRadio.addEventListener('change', () => {
      existingPlayerGroup.style.display = 'none';
      newPlayerGroup.style.display = 'block';
      document.getElementById('registerPlayerSelect').required = false;
      document.getElementById('registerPlayerName').required = true;
    });
  }

  // Form submits
  document.getElementById('loginForm').addEventListener('submit', handleLoginSubmit);
  document.getElementById('registerForm').addEventListener('submit', handleRegisterSubmit);
}

async function fetchCurrentUser() {
  const token = localStorage.getItem('catan_token');
  if (!token) {
    currentUser = null;
    renderAuthBar();
    return;
  }

  try {
    const res = await fetch('/api/auth/me', {
      headers: { 'Authorization': `Bearer ${token}` }
    });

    if (res.ok) {
      const data = await res.json();
      currentUser = data; // contains user and player details
    } else {
      localStorage.removeItem('catan_token');
      currentUser = null;
    }
  } catch (err) {
    console.error('Error fetching current user:', err);
    currentUser = null;
  }
  renderAuthBar();
}

function renderAuthBar() {
  const authBar = document.getElementById('authBar');
  const authWelcome = document.getElementById('authWelcome');
  const authActions = document.getElementById('authActions');
  if (!authBar || !authWelcome || !authActions) return;

  if (currentUser && currentUser.user) {
    const user = currentUser.user;
    const player = currentUser.player;
    const playerName = player ? player.name : 'Unlinked';

    authWelcome.innerHTML = `Welcome, <strong>${escapeHtml(user.username)}</strong>! (Linked Player: <strong>${escapeHtml(playerName)}</strong>)`;

    const canEditAnyPhoto = !!(user.playerId || user.isAdmin);
    const photoBtnHtml = canEditAnyPhoto
      ? '<button class="auth-btn" id="openPlayerPhotoBtn">Player Photo</button>'
      : '';

    authActions.innerHTML = `
      <div class="profile-settings">
        <label for="tilePrefSelect">Hex Skin:</label>
        <select id="tilePrefSelect" class="tile-pref-select">
          <option value="wheat" ${user.tilePreference === 'wheat' ? 'selected' : ''}>Wheat</option>
          <option value="clay" ${user.tilePreference === 'clay' ? 'selected' : ''}>Clay</option>
          <option value="forest" ${user.tilePreference === 'forest' ? 'selected' : ''}>Forest</option>
          <option value="ore" ${user.tilePreference === 'ore' ? 'selected' : ''}>Ore</option>
          <option value="pasture" ${user.tilePreference === 'pasture' ? 'selected' : ''}>Pasture</option>
          <option value="desert" ${user.tilePreference === 'desert' ? 'selected' : ''}>Desert</option>
        </select>
      </div>
      ${photoBtnHtml}
      <button class="auth-btn btn-logout" id="logoutBtn">Logout</button>
    `;

    document.getElementById('tilePrefSelect').addEventListener('change', handleTilePreferenceChange);
    const openPhotoBtn = document.getElementById('openPlayerPhotoBtn');
    if (openPhotoBtn) {
      openPhotoBtn.addEventListener('click', () => openPlayerPhotoModal(user.playerId || null));
    }
    document.getElementById('logoutBtn').addEventListener('click', handleLogout);
  } else {
    authWelcome.innerText = 'Welcome! Log in';
    authActions.innerHTML = `
      <button class="auth-btn" id="showLoginBtn">Login</button>
      <button class="auth-btn" id="showRegisterBtn">Register</button>
    `;
    // Re-bind listeners as buttons were recreated
    document.getElementById('showLoginBtn').addEventListener('click', () => {
      document.getElementById('loginError').style.display = 'none';
      document.getElementById('loginForm').reset();
      document.getElementById('loginModal').classList.add('active');
    });
    document.getElementById('showRegisterBtn').addEventListener('click', async () => {
      document.getElementById('registerError').style.display = 'none';
      document.getElementById('registerForm').reset();
      await populateUnlinkedPlayers();
      document.getElementById('registerModal').classList.add('active');
    });
  }

  updateMatchFormVisibility();
}

function updateMatchFormVisibility() {
  const matchForm = document.getElementById('matchForm');
  const adminNotice = document.getElementById('adminOnlyNotice');
  const adminPhotoSection = document.getElementById('adminChampionPhotoSection');
  const editMatchModal = document.getElementById('editMatchModal');
  const deleteMatchModal = document.getElementById('deleteMatchModal');
  const playerPhotoModal = document.getElementById('playerPhotoModal');
  const isLoggedIn = !!(currentUser && currentUser.user);
  const isAdmin = isCurrentUserAdmin();

  if (matchForm) {
    matchForm.style.display = isAdmin ? 'block' : 'none';
  }
  if (adminNotice) {
    adminNotice.style.display = isAdmin ? 'none' : 'block';
  }
  if (adminPhotoSection) {
    adminPhotoSection.style.display = isAdmin ? 'block' : 'none';
  }
  if (!isAdmin && editMatchModal) {
    editMatchModal.classList.remove('active');
  }
  if (!isAdmin && deleteMatchModal) {
    deleteMatchModal.classList.remove('active');
  }
  if (!isLoggedIn && playerPhotoModal) {
    playerPhotoModal.classList.remove('active');
  }
  if (isAdmin) {
    populateAdminGallerySelect();
  }
}

function populateAdminGallerySelect() {
  const photoSelect = document.getElementById('adminPhotoSelect');
  const divSelect = document.getElementById('adminDivSelect');
  if (!photoSelect || !divSelect) return;

  const savedVal = photoSelect.value;
  photoSelect.innerHTML = '<option value="">-- Use Auto / Default Photo --</option>';

  galleryImages.forEach(img => {
    const opt = document.createElement('option');
    opt.value = img.imageUrl;
    const descStr = img.description ? ` (${escapeHtml(img.description)})` : '';
    opt.textContent = `${img.date}${descStr}`;
    photoSelect.appendChild(opt);
  });

  const selectedDiv = parseInt(divSelect.value, 10);
  const crown = latestCrowns.find(c => c.division === selectedDiv);
  if (crown && crown.customPhotoUrl) {
    photoSelect.value = crown.customPhotoUrl;
  } else {
    photoSelect.value = savedVal || '';
  }

  updateAdminPhotoPreview();
}

function updateAdminPhotoPreview() {
  const photoSelect = document.getElementById('adminPhotoSelect');
  const previewDiv = document.getElementById('adminPhotoPreview');
  const previewImg = document.getElementById('adminPhotoPreviewImg');
  if (!photoSelect || !previewDiv || !previewImg) return;

  if (photoSelect.value) {
    previewImg.src = photoSelect.value;
    previewDiv.style.display = 'block';
  } else {
    previewImg.src = '';
    previewDiv.style.display = 'none';
  }
}

async function handleAdminChampionPhotoSubmit(e) {
  e.preventDefault();
  const divSelect = document.getElementById('adminDivSelect');
  const photoSelect = document.getElementById('adminPhotoSelect');
  const statusDiv = document.getElementById('adminPhotoStatus');
  if (!divSelect || !photoSelect) return;

  const division = divSelect.value;
  const customPhotoUrl = photoSelect.value;
  const token = localStorage.getItem('catan_token');

  if (!token) {
    if (statusDiv) {
      statusDiv.style.display = 'block';
      statusDiv.style.color = '#c62828';
      statusDiv.innerText = 'Admin authentication required';
    }
    return;
  }

  try {
    const res = await fetch(`/api/crowns/${division}/photo`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ customPhotoUrl })
    });

    if (res.ok) {
      if (statusDiv) {
        statusDiv.style.display = 'block';
        statusDiv.style.color = '#2e7d32';
        statusDiv.innerText = 'Division champion picture updated successfully!';
        setTimeout(() => { statusDiv.style.display = 'none'; }, 3500);
      }
      await updateDashboard();
    } else {
      const errData = await res.json();
      if (statusDiv) {
        statusDiv.style.display = 'block';
        statusDiv.style.color = '#c62828';
        statusDiv.innerText = errData.error || 'Failed to update photo';
      }
    }
  } catch (err) {
    if (statusDiv) {
      statusDiv.style.display = 'block';
      statusDiv.style.color = '#c62828';
      statusDiv.innerText = 'Network error while updating photo';
    }
  }
}

async function handleLoginSubmit(e) {
  e.preventDefault();
  const username = document.getElementById('loginUsername').value;
  const password = document.getElementById('loginPassword').value;
  const errDiv = document.getElementById('loginError');

  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });

    if (res.ok) {
      const data = await res.json();
      localStorage.setItem('catan_token', data.token);
      document.getElementById('loginModal').classList.remove('active');
      await fetchCurrentUser();
      await updateDashboard();
    } else {
      const err = await res.json();
      errDiv.innerText = err.error || 'Login failed';
      errDiv.style.display = 'block';
    }
  } catch (err) {
    errDiv.innerText = 'Network error during login';
    errDiv.style.display = 'block';
  }
}

async function handleRegisterSubmit(e) {
  e.preventDefault();
  const username = document.getElementById('registerUsername').value;
  const password = document.getElementById('registerPassword').value;
  const linkType = document.querySelector('input[name="linkType"]:checked').value;
  const errDiv = document.getElementById('registerError');

  const bodyData = { username, password };
  if (linkType === 'existing') {
    bodyData.playerId = document.getElementById('registerPlayerSelect').value;
    if (!bodyData.playerId) {
      errDiv.innerText = 'Please select a player to link to';
      errDiv.style.display = 'block';
      return;
    }
  } else {
    bodyData.newPlayerName = document.getElementById('registerPlayerName').value;
    if (!bodyData.newPlayerName || !bodyData.newPlayerName.trim()) {
      errDiv.innerText = 'Please enter a name for the new player';
      errDiv.style.display = 'block';
      return;
    }
  }

  try {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(bodyData)
    });

    if (res.ok) {
      const data = await res.json();
      localStorage.setItem('catan_token', data.token);
      document.getElementById('registerModal').classList.remove('active');
      await fetchCurrentUser();
      await updateDashboard();
    } else {
      const err = await res.json();
      errDiv.innerText = err.error || 'Registration failed';
      errDiv.style.display = 'block';
    }
  } catch (err) {
    errDiv.innerText = 'Network error during registration';
    errDiv.style.display = 'block';
  }
}

async function handleLogout() {
  const token = localStorage.getItem('catan_token');
  if (token) {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
    } catch (e) {
      console.error('Error invalidating session on server:', e);
    }
  }
  localStorage.removeItem('catan_token');
  currentUser = null;
  renderAuthBar();
  await updateDashboard();
}

async function handleTilePreferenceChange(e) {
  const tilePreference = e.target.value;
  const token = localStorage.getItem('catan_token');
  if (!token) return;

  try {
    const res = await fetch('/api/auth/profile/tile', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ tilePreference })
    });

    if (res.ok) {
      const data = await res.json();
      currentUser.user.tilePreference = data.user.tilePreference;
      await updateDashboard();
    } else {
      alert('Failed to update tile preference');
    }
  } catch (err) {
    console.error('Error updating tile preference:', err);
  }
}

async function populateUnlinkedPlayers() {
  const select = document.getElementById('registerPlayerSelect');
  if (!select) return;

  try {
    const res = await fetch('/api/auth/unlinked-players');
    const players = await res.json();

    select.innerHTML = '<option value="">-- Select Player --</option>' +
      players.map(p => `<option value="${p.id}">${escapeHtml(p.name)}</option>`).join('');
  } catch (err) {
    console.error('Error fetching unlinked players:', err);
  }
}

// --- LINEAGE VISUALIZER ---
document.querySelectorAll('#lineageTabs .tab-btn').forEach(btn => {
  btn.addEventListener('click', (e) => {
    document.querySelectorAll('#lineageTabs .tab-btn').forEach(b => b.classList.remove('active'));
    e.target.classList.add('active');
    renderLineage(e.target.dataset.div);
  });
});

async function renderLineage(division) {
  const container = document.getElementById('lineageContainer');
  const svg = document.getElementById('lineageSvg');
  // Clear nodes, paths, and roads
  container.querySelectorAll('.lineage-node').forEach(n => n.remove());
  container.querySelectorAll('.lineage-road').forEach(r => r.remove());
  svg.querySelectorAll('.lineage-path').forEach(p => p.remove());
  svg.style.display = 'none'; // Hide SVG entirely — we use road PNGs now

  try {
    const res = await fetch(`/api/crowns/timeline/${division}?season=${encodeURIComponent(activeSeason)}`);
    const data = await res.json();
    const timeline = data.timeline || [];

    // Chronological order: oldest left -> newest right
    timeline.sort((a, b) => new Date(a.playedAt) - new Date(b.playedAt));

    if (timeline.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'lineage-node node-main';
      empty.style.top = '140px';
      empty.style.left = '50%';
      empty.innerHTML = `<div class="node-name">No Matches</div>`;
      container.appendChild(empty);
      container.style.width = '100%';
      return;
    }

    const mainY = 175;     // Baseline Y for Winner & Unification cities/metros
    const mainXStep = 180; // STRICT CONSTANT X-step between main champion nodes!

    const nodes = [];
    const connections = [];

    // 1. Separate main champion matches vs interim-only matches
    const mainMatches = [];
    const interimMatchMap = new Map();

    let currentMainIdx = 0;
    timeline.forEach(match => {
      const isUnification = match.interimHolderBefore && !match.interimHolderAfter && match.crownChallenged;
      const isMain = match.crownChallenged || match.crownDefended || isUnification;
      const isInterim = match.interimUpdated && match.interimHolderAfter;

      if (isMain) {
        mainMatches.push({ match, mainIdx: currentMainIdx });
        currentMainIdx++;
      } else if (isInterim) {
        const key = currentMainIdx - 1 >= 0 ? currentMainIdx - 1 : 0;
        if (!interimMatchMap.has(key)) {
          interimMatchMap.set(key, []);
        }
        interimMatchMap.get(key).push(match);
      }
    });

    let maxContentX = 200;

    if (mainMatches.length === 0) {
      // Only interim matches exist
      let currentX = 80;
      let lastNode = null;
      timeline.forEach(match => {
        const interimNode = createLineageNode(match, 'interim', currentX, 60);
        container.appendChild(interimNode);
        nodes.push({ id: interimNode.dataset.id, el: interimNode });
        if (lastNode) {
          connections.push({ from: lastNode.dataset.id, to: interimNode.dataset.id });
        }
        lastNode = interimNode;
        currentX += 140;
      });
      maxContentX = currentX;
    } else {
      // 2. Render Main Matches at STRICT constant mainXStep spacing!
      let lastMainNodeObj = null;

      for (let k = 0; k < mainMatches.length; k++) {
        const { match, mainIdx } = mainMatches[k];
        const isDefense = match.crownDefended;
        const nodeType = isDefense ? 'defense' : 'main';
        const mainX = 80 + mainIdx * mainXStep;
        const mainNode = createLineageNode(match, nodeType, mainX, mainY);
        container.appendChild(mainNode);
        nodes.push({ id: mainNode.dataset.id, el: mainNode });

        if (lastMainNodeObj) {
          connections.push({ from: lastMainNodeObj.el.dataset.id, to: mainNode.dataset.id });
        }

        // Check for interim matches that occurred after lastMainNodeObj before this mainNode
        const prevInterims = interimMatchMap.get(k - 1) || [];
        if (prevInterims.length > 0 && lastMainNodeObj) {
          const M = prevInterims.length;
          const startX = lastMainNodeObj.x;
          const endX = mainX;
          let lastBranchNodeId = lastMainNodeObj.el.dataset.id;

          prevInterims.forEach((intMatch, i) => {
            const coords = getInterimShapeCoords(M, i, startX, endX, mainY);
            const intNode = createLineageNode(intMatch, 'interim', coords.x, coords.y);
            container.appendChild(intNode);
            nodes.push({ id: intNode.dataset.id, el: intNode });

            connections.push({ from: lastBranchNodeId, to: intNode.dataset.id });
            lastBranchNodeId = intNode.dataset.id;
          });

          // Loop back from last interim to the current main node (unification or main fight)
          connections.push({ from: lastBranchNodeId, to: mainNode.dataset.id });
        }

        lastMainNodeObj = { el: mainNode, x: mainX, match };
        maxContentX = mainX;
      }

      // Check for trailing interim matches after the latest main match
      const trailingInterims = interimMatchMap.get(mainMatches.length - 1) || [];
      if (trailingInterims.length > 0 && lastMainNodeObj) {
        let lastBranchNodeId = lastMainNodeObj.el.dataset.id;
        let intX = lastMainNodeObj.x + 140;

        trailingInterims.forEach(intMatch => {
          const intNode = createLineageNode(intMatch, 'interim', intX, 60);
          container.appendChild(intNode);
          nodes.push({ id: intNode.dataset.id, el: intNode });

          connections.push({ from: lastBranchNodeId, to: intNode.dataset.id });
          lastBranchNodeId = intNode.dataset.id;
          intX += 140;
        });
        maxContentX = intX;
      }
    }

    // Size container to accommodate full horizontal width
    const contentWidth = Math.max(container.parentElement.clientWidth || 800, maxContentX + 100);
    container.style.width = contentWidth + 'px';
    container.style.height = '300px';

    setTimeout(() => drawArrows(connections, nodes, svg), 100);

  } catch (err) {
    console.error('Failed to load lineage', err);
  }
}

function getInterimShapeCoords(M, i, startX, endX, mainY) {
  if (M === 1) {
    // 1 Interim -> Triangle (3-gon with main line base, legs ~166px)
    return {
      x: (startX + endX) / 2,
      y: mainY - 140
    };
  } else if (M === 2) {
    // 2 Interims -> Square / Rectangle arch (4-gon with main line base)
    return {
      x: i === 0 ? startX : endX,
      y: mainY - 140
    };
  } else if (M === 3) {
    // 3 Interims -> Pentagon arch (5-gon with main line base)
    if (i === 0) return { x: startX, y: mainY - 90 };
    if (i === 1) return { x: (startX + endX) / 2, y: mainY - 145 };
    return { x: endX, y: mainY - 90 };
  } else if (M === 4) {
    // 4 Interims -> Hexagon arch (6-gon with main line base)
    if (i === 0) return { x: startX, y: mainY - 65 };
    if (i === 1) return { x: startX + 0.28 * (endX - startX), y: mainY - 130 };
    if (i === 2) return { x: startX + 0.72 * (endX - startX), y: mainY - 130 };
    return { x: endX, y: mainY - 65 };
  } else {
    // M >= 5 -> Arch semi-circle formula
    const theta = ((i + 1) / (M + 1)) * Math.PI;
    const cx = (startX + endX) / 2;
    const radiusX = (endX - startX) / 2;
    const radiusY = 135;
    return {
      x: cx - radiusX * Math.cos(theta),
      y: mainY - radiusY * Math.sin(theta)
    };
  }
}

function createLineageNode(match, type, x, y) {
  const node = document.createElement('div');
  const dateStr = new Date(match.playedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

  if (type === 'defense') {
    node.className = 'lineage-node node-defense';
    node.dataset.id = 'main_' + match.id;
    const hp = match.placements.find(p => p.playerId === match.crownHolderAfter);
    const holderName = hp ? hp.playerName : 'Champ';
    node.innerHTML = `
      <img src="images/metro.png" alt="Defense" class="piece-img">
      <div class="node-name">${escapeHtml(holderName)}</div>
      <div class="node-date">${dateStr}</div>
    `;
  } else if (type === 'main' || type === 'unification') {
    node.className = 'lineage-node node-main';
    node.dataset.id = 'main_' + match.id;
    const hp = match.placements.find(p => p.playerId === match.crownHolderAfter);
    const holderName = hp ? hp.playerName : 'Champ';
    node.innerHTML = `
      <img src="images/city.png" alt="Champion" class="piece-img">
      <div class="node-name">${escapeHtml(holderName)}</div>
      <div class="node-date">${dateStr}</div>
    `;
  } else {
    node.className = 'lineage-node node-interim';
    node.dataset.id = 'interim_' + match.id;
    const ip = match.placements.find(p => p.playerId === match.interimHolderAfter);
    const holderName = ip ? ip.playerName : 'Interim';
    node.innerHTML = `
      <img src="images/settlement.png" alt="Interim" class="piece-img">
      <div class="node-name">${escapeHtml(holderName)}</div>
      <div class="node-date">${dateStr}</div>
    `;
  }

  node.style.top = y + 'px';
  node.style.left = x + 'px';
  return node;
}

function drawArrows(connections, nodes, svg) {
  const container = document.getElementById('lineageContainer');
  // Remove old roads
  container.querySelectorAll('.lineage-road').forEach(r => r.remove());

  connections.forEach(conn => {
    const fromNode = nodes.find(n => n.id === conn.from);
    const toNode = nodes.find(n => n.id === conn.to);

    if (fromNode && toNode) {
      // Nodes use transform: translate(-50%, -50%) so their center is at (left, top)
      const startX = fromNode.el.offsetLeft;
      const startY = fromNode.el.offsetTop;
      const endX = toNode.el.offsetLeft;
      const endY = toNode.el.offsetTop;

      const dx = endX - startX;
      const dy = endY - startY;
      const length = Math.sqrt(dx * dx + dy * dy);

      if (length === 0) return;

      let angle = Math.atan2(dy, dx) * (180 / Math.PI);

      // Keep the road upright so the shadow is always on the bottom
      if (angle > 90) {
        angle -= 180;
      } else if (angle < -90) {
        angle += 180;
      }

      // Always place exactly 2 roads with a fixed offset from the nodes (48px)
      // so road-to-node spacing is 100% consistent across every connection!
      const roadCount = 2;
      const nodeOffset = Math.min(48, length * 0.35);
      const startDist = nodeOffset;
      const spacingBetweenRoads = length - (2 * nodeOffset);

      for (let i = 0; i < roadCount; i++) {
        const dist = startDist + (i * spacingBetweenRoads);
        const ratio = dist / length;

        const roadX = startX + dx * ratio;
        const roadY = startY + dy * ratio;

        const roadEl = document.createElement('div');
        roadEl.className = 'lineage-road';
        roadEl.innerHTML = `<img src="images/road.png" alt="road">`;
        roadEl.style.left = roadX + 'px';
        roadEl.style.top = roadY + 'px';
        roadEl.style.transform = `translate(-50%, -50%) rotate(${angle}deg)`;

        container.appendChild(roadEl);
      }
    }
  });
}

// --- ADMIN EDIT MATCH MODAL ---
let editMatchDraftPlacements = [];

function formatDateTimeLocal(isoString) {
  const d = isoString ? new Date(isoString) : new Date();
  if (isNaN(d.getTime())) return '';
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function initEditMatchModal() {
  const modal = document.getElementById('editMatchModal');
  const closeBtn = document.getElementById('closeEditMatchModal');
  const cancelBtn = document.getElementById('cancelEditMatchBtn');
  const deleteFromEditBtn = document.getElementById('deleteMatchFromEditBtn');
  const divisionSelect = document.getElementById('editDivisionSelect');
  const modeDetailed = document.getElementById('editModeDetailed');
  const modeSimple = document.getElementById('editModeSimple');
  const form = document.getElementById('editMatchForm');

  if (!modal || !form) return;

  const closeModal = () => modal.classList.remove('active');

  if (closeBtn) closeBtn.addEventListener('click', closeModal);
  if (cancelBtn) cancelBtn.addEventListener('click', closeModal);
  if (deleteFromEditBtn) {
    deleteFromEditBtn.addEventListener('click', () => {
      const matchId = document.getElementById('editMatchId').value;
      if (matchId) openDeleteMatchModal(matchId);
    });
  }
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });

  if (divisionSelect) {
    divisionSelect.addEventListener('change', () => {
      captureEditPlacementDraft();
      renderEditPlacementRows(editMatchDraftPlacements);
    });
  }
  if (modeDetailed) {
    modeDetailed.addEventListener('change', () => {
      captureEditPlacementDraft();
      renderEditPlacementRows(editMatchDraftPlacements);
    });
  }
  if (modeSimple) {
    modeSimple.addEventListener('change', () => {
      captureEditPlacementDraft();
      renderEditPlacementRows(editMatchDraftPlacements);
    });
  }

  const editInterimCheckbox = document.getElementById('editIsInterimMatch');
  const editVacantCheckbox = document.getElementById('editIsVacantMatch');
  if (editInterimCheckbox && editVacantCheckbox) {
    editInterimCheckbox.addEventListener('change', () => {
      if (editInterimCheckbox.checked) editVacantCheckbox.checked = false;
    });
    editVacantCheckbox.addEventListener('change', () => {
      if (editVacantCheckbox.checked) editInterimCheckbox.checked = false;
    });
  }

  form.addEventListener('submit', handleEditMatchSubmit);
}

function openEditMatchModal(matchId) {
  if (!isCurrentUserAdmin()) return;

  const match = matchesList.find(m => m.id === matchId);
  if (!match) return;

  const modal = document.getElementById('editMatchModal');
  const errorDiv = document.getElementById('editMatchError');
  const matchIdInput = document.getElementById('editMatchId');
  const divisionSelect = document.getElementById('editDivisionSelect');
  const modeDetailed = document.getElementById('editModeDetailed');
  const modeSimple = document.getElementById('editModeSimple');
  const dateInput = document.getElementById('editMatchDate');

  if (!modal) return;

  if (errorDiv) {
    errorDiv.style.display = 'none';
    errorDiv.textContent = '';
  }

  matchIdInput.value = match.id;
  divisionSelect.value = String(match.division || 4);

  if (match.isSimpleMatch) {
    modeSimple.checked = true;
  } else {
    modeDetailed.checked = true;
  }

  dateInput.value = formatDateTimeLocal(match.playedAt);

  const editInterimCheckbox = document.getElementById('editIsInterimMatch');
  const editVacantCheckbox = document.getElementById('editIsVacantMatch');
  if (editInterimCheckbox) editInterimCheckbox.checked = Boolean(match.isInterimMatch);
  if (editVacantCheckbox) editVacantCheckbox.checked = Boolean(match.isVacantMatch);

  editMatchDraftPlacements = [...(match.placements || [])]
    .sort((a, b) => (a.place || 99) - (b.place || 99))
    .map(p => ({ ...p }));

  renderEditPlacementRows(editMatchDraftPlacements);
  modal.classList.add('active');
}

function captureEditPlacementDraft() {
  const rows = document.querySelectorAll('#editPlacementInputsContainer .edit-placement-row');
  if (rows.length === 0) return;

  const captured = [];
  rows.forEach((row, idx) => {
    const prev = editMatchDraftPlacements[idx] || {};
    const select = row.querySelector('.edit-player-select');
    const playerId = select ? select.value : (prev.playerId || '');
    const playerName = select && select.selectedIndex >= 0 && select.value
      ? select.options[select.selectedIndex].text
      : (prev.playerName || '');

    const placeSelect = row.querySelector('.edit-place-select');
    const vpInput = row.querySelector('.edit-vp-input');
    const settlementsInput = row.querySelector('.edit-settlements-input');
    const citiesInput = row.querySelector('.edit-cities-input');
    const metropolisInput = row.querySelector('.edit-metropolis-input');
    const roadCheckbox = row.querySelector('.edit-longest-road-checkbox');

    if (vpInput) {
      const vpVal = vpInput.value;
      const setVal = settlementsInput.value;
      const cityVal = citiesInput.value;
      const metroVal = metropolisInput.value;
      const hasStats = setVal !== '' || cityVal !== '' || metroVal !== '' || roadCheckbox.checked;

      captured.push({
        playerId,
        playerName,
        place: placeSelect ? parseInt(placeSelect.value, 10) : (idx + 1),
        victoryPoints: vpVal !== '' ? parseInt(vpVal, 10) : null,
        settlements: hasStats ? (parseInt(setVal, 10) || 0) : null,
        cities: hasStats ? (parseInt(cityVal, 10) || 0) : null,
        metropolis: hasStats ? (parseInt(metroVal, 10) || 0) : null,
        longestRoad: hasStats ? roadCheckbox.checked : null
      });
    } else {
      captured.push({
        ...prev,
        playerId,
        playerName,
        place: idx === 0 ? 1 : (prev.place && prev.place > 1 ? prev.place : 2)
      });
    }
  });

  editMatchDraftPlacements = captured;
}

function autoRankEditPlacementsByVp() {
  const rows = Array.from(document.querySelectorAll('#editPlacementInputsContainer .edit-placement-row'));
  if (rows.length === 0) return;

  const parsed = rows.map((row, idx) => {
    const vpInput = row.querySelector('.edit-vp-input');
    const placeSelect = row.querySelector('.edit-place-select');
    if (!vpInput || vpInput.value === '' || !placeSelect) return null;
    const vp = parseInt(vpInput.value, 10);
    if (isNaN(vp)) return null;
    return { idx, vp, placeSelect };
  });

  if (parsed.some(item => item === null)) return;

  const sorted = [...parsed].sort((a, b) => b.vp - a.vp);
  let currentRank = 1;
  sorted.forEach((item, i) => {
    if (i > 0 && item.vp < sorted[i - 1].vp) {
      currentRank = i + 1;
    }
    item.placeSelect.value = String(currentRank);
  });
}

function renderEditPlacementRows(seedPlacements = []) {
  const div = parseInt(document.getElementById('editDivisionSelect').value, 10);
  const container = document.getElementById('editPlacementInputsContainer');
  const isSimpleMode = document.getElementById('editModeSimple').checked;
  if (!container) return;

  container.innerHTML = '';

  const header = document.createElement('div');
  header.className = 'edit-placement-header';

  if (isSimpleMode) {
    header.innerHTML = `
      <span>Role</span>
      <span>Player</span>
    `;
    header.style.gridTemplateColumns = '1fr 2fr';
    header.style.minWidth = '0';
  } else {
    header.innerHTML = `
      <span>Place</span>
      <span>Player</span>
      <span title="Victory Points">VP</span>
      <span title="Settlements">Settlements</span>
      <span title="Cities">Cities</span>
      <span title="Metropolis">Metro</span>
      <span title="Longest Road">Road</span>
    `;
  }
  container.appendChild(header);

  for (let i = 0; i < div; i++) {
    const p = seedPlacements[i] || {};
    const row = document.createElement('div');
    row.className = 'edit-placement-row';

    if (isSimpleMode) {
      row.style.gridTemplateColumns = '1fr 2fr';
      row.style.minWidth = '0';
      const roleLabel = document.createElement('div');
      roleLabel.className = 'rank-label';
      roleLabel.innerText = i === 0 ? 'Winner' : 'Participant';
      row.appendChild(roleLabel);
    } else {
      const placeSelect = document.createElement('select');
      placeSelect.className = 'edit-place-select';
      for (let rank = 1; rank <= div; rank++) {
        const opt = document.createElement('option');
        opt.value = String(rank);
        opt.textContent = `${rank}${getOrdinal(rank)}`;
        placeSelect.appendChild(opt);
      }
      const defaultRank = p.place !== undefined && p.place !== null ? Math.min(Math.max(1, parseInt(p.place, 10) || (i + 1)), div) : (i + 1);
      placeSelect.value = String(defaultRank);
      row.appendChild(placeSelect);
    }

    const playerSelect = document.createElement('select');
    playerSelect.className = 'edit-player-select';
    playerSelect.required = true;
    playerSelect.innerHTML = '<option value="">-- Player --</option>' +
      playersList.map(pl => `<option value="${escapeHtml(pl.id)}">${escapeHtml(pl.name)}</option>`).join('');

    if (p.playerId || p.playerName) {
      const matched = playersList.find(pl =>
        (p.playerId && pl.id === p.playerId) ||
        (p.playerName && pl.name.toLowerCase() === p.playerName.toLowerCase())
      );
      if (matched) {
        playerSelect.value = matched.id;
      } else if (p.playerId && p.playerName) {
        const fallbackOpt = document.createElement('option');
        fallbackOpt.value = p.playerId;
        fallbackOpt.textContent = p.playerName;
        playerSelect.appendChild(fallbackOpt);
        playerSelect.value = p.playerId;
      }
    }
    row.appendChild(playerSelect);

    if (!isSimpleMode) {
      const vpInput = document.createElement('input');
      vpInput.type = 'number';
      vpInput.placeholder = 'VP';
      vpInput.min = '0';
      vpInput.max = '30';
      vpInput.className = 'edit-vp-input';
      if (p.victoryPoints !== null && p.victoryPoints !== undefined) {
        vpInput.value = String(p.victoryPoints);
      }
      vpInput.addEventListener('input', autoRankEditPlacementsByVp);

      const settlementsInput = document.createElement('input');
      settlementsInput.type = 'number';
      settlementsInput.placeholder = 'Set';
      settlementsInput.min = '0';
      settlementsInput.max = '10';
      settlementsInput.className = 'edit-settlements-input';
      if (p.settlements !== null && p.settlements !== undefined) {
        settlementsInput.value = String(p.settlements);
      }

      const citiesInput = document.createElement('input');
      citiesInput.type = 'number';
      citiesInput.placeholder = 'City';
      citiesInput.min = '0';
      citiesInput.max = '10';
      citiesInput.className = 'edit-cities-input';
      if (p.cities !== null && p.cities !== undefined) {
        citiesInput.value = String(p.cities);
      }

      const metropolisInput = document.createElement('input');
      metropolisInput.type = 'number';
      metropolisInput.placeholder = 'Metro';
      metropolisInput.min = '0';
      metropolisInput.max = '5';
      metropolisInput.className = 'edit-metropolis-input';
      if (p.metropolis !== null && p.metropolis !== undefined) {
        if (typeof p.metropolis === 'boolean') {
          metropolisInput.value = p.metropolis ? '1' : '0';
        } else {
          metropolisInput.value = String(p.metropolis);
        }
      }

      const longestRoadCheckbox = document.createElement('input');
      longestRoadCheckbox.type = 'checkbox';
      longestRoadCheckbox.className = 'edit-longest-road-checkbox';
      longestRoadCheckbox.checked = Boolean(p.longestRoad);

      row.appendChild(vpInput);
      row.appendChild(settlementsInput);
      row.appendChild(citiesInput);
      row.appendChild(metropolisInput);
      row.appendChild(longestRoadCheckbox);
    }

    container.appendChild(row);
  }
}

async function handleEditMatchSubmit(e) {
  e.preventDefault();
  if (!isCurrentUserAdmin()) return;

  const errorDiv = document.getElementById('editMatchError');
  const saveBtn = document.getElementById('saveEditMatchBtn');
  const showEditError = (msg) => {
    if (errorDiv) {
      errorDiv.textContent = msg;
      errorDiv.style.display = 'block';
    }
  };

  if (errorDiv) {
    errorDiv.style.display = 'none';
    errorDiv.textContent = '';
  }

  const matchId = document.getElementById('editMatchId').value;
  const division = parseInt(document.getElementById('editDivisionSelect').value, 10);
  const isSimpleMatch = document.getElementById('editModeSimple').checked;
  const dateVal = document.getElementById('editMatchDate').value;
  const rows = document.querySelectorAll('#editPlacementInputsContainer .edit-placement-row');

  if (!dateVal) {
    showEditError('Please specify the date and time played.');
    return;
  }

  const playedAtDate = new Date(dateVal);
  if (isNaN(playedAtDate.getTime())) {
    showEditError('Invalid date and time format.');
    return;
  }

  const placements = [];
  const chosenPlayerIds = new Set();

  for (let i = 0; i < rows.length; i++) {
    const select = rows[i].querySelector('.edit-player-select');
    const playerId = select ? select.value : '';
    const playerName = select && select.selectedIndex >= 0 ? select.options[select.selectedIndex].text : '';

    if (!playerId) {
      showEditError('Please assign a player to all placements.');
      return;
    }
    if (chosenPlayerIds.has(playerId)) {
      showEditError('Each player can only be assigned to one placement per match.');
      return;
    }
    chosenPlayerIds.add(playerId);

    if (isSimpleMatch) {
      placements.push({
        playerId,
        playerName,
        place: i === 0 ? 1 : 2,
        victoryPoints: null,
        settlements: null,
        cities: null,
        metropolis: null,
        longestRoad: null
      });
    } else {
      const placeVal = parseInt(rows[i].querySelector('.edit-place-select').value, 10);
      const vpVal = rows[i].querySelector('.edit-vp-input').value;
      const settlementsVal = rows[i].querySelector('.edit-settlements-input').value;
      const citiesVal = rows[i].querySelector('.edit-cities-input').value;
      const metropolisVal = rows[i].querySelector('.edit-metropolis-input').value;
      const longestRoadChecked = rows[i].querySelector('.edit-longest-road-checkbox').checked;

      const hasStats = settlementsVal !== '' || citiesVal !== '' || metropolisVal !== '' || longestRoadChecked;

      placements.push({
        playerId,
        playerName,
        place: placeVal,
        victoryPoints: vpVal !== '' ? parseInt(vpVal, 10) : null,
        settlements: hasStats ? (parseInt(settlementsVal, 10) || 0) : null,
        cities: hasStats ? (parseInt(citiesVal, 10) || 0) : null,
        metropolis: hasStats ? (parseInt(metropolisVal, 10) || 0) : null,
        longestRoad: hasStats ? longestRoadChecked : null
      });
    }
  }

  if (!isSimpleMatch) {
    const firstPlaceCount = placements.filter(p => p.place === 1).length;
    if (firstPlaceCount !== 1) {
      showEditError('Exactly one player must be assigned 1st place (Winner).');
      return;
    }
    placements.sort((a, b) => a.place - b.place || (b.victoryPoints || 0) - (a.victoryPoints || 0));
  }

  const token = localStorage.getItem('catan_token');
  if (!token) {
    showEditError('Admin authentication required.');
    return;
  }

  const isInterimMatch = !!(document.getElementById('editIsInterimMatch') && document.getElementById('editIsInterimMatch').checked);
  const isVacantMatch = !!(document.getElementById('editIsVacantMatch') && document.getElementById('editIsVacantMatch').checked);

  if (saveBtn) {
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving...';
  }

  try {
    const res = await fetch(`/api/matches/${encodeURIComponent(matchId)}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        division,
        placements,
        playedAt: playedAtDate.toISOString(),
        isSimpleMatch,
        isInterimMatch,
        isVacantMatch
      })
    });

    if (!res.ok) {
      const errData = await res.json();
      showEditError(errData.error || 'Failed to update match.');
      return;
    }

    document.getElementById('editMatchModal').classList.remove('active');
    await updateDashboard();
  } catch (err) {
    showEditError('Network error while updating match.');
  } finally {
    if (saveBtn) {
      saveBtn.disabled = false;
      saveBtn.textContent = 'Save Changes';
    }
  }
}

// --- ADMIN DELETE MATCH MODAL ---
function initDeleteMatchModal() {
  const modal = document.getElementById('deleteMatchModal');
  const closeBtn = document.getElementById('closeDeleteMatchModal');
  const cancelBtn = document.getElementById('cancelDeleteMatchBtn');
  const confirmBtn = document.getElementById('confirmDeleteMatchBtn');

  if (!modal) return;

  const closeModal = () => modal.classList.remove('active');

  if (closeBtn) closeBtn.addEventListener('click', closeModal);
  if (cancelBtn) cancelBtn.addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });
  if (confirmBtn) confirmBtn.addEventListener('click', handleConfirmDeleteMatch);
}

function openDeleteMatchModal(matchId) {
  if (!isCurrentUserAdmin()) return;

  const match = matchesList.find(m => m.id === matchId);
  if (!match) return;

  const modal = document.getElementById('deleteMatchModal');
  const errorDiv = document.getElementById('deleteMatchError');
  const summaryEl = document.getElementById('deleteMatchSummary');
  const idInput = document.getElementById('deleteMatchId');

  if (!modal || !idInput) return;

  if (errorDiv) {
    errorDiv.style.display = 'none';
    errorDiv.textContent = '';
  }

  const dateStr = new Date(match.playedAt).toLocaleDateString('en-US', {
    year: 'numeric', month: 'short', day: 'numeric'
  });
  const winner = (match.placements || []).find(p => p.place === 1);
  const winnerName = winner ? winner.playerName : 'Unknown';

  idInput.value = match.id;
  if (summaryEl) {
    summaryEl.textContent = `${match.division}-Player Match on ${dateStr} — Winner: ${winnerName}`;
  }
  modal.classList.add('active');
}

async function handleConfirmDeleteMatch() {
  if (!isCurrentUserAdmin()) return;

  const matchId = document.getElementById('deleteMatchId').value;
  const errorDiv = document.getElementById('deleteMatchError');
  const confirmBtn = document.getElementById('confirmDeleteMatchBtn');

  const showDeleteError = (msg) => {
    if (errorDiv) {
      errorDiv.textContent = msg;
      errorDiv.style.display = 'block';
    }
  };

  if (errorDiv) {
    errorDiv.style.display = 'none';
    errorDiv.textContent = '';
  }

  const token = localStorage.getItem('catan_token');
  if (!token) {
    showDeleteError('Admin authentication required.');
    return;
  }

  if (confirmBtn) {
    confirmBtn.disabled = true;
    confirmBtn.textContent = 'Deleting...';
  }

  try {
    const res = await fetch(`/api/matches/${encodeURIComponent(matchId)}`, {
      method: 'DELETE',
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    if (!res.ok) {
      const errData = await res.json();
      showDeleteError(errData.error || 'Failed to delete match.');
      return;
    }

    document.getElementById('deleteMatchModal').classList.remove('active');
    const editModal = document.getElementById('editMatchModal');
    if (editModal) editModal.classList.remove('active');
    await updateDashboard();
  } catch (err) {
    showDeleteError('Network error while deleting match.');
  } finally {
    if (confirmBtn) {
      confirmBtn.disabled = false;
      confirmBtn.textContent = 'Delete Match';
    }
  }
}

// --- PLAYER PICTURE MODAL (Self for logged-in user, Any player for Admin) ---
function initPlayerPhotoModal() {
  const modal = document.getElementById('playerPhotoModal');
  const closeBtn = document.getElementById('closePlayerPhotoModal');
  const cancelBtn = document.getElementById('cancelPlayerPhotoBtn');
  const clearBtn = document.getElementById('clearPlayerPhotoBtn');
  const adminBtn = document.getElementById('adminManagePlayerPhotosBtn');
  const targetSelect = document.getElementById('playerPhotoTargetSelect');
  const fileInput = document.getElementById('playerPhotoFileInput');
  const fileLabel = document.getElementById('playerPhotoFileNameLabel');
  const gallerySelect = document.getElementById('playerPhotoGallerySelect');
  const form = document.getElementById('playerPhotoForm');

  if (!modal || !form) return;

  const closeModal = () => modal.classList.remove('active');
  if (closeBtn) closeBtn.addEventListener('click', closeModal);
  if (cancelBtn) cancelBtn.addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });

  if (adminBtn) {
    adminBtn.addEventListener('click', () => openPlayerPhotoModal());
  }

  if (targetSelect) {
    targetSelect.addEventListener('change', () => {
      if (fileInput) fileInput.value = '';
      if (fileLabel) fileLabel.textContent = 'No file chosen';
      syncPlayerPhotoSelectionFromPlayer(targetSelect.value);
    });
  }

  if (fileInput) {
    fileInput.addEventListener('change', async () => {
      const file = fileInput.files[0];
      if (fileLabel) fileLabel.textContent = file ? file.name : 'No file chosen';
      if (file) {
        if (gallerySelect) gallerySelect.value = '';
        try {
          const previewData = await readFileAsBase64(file);
          updatePlayerPhotoPreviewUi(previewData);
        } catch (err) {
          updatePlayerPhotoPreviewUi('');
        }
      }
    });
  }

  if (gallerySelect) {
    gallerySelect.addEventListener('change', () => {
      if (gallerySelect.value) {
        if (fileInput) fileInput.value = '';
        if (fileLabel) fileLabel.textContent = 'No file chosen';
        updatePlayerPhotoPreviewUi(gallerySelect.value);
      } else {
        const pid = getActivePlayerPhotoTargetId();
        syncPlayerPhotoSelectionFromPlayer(pid);
      }
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener('click', handleClearPlayerPhoto);
  }

  form.addEventListener('submit', handlePlayerPhotoSubmit);
}

function getActivePlayerPhotoTargetId() {
  if (!currentUser || !currentUser.user) return null;
  if (currentUser.user.isAdmin) {
    const select = document.getElementById('playerPhotoTargetSelect');
    return select ? select.value : null;
  }
  return currentUser.user.playerId || null;
}

function updatePlayerPhotoPreviewUi(url) {
  const imgEl = document.getElementById('playerPhotoPreviewImg');
  const emptyEl = document.getElementById('playerPhotoEmptyMsg');
  if (!imgEl || !emptyEl) return;

  if (url) {
    imgEl.src = url;
    imgEl.style.display = 'block';
    emptyEl.style.display = 'none';
  } else {
    imgEl.src = '';
    imgEl.style.display = 'none';
    emptyEl.style.display = 'block';
  }
}

function syncPlayerPhotoSelectionFromPlayer(playerId) {
  const gallerySelect = document.getElementById('playerPhotoGallerySelect');
  const player = playersList.find(p => p.id === playerId);
  const photoUrl = player && player.photoUrl ? player.photoUrl : '';

  if (gallerySelect) {
    const hasOpt = Array.from(gallerySelect.options).some(o => o.value === photoUrl);
    gallerySelect.value = hasOpt ? photoUrl : '';
  }
  updatePlayerPhotoPreviewUi(photoUrl);
}

async function openPlayerPhotoModal(preferredPlayerId = null) {
  if (!currentUser || !currentUser.user) return;
  const user = currentUser.user;
  const isAdmin = !!user.isAdmin;

  if (!isAdmin && !user.playerId) return;

  const modal = document.getElementById('playerPhotoModal');
  const errorDiv = document.getElementById('playerPhotoError');
  const successDiv = document.getElementById('playerPhotoSuccess');
  const selectGroup = document.getElementById('playerPhotoSelectGroup');
  const staticGroup = document.getElementById('playerPhotoStaticGroup');
  const targetSelect = document.getElementById('playerPhotoTargetSelect');
  const staticNameEl = document.getElementById('playerPhotoStaticName');
  const fileInput = document.getElementById('playerPhotoFileInput');
  const fileLabel = document.getElementById('playerPhotoFileNameLabel');
  const gallerySelect = document.getElementById('playerPhotoGallerySelect');

  if (!modal) return;

  if (errorDiv) {
    errorDiv.style.display = 'none';
    errorDiv.textContent = '';
  }
  if (successDiv) {
    successDiv.style.display = 'none';
    successDiv.textContent = '';
  }
  if (fileInput) fileInput.value = '';
  if (fileLabel) fileLabel.textContent = 'No file chosen';

  if (galleryImages.length === 0) {
    try {
      const gRes = await fetch('/api/gallery');
      galleryImages = await gRes.json();
    } catch (e) { }
  }

  if (gallerySelect) {
    gallerySelect.innerHTML = '<option value="">-- Select from Gallery --</option>';
    galleryImages.forEach(img => {
      const opt = document.createElement('option');
      opt.value = img.imageUrl;
      const descStr = img.description ? ` (${img.description})` : '';
      opt.textContent = `${img.date}${descStr}`;
      gallerySelect.appendChild(opt);
    });
  }

  let initialPlayerId = preferredPlayerId || user.playerId || (playersList[0] ? playersList[0].id : '');

  if (isAdmin) {
    if (selectGroup) selectGroup.style.display = 'flex';
    if (staticGroup) staticGroup.style.display = 'none';
    if (targetSelect) {
      const sortedPlayers = [...playersList].sort((a, b) => a.name.localeCompare(b.name));
      targetSelect.innerHTML = sortedPlayers
        .map(p => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)}</option>`)
        .join('');
      if (initialPlayerId && sortedPlayers.some(p => p.id === initialPlayerId)) {
        targetSelect.value = initialPlayerId;
      } else if (sortedPlayers[0]) {
        initialPlayerId = sortedPlayers[0].id;
        targetSelect.value = initialPlayerId;
      }
    }
  } else {
    if (selectGroup) selectGroup.style.display = 'none';
    if (staticGroup) staticGroup.style.display = 'flex';
    const linked = playersList.find(p => p.id === user.playerId) || currentUser.player;
    if (staticNameEl) {
      staticNameEl.textContent = linked ? linked.name : 'Unknown Player';
    }
  }

  syncPlayerPhotoSelectionFromPlayer(initialPlayerId);
  modal.classList.add('active');
}

async function savePlayerPhotoValue(playerId, payload) {
  const errorDiv = document.getElementById('playerPhotoError');
  const successDiv = document.getElementById('playerPhotoSuccess');
  const saveBtn = document.getElementById('savePlayerPhotoBtn');
  const clearBtn = document.getElementById('clearPlayerPhotoBtn');

  if (errorDiv) {
    errorDiv.style.display = 'none';
    errorDiv.textContent = '';
  }
  if (successDiv) {
    successDiv.style.display = 'none';
    successDiv.textContent = '';
  }

  const token = localStorage.getItem('catan_token');
  if (!token) {
    if (errorDiv) {
      errorDiv.textContent = 'Please log in to update player pictures.';
      errorDiv.style.display = 'block';
    }
    return;
  }

  if (saveBtn) {
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving...';
  }
  if (clearBtn) clearBtn.disabled = true;

  try {
    const res = await fetch(`/api/players/${encodeURIComponent(playerId)}/photo`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify(payload)
    });

    if (!res.ok) {
      const errData = await res.json();
      if (errorDiv) {
        errorDiv.textContent = errData.error || 'Failed to update player picture.';
        errorDiv.style.display = 'block';
      }
      return;
    }

    const data = await res.json();
    await fetchCurrentUser();
    await updateDashboard();
    syncPlayerPhotoSelectionFromPlayer(data.player ? data.player.id : playerId);

    if (successDiv) {
      successDiv.textContent = 'Player picture updated!';
      successDiv.style.display = 'block';
    }
  } catch (err) {
    if (errorDiv) {
      errorDiv.textContent = 'Network error updating player picture.';
      errorDiv.style.display = 'block';
    }
  } finally {
    if (saveBtn) {
      saveBtn.disabled = false;
      saveBtn.textContent = 'Save Picture';
    }
    if (clearBtn) clearBtn.disabled = false;
  }
}

async function handlePlayerPhotoSubmit(e) {
  e.preventDefault();
  const playerId = getActivePlayerPhotoTargetId();
  if (!playerId) return;

  const fileInput = document.getElementById('playerPhotoFileInput');
  const gallerySelect = document.getElementById('playerPhotoGallerySelect');
  const errorDiv = document.getElementById('playerPhotoError');

  const file = fileInput && fileInput.files ? fileInput.files[0] : null;
  if (file) {
    const base64 = await readFileAsBase64(file);
    await savePlayerPhotoValue(playerId, { image: base64 });
    if (fileInput) fileInput.value = '';
    const fileLabel = document.getElementById('playerPhotoFileNameLabel');
    if (fileLabel) fileLabel.textContent = 'No file chosen';
    return;
  }

  const galleryUrl = gallerySelect ? gallerySelect.value : '';
  if (galleryUrl) {
    await savePlayerPhotoValue(playerId, { photoUrl: galleryUrl });
    return;
  }

  if (errorDiv) {
    errorDiv.textContent = 'Please upload an image or pick one from the Gallery.';
    errorDiv.style.display = 'block';
  }
}

async function handleClearPlayerPhoto() {
  const playerId = getActivePlayerPhotoTargetId();
  if (!playerId) return;
  const fileInput = document.getElementById('playerPhotoFileInput');
  const fileLabel = document.getElementById('playerPhotoFileNameLabel');
  if (fileInput) fileInput.value = '';
  if (fileLabel) fileLabel.textContent = 'No file chosen';
  await savePlayerPhotoValue(playerId, { photoUrl: '' });
}
