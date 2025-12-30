// CSS Selectors - Centralized untuk Gamety UI
module.exports = {
  // LOGIN PAGE
  login: {
    email: 'input[name="email"]',
    password: 'input[name="pass"]',
    submitButton: 'button[name="sub_aut"]'
  },

  // MINING PAGE - Display
  mining: {
    goldDisplay: 'div.col.bal_coin',   // Current gold collected (actual selector dari request.md)
    claimButton: 'button[name="games_sbor"]' // Claim per mine
  },

  // WORKER/MINER BUY BUTTONS
  workers: {
    buyButton: 'button[name="person_buy"]', // All worker buy buttons
    // Urutan berdasarkan cost: 10, 20, 30, 40, 50, 75, 100, 150, 200, 250, 500, 1000
    byCost: {
      10: 'button[name="person_buy"]',      // Index 0 - Alpha
      20: 'button[name="person_buy"]',      // Index 1 - Dragon
      30: 'button[name="person_buy"]',      // Index 2 - Hawk
      40: 'button[name="person_buy"]',      // Index 3 - Killer
      50: 'button[name="person_buy"]',      // Index 4 - Pugilist
      75: 'button[name="person_buy"]',      // Index 5 - Romeo
      100: 'button[name="person_buy"]',     // Index 6 - Shooter
      150: 'button[name="person_buy"]',     // Index 7 - Warrior
      200: 'button[name="person_buy"]',     // Index 8 - Casanova
      250: 'button[name="person_buy"]',     // Index 9 - Chieftain
      500: 'button[name="person_buy"]',     // Index 10 - Detector
      1000: 'button[name="person_buy"]'     // Index 11 - Beast
    }
  },

  // MINES - Lock indicators
  mines: {
    lockIndicator: 'img[src*="lock.png"]' // Untuk detect locked mines
  },

  // NAVIGATION
  navigation: {
    minersTab: 'a[href*="pages=miners"]',    // Atau cari based on text "Miners"
    financeTab: 'a[href*="pages=finance"]',  // Finance page
    partnersTab: 'a[href*="pages=partners"]' // Partners page
  },

  // PAYOUT/FINANCE
  payout: {
    usdtBep20: 'a[href*="payout_end&ps=usdt_bep20"]', // USDT BEP20 option
    amountInput: 'input[type="text"].form-control.virtual', // Amount to payout
    payoutButton: 'button[name="sub_payout"]' // Payout submit button
  }
};
