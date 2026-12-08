const db = require('../src/db');
const matchService = require('../src/services/matchService');
const userService = require('../src/services/userService');
const statsEngine = require('../src/services/statsEngine');
const matchRoutes = require('../src/routes/matchRoutes');

async function invokeMatchRoute(method, matchId, body = null, token = null) {
  const methodKey = method.toLowerCase();
  const layer = matchRoutes.stack.find(
    l => l.route && l.route.path === '/:id' && l.route.methods[methodKey]
  );
  if (!layer) {
    throw new Error(`${method} /:id route not registered on matchRoutes`);
  }

  const req = {
    params: { id: matchId },
    body: body || {},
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
    if (!nextCalled) {
      break;
    }
  }

  return { status: statusCode, body: responseBody };
}

describe('Match Editing & Admin Authorization', () => {
  beforeEach(async () => {
    process.env.DB_MOCK = 'true';
    await db.init();
  });

  test('updateMatch updates all game stats, division, date, and rebuilds crown timeline', async () => {
    const initial = await matchService.createMatch(
      4,
      [
        { playerName: 'Alice', place: 1, victoryPoints: 10, settlements: 3, cities: 2, metropolis: 0, longestRoad: true },
        { playerName: 'Bob', place: 2, victoryPoints: 8, settlements: 2, cities: 2, metropolis: 0, longestRoad: false },
        { playerName: 'Charlie', place: 3, victoryPoints: 7, settlements: 3, cities: 1, metropolis: 0, longestRoad: false },
        { playerName: 'Dana', place: 4, victoryPoints: 5, settlements: 3, cities: 1, metropolis: 0, longestRoad: false }
      ],
      '2026-01-10T18:00:00.000Z',
      false
    );

    let crown4 = await db.readItem('crown_division_4', 'CROWN');
    expect(crown4.currentHolderName).toBe('Alice');

    // Edit match: change division 4 -> 5, change date, change winner to Bob, update all stats
    const updated = await matchService.updateMatch(initial.id, {
      division: 5,
      playedAt: '2026-01-15T20:30:00.000Z',
      isSimpleMatch: false,
      placements: [
        { playerName: 'Bob', place: 1, victoryPoints: 12, settlements: 4, cities: 2, metropolis: 1, longestRoad: true },
        { playerName: 'Alice', place: 2, victoryPoints: 9, settlements: 3, cities: 2, metropolis: 0, longestRoad: false },
        { playerName: 'Charlie', place: 3, victoryPoints: 7, settlements: 2, cities: 2, metropolis: 0, longestRoad: false },
        { playerName: 'Dana', place: 4, victoryPoints: 6, settlements: 4, cities: 1, metropolis: 0, longestRoad: false },
        { playerName: 'Eve', place: 5, victoryPoints: 4, settlements: 2, cities: 1, metropolis: 0, longestRoad: false }
      ]
    });

    expect(updated.id).toBe(initial.id);
    expect(updated.division).toBe(5);
    expect(updated.playedAt).toBe('2026-01-15T20:30:00.000Z');
    expect(updated.placements).toHaveLength(5);
    expect(updated.placements[0].playerName).toBe('Bob');
    expect(updated.placements[0].victoryPoints).toBe(12);
    expect(updated.placements[0].settlements).toBe(4);
    expect(updated.placements[0].cities).toBe(2);
    expect(updated.placements[0].metropolis).toBe(1);
    expect(updated.placements[0].longestRoad).toBe(true);

    // Crown timeline rebuilt: division 4 no longer exists, division 5 is held by Bob
    crown4 = await db.readItem('crown_division_4', 'CROWN');
    expect(crown4).toBeNull();
    const crown5 = await db.readItem('crown_division_5', 'CROWN');
    expect(crown5.currentHolderName).toBe('Bob');

    // Stats engine reflects edited stats
    const players = await db.queryItems({ query: "SELECT * FROM c WHERE c.partitionKey = 'PLAYER' AND c.type = 'player'" });
    const matches = await matchService.getMatches();
    const stats = statsEngine.calculateStats(matches, players, 5);
    const bobStats = stats.find(s => s.name === 'Bob');
    expect(bobStats.totalWins).toBe(1);
    expect(bobStats.totalVps).toBe(12);
    expect(bobStats.totalMetropolises).toBe(1);
    expect(bobStats.totalLongestRoads).toBe(1);
  });

  test('updateMatch clears detailed stats when switched to simple mode and rejects invalid edits', async () => {
    const initial = await matchService.createMatch(
      4,
      [
        { playerName: 'Alice', place: 1, victoryPoints: 10, settlements: 3, cities: 2, metropolis: 1, longestRoad: true },
        { playerName: 'Bob', place: 2, victoryPoints: 8, settlements: 2, cities: 2, metropolis: 0, longestRoad: false },
        { playerName: 'Charlie', place: 3, victoryPoints: 6, settlements: 2, cities: 1, metropolis: 0, longestRoad: false },
        { playerName: 'Dana', place: 4, victoryPoints: 5, settlements: 3, cities: 1, metropolis: 0, longestRoad: false }
      ],
      '2026-02-01T12:00:00.000Z',
      false
    );

    const simplified = await matchService.updateMatch(initial.id, {
      division: 4,
      isSimpleMatch: true,
      placements: [
        { playerName: 'Charlie', place: 1, victoryPoints: null },
        { playerName: 'Alice', place: 2, victoryPoints: null },
        { playerName: 'Bob', place: 2, victoryPoints: null },
        { playerName: 'Dana', place: 2, victoryPoints: null }
      ]
    });

    expect(simplified.isSimpleMatch).toBe(true);
    expect(simplified.placements[0].playerName).toBe('Charlie');
    expect(simplified.placements[0].settlements).toBeNull();
    expect(simplified.placements[0].longestRoad).toBeNull();

    const interimEdited = await matchService.updateMatch(initial.id, {
      isInterimMatch: true,
      isVacantMatch: false
    });
    expect(interimEdited.isInterimMatch).toBe(true);
    expect(interimEdited.isVacantMatch).toBe(false);

    await expect(
      matchService.updateMatch(initial.id, { isInterimMatch: true, isVacantMatch: true })
    ).rejects.toThrow('A match cannot be both an Interim Match and a Vacant Match.');

    await expect(
      matchService.updateMatch('nonexistent_match', { division: 4 })
    ).rejects.toThrow('Match not found');

    await expect(
      matchService.updateMatch(initial.id, {
        division: 4,
        placements: [
          { playerName: 'Alice', place: 1, victoryPoints: 10 },
          { playerName: 'Alice', place: 2, victoryPoints: 8 },
          { playerName: 'Bob', place: 3, victoryPoints: 7 },
          { playerName: 'Dana', place: 4, victoryPoints: 5 }
        ]
      })
    ).rejects.toThrow('Each player can only be assigned to one placement per match.');
  });

  test('PUT /api/matches/:id requires admin credentials', async () => {
    const match = await matchService.createMatch(
      4,
      [
        { playerName: 'Alice', place: 1, victoryPoints: 10, settlements: 3, cities: 2, metropolis: 0, longestRoad: false },
        { playerName: 'Bob', place: 2, victoryPoints: 8, settlements: 2, cities: 2, metropolis: 0, longestRoad: false },
        { playerName: 'Charlie', place: 3, victoryPoints: 7, settlements: 3, cities: 1, metropolis: 0, longestRoad: false },
        { playerName: 'Dana', place: 4, victoryPoints: 5, settlements: 3, cities: 1, metropolis: 0, longestRoad: false }
      ],
      '2026-03-01T18:00:00.000Z',
      false
    );

    const regularUser = await userService.createUser('regular_player', 'password123', null, 'RegularPlayer');
    const regularSession = await userService.createSession(regularUser.id);

    const adminUser = await userService.createUser('admin_player', 'password123', null, 'AdminPlayer');
    adminUser.isAdmin = true;
    await db.upsertItem(adminUser);
    const adminSession = await userService.createSession(adminUser.id);

    const updatePayload = {
      division: 4,
      playedAt: '2026-03-02T19:00:00.000Z',
      isSimpleMatch: false,
      placements: [
        { playerName: 'Bob', place: 1, victoryPoints: 11, settlements: 3, cities: 3, metropolis: 0, longestRoad: true },
        { playerName: 'Alice', place: 2, victoryPoints: 9, settlements: 3, cities: 2, metropolis: 0, longestRoad: false },
        { playerName: 'Charlie', place: 3, victoryPoints: 7, settlements: 2, cities: 2, metropolis: 0, longestRoad: false },
        { playerName: 'Dana', place: 4, victoryPoints: 4, settlements: 2, cities: 1, metropolis: 0, longestRoad: false }
      ]
    };

    // Unauthenticated -> 401
    const unauthRes = await invokeMatchRoute('PUT', match.id, updatePayload);
    expect(unauthRes.status).toBe(401);

    // Non-admin -> 403
    const nonAdminRes = await invokeMatchRoute('PUT', match.id, updatePayload, regularSession.id);
    expect(nonAdminRes.status).toBe(403);

    // Admin -> 200
    const adminRes = await invokeMatchRoute('PUT', match.id, updatePayload, adminSession.id);
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.placements[0].playerName).toBe('Bob');
    expect(adminRes.body.placements[0].victoryPoints).toBe(11);
    expect(adminRes.body.playedAt).toBe('2026-03-02T19:00:00.000Z');

    // Unknown match -> 404
    const notFoundRes = await invokeMatchRoute('PUT', 'does_not_exist', updatePayload, adminSession.id);
    expect(notFoundRes.status).toBe(404);
  });

  test('deleteMatch removes match, rebuilds crown timeline, and DELETE /api/matches/:id requires admin credentials', async () => {
    const m1 = await matchService.createMatch(
      4,
      [
        { playerName: 'Alice', place: 1, victoryPoints: 10 },
        { playerName: 'Bob', place: 2, victoryPoints: 8 },
        { playerName: 'Charlie', place: 3, victoryPoints: 7 },
        { playerName: 'Dana', place: 4, victoryPoints: 5 }
      ],
      '2026-04-01T18:00:00.000Z',
      false
    );
    const m2 = await matchService.createMatch(
      4,
      [
        { playerName: 'Bob', place: 1, victoryPoints: 10 },
        { playerName: 'Alice', place: 2, victoryPoints: 9 },
        { playerName: 'Charlie', place: 3, victoryPoints: 6 },
        { playerName: 'Dana', place: 4, victoryPoints: 4 }
      ],
      '2026-04-02T18:00:00.000Z',
      false
    );

    let crown4 = await db.readItem('crown_division_4', 'CROWN');
    expect(crown4.currentHolderName).toBe('Bob');

    const regularUser = await userService.createUser('reg_del', 'password123', null, 'RegDel');
    const regularSession = await userService.createSession(regularUser.id);

    const adminUser = await userService.createUser('admin_del', 'password123', null, 'AdminDel');
    adminUser.isAdmin = true;
    await db.upsertItem(adminUser);
    const adminSession = await userService.createSession(adminUser.id);

    // Unauthenticated -> 401
    const unauthDel = await invokeMatchRoute('DELETE', m2.id);
    expect(unauthDel.status).toBe(401);

    // Non-admin -> 403
    const nonAdminDel = await invokeMatchRoute('DELETE', m2.id, null, regularSession.id);
    expect(nonAdminDel.status).toBe(403);

    // Admin deletes m2 -> 200 and crown reverts to Alice from m1
    const adminDel = await invokeMatchRoute('DELETE', m2.id, null, adminSession.id);
    expect(adminDel.status).toBe(200);

    const remaining = await matchService.getMatches();
    expect(remaining).toHaveLength(1);
    expect(remaining[0].id).toBe(m1.id);

    crown4 = await db.readItem('crown_division_4', 'CROWN');
    expect(crown4.currentHolderName).toBe('Alice');

    // Deleting unknown match -> 404
    const notFoundDel = await invokeMatchRoute('DELETE', 'missing_id', null, adminSession.id);
    expect(notFoundDel.status).toBe(404);
  });
});
