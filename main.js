// Main Bot - Orchestration dengan Headless Browser (FIXED V4 - Navigation Timeout Fix)
const BrowserManager = require('./browser');
const AuthManager = require('./auth');
const GameClient = require('./game-client');
const MiningManager = require('./mining');
const WorkerManager = require('./worker');
const config = require('./config');
const accounts = require('./accounts');

class GametyBot {
  constructor() {
    this.browserManager = new BrowserManager();
    this.authManager = null;
    this.gameClient = null;
    this.sessions = new Map();
    this.isRunning = false;
    this.botMode = 1;
    this.initialLoginDone = false;
  }

  async initialize() {
    console.log('\n╔══════════════════════════════════════════════╗');
    console.log('║   🎮 GAMETY MINING BOT v1.0.0              ║');
    console.log('║   Headless Browser Automation              ║');
    console.log('╚══════════════════════════════════════════════╝\n');

    const browserOk = await this.browserManager.initialize();
    if (!browserOk) {
      console.error('[BOT] ❌ Failed to initialize browser');
      return false;
    }

    this.authManager = new AuthManager(this.browserManager);
    this.gameClient = new GameClient(this.browserManager);

    console.log(`[BOT] 📝 Loading ${accounts.length} account(s)...\n`);

    if (accounts.length === 0) {
      console.error('[BOT] ❌ No accounts configured in accounts.js');
      return false;
    }

    let accountIndex = 0;
    for (const account of accounts) {
      try {
        accountIndex++;
        const accountId = `${account.username}_${Date.now()}_${accountIndex}`;
        
        console.log(`[BOT] [${accountIndex}/${accounts.length}] Creating isolated session for: ${account.username}`);
        
        await this.browserManager.createPage(accountId, true);

        const session = {
          accountId,
          account,
          miningManager: new MiningManager(account),
          workerManager: new WorkerManager(),
          isLoggedIn: false,
          lastActivity: null,
          errorCount: 0
        };

        session.miningManager.initializeMines();
        this.sessions.set(accountId, session);

        console.log(`[BOT] ✅ Session prepared for: ${account.username}\n`);
        
        await this.delay(500);
      } catch (error) {
        console.error(`[BOT] ❌ Failed to prepare session for ${account.username}:`, error.message);
      }
    }

    console.log(`[BOT] ✅ Bot initialized with ${this.sessions.size} account(s)\n`);
    return true;
  }

  async initialLoginAll() {
    console.log('╔══════════════════════════════════════════════╗');
    console.log('║       🔐 INITIAL LOGIN PHASE                ║');
    console.log('╚══════════════════════════════════════════════╝\n');

    let accountIndex = 0;
    for (const [accountId, session] of this.sessions) {
      accountIndex++;
      
      console.log(`[LOGIN] [${accountIndex}/${this.sessions.size}] Logging in: ${session.account.username}...`);
      
      const success = await this.authManager.login(
        accountId,
        session.account.username,
        session.account.password
      );

      if (success) {
        session.isLoggedIn = true;
        session.lastActivity = new Date();
        console.log(`[LOGIN] ✅ [${accountIndex}/${this.sessions.size}] Logged in successfully\n`);
      } else {
        session.errorCount++;
        console.log(`[LOGIN] ❌ [${accountIndex}/${this.sessions.size}] Login failed\n`);
      }

      if (accountIndex < this.sessions.size) {
        const delaySeconds = config.bot.delayBetweenLogins / 1000;
        console.log(`[LOGIN] ⏳ Waiting ${delaySeconds}s before next login...\n`);
        await this.delay(config.bot.delayBetweenLogins);
      }
    }

    const successCount = Array.from(this.sessions.values()).filter(s => s.isLoggedIn).length;
    console.log(`[LOGIN] 📊 Login summary: ${successCount}/${this.sessions.size} accounts logged in\n`);
    
    this.initialLoginDone = true;
  }

  /**
   * Process claim for single account - FIXED navigation timeout
   */
  async processClaimForAccount(accountId, session) {
    const MAX_RETRIES = 2;
    let retryCount = 0;

    while (retryCount < MAX_RETRIES) {
      try {
        const page = this.browserManager.getPage(accountId);
        const miningManager = session.miningManager;
        
        // Navigate with multiple retries
        let navSuccess = false;
        for (let i = 0; i < 3; i++) {
          try {
            await page.goto('https://gamety.org/?pages=games', { 
              waitUntil: 'domcontentloaded',
              timeout: 25000
            });
            navSuccess = true;
            break;
          } catch (navError) {
            console.log(`[CLAIM]    ⚠️  Nav attempt ${i + 1}/3: ${navError.message.substring(0, 50)}`);
            if (i < 2) {
              await new Promise(r => setTimeout(r, 3000));
            }
          }
        }

        if (!navSuccess) {
          throw new Error('Navigation failed after 3 attempts');
        }

        await new Promise(r => setTimeout(r, 2000));
        
        const isLoggedIn = await page.evaluate(() => {
          return document.querySelector('div.col.bal_coin') !== null;
        }).catch(() => false);
        
        if (!isLoggedIn) {
          console.log(`[CLAIM] ⚠️  Session expired, re-login...`);
          
          const loginSuccess = await this.authManager.login(
            accountId,
            session.account.username,
            session.account.password
          );
          
          if (!loginSuccess) {
            console.log(`[CLAIM] ❌ Re-login failed\n`);
            session.isLoggedIn = false;
            return;
          }
          
          console.log(`[CLAIM] ✅ Re-login successful`);
          session.isLoggedIn = true;
          
          console.log(`[CLAIM] ⏳ Waiting 100s after re-login...`);
          await new Promise(r => setTimeout(r, 100000));
          
          await page.goto('https://gamety.org/?pages=games', { 
            waitUntil: 'domcontentloaded',
            timeout: 25000
          });
          await new Promise(r => setTimeout(r, 2000));
        }
        
        const goldText = await page.evaluate(() => {
          const el = document.querySelector('div.col.bal_coin');
          return el ? el.textContent.trim() : null;
        }).catch(() => '0');
        
        const currentGold = parseFloat(goldText.replace(/\s+/g, '')) || 0;
        miningManager.totalGold = currentGold;
        console.log(`[CLAIM]    💰 Gold before claim: ${currentGold}`);

        let totalClaimed = 0;
        
        for (let mineId = 1; mineId <= 5; mineId++) {
          const mine = miningManager.mines[mineId - 1];

          if (mine.isUnlocked) {
            console.log(`[CLAIM]    ⛏️  Mine ${mineId}: Claiming...`);
            const result = await this.gameClient.claimOre(accountId, mineId);

            if (result.success && result.ore > 0) {
              console.log(`[CLAIM]    ✅ Mine ${mineId}: +${result.ore} ore`);
              totalClaimed += result.ore;
              miningManager.totalGold = result.newGold;
            } else {
              console.log(`[CLAIM]    ℹ️  Mine ${mineId}: Empty`);
            }

            await this.delay(2000);
          }
        }
        
        if (totalClaimed > 0) {
          console.log(`[CLAIM] ✅ Total: +${totalClaimed} ore → Balance: ${miningManager.totalGold}\n`);
        } else {
          console.log(`[CLAIM] ℹ️  No ore claimed\n`);
        }

        session.lastActivity = new Date();
        return;

      } catch (error) {
        retryCount++;
        console.error(`[CLAIM] ❌ Attempt ${retryCount}/${MAX_RETRIES}: ${error.message}`);
        
        if (retryCount >= MAX_RETRIES) {
          console.error(`[CLAIM] ❌ Failed after retries\n`);
          return;
        }
        
        console.log(`[CLAIM] 🔄 Retry in 5s...`);
        await new Promise(r => setTimeout(r, 5000));
      }
    }
  }

  /**
   * Process buy workers - FIXED
   */
  async processBuyForAccount(accountId, session) {
    try {
      const miningManager = session.miningManager;
      const page = this.browserManager.getPage(accountId);
      
      await page.goto('https://gamety.org/?pages=games', {
        waitUntil: 'domcontentloaded',
        timeout: 15000
      });
      await new Promise(r => setTimeout(r, 2000));
      
      const goldText = await page.evaluate(() => {
        const el = document.querySelector('div.col.bal_coin');
        return el ? el.textContent.trim() : null;
      });
      
      const currentGold = parseFloat(goldText.replace(/\s+/g, '')) || 0;
      miningManager.totalGold = currentGold;
      
      console.log(`[BUY]    💰 Gold: ${currentGold}`);
      
      if (currentGold < 10) {
        console.log(`[BUY]    ⏸️  Not enough gold (need min 10)\n`);
        return;
      }
      
      const result = await this.gameClient.buyAllAvailableWorkers(accountId);
      
      if (result.totalBought > 0) {
        miningManager.totalGold = result.finalBalance;
        console.log(`[BUY] ✅ Success: ${result.totalBought} workers bought\n`);
      } else {
        console.log(`[BUY] ℹ️  No workers bought\n`);
      }

      session.lastActivity = new Date();
    } catch (error) {
      console.error(`[BUY] ❌ Error: ${error.message}`);
    }
  }

  /**
   * Sync workers - FIXED no reload
   */
  async syncWorkersFromGame(accountId) {
    try {
      const page = this.browserManager.getPage(accountId);
      
      const workersPerMine = await page.evaluate(() => {
        const mines = {};
        const pageText = document.body.innerText;
        
        for (let i = 1; i <= 5; i++) {
          const regex = new RegExp(`MINE #${i}[\\s\\S]{0,20}?(\\d+)`, 'i');
          const match = pageText.match(regex);
          
          if (match) {
            const count = parseInt(match[1]) || 0;
            mines[i] = count;
          } else {
            mines[i] = 0;
          }
        }
        
        return mines;
      }).catch(() => ({ 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }));
      
      return workersPerMine;
    } catch (e) {
      console.log(`[SYNC] ⚠️  ${e.message.substring(0, 40)}`);
      return { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    }
  }

  async showMenu() {
    const readline = require('readline');
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });

    return new Promise((resolve) => {
      console.log('\n╔══════════════════════════════════════════════╗');
      console.log('║          🎮 BOT OPERATION MODE              ║');
      console.log('╚══════════════════════════════════════════════╝\n');
      console.log('Pilih mode operasi bot:\n');
      console.log('  1️⃣  AUTO CLAIM + BUY WORKERS (Full Auto)');
      console.log('      → Bot akan claim ore & beli worker otomatis');
      console.log('      → Cycle setiap 10 menit\n');
      console.log('  2️⃣  AUTO CLAIM ONLY (Passive Income)');
      console.log('      → Bot hanya claim ore, tidak beli worker');
      console.log('      → Cycle setiap 10 menit\n');
      console.log('  3️⃣  CONVERT GOLD TO USDT (Emergency Withdraw)');
      console.log('      → Convert semua gold ke USDT BEP20');
      console.log('      → Perlu setup wallet address dulu\n');
      console.log('━'.repeat(50));

      rl.question('\nMasukkan pilihan (1/2/3): ', (answer) => {
        rl.close();
        const choice = parseInt(answer.trim());
        
        if ([1, 2, 3].includes(choice)) {
          console.log('\n✅ Mode dipilih!\n');
          resolve(choice);
        } else {
          console.log('\n❌ Pilihan tidak valid, menggunakan mode 1 (Full Auto)\n');
          resolve(1);
        }
      });
    });
  }

  async run() {
    if (!await this.initialize()) {
      console.error('[BOT] ❌ Initialization failed');
      await this.cleanup();
      process.exit(1);
    }

    this.isRunning = true;

    const mode = await this.showMenu();
    this.botMode = mode;

    const modeNames = {
      1: 'FULL AUTO (Claim + Buy Workers)',
      2: 'CLAIM ONLY',
      3: 'CONVERT TO USDT'
    };
    console.log(`[BOT] 🚀 Starting in mode: ${modeNames[mode]}\n`);

    if (mode === 3) {
      await this.convertGoldToUSDT();
      await this.cleanup();
      process.exit(0);
    }

    await this.initialLoginAll();

    while (this.isRunning) {
      try {
        console.log('\n' + '═'.repeat(70));
        console.log('🔄 NEW CYCLE STARTING');
        console.log('═'.repeat(70) + '\n');

        let accountIndex = 0;
        for (const [accountId, session] of this.sessions) {
          accountIndex++;
          
          if (!session.isLoggedIn) {
            console.log(`[CYCLE] ⏭️  Skipping ${session.account.username} (not logged in)\n`);
            continue;
          }
          
          console.log(`${'▓'.repeat(accountIndex)}${'░'.repeat(this.sessions.size - accountIndex)} ACCOUNT ${accountIndex}/${this.sessions.size}`);
          console.log(`👤 ${session.account.username}\n`);

          console.log(`[CYCLE] 💰 Claim process:`);
          await this.processClaimForAccount(accountId, session);

          if (this.botMode === 1) {
            console.log(`[CYCLE] 🛒 Buy process:`);
            await this.processBuyForAccount(accountId, session);
          }

          await this.printAccountStatus(accountId, session);

          if (accountIndex < this.sessions.size) {
            console.log(`[CYCLE] ⏳ Waiting before next account...\n`);
            await this.delay(30000);
          }
        }

        console.log('\n' + '═'.repeat(70));
        console.log('✅ CYCLE COMPLETED');
        console.log('═'.repeat(70));

        const intervalMinutes = config.bot.autoClaimInterval / 1000 / 60;
        console.log(`\n[BOT] 😴 Sleeping ${intervalMinutes} minutes until next cycle...\n`);
        await this.delay(config.bot.autoClaimInterval);

      } catch (error) {
        console.error('[BOT] ❌ Main loop error:', error.message);
        await this.delay(5000);
      }
    }
  }

  /**
   * Print account status - FIXED goto instead of reload
   */
  async printAccountStatus(accountId, session) {
    const MAX_RETRIES = 2;
    let retryCount = 0;

    while (retryCount < MAX_RETRIES) {
      try {
        const miningManager = session.miningManager;
        const page = this.browserManager.getPage(accountId);
        
        let navSuccess = false;
        for (let i = 0; i < 2; i++) {
          try {
            await page.goto('https://gamety.org/?pages=games', { 
              waitUntil: 'domcontentloaded', 
              timeout: 15000
            });
            navSuccess = true;
            break;
          } catch (navError) {
            if (i === 0) {
              await new Promise(r => setTimeout(r, 2000));
            }
          }
        }

        if (!navSuccess) {
          throw new Error('Navigation failed');
        }

        await new Promise(r => setTimeout(r, 1500));
        
        const goldText = await page.evaluate(() => {
          const el = document.querySelector('div.col.bal_coin');
          return el ? el.textContent.trim() : null;
        }).catch(() => null);
        
        if (goldText) {
          miningManager.totalGold = parseFloat(goldText.replace(/\s+/g, '')) || 0;
        }
        
        const workersPerMine = await this.syncWorkersFromGame(accountId);
        let totalWorkers = 0;
        for (let i = 1; i <= 5; i++) {
          totalWorkers += workersPerMine[i] || 0;
        }

        console.log(`📊 STATUS:`);
        console.log(`   💰 Gold: ${miningManager.totalGold}`);
        console.log(`   👷 Workers: ${totalWorkers}`);
        console.log(`   ⏰ Last: ${session.lastActivity.toLocaleTimeString('id-ID')}\n`);
        return;

      } catch (e) {
        retryCount++;
        console.log(`[STATUS] ⚠️  Attempt ${retryCount}/${MAX_RETRIES}: ${e.message.substring(0, 50)}`);
        
        if (retryCount >= MAX_RETRIES) {
          console.log(`[STATUS] ⚠️  Cannot print status\n`);
          return;
        }
        
        await new Promise(r => setTimeout(r, 3000));
      }
    }
  }

  async convertGoldToUSDT() {
    console.log('\n╔══════════════════════════════════════════════╗');
    console.log('║       💰 CONVERT GOLD TO USDT BEP20         ║');
    console.log('╚══════════════════════════════════════════════╝\n');

    for (const [accountId, session] of this.sessions) {
      if (!session.isLoggedIn) continue;

      try {
        const page = this.browserManager.getPage(accountId);

        const goldText = await page.evaluate(() => {
          const el = document.querySelector('div.col.bal_coin');
          return el ? el.textContent.trim() : null;
        });
        const currentGold = parseFloat(goldText) || 0;

        console.log(`[CONVERT] 📊 ${session.account.username}`);
        console.log(`[CONVERT]    💰 Gold: ${currentGold}`);

        if (currentGold < 10) {
          console.log(`[CONVERT]    ⚠️  Too low (min 10)\n`);
          continue;
        }

        const walletAddress = session.account.withdrawAddress;

        if (!walletAddress) {
          console.log(`[CONVERT]    ❌ No wallet configured\n`);
          continue;
        }

        console.log(`[CONVERT]    📍 Wallet: ${walletAddress.substring(0, 10)}...`);
        console.log(`[CONVERT]    🔄 Starting...\n`);

        await page.goto('https://gamety.org/?pages=finance', {
          waitUntil: 'domcontentloaded',
          timeout: 15000
        });
        await new Promise(r => setTimeout(r, 2000));

        const usdtClicked = await page.evaluate(() => {
          const links = document.querySelectorAll('a[href*="payout_end&ps=usdt_bep20"]');
          if (links.length > 0) {
            links[0].click();
            return true;
          }
          return false;
        });

        if (!usdtClicked) {
          console.log(`[CONVERT]    ❌ USDT option not found\n`);
          continue;
        }

        await new Promise(r => setTimeout(r, 2000));

        const amountInput = await page.$('input.form-control.virtual');
        if (amountInput) {
          await amountInput.click({ clickCount: 3 });
          await amountInput.type(currentGold.toString());
        }

        await new Promise(r => setTimeout(r, 1000));

        await page.evaluate(() => {
          const btn = document.querySelector('button[name="sub_payout"]');
          if (btn) btn.click();
        });

        await new Promise(r => setTimeout(r, 3000));

        console.log(`[CONVERT]    ✅ Submitted!\n`);

      } catch (error) {
        console.error(`[CONVERT] ❌ Error: ${error.message}`);
      }
    }

    console.log('[CONVERT] 🏁 Done\n');
  }

  async cleanup() {
    console.log('\n[BOT] 🛑 Shutting down...\n');

    for (const [accountId] of this.sessions) {
      await this.browserManager.closePage(accountId);
    }

    await this.browserManager.close();
    console.log('[BOT] ✅ Cleanup complete\n');
  }

  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  stop() {
    this.isRunning = false;
  }
}

if (require.main === module) {
  const bot = new GametyBot();

  process.on('SIGINT', async () => {
    console.log('\n[BOT] Received shutdown signal...');
    bot.stop();
    await bot.cleanup();
    process.exit(0);
  });

  bot.run().catch(async (error) => {
    console.error('[BOT] Fatal error:', error);
    await bot.cleanup();
    process.exit(1);
  });
}

module.exports = GametyBot;