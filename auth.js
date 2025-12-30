// Auth Manager - Handle login ke Gamety (FIXED VERSION)
const config = require('./config');
const selectors = require('./selectors');

class AuthManager {
  constructor(browserManager) {
    this.browserManager = browserManager;
    this.sessions = new Map();
  }

  /**
   * Login ke Gamety dengan retry & better error handling
   */
  async login(accountId, username, password, retryCount = 0) {
    try {
      const page = this.browserManager.getPage(accountId);
      if (!page) {
        throw new Error(`Page not initialized for account ${accountId}`);
      }

      console.log(`[AUTH] 🔐 Login attempt ${retryCount + 1} for ${username}...`);

      // Step 1: Navigate ke login page dengan wait yang lebih lama
      console.log(`[AUTH] 📍 Navigating to ${config.game.url}...`);
      await page.goto(config.game.url, { 
        waitUntil: 'domcontentloaded', // Changed from networkidle2
        timeout: 60000 
      });
      
      // Extra wait untuk ensure page fully loaded
      await new Promise(r => setTimeout(r, 3000));

      // Step 2: Check apakah sudah logged in
      console.log(`[AUTH] 🔍 Checking if already logged in...`);
      const isLoggedIn = await page.evaluate(() => {
        // Cek apakah ada gold display (indikator sudah login)
        const goldDisplay = document.querySelector('div.col.bal_coin');
        return goldDisplay !== null;
      });

      if (isLoggedIn) {
        console.log(`[AUTH] ✅ Already authenticated (session exists)`);
        this.sessions.set(accountId, { username, authenticated: true });
        return true;
      }

      // Step 3: Wait untuk form login muncul
      console.log(`[AUTH] ⏳ Waiting for login form...`);
      const formExists = await page.waitForSelector(
        selectors.login.email,
        { timeout: 30000 }
      ).catch(() => null);

      if (!formExists) {
        throw new Error('Login form not found after 30s');
      }

      console.log(`[AUTH] ✅ Login form found`);
      await new Promise(r => setTimeout(r, 1000));

      // Step 4: Fill email field dengan clear dulu
      console.log(`[AUTH] 📧 Filling email: ${username}`);
      await page.evaluate((selector) => {
        const input = document.querySelector(selector);
        if (input) input.value = '';
      }, selectors.login.email);
      
      await page.type(selectors.login.email, username, { delay: 100 });
      await new Promise(r => setTimeout(r, 500));

      // Step 5: Fill password field
      console.log(`[AUTH] 🔑 Filling password...`);
      await page.evaluate((selector) => {
        const input = document.querySelector(selector);
        if (input) input.value = '';
      }, selectors.login.password);
      
      await page.type(selectors.login.password, password, { delay: 100 });
      await new Promise(r => setTimeout(r, 500));

      // Step 6: Click login button dengan multiple strategies
      console.log(`[AUTH] 🖱️ Clicking login button...`);
      
      // Strategy 1: Try direct click
      const clickSuccess = await page.evaluate((selector) => {
        const btn = document.querySelector(selector);
        if (btn) {
          console.log('[PAGE] Found login button, clicking...');
          btn.click();
          return true;
        }
        console.log('[PAGE] Login button not found');
        return false;
      }, selectors.login.submitButton);

      if (!clickSuccess) {
        // Strategy 2: Try form submit
        console.log(`[AUTH] 🔄 Fallback: Trying form submit...`);
        await page.evaluate(() => {
          const form = document.querySelector('form');
          if (form) {
            form.submit();
            return true;
          }
          return false;
        });
      }

      // Step 7: Wait untuk navigation atau response
      console.log(`[AUTH] ⏳ Waiting for login response...`);
      
      // Wait with multiple conditions
      await Promise.race([
        page.waitForNavigation({ timeout: 45000 }).catch(() => {}),
        page.waitForSelector('div.col.bal_coin', { timeout: 45000 }).catch(() => {}),
        new Promise(r => setTimeout(r, 10000))
      ]);

      // CRITICAL FIX: Check for "Wait 90 seconds" modal and handle it
      const hasWaitModal = await page.evaluate(() => {
        const modalText = document.body.innerText;
        return modalText.includes('Wait 90 seconds') || modalText.includes('Wait');
      });

      if (hasWaitModal) {
        console.log(`[AUTH] ⚠️  Rate limit detected: "Wait 90 seconds!" modal found`);
        console.log(`[AUTH] 🕐 Waiting 95 seconds to bypass rate limit...`);
        
        // Close modal if exists
        await page.evaluate(() => {
          const closeBtn = document.querySelector('button:contains("Close")') || 
                          document.querySelector('[class*="close"]') ||
                          document.querySelector('button');
          if (closeBtn) closeBtn.click();
        }).catch(() => {});
        
        // Wait 95 seconds (90 + 5 buffer)
        await new Promise(r => setTimeout(r, 95000));
        
        // Retry login after wait
        console.log(`[AUTH] 🔄 Retrying login after rate limit...`);
        return this.login(accountId, username, password, retryCount);
      }

      // Extra wait untuk ensure page stable
      await new Promise(r => setTimeout(r, 3000));

      // Step 8: Verify login success
      console.log(`[AUTH] 🔍 Verifying login...`);
      
      // DEBUG: Take screenshot after login
      const screenshotPath = `debug_${username.replace('@', '_at_')}_after_login.png`;
      await page.screenshot({ path: screenshotPath }).catch(() => {});
      console.log(`[AUTH] 📸 Screenshot saved: ${screenshotPath}`);
      
      const loginVerified = await page.evaluate(() => {
        const goldDisplay = document.querySelector('div.col.bal_coin');
        const hasGold = goldDisplay !== null;
        
        // Check for error message
        const errorMsg = document.querySelector('.alert-danger, .error, [class*="error"]');
        if (errorMsg) {
          console.log(`[PAGE] ⚠️  Error message found: ${errorMsg.textContent.trim()}`);
        }
        
        if (hasGold) {
          const goldValue = goldDisplay.textContent.trim();
          console.log(`[PAGE] ✅ Gold display found: ${goldValue}`);
          return true;
        }
        
        console.log('[PAGE] ❌ Gold display not found');
        
        // Debug: log current page URL
        console.log(`[PAGE] Current URL: ${window.location.href}`);
        
        return false;
      });

      if (loginVerified) {
        console.log(`[AUTH] ✅ Login successful for ${username}`);
        this.sessions.set(accountId, { username, authenticated: true });
        return true;
      } else {
        throw new Error('Login verification failed - Gold display not found after submit');
      }

    } catch (error) {
      console.error(`[AUTH] ❌ Login failed for ${username}:`, error.message);

      // Retry logic
      if (retryCount < config.bot.loginRetryAttempts) {
        const delay = config.bot.loginRetryDelay;
        console.log(`[AUTH] ⏳ Retrying login (${retryCount + 1}/${config.bot.loginRetryAttempts}) in ${delay}ms...`);
        await new Promise(r => setTimeout(r, delay));
        return this.login(accountId, username, password, retryCount + 1);
      }

      console.log(`[AUTH] ❌ Max retries reached for ${username}`);
      return false;
    }
  }

  /**
   * Check session validity
   */
  async checkSession(accountId) {
    const session = this.sessions.get(accountId);
    return session && session.authenticated;
  }

  /**
   * Logout account
   */
  async logout(accountId) {
    try {
      const page = this.browserManager.getPage(accountId);
      if (!page) return false;

      console.log(`[AUTH] Logging out account: ${accountId}`);
      await page.goto(config.game.url);

      this.sessions.delete(accountId);
      return true;
    } catch (error) {
      console.error(`[AUTH] Logout error for ${accountId}:`, error.message);
      return false;
    }
  }

  /**
   * Maintain session keep-alive
   */
  async maintainSession(accountId, intervalMs = 600000) {
    const page = this.browserManager.getPage(accountId);
    if (!page) return;

    console.log(`[AUTH] 🔄 Setting up session keep-alive for ${accountId}`);

    return setInterval(async () => {
      try {
        await page.reload({ waitUntil: 'domcontentloaded', timeout: 10000 }).catch(() => {});
        console.log(`[AUTH] 🔄 Session refreshed for ${accountId}`);
      } catch (error) {
        console.error(`[AUTH] ⚠️ Keep-alive failed for ${accountId}:`, error.message);
      }
    }, intervalMs);
  }
}

module.exports = AuthManager;