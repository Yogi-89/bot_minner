// Claim Gold - Endpoint untuk claim emas dari tambang

class ClaimManager {
  /**
   * Claim emas dari tambang yang penuh
   * @param {MiningManager} miningManager - Instance mining manager
   * @param {Number} mineId - ID tambang (1-5)
   */
  static async claimGoldFromMine(miningManager, mineId) {
    try {
      const mine = miningManager.mines[mineId - 1];
      
      if (!mine) {
        console.error(`[CLAIM] Mine ${mineId} not found`);
        return false;
      }

      if (!mine.isUnlocked) {
        console.error(`[CLAIM] Mine ${mineId} is not unlocked yet`);
        return false;
      }

      if (mine.currentGold <= 0) {
        console.log(`[CLAIM] Mine ${mineId} has no gold to claim`);
        return false;
      }

      // TODO: Implement actual claim action ke game
      // Steps:
      // 1. Navigate ke halaman mining
      // 2. Click tombol claim pada tambang tersebut
      // 3. Tunggu animasi selesai
      // 4. Verify emas sudah diklaim

      const goldClaimed = await miningManager.claimMine(mineId);
      console.log(`[CLAIM] Successfully claimed ${goldClaimed} gold from mine ${mineId}`);
      return true;

    } catch (error) {
      console.error(`[CLAIM] Error claiming from mine ${mineId}:`, error.message);
      return false;
    }
  }

  /**
   * Claim emas dari semua tambang sekaligus
   * @param {MiningManager} miningManager - Instance mining manager
   */
  static async claimAllMines(miningManager) {
    console.log('[CLAIM] Attempting to claim from all mines...');
    
    let totalClaimed = 0;
    const results = [];

    for (let i = 1; i <= miningManager.mines.length; i++) {
      const mine = miningManager.mines[i - 1];
      
      if (mine.isUnlocked && mine.currentGold > 0) {
        const success = await this.claimGoldFromMine(miningManager, i);
        if (success) {
          totalClaimed += mine.currentGold;
          results.push({ mineId: i, success: true });
        } else {
          results.push({ mineId: i, success: false });
        }
      }
    }

    console.log(`[CLAIM] Claim session completed. Total: ${totalClaimed} gold claimed`);
    console.log('[CLAIM] Results:', results);
    
    return { totalClaimed, results };
  }

  /**
   * Setup auto-claim interval
   * @param {MiningManager} miningManager - Instance mining manager
   * @param {Number} interval - Interval dalam milliseconds
   */
  static setupAutoClaim(miningManager, interval) {
    console.log(`[CLAIM] Setting up auto-claim with ${interval}ms interval`);
    
    return setInterval(() => {
      this.claimAllMines(miningManager).catch(console.error);
    }, interval);
  }
}

module.exports = ClaimManager;
