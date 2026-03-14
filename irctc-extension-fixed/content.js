// content.js — persistent bridge injected on every IRCTC page
'use strict';

chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
  if (msg.type === 'ping') {
    sendResponse({ url: window.location.href, title: document.title });
  }
  return true;
});
