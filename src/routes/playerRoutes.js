const express = require('express');
const router = express.Router();
const playerService = require('../services/playerService');
const { requireAuth } = require('../middleware/auth');

router.get('/', async (req, res) => {
  try {
    const players = await playerService.getPlayers();
    res.json(players);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', async (req, res) => {
  try {
    const { name } = req.body;
    const player = await playerService.createPlayer(name);
    res.status(201).json(player);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.put('/:id/photo', requireAuth, async (req, res) => {
  try {
    if (!req.user.isAdmin && req.user.playerId !== req.params.id) {
      return res.status(403).json({
        error: 'You can only update your own player picture unless you are an admin'
      });
    }

    const { photoUrl, image } = req.body;
    const imageInput = image !== undefined ? image : photoUrl;
    const player = await playerService.updatePlayerPhoto(req.params.id, imageInput);
    res.json({ message: 'Player picture updated successfully', player });
  } catch (err) {
    const status = err.message === 'Player not found' ? 404 : 400;
    res.status(status).json({ error: err.message });
  }
});

module.exports = router;
