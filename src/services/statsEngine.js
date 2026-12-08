const statsEngine = {
  calculateStats(matches, players, division = null) {
    const filteredMatches = division
      ? matches.filter(m => m.division === parseInt(division, 10))
      : matches;

    const sortedMatches = [...filteredMatches].sort((a, b) => new Date(a.playedAt) - new Date(b.playedAt));

    const stats = {};
    for (const player of players) {
      stats[player.id] = {
        id: player.id,
        name: player.name,
        tilePreference: player.tilePreference || null,
        totalWins: 0,
        totalLosses: 0,
        winRate: 0,
        placements: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
        currentStreak: 0,
        maxStreak: 0,
        gamesWithStatsCount: 0,
        totalVps: 0,
        totalMiscPoints: 0,
        totalMetropolises: 0,
        totalCities: 0,
        totalSettlements: 0,
        totalLongestRoads: 0
      };
    }

    for (const match of sortedMatches) {
      for (const p of match.placements) {
        const pId = p.playerId;
        if (!stats[pId]) {
          stats[pId] = {
            id: pId,
            name: p.playerName,
            tilePreference: null,
            totalWins: 0,
            totalLosses: 0,
            winRate: 0,
            placements: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
            currentStreak: 0,
            maxStreak: 0,
            gamesWithStatsCount: 0,
            totalVps: 0,
            totalMiscPoints: 0,
            totalMetropolises: 0,
            totalCities: 0,
            totalSettlements: 0,
            totalLongestRoads: 0
          };
        }

        const pStats = stats[pId];
        
        if (!match.isSimpleMatch || p.place === 1) {
          pStats.placements[p.place] = (pStats.placements[p.place] || 0) + 1;
        }

        const hasDetails = p.settlements !== null && p.settlements !== undefined;
        if (hasDetails) {
          pStats.gamesWithStatsCount += 1;
          const vp = (p.victoryPoints !== null && p.victoryPoints !== undefined) ? (parseInt(p.victoryPoints, 10) || 0) : 0;
          const settlements = parseInt(p.settlements, 10) || 0;
          const cities = parseInt(p.cities, 10) || 0;
          const metropolises = typeof p.metropolis === 'boolean' ? (p.metropolis ? 1 : 0) : (parseInt(p.metropolis, 10) || 0);
          const longestRoad = p.longestRoad ? 1 : 0;

          const miscPoints = vp - (settlements + (2 * cities) + (2 * metropolises) + (2 * longestRoad));

          pStats.totalVps += vp;
          pStats.totalMiscPoints += miscPoints;
          pStats.totalMetropolises += metropolises;
          pStats.totalCities += cities;
          pStats.totalSettlements += settlements;
          pStats.totalLongestRoads += longestRoad;
        }

        if (p.place === 1) {
          pStats.totalWins += 1;
          pStats.currentStreak += 1;
          if (pStats.currentStreak > pStats.maxStreak) {
            pStats.maxStreak = pStats.currentStreak;
          }
        } else {
          pStats.totalLosses += 1;
          pStats.currentStreak = 0;
        }
      }
    }

    return Object.values(stats).map(pStats => {
      const totalGames = pStats.totalWins + pStats.totalLosses;
      pStats.winRate = totalGames > 0 ? (pStats.totalWins / totalGames) : 0;
      
      const count = pStats.gamesWithStatsCount;
      pStats.avgVps = count > 0 ? (pStats.totalVps / count).toFixed(1) : '-';
      pStats.avgMiscPoints = count > 0 ? (pStats.totalMiscPoints / count).toFixed(1) : '-';
      pStats.avgSettlements = count > 0 ? (pStats.totalSettlements / count).toFixed(1) : '-';
      pStats.avgCities = count > 0 ? (pStats.totalCities / count).toFixed(1) : '-';
      pStats.avgMetropolises = count > 0 ? (pStats.totalMetropolises / count).toFixed(1) : '-';
      pStats.longestRoadRate = count > 0 ? Math.round((pStats.totalLongestRoads / count) * 100) + '%' : '-';
      
      return pStats;
    });
  },

  calculateSeasonSummary(matches, players) {
    const safeMatches = Array.isArray(matches) ? matches : [];
    const safePlayers = Array.isArray(players) ? players : [];
    const playerStats = this.calculateStats(safeMatches, safePlayers, null);

    const divisionCounts = { 4: 0, 5: 0, 6: 0 };
    for (const m of safeMatches) {
      if (divisionCounts[m.division] !== undefined) {
        divisionCounts[m.division] += 1;
      }
    }

    const pickTop = (candidates, getValue) => {
      if (candidates.length === 0) return null;
      let maxVal = -Infinity;
      let winners = [];
      for (const item of candidates) {
        const val = getValue(item);
        if (val > maxVal) {
          maxVal = val;
          winners = [item];
        } else if (val === maxVal) {
          winners.push(item);
        }
      }
      return { maxVal, winners };
    };

    const withGames = playerStats.filter(p => (p.totalWins + p.totalLosses) > 0);
    const withWins = withGames.filter(p => p.totalWins > 0);
    const topWins = pickTop(withWins, p => p.totalWins);

    // Highest win rate strictly over 3 games played (4+ games)
    const qualifiedWinRate = withGames.filter(p => (p.totalWins + p.totalLosses) > 3);
    const topWinRate = pickTop(qualifiedWinRate, p => p.winRate);

    const withStreaks = withGames.filter(p => p.maxStreak > 0);
    const topStreak = pickTop(withStreaks, p => p.maxStreak);

    const withAvgVps = withGames.filter(p => p.gamesWithStatsCount > 0 && p.avgVps !== '-');
    const topAvgVps = pickTop(withAvgVps, p => parseFloat(p.avgVps));

    const topGames = pickTop(withGames, p => p.totalWins + p.totalLosses);

    return {
      gamesPlayed: safeMatches.length,
      divisionCounts,
      mostWinningPlayer: topWins
        ? {
            names: topWins.winners.map(w => w.name),
            wins: topWins.maxVal
          }
        : null,
      highestWinRate: topWinRate
        ? {
            names: topWinRate.winners.map(w => w.name),
            winRate: topWinRate.maxVal,
            wins: topWinRate.winners[0].totalWins,
            games: topWinRate.winners[0].totalWins + topWinRate.winners[0].totalLosses
          }
        : null,
      longestWinStreak: topStreak
        ? {
            names: topStreak.winners.map(w => w.name),
            maxStreak: topStreak.maxVal
          }
        : null,
      highestAvgVps: topAvgVps
        ? {
            names: topAvgVps.winners.map(w => w.name),
            avgVps: topAvgVps.maxVal.toFixed(1)
          }
        : null,
      mostActivePlayer: topGames
        ? {
            names: topGames.winners.map(w => w.name),
            games: topGames.maxVal
          }
        : null
    };
  }
};

module.exports = statsEngine;
