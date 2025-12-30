// Mining Logic - Mengelola pertambangan emas
const config = require('./config');

class MiningManager {
  constructor(accountData) {
    this.account = accountData;
    this.mines = [];
    this.workers = [];
    this.currentPhase = 'phase1'; // phase1: unlock mines, phase2: upgrade workers
    this.totalGold = 0;
  }

  /**
   * Inisialisasi status tambang
   */
  initializeMines() {
    const requirements = config.game.mineRequirements;
    for (let i = 1; i <= config.game.maxMines; i++) {
      this.mines.push({
        id: i,
        isUnlocked: requirements[i].unlocked,
        minerRequirement: requirements[i].miners,
        minerProgress: 0, // Tracking miners untuk unlock mine berikutnya
        capacity: config.game.mineCapacity,
        currentOre: 0,
        miners: [], // Array miners di tambang ini
        lastClaim: null
      });
    }
    console.log(`[MINING] Initialized ${this.mines.length} mines`);
  }

  /**
   * Cek apakah tambang penuh dan perlu claim
   */
  checkMineCapacity(mineId) {
    const mine = this.mines[mineId - 1];
    if (mine && mine.currentOre >= mine.capacity) {
      return true; // Perlu di-claim
    }
    return false;
  }

  /**
   * Claim emas dari tambang yang penuh
   */
  async claimMine(mineId) {
    const mine = this.mines[mineId - 1];
    if (mine && mine.currentOre > 0) {
      const oreClaimed = mine.currentOre;
      this.totalGold += oreClaimed;
      mine.currentOre = 0;
      mine.lastClaim = new Date();
      console.log(`[MINING] Claimed ${oreClaimed} ore from mine ${mineId}`);
      return oreClaimed;
    }
    return 0;
  }

  /**
   * Cek apakah sudah bisa unlock mine berikutnya
   */
  canUnlockNextMine() {
    for (let i = 1; i < config.game.maxMines; i++) {
      const mine = this.mines[i];
      if (!mine.isUnlocked) {
        // Cek jika sudah punya cukup miners
        if (mine.minerProgress >= mine.minerRequirement) {
          return { mineId: i + 1, ready: true };
        }
      }
    }
    return { ready: false };
  }

  /**
   * Unlock mine berikutnya
   */
  async unlockNextMine() {
    for (let i = 1; i < config.game.maxMines; i++) {
      const mine = this.mines[i];
      if (!mine.isUnlocked && mine.minerProgress >= mine.minerRequirement) {
        mine.isUnlocked = true;
        mine.minerProgress = 0; // Reset progress untuk unlock berikutnya
        console.log(`[MINING] Unlocked mine ${mine.id}`);
        return true;
      }
    }
    return false;
  }

  /**
   * Hitung total miners yang dimiliki
   */
  getTotalMiners() {
    return this.workers.length;
  }

  /**
   * Hitung total pendapatan ore per hari
   */
  calculateDailyProfit() {
    let totalProfit = 0;
    this.workers.forEach(worker => {
      totalProfit += worker.dailyProfit;
    });
    return totalProfit;
  }

  /**
   * Get current mining status
   */
  getStatus() {
    return {
      account: this.account.username,
      totalGold: this.totalGold,
      currentPhase: this.currentPhase,
      totalMiners: this.getTotalMiners(),
      minesUnlocked: this.mines.filter(m => m.isUnlocked).length,
      dailyProfit: this.calculateDailyProfit(),
      mines: this.mines.map(m => ({
        id: m.id,
        unlocked: m.isUnlocked,
        currentOre: m.currentOre,
        capacity: m.capacity,
        minerCount: m.miners.length,
        requirement: m.minerRequirement
      }))
    };
  }
}

module.exports = MiningManager;
