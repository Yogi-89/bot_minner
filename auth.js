// Auth Manager - Fixed navigation handling
const config = require('./config');
const selectors = require('./selectors');

class AuthManager {
  constructor(browserManager) {
    this.browserManager = browserManager;
    this.sessions = new Map();
  }

  async login(accountId, username, password, retryCount = 0) {
    try {
      const page = this.browserManager.getPage(accountId);
      if (!page) {
        throw new Error(`Page not initialized for account ${accountId}`);
      }

      console.log(`[AUTH] 🔐 Login attempt ${retryCount + 1} for ${username}...`);

      // Navigate to login page
      console.log(`[AUTH] 📍 Navigating to ${config.game.url}...`);
      await page.goto(config.game.url, { 
        waitUntil: 'domcontentloaded',
        timeout: 60000 
      });
      
      await new Promise(r => setTimeout(r, 3000));

      // Check if already logged in
      console.log(`[AUTH] 🔍 Checking if already logged in...`);
      const isLoggedIn = await page.evaluate(() => {
        const goldDisplay = document.querySelector('div.col.bal_coin');
        return goldDisplay !== null;
      });

      if (isLoggedIn) {
        console.log(`[AUTH] ✅ Already authenticated (session exists)`);
        this.sessions.set(accountId, { username, authenticated: true });
        return true;
      }

      // Wait for login form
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

      // Fill credentials
      console.log(`[AUTH] 📧 Filling email: ${username}`);
      await page.evaluate((selector) => {
        const input = document.querySelector(selector);
        if (input) input.value = '';
      }, selectors.login.email);
      
      await page.type(selectors.login.email, username, { delay: 100 });
      await new Promise(r => setTimeout(r, 500));

      console.log(`[AUTH] 🔑 Filling password...`);
      await page.evaluate((selector) => {
        const input = document.querySelector(selector);
        if (input) input.value = '';
      }, selectors.login.password);
      
      await page.type(selectors.login.password, password, { delay: 100 });
      await new Promise(r => setTimeout(r, 500));

      // Click login button and wait for navigation
      console.log(`[AUTH] 🖱️ Clicking login button...`);
      
      // CRITICAL FIX: Wait for navigation AFTER click
      await Promise.all([
        page.waitForNavigation({ 
          waitUntil: 'domcontentloaded', 
          timeout: 30000 
        }).catch(() => {}), // Catch navigation timeout
        page.evaluate((selector) => {
          const btn = document.querySelector(selector);
          if (btn) {
            btn.click();
            return true;
          }
          return false;
        }, selectors.login.submitButton)
      ]);

      console.log(`[AUTH] ⏳ Waiting for page to settle...`);
      await new Promise(r => setTimeout(r, 5000));

      // Check for rate limit modal
      const hasWaitModal = await page.evaluate(() => {
        const modalText = document.body.innerText;
        return modalText.includes('Wait 90 seconds') || modalText.includes('Wait');
      }).catch(() => false);

      if (hasWaitModal) {
        console.log(`[AUTH] ⚠️  Rate limit detected: "Wait 90 seconds!" modal found`);
        console.log(`[AUTH] 🕐 Waiting 95 seconds to bypass rate limit...`);
        
        // Close modal
        await page.evaluate(() => {
          const closeBtn = document.querySelector('button') || 
                          document.querySelector('[class*="close"]');
          if (closeBtn) closeBtn.click();
        }).catch(() => {});
        
        await new Promise(r => setTimeout(r, 95000));
        
        console.log(`[AUTH] 🔄 Retrying login after rate limit...`);
        return this.login(accountId, username, password, retryCount);
      }

      // Verify login success
      console.log(`[AUTH] 🔍 Verifying login...`);
      
      const loginVerified = await page.evaluate(() => {
        const goldDisplay = document.querySelector('div.col.bal_coin');
        return goldDisplay !== null;
      }).catch(() => false);

      if (loginVerified) {
        console.log(`[AUTH] ✅ Login successful for ${username}`);
        this.sessions.set(accountId, { username, authenticated: true });
        return true;
      } else {
        throw new Error('Login verification failed - Gold display not found');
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

  async checkSession(accountId) {
    const session = this.sessions.get(accountId);
    return session && session.authenticated;
  }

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