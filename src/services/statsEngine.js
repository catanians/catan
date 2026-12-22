const MIN_GAMES_FOR_POWER_RANK = 4;
const BAYESIAN_PRIOR_MEAN = 0.25;
const BAYESIAN_PRIOR_WEIGHT = 4;

function calculateBaseStats(matches, players, division = null) {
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

  const list = Object.values(stats).map(pStats => {
    const totalGames = pStats.totalWins + pStats.totalLosses;
    pStats.winRate = totalGames > 0 ? (pStats.totalWins / totalGames) : 0;

    const count = pStats.gamesWithStatsCount;
    pStats.avgVps = count > 0 ? (pStats.totalVps / count).toFixed(1) : '-';
    pStats.avgMiscPoints = count > 0 ? (pStats.totalMiscPoints / count).toFixed(1) : '-';
    pStats.avgSettlements = count > 0 ? (pStats.totalSettlements / count).toFixed(1) : '-';
    pStats.avgCities = count > 0 ? (pStats.totalCities / count).toFixed(1) : '-';
    pStats.avgMetropolises = count > 0 ? (pStats.totalMetropolises / count).toFixed(1) : '-';
    pStats.longestRoadRate = count > 0 ? Math.round((pStats.totalLongestRoads / count) * 100) + '%' : '-';

    pStats.smoothedWinRate = pStats.totalWins > 0
      ? (pStats.totalWins + (BAYESIAN_PRIOR_MEAN * BAYESIAN_PRIOR_WEIGHT)) / (totalGames + BAYESIAN_PRIOR_WEIGHT)
      : 0;

    return pStats;
  });

  // Compute relative 60% Bayesian win-rate + 40% avg VPs Power Score (0-100)
  const activePlayers = list.filter(p => (p.totalWins + p.totalLosses) > 0);
  const qualifiedPlayers = list.filter(p => (p.totalWins + p.totalLosses) >= MIN_GAMES_FOR_POWER_RANK);
  const normPool = qualifiedPlayers.length > 0 ? qualifiedPlayers : activePlayers;

  const topSmoothedWinRate = normPool.length > 0 ? Math.max(...normPool.map(p => p.smoothedWinRate)) : 0;
  const avgVpValues = normPool
    .map(p => (p.avgVps !== '-' ? parseFloat(p.avgVps) : null))
    .filter(v => v !== null && !isNaN(v));
  const topAvgVps = avgVpValues.length > 0 ? Math.max(...avgVpValues) : 0;

  list.forEach(pStats => {
    const totalGames = pStats.totalWins + pStats.totalLosses;
    if (totalGames === 0) {
      pStats._rawPowerScore = null;
      pStats.powerScore = '-';
      pStats.powerRank = null;
      pStats.powerBreakdown = null;
      return;
    }

    const numericAvgVps = pStats.avgVps !== '-' ? parseFloat(pStats.avgVps) : null;
    const winRateComponent = topSmoothedWinRate > 0 ? 60 * (pStats.smoothedWinRate / topSmoothedWinRate) : 0;
    const avgVpsComponent = (numericAvgVps !== null && !isNaN(numericAvgVps) && topAvgVps > 0)
      ? 40 * (numericAvgVps / topAvgVps)
      : 0;
    const score = winRateComponent + avgVpsComponent;

    pStats._rawPowerScore = score;
    pStats.powerScore = totalGames >= MIN_GAMES_FOR_POWER_RANK ? score.toFixed(1) : '-';
    pStats.powerRank = null;
    pStats.powerBreakdown = {
      smoothedWinRate: pStats.smoothedWinRate,
      topSmoothedWinRate,
      avgVps: numericAvgVps,
      topAvgVps,
      winRatePts: Number(winRateComponent.toFixed(1)),
      avgVpsPts: Number(avgVpsComponent.toFixed(1)),
      totalScore: Number(score.toFixed(1)),
      qualified: totalGames >= MIN_GAMES_FOR_POWER_RANK
    };
  });

  // Assign display powerRank (1..Q) to qualified players, and internal global rank (1..N) for SoO
  const rankedQualified = list
    .filter(p => p.powerScore !== '-')
    .sort((a, b) => (b._rawPowerScore - a._rawPowerScore) || (b.totalWins - a.totalWins) || a.name.localeCompare(b.name));
  rankedQualified.forEach((p, idx) => {
    p.powerRank = idx + 1;
  });

  const rankedAllActive = list
    .filter(p => p._rawPowerScore !== null && p._rawPowerScore !== undefined)
    .sort((a, b) => {
      const aQual = a.powerRank !== null ? 1 : 0;
      const bQual = b.powerRank !== null ? 1 : 0;
      if (aQual !== bQual) return bQual - aQual;
      return (b._rawPowerScore - a._rawPowerScore) || (b.totalWins - a.totalWins) || a.name.localeCompare(b.name);
    });
  rankedAllActive.forEach((p, idx) => {
    p._globalRankForSoO = idx + 1;
  });

  return { list, sortedMatches };
}

const statsEngine = {
  calculateStats(matches, players, division = null) {
    const { list, sortedMatches } = calculateBaseStats(matches, players, division);

    // Opponent strength & rank always reference each opponent's global Power Score across all divisions
    const globalList = division
      ? calculateBaseStats(matches, players, null).list
      : list;

    const globalInfoMap = new Map();
    globalList.forEach(p => {
      if (p._rawPowerScore !== null && p._rawPowerScore !== undefined) {
        globalInfoMap.set(p.id, {
          id: p.id,
          name: p.name,
          rawScore: p._rawPowerScore,
          powerScore: p.powerScore,
          powerRank: p.powerRank,
          globalRank: p._globalRankForSoO
        });
      }
    });

    const oppAcc = {};
    for (const match of sortedMatches) {
      const placements = match.placements || [];
      for (const p of placements) {
        if (!oppAcc[p.playerId]) {
          oppAcc[p.playerId] = {
            sumScore: 0,
            sumRank: 0,
            count: 0,
            winSumScore: 0,
            winSumRank: 0,
            winCount: 0,
            byOpponent: {}
          };
        }
        const playerWon = p.place === 1;
        for (const opp of placements) {
          if (opp.playerId === p.playerId) continue;
          const oppInfo = globalInfoMap.get(opp.playerId);
          if (!oppInfo) continue;

          const acc = oppAcc[p.playerId];
          acc.sumScore += oppInfo.rawScore;
          acc.sumRank += oppInfo.globalRank;
          acc.count += 1;

          if (playerWon) {
            acc.winSumScore += oppInfo.rawScore;
            acc.winSumRank += oppInfo.globalRank;
            acc.winCount += 1;
          }

          if (!acc.byOpponent[opp.playerId]) {
            acc.byOpponent[opp.playerId] = {
              id: opp.playerId,
              name: oppInfo.name,
              powerRank: oppInfo.powerRank,
              globalRank: oppInfo.globalRank,
              powerScore: oppInfo.powerScore,
              gamesFaced: 0,
              winsAgainst: 0,
              opponentWinsAgainst: 0
            };
          }
          acc.byOpponent[opp.playerId].gamesFaced += 1;
          if (playerWon) {
            acc.byOpponent[opp.playerId].winsAgainst += 1;
          } else if (opp.place === 1) {
            acc.byOpponent[opp.playerId].opponentWinsAgainst += 1;
          }
        }
      }
    }

    return list.map(pStats => {
      const acc = oppAcc[pStats.id];
      pStats.avgOpponentStrength = (acc && acc.count > 0)
        ? (acc.sumScore / acc.count).toFixed(1)
        : '-';
      pStats.avgOpponentRank = (acc && acc.count > 0)
        ? (acc.sumRank / acc.count).toFixed(1)
        : '-';
      pStats.avgWinOpponentRank = (acc && acc.winCount > 0)
        ? (acc.winSumRank / acc.winCount).toFixed(1)
        : '-';
      pStats.avgWinOpponentStrength = (acc && acc.winCount > 0)
        ? (acc.winSumScore / acc.winCount).toFixed(1)
        : '-';
      pStats.opponentBreakdown = acc
        ? Object.values(acc.byOpponent).sort((a, b) => (b.gamesFaced - a.gamesFaced) || a.name.localeCompare(b.name))
        : [];
      delete pStats._rawPowerScore;
      delete pStats._globalRankForSoO;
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
