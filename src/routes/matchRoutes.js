const express = require('express');
const router = express.Router();
const matchService = require('../services/matchService');
const { requireAdmin } = require('../middleware/auth');

router.get('/', async (req, res) => {
  try {
    const matches = await matchService.getMatches();
    res.json(matches);
  } catch (err) {
    res.status(500).json({ error: err.message });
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

module.exports = router;
