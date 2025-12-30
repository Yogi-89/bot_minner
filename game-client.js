// Game API Client - POST Request Strategy (BENAR)
const config = require('./config');
const selectors = require('./selectors');

class GameClient {
  constructor(browserManager) {
    this.browserManager = browserManager;
  }

  /**
   * Claim ore - POST games_sbor=1
   */
  async claimOre(accountId, mineId = 1) {
    try {
      const page = this.browserManager.getPage(accountId);
      if (!page) throw new Error(`Page not found`);

      const mineUrl = mineId === 1 
        ? 'https://gamety.org/?pages=games'
        : `https://gamety.org/?pages=games&type=${mineId}`;

      await this.browserManager.goto(page, mineUrl);
      await new Promise(r => setTimeout(r, 2000));

      const currentGoldText = await this.browserManager.getText(page, selectors.mining.goldDisplay);
      const currentGold = parseFloat(currentGoldText) || 0;

      // POST games_sbor via button click
      const clicked = await page.evaluate((targetMineId) => {
        const claimButtons = document.querySelectorAll('button[name="games_sbor"]');
        for (let btn of claimButtons) {
          if (parseInt(btn.getAttribute('value')) === targetMineId) {
            btn.click();
            return true;
          }
        }
        return false;
      }, mineId);

      if (!clicked) return { success: false, ore: 0 };

      await new Promise(r => setTimeout(r, 2500));
      await page.reload({ waitUntil: 'domcontentloaded', timeout: 10000 }).catch(() => {});

      const newGoldText = await this.browserManager.getText(page, selectors.mining.goldDisplay);
      const newGold = parseFloat(newGoldText) || 0;
      const oreGained = newGold - currentGold;

      return { success: oreGained > 0, ore: oreGained, newGold };
    } catch (error) {
      return { success: false, ore: 0 };
    }
  }

  /**
   * Buy ALL workers - Beli dari p1 sampai MAXED, baru lanjut p2, dst
   */
  async buyAllAvailableWorkers(accountId) {
    try {
      const page = this.browserManager.getPage(accountId);
      if (!page) throw new Error(`Page not found`);

      // Navigate ke games page
      await page.goto('https://gamety.org/?pages=games', {
        waitUntil: 'domcontentloaded',
        timeout: 15000
      });
      await new Promise(r => setTimeout(r, 2000));

      const workerNames = ['alpha', 'dragon', 'hawk', 'killer', 'pugilist', 'romeo',
                          'shooter', 'warrior', 'casanova', 'chieftain', 'detector', 'beast'];
      const workerPrices = [10, 20, 30, 40, 50, 75, 100, 150, 200, 250, 500, 1000];

      let totalBought = 0;
      let currentBalance = 0;

      // Get current gold
      const goldText = await page.evaluate(() => {
        const el = document.querySelector('div.col.bal_coin');
        return el ? el.textContent.trim() : null;
      });
      currentBalance = parseFloat(goldText) || 0;

      console.log(`[BUY]    💰 Starting balance: ${currentBalance}`);
      console.log(`[BUY]    🔄 Buying workers from cheapest to most expensive...`);

      // Loop p1 (alpha) sampai p12 (beast)
      for (let i = 0; i < 12; i++) {
        const workerName = workerNames[i];
        const workerPrice = workerPrices[i];
        const pValue = `p${i + 1}`;

        console.log(`[BUY]    📦 Processing ${workerName.toUpperCase()} (${pValue} @ ${workerPrice} gold)...`);

        // Buy sampai maxed atau balance habis
        let buyCount = 0;
        let isMaxed = false;

        while (!isMaxed && currentBalance >= workerPrice) {
          // POST person_buy via button click
          const result = await page.evaluate((price) => {
            const buttons = document.querySelectorAll('button[name="person_buy"]');
            for (const btn of buttons) {
              const text = btn.textContent.trim().replace(/\s+/g, '');
              const btnPrice = parseInt(text);
              if (btnPrice === price) {
                btn.click();
                return { clicked: true };
              }
            }
            return { clicked: false };
          }, workerPrice);

          if (!result.clicked) {
            console.log(`[BUY]       🔒 Button not found - Worker is maxed or locked`);
            isMaxed = true;
            break;
          }

          // Wait for response
          await new Promise(r => setTimeout(r, 2000));

          // Check new balance
          const newGoldText = await page.evaluate(() => {
            const el = document.querySelector('div.col.bal_coin');
            return el ? el.textContent.trim() : null;
          });
          const newBalance = parseFloat(newGoldText) || 0;
          const goldSpent = currentBalance - newBalance;

          if (goldSpent > 0 && goldSpent >= workerPrice - 5 && goldSpent <= workerPrice + 5) {
            // SUCCESS - Beli berhasil
            buyCount++;
            totalBought++;
            currentBalance = newBalance;
            console.log(`[BUY]       ✅ Bought #${buyCount} (balance: ${currentBalance})`);

            // Reload page untuk sync
            await page.reload({ waitUntil: 'domcontentloaded', timeout: 10000 }).catch(() => {});
            await new Promise(r => setTimeout(r, 1500));

          } else if (goldSpent === 0) {
            // MAXED - Gold tidak berkurang = worker sudah maxed
            console.log(`[BUY]       🏆 Worker is MAXED (10/10)`);
            isMaxed = true;
            break;

          } else {
            // Unexpected
            console.log(`[BUY]       ⚠️  Unexpected result (spent ${goldSpent})`);
            break;
          }
        }

        if (buyCount > 0) {
          console.log(`[BUY]    ✅ ${workerName.toUpperCase()}: Bought ${buyCount} worker(s)\n`);
        } else if (isMaxed) {
          console.log(`[BUY]    ⏭️  ${workerName.toUpperCase()}: Already maxed, skipping\n`);
        } else {
          console.log(`[BUY]    ⏸️  ${workerName.toUpperCase()}: Not enough gold (need ${workerPrice}, have ${currentBalance})\n`);
        }

        // Jika balance tidak cukup untuk worker ini, tidak akan cukup untuk yang lebih mahal
        if (currentBalance < workerPrice) {
          console.log(`[BUY]    🛑 Balance too low for remaining workers. Stopping.`);
          break;
        }
      }

      console.log(`[BUY]    ✅ Buy cycle complete: ${totalBought} workers bought`);
      console.log(`[BUY]    💰 Final balance: ${currentBalance}`);

      return { totalBought, finalBalance: currentBalance };

    } catch (error) {
      console.error(`[BUY] ❌ Error: ${error.message}`);
      return { totalBought: 0, finalBalance: 0 };
    }
  }

  /**
   * DEPRECATED - Tidak dipakai lagi
   */
  async getAvailableWorkers(accountId) {
    // Method ini tidak dipakai lagi
    // Karena strategy baru: langsung POST loop p1-p12
    return [];
  }

  /**
   * DEPRECATED - Tidak dipakai lagi
   */
  async buyMiner(accountId, minerType = 'alpha') {
    // Method ini tidak dipakai lagi
    // Gunakan buyAllAvailableWorkers() instead
    return { success: false };
  }

  async getGameStatus(accountId) {
    try {
      const page = this.browserManager.getPage(accountId);
      const goldText = await this.browserManager.getText(page, selectors.mining.goldDisplay);
      const gold = parseFloat(goldText) || 0;
      const lockedMines = await page.$$(selectors.mines.lockIndicator);
      const unlockedCount = 5 - lockedMines.length;
      return { gold, minesUnlocked: unlockedCount };
    } catch (error) {
      return null;
    }
  }

  async refresh(accountId) {
    try {
      const page = this.browserManager.getPage(accountId);
      if (!page) return false;
      await page.reload({ waitUntil: 'domcontentloaded', timeout: 15000 }).catch(() => {});
      return true;
    } catch (error) {
      return false;
    }
  }
}

module.exports = GameClient;