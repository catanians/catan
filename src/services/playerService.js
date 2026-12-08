const db = require('../db');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const path = require('path');

const playerService = {
  ensurePlayerPhotoDir() {
    const uploadDir = path.join(__dirname, '../../public/images/players');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    return uploadDir;
  },

  async createPlayer(name) {
    if (!name || name.trim() === '') {
      throw new Error('Player name is required');
    }
    const trimmedName = name.trim();

    // Check duplicate name
    const players = await this.getPlayers();
    const duplicate = players.some(p => p.name.toLowerCase() === trimmedName.toLowerCase());
    if (duplicate) {
      throw new Error(`Player with name ${trimmedName} already exists`);
    }

    const player = {
      id: `player_${uuidv4()}`,
      partitionKey: 'PLAYER',
      type: 'player',
      name: trimmedName,
      createdAt: new Date().toISOString()
    };

    await db.createItem(player);
    return player;
  },

  async getPlayers() {
    return await db.queryItems({
      query: "SELECT * FROM c WHERE c.partitionKey = 'PLAYER' AND c.type = 'player'"
    });
  },

  async updatePlayerPhoto(playerId, imageInput) {
    if (!playerId) {
      throw new Error('Player ID is required');
    }

    const player = await db.readItem(playerId, 'PLAYER');
    if (!player || player.type !== 'player') {
      throw new Error('Player not found');
    }

    if (!imageInput || String(imageInput).trim() === '') {
      delete player.photoUrl;
      await db.upsertItem(player);
      return player;
    }

    const trimmedInput = String(imageInput).trim();
    if (trimmedInput.startsWith('data:image/')) {
      const uploadDir = this.ensurePlayerPhotoDir();
      const matches = trimmedInput.match(/^data:([a-zA-Z0-9]+\/[a-zA-Z0-9-.+]+);base64,(.+)$/);
      if (!matches || matches.length !== 3) {
        throw new Error('Invalid base64 image format.');
      }

      const mimeType = matches[1];
      const base64Data = matches[2];
      let ext = 'jpg';
      if (mimeType.includes('png')) ext = 'png';
      else if (mimeType.includes('gif')) ext = 'gif';
      else if (mimeType.includes('webp')) ext = 'webp';
      else if (mimeType.includes('svg')) ext = 'svg';

      const fileName = `${playerId}_${Date.now()}.${ext}`;
      const filePath = path.join(uploadDir, fileName);
      fs.writeFileSync(filePath, Buffer.from(base64Data, 'base64'));
      player.photoUrl = `/images/players/${fileName}`;
    } else {
      player.photoUrl = trimmedInput;
    }

    await db.upsertItem(player);
    return player;
  }
};

module.exports = playerService;
