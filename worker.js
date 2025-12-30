// Worker Management - Mengelola miners di tambang
const config = require('./config');

class WorkerManager {
  constructor() {
    this.miners = []; // Semua miners yang dimiliki
    this.nextId = 1;
  }

  /**
   * Beli miner baru (tipe termurah dulu untuk unlock mines)
   * @param {MiningManager} miningManager - Instance mining manager
   * @param {String} minerType - Tipe miner (alpha, dragon, hawk, etc)
   */
  buyMiner(miningManager, minerType = 'alpha') {
    const minerConfig = config.worker[minerType];
    
    if (!minerConfig) {
      console.log(`[WORKER] Miner type ${minerType} not found`);
      return null;
    }

    if (miningManager.totalGold >= minerConfig.cost) {
      // Kurangi emas dari total
      miningManager.totalGold -= minerConfig.cost;
      
      const miner = {
        id: this.nextId++,
        type: minerType,
        name: minerConfig.name,
        tier: minerConfig.tier,
        cost: minerConfig.cost,
        dailyProfit: minerConfig.dailyProfit,
        purchasedAt: new Date(),
        assignedToMine: null
      };
      
      this.miners.push(miner);
      console.log(`[WORKER] Bought ${minerConfig.name} miner for ${minerConfig.cost} gold. Daily profit: ${minerConfig.dailyProfit}`);
      return miner;
    }
    
    console.log(`[WORKER] Not enough gold to buy ${minerType}. Need: ${minerConfig.cost}, Have: ${miningManager.totalGold}`);
    return null;
  }

  /**
   * Upgrade miner ke tier yang lebih tinggi
   * @param {Number} minerId - ID miner
   * @param {String} newType - Tipe baru (alpha -> dragon, etc)
   * @param {MiningManager} miningManager - Instance mining manager
   */
  upgradeMiner(minerId, newType, miningManager) {
    const miner = this.miners.find(m => m.id === minerId);
    const newConfig = config.worker[newType];
    
    if (!miner || !newConfig) {
      console.log(`[WORKER] Cannot upgrade miner ${minerId} to ${newType}`);
      return false;
    }

    // Cek apakah tier lebih tinggi
    if (newConfig.tier <= miner.tier) {
      console.log(`[WORKER] New tier must be higher than current tier`);
      return false;
    }

    // Hitung biaya upgrade
    const upgradeCost = newConfig.cost - miner.cost;
    
    if (miningManager.totalGold >= upgradeCost) {
      miningManager.totalGold -= upgradeCost;
      miner.type = newType;
      miner.name = newConfig.name;
      miner.tier = newConfig.tier;
      miner.cost = newConfig.cost;
      miner.dailyProfit = newConfig.dailyProfit;
      
      console.log(`[WORKER] Upgraded miner ${minerId} to ${newType}. Daily profit now: ${newConfig.dailyProfit}`);
      return true;
    }
    
    console.log(`[WORKER] Not enough gold to upgrade. Need: ${upgradeCost}, Have: ${miningManager.totalGold}`);
    return false;
  }

  /**
   * Alokasikan miner ke tambang tertentu
   * @param {Number} minerId - ID miner
   * @param {Number} mineId - ID tambang (1-5)
   * @param {MiningManager} miningManager - Instance mining manager
   */
  assignMinerToMine(minerId, mineId, miningManager) {
    const miner = this.miners.find(m => m.id === minerId);
    const mine = miningManager.mines[mineId - 1];
    
    if (!miner) {
      console.log(`[WORKER] Miner ${minerId} not found`);
      return false;
    }

    if (!mine) {
      console.log(`[WORKER] Mine ${mineId} not found`);
      return false;
    }

    if (!mine.isUnlocked) {
      console.log(`[WORKER] Mine ${mineId} is not unlocked yet`);
      return false;
    }

    // Remove dari mine sebelumnya jika ada
    if (miner.assignedToMine !== null) {
      const oldMine = miningManager.mines[miner.assignedToMine - 1];
      oldMine.miners = oldMine.miners.filter(m => m.id !== minerId);
    }

    // Assign ke mine baru
    mine.miners.push(miner);
    miner.assignedToMine = mineId;
    
    console.log(`[WORKER] Assigned miner ${minerId} (${miner.name}) to mine ${mineId}`);
    return true;
  }

  /**
   * Get all miners info
   */
  getStatus() {
    return {
      totalMiners: this.miners.length,
      miners: this.miners.map(m => ({
        id: m.id,
        name: m.name,
        tier: m.tier,
        dailyProfit: m.dailyProfit,
        assignedToMine: m.assignedToMine,
        purchasedAt: m.purchasedAt
      }))
    };
  }

  /**
   * Get miners by type
   */
  getMinersByType(type) {
    return this.miners.filter(m => m.type === type);
  }

  /**
   * Get total daily profit
   */
  getTotalProfit() {
    return this.miners.reduce((sum, m) => sum + m.dailyProfit, 0);
  }
}

module.exports = WorkerManager;
