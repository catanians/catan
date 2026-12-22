const statsEngine = require('../src/services/statsEngine');

describe('Stats Engine', () => {
  const players = [
    { id: 'p1', name: 'Alice' },
    { id: 'p2', name: 'Bob' },
    { id: 'p3', name: 'Charlie' },
    { id: 'p4', name: 'David' }
  ];

  const matches = [
    {
      division: 4,
      playedAt: '2026-07-17T12:00:00Z',
      placements: [
        { playerId: 'p1', playerName: 'Alice', place: 1, victoryPoints: 10 },
        { playerId: 'p2', playerName: 'Bob', place: 2, victoryPoints: 8 },
        { playerId: 'p3', playerName: 'Charlie', place: 3, victoryPoints: 7 },
        { playerId: 'p4', playerName: 'David', place: 4, victoryPoints: 6 }
      ]
    },
    {
      division: 4,
      playedAt: '2026-07-17T13:00:00Z',
      placements: [
        { playerId: 'p1', playerName: 'Alice', place: 1, victoryPoints: 10 },
        { playerId: 'p2', playerName: 'Bob', place: 3, victoryPoints: 7 },
        { playerId: 'p3', playerName: 'Charlie', place: 2, victoryPoints: 8 },
        { playerId: 'p4', playerName: 'David', place: 4, victoryPoints: 5 }
      ]
    },
    {
      division: 4,
      playedAt: '2026-07-17T14:00:00Z',
      placements: [
        { playerId: 'p2', playerName: 'Bob', place: 1, victoryPoints: 10 },
        { playerId: 'p1', playerName: 'Alice', place: 2, victoryPoints: 8 },
        { playerId: 'p3', playerName: 'Charlie', place: 3, victoryPoints: 6 },
        { playerId: 'p4', playerName: 'David', place: 4, victoryPoints: 5 }
      ]
    }
  ];

  test('should compute correct global statistics', () => {
    const stats = statsEngine.calculateStats(matches, players);

    const alice = stats.find(s => s.id === 'p1');
    expect(alice.totalWins).toBe(2);
    expect(alice.totalLosses).toBe(1);
    expect(alice.winRate).toBeCloseTo(0.6666, 3);
    expect(alice.maxStreak).toBe(2);
    expect(alice.placements[1]).toBe(2);
    expect(alice.placements[2]).toBe(1);

    const bob = stats.find(s => s.id === 'p2');
    expect(bob.totalWins).toBe(1);
    expect(bob.totalLosses).toBe(2);
    expect(bob.maxStreak).toBe(1);
  });

  test('should compute correct avgVps and avgMiscPoints excluding simple matches', () => {
    const testMatches = [
      {
        division: 4,
        isSimpleMatch: false,
        playedAt: '2026-07-17T12:00:00Z',
        placements: [
          { playerId: 'p1', playerName: 'Alice', place: 1, victoryPoints: 10, settlements: 2, cities: 2, metropolis: 0, longestRoad: true },
          { playerId: 'p2', playerName: 'Bob', place: 2, victoryPoints: 8, settlements: 2, cities: 2, metropolis: 0, longestRoad: false }
        ]
      },
      {
        division: 4,
        isSimpleMatch: false,
        playedAt: '2026-07-17T13:00:00Z',
        placements: [
          { playerId: 'p1', playerName: 'Alice', place: 1, victoryPoints: 10, settlements: 3, cities: 2, metropolis: 1, longestRoad: false },
          { playerId: 'p2', playerName: 'Bob', place: 2, victoryPoints: 7, settlements: 1, cities: 2, metropolis: 0, longestRoad: false }
        ]
      },
      {
        division: 4,
        isSimpleMatch: true,
        playedAt: '2026-07-17T14:00:00Z',
        placements: [
          { playerId: 'p1', playerName: 'Alice', place: 2, victoryPoints: 8, settlements: null, cities: null, metropolis: null, longestRoad: null },
          { playerId: 'p2', playerName: 'Bob', place: 1, victoryPoints: 10, settlements: null, cities: null, metropolis: null, longestRoad: null }
        ]
      }
    ];

    const stats = statsEngine.calculateStats(testMatches, players);
    const alice = stats.find(s => s.id === 'p1');
    const bob = stats.find(s => s.id === 'p2');

    // Alice:
    // Game 1: VP=10, Set=2, Cit=2, Metro=0, Road=true (2 VP) -> misc = 10 - (2 + 4 + 0 + 2) = 2
    // Game 2: VP=10, Set=3, Cit=2, Metro=1, Road=false (0 VP) -> misc = 10 - (3 + 4 + 2 + 0) = 1
    // Game 3: Simple match (ignored for detailed averages)
    // Avg VP = (10 + 10) / 2 = 10.0
    // Avg Misc = (2 + 1) / 2 = 1.5
    expect(alice.gamesWithStatsCount).toBe(2);
    expect(alice.avgVps).toBe('10.0');
    expect(alice.avgMiscPoints).toBe('1.5');

    // Bob:
    // Game 1: VP=8, Set=2, Cit=2, Metro=0, Road=false -> misc = 8 - (2 + 4 + 0 + 0) = 2
    // Game 2: VP=7, Set=1, Cit=2, Metro=0, Road=false -> misc = 7 - (1 + 4 + 0 + 0) = 2
    // Game 3: Simple match (ignored)
    // Avg VP = (8 + 7) / 2 = 7.5
    // Avg Misc = (2 + 2) / 2 = 2.0
    expect(bob.gamesWithStatsCount).toBe(2);
    expect(bob.avgVps).toBe('7.5');
    expect(bob.avgMiscPoints).toBe('2.0');
  });

  test('should compute Bayesian 60/40 powerScore (min 4 games) and match-weighted avgOpponentStrength', () => {
    const fivePlayers = [
      { id: 'p1', name: 'Alice' },
      { id: 'p2', name: 'Bob' },
      { id: 'p3', name: 'Charlie' },
      { id: 'p4', name: 'David' },
      { id: 'p5', name: 'Eve' }
    ];

    // 4 games with p1..p4: Alice wins 3, Bob wins 1, Charlie/David win 0
    // 1 extra game with p2..p5: Eve wins 1 (1/1 = 100% raw win rate, <4 games -> unqualified '-' for powerScore)
    const powerMatches = [
      {
        division: 4,
        playedAt: '2026-11-24T12:00:00Z',
        placements: [
          { playerId: 'p1', playerName: 'Alice', place: 1, victoryPoints: 13, settlements: 3 },
          { playerId: 'p2', playerName: 'Bob', place: 2, victoryPoints: 8, settlements: 2 },
          { playerId: 'p3', playerName: 'Charlie', place: 3, victoryPoints: 6, settlements: 2 },
          { playerId: 'p4', playerName: 'David', place: 4, victoryPoints: 5, settlements: 2 }
        ]
      },
      {
        division: 4,
        playedAt: '2026-11-25T12:00:00Z',
        placements: [
          { playerId: 'p1', playerName: 'Alice', place: 1, victoryPoints: 13, settlements: 3 },
          { playerId: 'p2', playerName: 'Bob', place: 2, victoryPoints: 8, settlements: 2 },
          { playerId: 'p3', playerName: 'Charlie', place: 3, victoryPoints: 6, settlements: 2 },
          { playerId: 'p4', playerName: 'David', place: 4, victoryPoints: 5, settlements: 2 }
        ]
      },
      {
        division: 4,
        playedAt: '2026-11-26T12:00:00Z',
        placements: [
          { playerId: 'p1', playerName: 'Alice', place: 1, victoryPoints: 13, settlements: 3 },
          { playerId: 'p2', playerName: 'Bob', place: 2, victoryPoints: 8, settlements: 2 },
          { playerId: 'p3', playerName: 'Charlie', place: 3, victoryPoints: 6, settlements: 2 },
          { playerId: 'p4', playerName: 'David', place: 4, victoryPoints: 5, settlements: 2 }
        ]
      },
      {
        division: 4,
        playedAt: '2026-11-27T12:00:00Z',
        placements: [
          { playerId: 'p2', playerName: 'Bob', place: 1, victoryPoints: 13, settlements: 3 },
          { playerId: 'p1', playerName: 'Alice', place: 2, victoryPoints: 9, settlements: 2 },
          { playerId: 'p3', playerName: 'Charlie', place: 3, victoryPoints: 6, settlements: 2 },
          { playerId: 'p4', playerName: 'David', place: 4, victoryPoints: 5, settlements: 2 }
        ]
      },
      {
        division: 4,
        playedAt: '2026-11-28T12:00:00Z',
        placements: [
          { playerId: 'p5', playerName: 'Eve', place: 1, victoryPoints: 13, settlements: 3 },
          { playerId: 'p2', playerName: 'Bob', place: 2, victoryPoints: 8, settlements: 2 },
          { playerId: 'p3', playerName: 'Charlie', place: 3, victoryPoints: 6, settlements: 2 },
          { playerId: 'p4', playerName: 'David', place: 4, victoryPoints: 5, settlements: 2 }
        ]
      }
    ];

    const stats = statsEngine.calculateStats(powerMatches, fivePlayers);
    const alice = stats.find(s => s.id === 'p1');
    const bob = stats.find(s => s.id === 'p2');
    const charlie = stats.find(s => s.id === 'p3');
    const eve = stats.find(s => s.id === 'p5');

    // Alice leads smoothedWinRate (0.5) and avgVps (12.0) -> 60 + 40 = 100.0
    expect(alice.powerScore).toBe('100.0');
    expect(alice.powerRank).toBe(1);
    expect(alice.powerBreakdown.winRatePts).toBe(60);
    expect(alice.powerBreakdown.winsPts).toBeUndefined();
    expect(alice.powerBreakdown.avgVpsPts).toBe(40);
    expect(alice.powerBreakdown.qualified).toBe(true);
    // Eve only played 1 game (<4) -> '-'
    expect(eve.powerScore).toBe('-');
    expect(eve.powerRank).toBeNull();
    expect(eve.powerBreakdown.qualified).toBe(false);

    // Bob (1/5 -> smoothed (1+1)/(5+4)=0.2222) and Charlie (0/5 -> 0 wins = 0 smoothedWinRate)
    expect(parseFloat(bob.powerScore)).toBeGreaterThan(parseFloat(charlie.powerScore));
    expect(bob.powerRank).toBe(2);
    expect(charlie.smoothedWinRate).toBe(0);
    expect(charlie.powerBreakdown.winRatePts).toBe(0);

    // Charlie faced Alice (#1) 4 times and Eve (#5) once; Alice faced Bob/Charlie/David (never Eve)
    expect(parseFloat(charlie.avgOpponentStrength)).toBeGreaterThan(parseFloat(alice.avgOpponentStrength));
    expect(parseFloat(charlie.avgOpponentRank)).toBeLessThan(parseFloat(alice.avgOpponentRank));

    // Bob won 1 game (against Alice #1, Charlie #3/#4, David #3/#4), while Alice won 3 games (against Bob #2, Charlie, David)
    expect(bob.avgWinOpponentRank).not.toBe('-');
    expect(bob.avgWinOpponentStrength).not.toBe('-');
    expect(charlie.avgWinOpponentRank).toBe('-'); // 0 wins -> '-'
    expect(charlie.avgWinOpponentStrength).toBe('-');
    expect(alice.opponentBreakdown.length).toBe(3);
    expect(alice.opponentBreakdown[0].gamesFaced).toBe(4);
    expect(alice.opponentBreakdown[0].winsAgainst).toBe(3);
    expect(alice.opponentBreakdown[0].opponentWinsAgainst).toBe(1);
  });
});
