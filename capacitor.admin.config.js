/** @type {import('@capacitor/cli').CapacitorConfig} */
const config = {
  appId: 'com.mdmarketplace.admin',
  appName: 'MD Admin',
  webDir: 'out',
  server: {
    url: 'https://www.md-marketplace.store/admin/login',
    cleartext: false
  }
};

module.exports = config;
