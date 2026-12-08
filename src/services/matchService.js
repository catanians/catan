const db = require('../db');
const crownService = require('./crownService');
const { v4: uuidv4 } = require('uuid');

function normalizeOptionalInt(val) {
  if (val === null || val === undefined || val === '') return null;
  const parsed = parseInt(val, 10);
  return isNaN(parsed) ? null : parsed;
}

function normalizeOptionalMetropolis(val) {
  if (val === null || val === undefined || val === '') return null;
  if (typeof val === 'boolean') return val ? 1 : 0;
  const parsed = parseInt(val, 10);
  return isNaN(parsed) ? null : parsed;
}

function normalizeOptionalBool(val) {
  if (val === null || val === undefined || val === '') return null;
  return Boolean(val);
}

async function resolveAndNormalizePlacements(division, placements, isSimpleMatch) {
  if (![4, 5, 6].includes(division)) {
    throw new Error('Invalid division. Must be 4, 5, or 6 players.');
  }
  if (!Array.isArray(placements) || placements.length !== division) {
    throw new Error(`Placements list must match player division (${division})`);
  }

  const players = await db.queryItems({
    query: "SELECT * FROM c WHERE c.partitionKey = 'PLAYER' AND c.type = 'player'"
  });

  const resolvedPlacements = [];
  const seenPlayerIds = new Set();

  for (let idx = 0; idx < placements.length; idx++) {
    const raw = placements[idx];
    let placementInput = raw;
    if (raw && typeof raw === 'object' && raw.playerId && !raw.playerName && !raw.name) {
      const matched = players.find(pl => pl.id === raw.playerId);
      if (matched) {
        placementInput = { ...raw, playerName: matched.name };
      }
    }

    const resolved = await crownService.resolvePlacement(placementInput, idx, players, division);
    if (!resolved.playerId) {
      throw new Error('Each placement must specify a valid player.');
    }
    if (seenPlayerIds.has(resolved.playerId)) {
      throw new Error('Each player can only be assigned to one placement per match.');
    }
    seenPlayerIds.add(resolved.playerId);

    if (isSimpleMatch) {
      resolved.place = resolved.place === 1 ? 1 : 2;
      resolved.settlements = null;
      resolved.cities = null;
      resolved.metropolis = null;
      resolved.longestRoad = null;
    } else {
      resolved.settlements = normalizeOptionalInt(resolved.settlements);
      resolved.cities = normalizeOptionalInt(resolved.cities);
      resolved.metropolis = normalizeOptionalMetropolis(resolved.metropolis);
      resolved.longestRoad = normalizeOptionalBool(resolved.longestRoad);
    }

    resolvedPlacements.push(resolved);
  }

  resolvedPlacements.sort((a, b) => {
    if (a.place !== undefined && b.place !== undefined) {
      return a.place - b.place;
    }
    return (b.victoryPoints || 0) - (a.victoryPoints || 0);
  });

  let currentRank = 1;
  resolvedPlacements.forEach((p, idx) => {
    if (p.place !== undefined) {
      const parsedPlace = parseInt(p.place, 10);
      p.place = isNaN(parsedPlace) ? idx + 1 : parsedPlace;
      currentRank = p.place;
    } else {
      if (idx > 0 && (p.victoryPoints || 0) < (resolvedPlacements[idx - 1].victoryPoints || 0)) {
        currentRank = idx + 1;
      }
      p.place = currentRank;
    }
  });

  if (!resolvedPlacements.some(p => p.place === 1)) {
    throw new Error('Match placements must have a first-place winner (place = 1).');
  }

  return resolvedPlacements;
}

const matchService = {
  async createMatch(division, placements, playedAt, isSimpleMatch = false, isInterimMatch = false, isVacantMatch = false) {
    const parsedDivision = parseInt(division, 10);
    const resolvedPlacements = await resolveAndNormalizePlacements(parsedDivision, placements, !!isSimpleMatch);

    const matchId = `match_${uuidv4()}`;
    const date = playedAt || new Date().toISOString();

    const match = {
      id: matchId,
      partitionKey: 'MATCH',
      type: 'match',
      division: parsedDivision,
      playedAt: date,
      placements: resolvedPlacements,
      isSimpleMatch: !!isSimpleMatch,
      isInterimMatch: !!isInterimMatch,
      isVacantMatch: !!isVacantMatch,
      crownChallenged: false,
      crownDefended: false,
      crownHolderBefore: null,
      crownHolderAfter: null,
      interimUpdated: false,
      interimHolderBefore: null,
      interimHolderAfter: null,
      interimPromotion: false
    };

    await db.createItem(match);

    // Re-simulate the entire crown lineage chronologically by match playedAt dates
    await crownService.rebuildCrownTimeline();

    // Query and return the updated match with calculated crown states
    const matches = await this.getMatches();
    return matches.find(m => m.id === matchId) || match;
  },

  async updateMatch(matchId, updates = {}) {
    if (!matchId) {
      throw new Error('Match ID is required.');
    }

    const existing = await db.readItem(matchId, 'MATCH');
    if (!existing || existing.type !== 'match') {
      throw new Error('Match not found');
    }

    const division = updates.division !== undefined
      ? parseInt(updates.division, 10)
      : existing.division;

    const isSimpleMatch = updates.isSimpleMatch !== undefined
      ? !!updates.isSimpleMatch
      : !!existing.isSimpleMatch;

    const isInterimMatch = updates.isInterimMatch !== undefined
      ? !!updates.isInterimMatch
      : !!existing.isInterimMatch;

    const isVacantMatch = updates.isVacantMatch !== undefined
      ? !!updates.isVacantMatch
      : !!existing.isVacantMatch;

    if (isInterimMatch && isVacantMatch) {
      throw new Error('A match cannot be both an Interim Match and a Vacant Match.');
    }

    let playedAt = existing.playedAt;
    if (updates.playedAt !== undefined && updates.playedAt !== null && updates.playedAt !== '') {
      const parsedDate = new Date(updates.playedAt);
      if (isNaN(parsedDate.getTime())) {
        throw new Error('Invalid playedAt date.');
      }
      playedAt = parsedDate.toISOString();
    }

    const rawPlacements = updates.placements !== undefined ? updates.placements : existing.placements;
    const resolvedPlacements = await resolveAndNormalizePlacements(division, rawPlacements, isSimpleMatch);

    const updatedMatch = {
      id: existing.id,
      partitionKey: 'MATCH',
      type: 'match',
      division,
      playedAt,
      placements: resolvedPlacements,
      isSimpleMatch,
      isInterimMatch,
      isVacantMatch,
      crownChallenged: false,
      crownDefended: false,
      crownHolderBefore: null,
      crownHolderAfter: null,
      interimUpdated: false,
      interimHolderBefore: null,
      interimHolderAfter: null,
      interimPromotion: false
    };

    await db.upsertItem(updatedMatch);

    // Re-simulate the entire crown lineage chronologically with the edited match data
    await crownService.rebuildCrownTimeline();

    const matches = await this.getMatches();
    return matches.find(m => m.id === matchId) || updatedMatch;
  },

  async deleteMatch(matchId) {
    if (!matchId) {
      throw new Error('Match ID is required.');
    }

    const existing = await db.readItem(matchId, 'MATCH');
    if (!existing || existing.type !== 'match') {
      throw new Error('Match not found');
    }

    await db.deleteItem(matchId, 'MATCH');

    // Re-simulate the entire crown lineage chronologically after removing the match
    await crownService.rebuildCrownTimeline();

    return { id: matchId };
  },

  async getMatches() {
    return await db.queryItems({
      query: "SELECT * FROM c WHERE c.partitionKey = 'MATCH' AND c.type = 'match'"
    });
  }
};

module.exports = matchService;
