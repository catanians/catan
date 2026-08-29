let activeTab = 'global';
let activeWinnerTab = 'global';
let playersList = [];
let currentUser = null;
let matchesList = [];
let latestCrowns = [];
let currentLeaderboardStats = [];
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
  initGallery();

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
  await renderCrownsAndLineage();
  await renderMatchHistory();
  renderHexBoard(playersList);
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
  if (sortState.column !== colKey) {
    sortState.column = colKey;
    sortState.direction = colKey === 'name' ? 'asc' : 'desc';
  } else {
    if (colKey === 'name') {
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
    tbody.innerHTML = '<tr><td colspan="12">No matches recorded yet.</td></tr>';
    return;
  }

  const sortedData = sortLeaderboardData(currentLeaderboardStats, sortState.column, sortState.direction);

  tbody.innerHTML = '';
  sortedData.forEach(player => {
    const tr = document.createElement('tr');
    const winRatePct = (player.winRate * 100).toFixed(1) + '%';
    const placementStr = Object.entries(player.placements || {})
      .filter(([place, count]) => count > 0)
      .map(([place, count]) => `${place}${getOrdinal(parseInt(place))}: ${count}`)
      .join(', ');

    tr.innerHTML = `
        <td><strong>${escapeHtml(player.name)}</strong></td>
        <td>${player.totalWins}</td>
        <td>${player.totalLosses}</td>
        <td>${winRatePct}</td>
        <td>${player.currentStreak} (${player.maxStreak})</td>
        <td>${player.avgVps}</td>
        <td>${player.avgMiscPoints}</td>
        <td>${player.avgSettlements}</td>
        <td>${player.avgCities}</td>
        <td>${player.avgMetropolises}</td>
        <td>${player.longestRoadRate}</td>
        <td><small>${placementStr || 'None'}</small></td>
      `;
    tbody.appendChild(tr);
  });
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

async function renderLeaderboard() {
  const endpoint = activeTab === 'global' ? '/api/stats' : `/api/stats/${activeTab}`;
  const tbody = document.getElementById('leaderboardBody');
  tbody.innerHTML = '<tr><td colspan="12">Loading stats...</td></tr>';

  try {
    const res = await fetch(endpoint);
    const data = await res.json();
    currentLeaderboardStats = data.playerStats || [];

    updateSortHeadersUI();
    displayLeaderboardRows();
  } catch (err) {
    tbody.innerHTML = '<tr><td colspan="12">Error loading leaderboards.</td></tr>';
  }
}

async function renderCrownsAndLineage() {
  const crownsContainer = document.getElementById('crownsContainer');
  const timeline = document.getElementById('lineageTimeline');
  crownsContainer.innerHTML = 'Loading crowns...';
  timeline.innerHTML = 'Loading lineage...';

  try {
    const res = await fetch('/api/stats');
    const data = await res.json();

    if (galleryImages.length === 0) {
      try {
        const gRes = await fetch('/api/gallery');
        galleryImages = await gRes.json();
      } catch (e) {}
    }
    if (matchesList.length === 0) {
      try {
        const mRes = await fetch('/api/matches');
        matchesList = await mRes.json();
      } catch (e) {}
    }

    function getPlayerPhotoUrl(playerName) {
      if (!playerName || playerName === 'Vacant') return '';
      const wonMatches = matchesList.filter(m => m.placements[0] && m.placements[0].playerName === playerName);
      wonMatches.sort((a, b) => new Date(b.playedAt) - new Date(a.playedAt));
      for (const m of wonMatches) {
        const photo = galleryImages.find(img => img.matchId === m.id && !img.boardPhoto);
        if (photo) return photo.imageUrl;
      }
      const playedMatches = matchesList.filter(m => m.placements.some(p => p.playerName === playerName));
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
        const photoUrl = crown.customPhotoUrl || getPlayerPhotoUrl(crown.currentHolderName);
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

        if (crown.interimHolderId) {
          const interimPhotoUrl = getPlayerPhotoUrl(crown.interimHolderName);
          const interimPhotoHtml = interimPhotoUrl ? `<div class="crown-photo-container"><img src="${interimPhotoUrl}" class="crown-photo" alt="Interim Champion"></div>` : '';
          
          const interimBadge = document.createElement('div');
          interimBadge.className = 'crown-badge interim-badge';
          interimBadge.innerHTML = `
            ${interimPhotoHtml}
            <img src="images/${crownImg}" alt="Crown" class="scroll-img">
            <div class="victory-card-content">
              <div class="victory-header-square">${div}</div>
              <div class="victory-header-rect">Player Victor (Interim)</div>
              <div class="victory-bottom-text">
                <div class="holder-name interim-text">${escapeHtml(crown.interimHolderName)}</div>
                <div class="defenses-info">${crown.interimConsecutiveWins} Consecutive Win${crown.interimConsecutiveWins !== 1 ? 's' : ''}</div>
              </div>
            </div>
          `;
          crownsContainer.appendChild(interimBadge);
        }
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

  fetch('/api/stats')
    .then(res => res.json())
    .then(data => {
      const stats = data.playerStats;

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

      let totalLandHexes = 19; // Standard Catan board size
      if (stats.length > 19) totalLandHexes = 37;
      if (stats.length > 37) totalLandHexes = 61; // Optional expansion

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

async function renderMatchHistory() {
  const tbody = document.getElementById('matchHistoryBody');
  if (!tbody) return;
  tbody.innerHTML = '<tr><td colspan="6">Loading match history...</td></tr>';

  try {
    const res = await fetch('/api/matches');
    matchesList = await res.json();
    populateGalleryMatchSelect();

    tbody.innerHTML = '';
    if (!matchesList || matchesList.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6">No matches played yet.</td></tr>';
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
      const placementsStr = match.placements
        .sort((a, b) => a.place - b.place)
        .map(p => {
          const stats = [];
          stats.push(`${p.victoryPoints || 13}VP`);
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

      let matchTypeBadge = '';
      if (match.isInterimMatch || (match.interimUpdated && !match.isVacantMatch)) {
        matchTypeBadge = `<span class="badge-interim" title="Interim Match: Winner takes interim belt">Interim</span>`;
      } else if (match.isVacantMatch) {
        matchTypeBadge = `<span class="badge-vacant" title="Vacant Match: Belt holder lost belt, winner takes real belt">Vacant</span>`;
      }

      tr.innerHTML = `
        <td>${dateStr}</td>
        <td>${match.division}-Player${matchTypeBadge}</td>
        <td><strong>${escapeHtml(winnerName)}</strong></td>
        <td style="text-align: left;"><small>${placementsStr}</small></td>
        <td>${photosTdHtml}</td>
        <td>${boardTdHtml}</td>
      `;

      // Bind photo button event
      const photoBtn = tr.querySelector('.match-photo-btn:not(.board-upload-btn)');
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

      tbody.appendChild(tr);
    });

    renderWinnerStats();
  } catch (err) {
    tbody.innerHTML = '<tr><td colspan="6">Error loading match history.</td></tr>';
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

  // Sort matches chronologically desc
  const sorted = [...matchesList].sort((a, b) => new Date(b.playedAt) - new Date(a.playedAt));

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
      const match = matchesList.find(m => m.id === img.matchId);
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
  const match = matchesList.find(m => m.id === matchId);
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
      } catch (e) {}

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
      const match = matchesList.find(m => m.id === matchId);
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
  const match = matchesList.find(m => m.id === matchId);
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
      <button class="auth-btn btn-logout" id="logoutBtn">Logout</button>
    `;

    document.getElementById('tilePrefSelect').addEventListener('change', handleTilePreferenceChange);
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
  const isAdmin = currentUser && currentUser.user && currentUser.user.isAdmin;

  if (matchForm) {
    matchForm.style.display = isAdmin ? 'block' : 'none';
  }
  if (adminNotice) {
    adminNotice.style.display = isAdmin ? 'none' : 'block';
  }
  if (adminPhotoSection) {
    adminPhotoSection.style.display = isAdmin ? 'block' : 'none';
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
    const res = await fetch(`/api/crowns/timeline/${division}`);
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
        const isUnification = match.interimHolderBefore && !match.interimHolderAfter && match.crownChallenged;
        const mainX = 80 + mainIdx * mainXStep;

        const mainNode = createLineageNode(match, isUnification ? 'unification' : 'main', mainX, mainY);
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

  if (type === 'unification') {
    node.className = 'lineage-node node-unification';
    node.dataset.id = 'main_' + match.id;
    const hp = match.placements.find(p => p.playerId === match.crownHolderAfter);
    const holderName = hp ? hp.playerName : 'Champ';
    node.innerHTML = `
      <img src="images/metro.png" alt="Unification" class="piece-img">
      <div class="node-name">${escapeHtml(holderName)}</div>
      <div class="node-date">${dateStr}</div>
    `;
  } else if (type === 'main') {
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
