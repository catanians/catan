const express = require('express');
const router = express.Router();
const matchService = require('../services/matchService');
const seasonService = require('../services/seasonService');
const { requireAdmin } = require('../middleware/auth');

router.get('/', async (req, res) => {
  try {
    const season = seasonService.normalizeSeasonParam(req.query.season);
    const matches = await matchService.getMatches();
    res.json(seasonService.filterMatchesBySeason(matches, season));
  } catch (err) {
    const status = err.message.startsWith('Invalid season') ? 400 : 500;
    res.status(status).json({ error: err.message });
  }
});

router.post('/', requireAdmin, async (req, res) => {
  try {
    const { division, placements, playedAt, isSimpleMatch, isInterimMatch, isVacantMatch } = req.body;
    const match = await matchService.createMatch(parseInt(division, 10), placements, playedAt, isSimpleMatch, isInterimMatch, isVacantMatch);
    res.status(201).json(match);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.put('/:id', requireAdmin, async (req, res) => {
  try {
    const { division, placements, playedAt, isSimpleMatch, isInterimMatch, isVacantMatch } = req.body;
    const match = await matchService.updateMatch(req.params.id, {
      division: division !== undefined ? parseInt(division, 10) : undefined,
      placements,
      playedAt,
      isSimpleMatch,
      isInterimMatch,
      isVacantMatch
    });
    res.json(match);
  } catch (err) {
    const status = err.message === 'Match not found' ? 404 : 400;
    res.status(status).json({ error: err.message });
  }
});

router.delete('/:id', requireAdmin, async (req, res) => {
  try {
    const result = await matchService.deleteMatch(req.params.id);
    res.json({ message: 'Match deleted successfully', ...result });
  } catch (err) {
    const status = err.message === 'Match not found' ? 404 : 400;
    res.status(status).json({ error: err.message });
  }
});

module.exports = router;
