// Game API Client - Fixed form submit detection
const config = require('./config');
const selectors = require('./selectors');

class GameClient {
  constructor(browserManager) {
    this.browserManager = browserManager;
  }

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
      const currentGold = parseFloat(currentGoldText.replace(/\s+/g, '')) || 0;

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
      
      await page.goto('https://gamety.org/?pages=games', {
        waitUntil: 'domcontentloaded',
        timeout: 15000
      }).catch(() => {});

      const newGoldText = await this.browserManager.getText(page, selectors.mining.goldDisplay);
      const newGold = parseFloat(newGoldText.replace(/\s+/g, '')) || 0;
      const oreGained = newGold - currentGold;

      return { success: oreGained > 0, ore: oreGained, newGold };
    } catch (error) {
      return { success: false, ore: 0 };
    }
  }

  /**
   * Buy workers - FIXED: Better button detection & click method
   */
  async buyAllAvailableWorkers(accountId) {
    const MAX_RETRIES = 3;
    let retryCount = 0;

    while (retryCount < MAX_RETRIES) {
      try {
        const page = this.browserManager.getPage(accountId);
        if (!page) throw new Error(`Page not found`);

        // Navigate with retry
        let navSuccess = false;
        for (let i = 0; i < 2; i++) {
          try {
            await page.goto('https://gamety.org/?pages=games', {
              waitUntil: 'domcontentloaded',
              timeout: 20000
            });
            navSuccess = true;
            break;
          } catch (navError) {
            console.log(`[BUY]    ⚠️  Navigation attempt ${i + 1}/2 failed`);
            if (i === 1) throw navError;
            await new Promise(r => setTimeout(r, 3000));
          }
        }

        if (!navSuccess) {
          throw new Error('Navigation failed after retries');
        }

        await new Promise(r => setTimeout(r, 3000));

        const workerNames = ['alpha', 'dragon', 'hawk', 'killer', 'pugilist', 'romeo',
                            'shooter', 'warrior', 'casanova', 'chieftain', 'detector', 'beast'];
        const workerPrices = [10, 20, 30, 40, 50, 75, 100, 150, 200, 250, 500, 1000];

        let totalBought = 0;

        // Get current gold
        const goldText = await page.evaluate(() => {
          const el = document.querySelector('div.col.bal_coin');
          return el ? el.textContent.trim() : null;
        }).catch(() => '0');
        let currentBalance = parseFloat(goldText.replace(/\s+/g, '')) || 0;

        console.log(`[BUY]    💰 Starting balance: ${currentBalance}`);

        // Get worker status - IMPROVED detection
        const workerStatus = await page.evaluate(() => {
          const cards = document.querySelectorAll('#g_person');
          const status = [];
          
          cards.forEach((card, index) => {
            const lvlText = card.querySelector('.lvl_text');
            const count = lvlText ? parseInt(lvlText.textContent.trim()) : 0;
            
            // Check for buy button (name="person_buy")
            const buyBtn = card.querySelector('button[name="person_buy"]');
            // Check for maxed button (name="" or disabled)
            const emptyBtn = card.querySelector('button[name=""]');
            const checkIcon = card.querySelector('i.fa-check');
            
            const isMaxed = count >= 10 || emptyBtn !== null || checkIcon !== null;
            const hasBuyButton = buyBtn !== null && !isMaxed;
            
            let price = 0;
            if (buyBtn && !isMaxed) {
              const btnText = buyBtn.textContent.trim().replace(/\s+/g, '');
              const priceMatch = btnText.match(/\d+/g);
              if (priceMatch && priceMatch.length > 0) {
                // Get last number (the price, bukan dari icon)
                price = parseInt(priceMatch[priceMatch.length - 1]);
              }
            }
            
            status.push({
              index: index,
              count: count,
              isMaxed: isMaxed,
              hasBuyButton: hasBuyButton,
              price: price
            });
          });
          
          return status;
        }).catch(() => []);

        if (workerStatus.length === 0) {
          console.log(`[BUY]    ❌ Failed to get worker status`);
          return { totalBought: 0, finalBalance: currentBalance };
        }

        console.log(`[BUY]    🔍 Worker status detected:`);
        workerStatus.forEach((s, i) => {
          const name = workerNames[i].toUpperCase();
          const state = s.isMaxed ? 'MAXED' : s.hasBuyButton ? 'BUYABLE' : 'LOCKED';
          console.log(`[BUY]       ${name}: ${s.count}/10 - ${state} (price: ${s.price})`);
        });

        // Process each worker
        for (let i = 0; i < 12; i++) {
          const workerName = workerNames[i];
          const workerPrice = workerPrices[i];
          const status = workerStatus[i];

          if (!status) {
            console.log(`[BUY]    ⚠️  ${workerName.toUpperCase()}: Status not found`);
            continue;
          }

          if (status.isMaxed) {
            console.log(`[BUY]    ⏭️  ${workerName.toUpperCase()}: Already maxed (${status.count}/10)\n`);
            continue;
          }

          if (!status.hasBuyButton) {
            console.log(`[BUY]    🔒 ${workerName.toUpperCase()}: Locked\n`);
            continue;
          }

          if (currentBalance < workerPrice) {
            console.log(`[BUY]    ⏸️  ${workerName.toUpperCase()}: Not enough gold (need ${workerPrice}, have ${currentBalance})\n`);
            continue;
          }

          console.log(`[BUY]    📦 Processing ${workerName.toUpperCase()} (${workerPrice} gold)...`);

          let buyCount = 0;
          let isMaxed = false;
          let consecutiveErrors = 0;
          const MAX_ERRORS = 2;

          while (!isMaxed && consecutiveErrors < MAX_ERRORS) {
            if (currentBalance < workerPrice) {
              console.log(`[BUY]       ⏸️  Insufficient balance (${currentBalance} < ${workerPrice})`);
              break;
            }

            try {
              // CRITICAL FIX: Better button detection and click
              const clickResult = await page.evaluate((price) => {
                const cards = document.querySelectorAll('#g_person');
                
                for (const card of cards) {
                  const buyBtn = card.querySelector('button[name="person_buy"]');
                  if (!buyBtn) continue;
                  
                  // Check if it's the right button by price
                  const btnText = buyBtn.textContent.trim().replace(/\s+/g, '');
                  const priceMatch = btnText.match(/\d+/g);
                  
                  if (priceMatch && priceMatch.length > 0) {
                    const btnPrice = parseInt(priceMatch[priceMatch.length - 1]);
                    
                    if (btnPrice === price) {
                      // Click the button directly
                      buyBtn.click();
                      return { clicked: true, method: 'button' };
                    }
                  }
                }
                
                return { clicked: false, method: 'none' };
              }, workerPrice);

              if (!clickResult.clicked) {
                console.log(`[BUY]       🔒 Button not found - Worker likely maxed`);
                isMaxed = true;
                break;
              }

              console.log(`[BUY]       🖱️  Clicked (${clickResult.method})`);

              // Wait for POST + page update
              await new Promise(r => setTimeout(r, 5000));

              // Navigate fresh to see new balance
              try {
                await page.goto('https://gamety.org/?pages=games', {
                  waitUntil: 'domcontentloaded',
                  timeout: 15000
                });
              } catch (navErr) {
                console.log(`[BUY]       ⚠️  Navigation retry...`);
                await new Promise(r => setTimeout(r, 2000));
                await page.goto('https://gamety.org/?pages=games', {
                  waitUntil: 'domcontentloaded',
                  timeout: 15000
                });
              }

              await new Promise(r => setTimeout(r, 2000));

              // Get new balance
              let newBalance = currentBalance;
              try {
                const newGoldText = await page.evaluate(() => {
                  const el = document.querySelector('div.col.bal_coin');
                  return el ? el.textContent.trim() : null;
                });
                
                if (newGoldText) {
                  newBalance = parseFloat(newGoldText.replace(/\s+/g, '')) || currentBalance;
                }
              } catch (balError) {
                console.log(`[BUY]       ⚠️  Balance read error: ${balError.message}`);
                consecutiveErrors++;
                continue;
              }

              const goldSpent = currentBalance - newBalance;

              if (goldSpent > 0 && goldSpent >= workerPrice - 5 && goldSpent <= workerPrice + 5) {
                buyCount++;
                totalBought++;
                currentBalance = newBalance;
                consecutiveErrors = 0;
                console.log(`[BUY]       ✅ Bought #${buyCount} (balance: ${currentBalance})`);

              } else if (goldSpent === 0) {
                // Check if worker actually maxed by re-checking card
                const actuallyMaxed = await page.evaluate((price) => {
                  const cards = document.querySelectorAll('#g_person');
                  
                  for (const card of cards) {
                    const buyBtn = card.querySelector('button[name="person_buy"]');
                    if (!buyBtn) continue;
                    
                    const btnText = buyBtn.textContent.trim().replace(/\s+/g, '');
                    const priceMatch = btnText.match(/\d+/g);
                    
                    if (priceMatch && priceMatch.length > 0) {
                      const btnPrice = parseInt(priceMatch[priceMatch.length - 1]);
                      if (btnPrice === price) {
                        // Button still exists, not maxed
                        return false;
                      }
                    }
                  }
                  
                  // Button not found = maxed
                  return true;
                }, workerPrice);

                if (actuallyMaxed) {
                  console.log(`[BUY]       🏆 Worker MAXED (10/10)`);
                  isMaxed = true;
                  break;
                } else {
                  console.log(`[BUY]       ⚠️  Click failed (gold not spent), retrying...`);
                  consecutiveErrors++;
                  await new Promise(r => setTimeout(r, 2000));
                }
              } else {
                console.log(`[BUY]       ⚠️  Unexpected spend: ${goldSpent}`);
                consecutiveErrors++;
              }

            } catch (buyError) {
              consecutiveErrors++;
              console.log(`[BUY]       ❌ Error (${consecutiveErrors}/${MAX_ERRORS}): ${buyError.message}`);
              
              if (consecutiveErrors >= MAX_ERRORS) {
                console.log(`[BUY]       ❌ Too many errors, skipping worker`);
                break;
              }
              
              await new Promise(r => setTimeout(r, 3000));
            }
          }

          if (buyCount > 0) {
            console.log(`[BUY]    ✅ ${workerName.toUpperCase()}: Bought ${buyCount} workers\n`);
          } else if (isMaxed) {
            console.log(`[BUY]    ⏭️  ${workerName.toUpperCase()}: Already maxed\n`);
          } else {
            console.log(`[BUY]    ⏸️  ${workerName.toUpperCase()}: Skipped\n`);
          }
        }

        console.log(`[BUY]    ✅ Complete: ${totalBought} workers bought`);
        console.log(`[BUY]    💰 Final balance: ${currentBalance}`);

        return { totalBought, finalBalance: currentBalance };

      } catch (error) {
        retryCount++;
        console.error(`[BUY] ❌ Attempt ${retryCount}/${MAX_RETRIES} failed: ${error.message}`);
        
        if (retryCount >= MAX_RETRIES) {
          console.error(`[BUY] ❌ Max retries reached`);
          return { totalBought: 0, finalBalance: 0 };
        }
        
        console.log(`[BUY] 🔄 Retrying in 5 seconds...`);
        await new Promise(r => setTimeout(r, 5000));
      }
    }

    return { totalBought: 0, finalBalance: 0 };
  }

  async getAvailableWorkers(accountId) {
    return [];
  }

  async buyMiner(accountId, minerType = 'alpha') {
    return { success: false };
  }

  async getGameStatus(accountId) {
    try {
      const page = this.browserManager.getPage(accountId);
      const goldText = await this.browserManager.getText(page, selectors.mining.goldDisplay);
      const gold = parseFloat(goldText.replace(/\s+/g, '')) || 0;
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
      await page.goto('https://gamety.org/?pages=games', {
        waitUntil: 'domcontentloaded',
        timeout: 15000
      }).catch(() => {});
      return true;
    } catch (error) {
      return false;
    }
  }
}

module.exports = GameClient;