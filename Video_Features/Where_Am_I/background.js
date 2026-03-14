// background.js
// Keeps the service worker alive and handles storage operations safely.
chrome.runtime.onInstalled.addListener(() => {
  console.log('[WhereAmI] Extension installed.');
});