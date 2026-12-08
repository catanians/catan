const express = require('express');
const router = express.Router();
const matchService = require('../services/matchService');
const playerService = require('../services/playerService');
const statsEngine = require('../services/statsEngine');
const crownService = require('../services/crownService');
const seasonService = require('../services/seasonService');

async function getAggregatedStats(division = null, seasonParam = 'all') {
  const season = seasonService.normalizeSeasonParam(seasonParam);
  const seasonMeta = seasonService.getSeasonMeta(season);

  const [allMatches, players] = await Promise.all([
    matchService.getMatches(),
    playerService.getPlayers()
  ]);

  const seasonMatches = seasonService.filterMatchesBySeason(allMatches, season);
  const playerStats = statsEngine.calculateStats(seasonMatches, players, division);
  const seasonSummary = statsEngine.calculateSeasonSummary(seasonMatches, players);

  // Attach player photoUrl onto playerStats entries for convenient UI rendering
  const playerPhotoMap = new Map(players.map(p => [p.id, p.photoUrl || null]));
  playerStats.forEach(ps => {
    ps.photoUrl = playerPhotoMap.get(ps.id) || null;
  });

  // Sort playerStats: wins desc, winRate desc
  playerStats.sort((a, b) => {
    if (b.totalWins !== a.totalWins) return b.totalWins - a.totalWins;
    return b.winRate - a.winRate;
  });

  let currentCrowns;
  let reigns;
  if (season === 'all') {
    [currentCrowns, reigns] = await Promise.all([
      crownService.getCurrentCrowns(),
      crownService.getReigns()
    ]);
  } else {
    const simulated = crownService.simulateCrownsForMatches(seasonMatches);
    currentCrowns = simulated.crowns;
    reigns = simulated.reigns;
  }

  const divisionCrowns = division
    ? currentCrowns.filter(c => c.division === parseInt(division, 10))
    : currentCrowns;

  const divisionReigns = division
    ? reigns.filter(r => r.division === parseInt(division, 10))
    : reigns;

  return {
    season,
    seasonMeta,
    playerStats,
    seasonSummary,
    crowns: divisionCrowns,
    reigns: divisionReigns
  };
}

router.get('/', async (req, res) => {
  try {
    const stats = await getAggregatedStats(null, req.query.season);
    res.json(stats);
  } catch (err) {
    const status = err.message.startsWith('Invalid season') ? 400 : 500;
    res.status(status).json({ error: err.message });
  }
});

router.get('/:division', async (req, res) => {
  try {
    const div = parseInt(req.params.division, 10);
    if (![4, 5, 6].includes(div)) {
      return res.status(400).json({ error: 'Division must be 4, 5, or 6' });
    }
    const stats = await getAggregatedStats(div, req.query.season);
    res.json(stats);
  } catch (err) {
    const status = err.message.startsWith('Invalid season') ? 400 : 500;
    res.status(status).json({ error: err.message });
  }
});

module.exports = router;
