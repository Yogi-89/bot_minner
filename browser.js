// Browser Manager - Puppeteer wrapper (FIXED for Multi-Account)
const puppeteer = require('puppeteer');

class BrowserManager {
  constructor() {
    this.browser = null;
    this.pages = new Map(); // Map accountId -> page
    this.contexts = new Map(); // Map accountId -> context (isolated sessions)
  }

  /**
   * Initialize browser
   */
  async initialize() {
    try {
      console.log('[BROWSER] Launching headless browser...');
      this.browser = await puppeteer.launch({
        headless: 'new',
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-gpu',
          '--disable-extensions'
        ],
        timeout: 120000,
        protocolTimeout: 120000
      });
      console.log('[BROWSER] ✅ Browser launched successfully');
      return true;
    } catch (error) {
      console.error('[BROWSER] ❌ Failed to launch browser:', error.message);
      return false;
    }
  }

  /**
   * Create new page with ISOLATED context per account
   * This ensures cookies/sessions don't mix between accounts
   */
  async createPage(accountId, isolated = true) {
    if (!this.browser) {
      throw new Error('Browser not initialized');
    }

    try {
      let page;
      
      if (isolated) {
        // CRITICAL FIX: Create isolated incognito context per account
        console.log(`[BROWSER] 🔒 Creating isolated context for ${accountId}...`);
        const context = await this.browser.createBrowserContext();
        this.contexts.set(accountId, context);
        
        page = await context.newPage();
        console.log(`[BROWSER] ✅ Isolated page created for ${accountId}`);
      } else {
        // Old method (shared context - will mix cookies)
        page = await this.browser.newPage();
        console.log(`[BROWSER] ⚠️  Shared page created for ${accountId}`);
      }
      
      // Set viewport
      await page.setViewport({ width: 1280, height: 800 });

      // Set timeouts
      page.setDefaultTimeout(60000);
      page.setDefaultNavigationTimeout(60000);

      // Store page reference
      this.pages.set(accountId, page);

      return page;
    } catch (error) {
      console.error(`[BROWSER] ❌ Failed to create page for ${accountId}:`, error.message);
      throw error;
    }
  }

  /**
   * Get page for account
   */
  getPage(accountId) {
    return this.pages.get(accountId);
  }

  /**
   * Close page and context for account
   */
  async closePage(accountId) {
    const page = this.pages.get(accountId);
    const context = this.contexts.get(accountId);
    
    if (page) {
      await page.close().catch(() => {});
      this.pages.delete(accountId);
    }
    
    if (context) {
      await context.close().catch(() => {});
      this.contexts.delete(accountId);
    }
    
    console.log(`[BROWSER] 🗑️  Session closed for ${accountId}`);
  }

  /**
   * Navigate to URL
   */
  async goto(page, url, waitUntil = 'domcontentloaded') {
    try {
      await page.goto(url, { waitUntil, timeout: 30000 });
      return true;
    } catch (error) {
      console.error('[BROWSER] Navigation failed:', error.message);
      return false;
    }
  }

  /**
   * Wait for element
   */
  async waitForElement(page, selector, timeout = 10000) {
    try {
      await page.waitForSelector(selector, { timeout });
      return true;
    } catch (error) {
      console.error(`[BROWSER] Element not found: ${selector}`);
      return false;
    }
  }

  /**
   * Click element
   */
  async click(page, selector) {
    try {
      await page.waitForSelector(selector, { timeout: 30000 });
      await page.click(selector, { timeout: 30000 });
      return true;
    } catch (error) {
      console.error(`[BROWSER] Click failed: ${selector} -`, error.message);
      return false;
    }
  }

  /**
   * Type text
   */
  async type(page, selector, text, delay = 100) {
    try {
      await page.type(selector, text, { delay });
      return true;
    } catch (error) {
      console.error(`[BROWSER] Type failed: ${selector} -`, error.message);
      return false;
    }
  }

  /**
   * Extract text from element
   */
  async getText(page, selector) {
    try {
      const text = await page.$eval(selector, el => el.textContent.trim());
      return text;
    } catch (error) {
      console.error(`[BROWSER] getText failed: ${selector}`);
      return null;
    }
  }

  /**
   * Extract value from input
   */
  async getInputValue(page, selector) {
    try {
      const value = await page.$eval(selector, el => el.value);
      return value;
    } catch (error) {
      console.error(`[BROWSER] getInputValue failed: ${selector}`);
      return null;
    }
  }

  /**
   * Submit form
   */
  async submitForm(page, formSelector) {
    try {
      await page.evaluate((selector) => {
        document.querySelector(selector).submit();
      }, formSelector);
      
      await page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 15000 }).catch(() => {});
      return true;
    } catch (error) {
      console.error(`[BROWSER] Form submit failed: ${formSelector}`, error.message);
      return false;
    }
  }

  /**
   * Wait for navigation
   */
  async waitForNavigation(page, timeout = 15000) {
    try {
      await page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout }).catch(() => {});
      return true;
    } catch (error) {
      console.error('[BROWSER] Navigation wait timeout');
      return false;
    }
  }

  /**
   * Take screenshot (disabled for performance)
   */
  async screenshot(page, filename) {
    return true;
  }

  /**
   * Close browser and all contexts
   */
  async close() {
    try {
      // Close all contexts first
      for (const [accountId, context] of this.contexts) {
        await context.close().catch(() => {});
      }
      this.contexts.clear();
      
      // Close all pages
      for (const [accountId, page] of this.pages) {
        await page.close().catch(() => {});
      }
      this.pages.clear();
      
      // Close browser
      if (this.browser) {
        await this.browser.close();
        console.log('[BROWSER] Browser closed');
      }
    } catch (error) {
      console.error('[BROWSER] Error closing browser:', error.message);
    }
  }

  /**
   * Get browser status
   */
  getStatus() {
    return {
      isRunning: this.browser !== null,
      activePages: this.pages.size,
      activeContexts: this.contexts.size
    };
  }
}

module.exports = BrowserManager;