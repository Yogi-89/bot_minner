// Konfigurasi Bot Mining Gamety
module.exports = {
  // Konfigurasi Game
  game: {
    url: 'https://gamety.org/',
    maxMines: 5,
    mineCapacity: 2000,
    mineRequirements: {
      1: { miners: 0, unlocked: true },
      2: { miners: 480, unlocked: false },
      3: { miners: 360, unlocked: false },
      4: { miners: 240, unlocked: false },
      5: { miners: 120, unlocked: false }
    }
  },

  // Konfigurasi Worker (12 Tipe)
  worker: {
    alpha: {
      name: 'Alpha',
      cost: 10,
      dailyProfit: 5,
      tier: 1
    },
    dragon: {
      name: 'Dragon',
      cost: 20,
      dailyProfit: 10,
      tier: 2
    },
    hawk: {
      name: 'Hawk',
      cost: 30,
      dailyProfit: 15,
      tier: 3
    },
    killer: {
      name: 'Killer',
      cost: 40,
      dailyProfit: 20,
      tier: 4
    },
    pugilist: {
      name: 'Pugilist',
      cost: 50,
      dailyProfit: 25,
      tier: 5
    },
    romeo: {
      name: 'Romeo',
      cost: 75,
      dailyProfit: 38,
      tier: 6
    },
    shooter: {
      name: 'Shooter',
      cost: 100,
      dailyProfit: 50,
      tier: 7
    },
    warrior: {
      name: 'Warrior',
      cost: 150,
      dailyProfit: 75,
      tier: 8
    },
    casanova: {
      name: 'Casanova',
      cost: 200,
      dailyProfit: 100,
      tier: 9
    },
    chieftain: {
      name: 'Chieftain',
      cost: 250,
      dailyProfit: 125,
      tier: 10
    },
    detector: {
      name: 'Detector',
      cost: 500,
      dailyProfit: 250,
      tier: 11
    },
    beast: {
      name: 'Beast',
      cost: 1000,
      dailyProfit: 500,
      tier: 12
    }
  },

  // Konfigurasi Strategy Bot
  strategy: {
    phase1: {
      name: 'Unlock All Mines',
      priority: 'buy_miners_for_unlock',
      description: 'Fokus membeli miners termurah untuk unlock semua 5 tambang'
    },
    phase2: {
      name: 'Optimize Miners',
      priority: 'upgrade_to_best_miners',
      description: 'Upgrade miners ke tier yang lebih tinggi untuk profit maksimal'
    }
  },

  // Konfigurasi Withdrawal
  withdrawal: {
    enabled: false,
    crypto: 'USDT',
    network: 'BEP20',
    address: '0x47443cef765320f815c651fab1196c7ad55789a5',
    minimumAmount: 100
  },

  // Konfigurasi Bot Headless Browser
  bot: {
    autoClaimInterval: 3600000, // 1 jam 
    sessionCheckInterval: 300000, // 5 menit
    loginRetryAttempts: 3,
    loginRetryDelay: 5000, // 5 detik
    concurrentAccounts: 1,
    delayBetweenActions: 3000, // 3 detik
    delayBetweenLogins: 100000 // CRITICAL: 100 detik (1m 40s) untuk avoid "Wait 90 seconds"
  },

  // Puppeteer Configuration
  browser: {
    headless: true,
    timeout: 120000,
    navigationTimeout: 60000
  }
};