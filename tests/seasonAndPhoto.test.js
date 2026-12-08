const fs = require('fs');
const path = require('path');
const db = require('../src/db');
const seasonService = require('../src/services/seasonService');
const statsEngine = require('../src/services/statsEngine');
const matchService = require('../src/services/matchService');
const crownService = require('../src/services/crownService');
const playerService = require('../src/services/playerService');
const userService = require('../src/services/userService');
const playerRoutes = require('../src/routes/playerRoutes');
const statsRoutes = require('../src/routes/statsRoutes');

async function invokeRouter(router, method, routePath, params = {}, query = {}, body = {}, token = null) {
  const methodKey = method.toLowerCase();
  const layer = router.stack.find(
    l => l.route && l.route.path === routePath && l.route.methods[methodKey]
  );
  if (!layer) {
    throw new Error(`${method} ${routePath} not found on router`);
  }

  const req = {
    params,
    query,
    body,
    headers: token ? { authorization: `Bearer ${token}` } : {}
  };

  let statusCode = 200;
  let responseBody = null;
  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(payload) {
      responseBody = payload;
      return this;
    }
  };

  for (const routeLayer of layer.route.stack) {
    let nextCalled = false;
    await routeLayer.handle(req, res, () => {
      nextCalled = true;
    });
    if (!nextCalled) break;
  }

  return { status: statusCode, body: responseBody };
}

describe('Seasons & Player Pictures', () => {
  beforeEach(async () => {
    process.env.DB_MOCK = 'true';
    await db.init();
  });

  afterEach(() => {
    const uploadDir = path.join(__dirname, '../public/images/players');
    if (fs.existsSync(uploadDir)) {
      for (const file of fs.readdirSync(uploadDir)) {
        if (file.startsWith('player_')) {
          try {
            fs.unlinkSync(path.join(uploadDir, file));
          } catch (e) {}
        }
      }
    }
  });

  test('seasonService filters matches accurately around Nov 22 / Nov 23 boundary', () => {
    const matches = [
      { id: 'm1', playedAt: '2026-07-15T18:00:00.000Z' },
      { id: 'm2', playedAt: '2026-11-22T02:27:00.000Z' }, // Nov 21 9:27 PM EST -> Season 1
      { id: 'm3', playedAt: '2026-11-23T04:59:59.000Z' }, // Nov 22 11:59:59 PM EST -> Season 1
      { id: 'm4', playedAt: '2026-11-23T05:00:00.000Z' }, // Nov 23 12:00:00 AM EST -> Season 2
      { id: 'm5', playedAt: '2026-12-06T01:30:00.000Z' }  // Dec 5 EST -> Season 2
    ];

    expect(seasonService.filterMatchesBySeason(matches, '1').map(m => m.id)).toEqual(['m1', 'm2', 'm3']);
    expect(seasonService.filterMatchesBySeason(matches, '2').map(m => m.id)).toEqual(['m4', 'm5']);
    expect(seasonService.filterMatchesBySeason(matches, 'all').map(m => m.id)).toEqual(['m1', 'm2', 'm3', 'm4', 'm5']);
    expect(() => seasonService.normalizeSeasonParam('99')).toThrow('Invalid season');
  });

  test('statsEngine.calculateSeasonSummary enforces >3 games rule for highest win rate', async () => {
    const alice = await playerService.createPlayer('Alice');
    const bob = await playerService.createPlayer('Bob');
    const charlie = await playerService.createPlayer('Charlie');
    const dana = await playerService.createPlayer('Dana');
    const players = [alice, bob, charlie, dana];

    // Bob plays 3 games and wins all 3 (100%, but only 3 games -> NOT >3 games!)
    // Alice plays 4 games and wins 3 (75%, >3 games -> qualifies!)
    const matches = [];
    for (let i = 0; i < 3; i++) {
      matches.push({
        id: `m_bob_${i}`,
        division: 4,
        playedAt: `2026-11-24T1${i}:00:00.000Z`,
        placements: [
          { playerId: bob.id, playerName: bob.name, place: 1, victoryPoints: 10, settlements: 3, cities: 2, metropolis: 0, longestRoad: false },
          { playerId: alice.id, playerName: alice.name, place: 2, victoryPoints: 8, settlements: 2, cities: 2, metropolis: 0, longestRoad: false },
          { playerId: charlie.id, playerName: charlie.name, place: 3, victoryPoints: 7, settlements: 3, cities: 1, metropolis: 0, longestRoad: false },
          { playerId: dana.id, playerName: dana.name, place: 4, victoryPoints: 5, settlements: 2, cities: 1, metropolis: 0, longestRoad: false }
        ]
      });
    }
    // 4th game: Alice wins, Bob doesn't play (so Bob stays at 3 games, Alice reaches 4 games with 1/4 = 25% -> wait let's give Alice 3 wins in 4 games!)
    const aliceMatches = [
      // 3 games where Alice wins & Bob sits out, replaced by Eve
    ];
    const eve = await playerService.createPlayer('Eve');
    players.push(eve);

    const fourGameTest = [
      // Bob wins 3 of 3
      ...matches.slice(0, 2),
      // Replace game 3 so Bob only has 3 games total while Alice wins 3 of 4
      {
        id: 'm_bob_2',
        division: 4,
        playedAt: '2026-11-25T10:00:00.000Z',
        placements: [
          { playerId: bob.id, playerName: bob.name, place: 1, victoryPoints: 10 },
          { playerId: charlie.id, playerName: charlie.name, place: 2, victoryPoints: 8 },
          { playerId: dana.id, playerName: dana.name, place: 3, victoryPoints: 6 },
          { playerId: eve.id, playerName: eve.name, place: 4, victoryPoints: 5 }
        ]
      },
      {
        id: 'm_alice_1',
        division: 4,
        playedAt: '2026-11-26T10:00:00.000Z',
        placements: [
          { playerId: alice.id, playerName: alice.name, place: 1, victoryPoints: 12, settlements: 4, cities: 2, metropolis: 1, longestRoad: true },
          { playerId: charlie.id, playerName: charlie.name, place: 2, victoryPoints: 8 },
          { playerId: dana.id, playerName: dana.name, place: 3, victoryPoints: 6 },
          { playerId: eve.id, playerName: eve.name, place: 4, victoryPoints: 5 }
        ]
      },
      {
        id: 'm_alice_2',
        division: 4,
        playedAt: '2026-11-27T10:00:00.000Z',
        placements: [
          { playerId: alice.id, playerName: alice.name, place: 1, victoryPoints: 11, settlements: 3, cities: 2, metropolis: 0, longestRoad: false },
          { playerId: charlie.id, playerName: charlie.name, place: 2, victoryPoints: 8 },
          { playerId: dana.id, playerName: dana.name, place: 3, victoryPoints: 6 },
          { playerId: eve.id, playerName: eve.name, place: 4, victoryPoints: 5 }
        ]
      }
    ];

    const summary = statsEngine.calculateSeasonSummary(fourGameTest, players);
    expect(summary.gamesPlayed).toBe(5);
    expect(summary.mostWinningPlayer.names).toEqual(['Bob']);
    expect(summary.mostWinningPlayer.wins).toBe(3);
    // Bob has 100% (3/3) so does NOT qualify for >3 games; Alice has 50% (2/4) and qualifies!
    expect(summary.highestWinRate.names).toEqual(['Alice']);
    expect(summary.highestWinRate.games).toBe(4);
    expect(summary.highestWinRate.wins).toBe(2);
    expect(summary.highestWinRate.winRate).toBeCloseTo(0.5);
  });

  test('season-scoped stats reset crowns in Season 2 while All-Time keeps continuous lineage', async () => {
    // Season 1 match: Alice wins 4P crown
    await matchService.createMatch(
      4,
      [
        { playerName: 'Alice', place: 1, victoryPoints: 10 },
        { playerName: 'Bob', place: 2, victoryPoints: 8 },
        { playerName: 'Charlie', place: 3, victoryPoints: 7 },
        { playerName: 'Dana', place: 4, victoryPoints: 5 }
      ],
      '2026-10-10T18:00:00.000Z',
      false
    );

    // Season 2 match without Alice: Bob wins -> in Season 2 Bob is inaugural champion; in All-Time Alice is still champion (Bob is interim)
    await matchService.createMatch(
      4,
      [
        { playerName: 'Bob', place: 1, victoryPoints: 11 },
        { playerName: 'Charlie', place: 2, victoryPoints: 8 },
        { playerName: 'Dana', place: 3, victoryPoints: 6 },
        { playerName: 'Eve', place: 4, victoryPoints: 4 }
      ],
      '2026-11-25T18:00:00.000Z',
      false
    );

    const s1 = await invokeRouter(statsRoutes, 'GET', '/', {}, { season: '1' });
    expect(s1.status).toBe(200);
    expect(s1.body.seasonSummary.gamesPlayed).toBe(1);
    expect(s1.body.crowns[0].currentHolderName).toBe('Alice');

    const s2 = await invokeRouter(statsRoutes, 'GET', '/', {}, { season: '2' });
    expect(s2.status).toBe(200);
    expect(s2.body.seasonSummary.gamesPlayed).toBe(1);
    expect(s2.body.crowns[0].currentHolderName).toBe('Bob');

    const all = await invokeRouter(statsRoutes, 'GET', '/', {}, { season: 'all' });
    expect(all.status).toBe(200);
    expect(all.body.seasonSummary.gamesPlayed).toBe(2);
    expect(all.body.crowns[0].currentHolderName).toBe('Alice');
    expect(all.body.crowns[0].interimHolderName).toBe('Bob');
  });

  test('PUT /api/players/:id/photo lets users update their own player photo and admins update any player', async () => {
    const user1 = await userService.createUser('alice_user', 'password123', null, 'AlicePhoto');
    const session1 = await userService.createSession(user1.id);

    const user2 = await userService.createUser('bob_user', 'password123', null, 'BobPhoto');
    const session2 = await userService.createSession(user2.id);

    const adminUser = await userService.createUser('admin_photo', 'password123', null, 'AdminPhoto');
    adminUser.isAdmin = true;
    await db.upsertItem(adminUser);
    const adminSession = await userService.createSession(adminUser.id);

    // Unauthenticated -> 401
    const unauth = await invokeRouter(playerRoutes, 'PUT', '/:id/photo', { id: user1.playerId }, {}, { photoUrl: '/images/test.jpg' });
    expect(unauth.status).toBe(401);

    // Non-admin trying to edit another player -> 403
    const forbidden = await invokeRouter(playerRoutes, 'PUT', '/:id/photo', { id: user1.playerId }, {}, { photoUrl: '/images/test.jpg' }, session2.id);
    expect(forbidden.status).toBe(403);

    // Non-admin editing own linked player via base64 -> 200
    const tinyPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const selfUpload = await invokeRouter(playerRoutes, 'PUT', '/:id/photo', { id: user1.playerId }, {}, { image: tinyPng }, session1.id);
    expect(selfUpload.status).toBe(200);
    expect(selfUpload.body.player.photoUrl).toMatch(/^\/images\/players\/player_.*\.png$/);

    // Admin editing another player -> 200
    const adminEdit = await invokeRouter(playerRoutes, 'PUT', '/:id/photo', { id: user2.playerId }, {}, { photoUrl: '/images/gallery/bob.jpg' }, adminSession.id);
    expect(adminEdit.status).toBe(200);
    expect(adminEdit.body.player.photoUrl).toBe('/images/gallery/bob.jpg');

    // Admin clearing player photo -> 200
    const adminClear = await invokeRouter(playerRoutes, 'PUT', '/:id/photo', { id: user2.playerId }, {}, { photoUrl: '' }, adminSession.id);
    expect(adminClear.status).toBe(200);
    expect(adminClear.body.player.photoUrl).toBeUndefined();
  });
});
