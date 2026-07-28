/**
 * Leaderboard & Player Stats Column Sorting Unit Test
 * Test exported: leaderboard-sort_7/28-00:05
 */

describe('Leaderboard Column Sorting Helper Functions (7/28-00:05)', () => {
  const sampleStats = [
    {
      id: 'p1',
      name: 'Charlie',
      totalWins: 5,
      totalLosses: 5,
      winRate: 0.5,
      currentStreak: 2,
      maxStreak: 3,
      avgVps: '8.5',
      avgMiscPoints: '1.2',
      avgSettlements: '2.5',
      avgCities: '1.5',
      avgMetropolises: '0.5',
      longestRoadRate: '60%',
      placements: { 1: 5, 2: 3, 3: 2 }
    },
    {
      id: 'p2',
      name: 'Alice',
      totalWins: 10,
      totalLosses: 2,
      winRate: 0.833,
      currentStreak: 4,
      maxStreak: 6,
      avgVps: '9.8',
      avgMiscPoints: '2.0',
      avgSettlements: '3.0',
      avgCities: '2.0',
      avgMetropolises: '1.0',
      longestRoadRate: '80%',
      placements: { 1: 10, 2: 1, 3: 1 }
    },
    {
      id: 'p3',
      name: 'Bob',
      totalWins: 2,
      totalLosses: 8,
      winRate: 0.2,
      currentStreak: 0,
      maxStreak: 1,
      avgVps: '-',
      avgMiscPoints: '-',
      avgSettlements: '-',
      avgCities: '-',
      avgMetropolises: '-',
      longestRoadRate: '-',
      placements: { 1: 2, 2: 2, 3: 6 }
    }
  ];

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

  test('Neutral direction preserves original server order', () => {
    const sorted = sortLeaderboardData(sampleStats, 'wins', 'none');
    expect(sorted.map(s => s.name)).toEqual(['Charlie', 'Alice', 'Bob']);
  });

  test('Sort wins descending and ascending', () => {
    const desc = sortLeaderboardData(sampleStats, 'wins', 'desc');
    expect(desc.map(s => s.name)).toEqual(['Alice', 'Charlie', 'Bob']);

    const asc = sortLeaderboardData(sampleStats, 'wins', 'asc');
    expect(asc.map(s => s.name)).toEqual(['Bob', 'Charlie', 'Alice']);
  });

  test('Sort player name ascending and descending', () => {
    const asc = sortLeaderboardData(sampleStats, 'name', 'asc');
    expect(asc.map(s => s.name)).toEqual(['Alice', 'Bob', 'Charlie']);

    const desc = sortLeaderboardData(sampleStats, 'name', 'desc');
    expect(desc.map(s => s.name)).toEqual(['Charlie', 'Bob', 'Alice']);
  });

  test('Sort avgVps pushes missing stats (-) to bottom in asc and desc', () => {
    const desc = sortLeaderboardData(sampleStats, 'avgVps', 'desc');
    expect(desc.map(s => s.name)).toEqual(['Alice', 'Charlie', 'Bob']);

    const asc = sortLeaderboardData(sampleStats, 'avgVps', 'asc');
    expect(asc.map(s => s.name)).toEqual(['Charlie', 'Alice', 'Bob']);
  });

  test('Sort tri-state cycle transitions correctly', () => {
    let sortState = { column: null, direction: 'none' };

    function cycleSort(colKey) {
      if (sortState.column !== colKey) {
        sortState.column = colKey;
        sortState.direction = colKey === 'name' ? 'asc' : 'desc';
      } else {
        if (colKey === 'name') {
          if (sortState.direction === 'asc') sortState.direction = 'desc';
          else if (sortState.direction === 'desc') {
            sortState.direction = 'none';
            sortState.column = null;
          } else sortState.direction = 'asc';
        } else {
          if (sortState.direction === 'desc') sortState.direction = 'asc';
          else if (sortState.direction === 'asc') {
            sortState.direction = 'none';
            sortState.column = null;
          } else sortState.direction = 'desc';
        }
      }
    }

    // 1st click: wins -> desc
    cycleSort('wins');
    expect(sortState).toEqual({ column: 'wins', direction: 'desc' });

    // 2nd click: wins -> asc
    cycleSort('wins');
    expect(sortState).toEqual({ column: 'wins', direction: 'asc' });

    // 3rd click: wins -> neutralize
    cycleSort('wins');
    expect(sortState).toEqual({ column: null, direction: 'none' });
  });
});
