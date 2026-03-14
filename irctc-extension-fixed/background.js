// IRCTC AutoFill — Background Service Worker

chrome.runtime.onInstalled.addListener(function() {
  console.log('IRCTC AutoFill installed/updated');
});

chrome.runtime.onMessage.addListener(function(msg, sender, sendResponse) {
  if (msg.type === 'ping') {
    sendResponse({ type: 'pong' });
  }
  if (msg.type === 'arm-select-train') {
    chrome.storage.session.set({ armedTabId: msg.tabId, armedPayload: msg.payload });
    sendResponse({ ok: true });
  }
  return true;
});

chrome.tabs.onUpdated.addListener(function(tabId, changeInfo, tab) {
  if (changeInfo.status !== 'complete') return;
  if (!tab.url || tab.url.indexOf('irctc.co.in') === -1) return;

  chrome.scripting.executeScript({
    target: { tabId: tabId },
    files: ['content.js']
  }).catch(function() {});

  if (tab.url.indexOf('train-list') !== -1) {
    chrome.storage.session.get(['armedTabId', 'armedPayload'], function(res) {
      if (!res.armedTabId || !res.armedPayload) return;
      if (res.armedTabId !== tabId) return;

      chrome.storage.session.remove(['armedTabId', 'armedPayload']);

      var payload = res.armedPayload;
      payload.action = 'selectTrain';

      console.log('[BG] Auto-firing selectTrain on train-list for tab', tabId);

      setTimeout(function() {
        chrome.scripting.executeScript({
          target: { tabId: tabId },
          func: irctcSelectTrainBg,
          args: [payload]
        }).catch(function(e) { console.error('[BG] selectTrain inject error:', e); });
      }, 4000);
    });
  }
});

// ── INJECTED INTO THE TRAIN-LIST PAGE ────────────────────────────────────────
// CONFIRMED HTML structure:
//   <div class="pre-avl"><strong>Sleeper (SL)</strong></div>  ← clickable class tab
//   <button id="T_11906">OTHER DATES</button>                 ← train number
//   <button class="btnDefault disable-book train_Search">Book Now</button>
//
// 503 = server busy   → exponential backoff, re-click same tab
// 401 = token expired → wait 3s for IRCTC to refresh, then re-click
//       NEVER click a sibling class tab — that also fires avlFarenquiry and causes 401

function irctcSelectTrainBg(p) {
  'use strict';
  function log(m) { console.log('[IRCTC-EXT] ' + m); }
  function later(fn, ms) { return setTimeout(fn, ms || 0); }
  function qs(sel, root) { return (root||document).querySelector(sel); }
  function qsAll(sel, root) { return Array.from((root||document).querySelectorAll(sel)); }

  // REAL 3-STEP FLOW (from actual IRCTC HTML):
  // STEP 1: Click class tab (has class name + "Refresh") → fires avlFarenquiry
  // STEP 2: Click date cell (has date + AVAILABLE/WL status) for journey date
  // STEP 3: Book Now button loses "disable-book" class → click it

  var att = 0;
  function tryBook() {
    att++;
    var tClass  = (p.tClass  || 'SL').toUpperCase();
    var trainNo = (p.trainNo || '').trim();

    var allPreAvl = qsAll('div.pre-avl');
    if (allPreAvl.length === 0 && att < 30) { later(tryBook, 1000); return; }
    if (allPreAvl.length === 0) { alert('Train list did not load.'); return; }

    // ── Find the correct train's app-train-avl-enq block ─────────────────
    var searchRoot = document;
    if (trainNo) {
      var anchor = qs('button[id="T_' + trainNo + '"]') || qs('[id="trainAds_0_' + trainNo + '"]');
      if (!anchor) {
        // Try by heading text
        var found = null;
        qsAll('.train-heading strong').forEach(function(h) {
          if (!found && h.textContent.indexOf('(' + trainNo + ')') !== -1) {
            var n = h.parentElement;
            for (var i = 0; i < 20; i++) {
              if (!n) break;
              if (n.tagName && n.tagName.toLowerCase() === 'app-train-avl-enq') { found = n; break; }
              n = n.parentElement;
            }
          }
        });
        if (!found && att < 30) { later(tryBook, 1000); return; }
        if (!found) { alert('Train ' + trainNo + ' not found in list.'); return; }
        searchRoot = found;
      } else {
        var n = anchor.parentElement;
        for (var i = 0; i < 20; i++) {
          if (!n) break;
          if (n.tagName && n.tagName.toLowerCase() === 'app-train-avl-enq') { searchRoot = n; break; }
          n = n.parentElement;
        }
      }
      log('Train block found for ' + trainNo);
    }

    // ── STEP 1: Find class tab (contains class name, has Refresh, NOT a date) ──
    var classTab = null;
    qsAll('div.pre-avl', searchRoot).forEach(function(d) {
      if (classTab) return;
      var s = d.querySelector('strong');
      if (!s) return;
      var txt = s.textContent.trim().toUpperCase();
      var isDate = /^(MON|TUE|WED|THU|FRI|SAT|SUN)/i.test(s.textContent.trim());
      if (!isDate && (txt.indexOf('(' + tClass + ')') !== -1 || txt === tClass)) classTab = d;
    });

    if (!classTab) {
      if (att < 30) { later(tryBook, 1000); return; }
      alert('Class "' + tClass + '" tab not found for train ' + (trainNo||'?')); return;
    }
    log('STEP 1: Class tab "' + classTab.querySelector('strong').textContent.trim() + '"');
    classTab.scrollIntoView({ behavior: 'smooth', block: 'center' });

    // Patch fetch for API status tracking
    if (!window.__irctcFetchPatched) {
      window.__irctcFetchPatched = true;
      var _orig = window.fetch;
      window.fetch = function() {
        var url = arguments[0];
        var r = _orig.apply(this, arguments);
        if (typeof url === 'string' && url.indexOf('avlFarenquiry') !== -1) {
          r.then(function(res) {
            if (res.status === 503) { window.__irctcAvl503Count = (window.__irctcAvl503Count||0)+1; window.__irctcAvl401Count=0; }
            else if (res.status === 401) { window.__irctcAvl401Count = (window.__irctcAvl401Count||0)+1; window.__irctcAvl503Count=0; }
            else if (res.status === 200) { window.__irctcAvl401Count=0; window.__irctcAvl503Count=0; window.__irctcAvlSuccess=true; }
          }).catch(function(){});
        }
        return r;
      };
    }
    window.__irctcAvl401Count = 0; window.__irctcAvl503Count = 0; window.__irctcAvlSuccess = false;

    function clickClassTab() {
      classTab.focus();
      classTab.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      classTab.click();
    }

    later(function() {
      clickClassTab();
      var s1att = 0, lastClassClick = Date.now(), s1Cooldown = false;
      var months = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
      var dateParts = (p.date||'').split('/');
      var targetDay = dateParts[0] ? parseInt(dateParts[0],10) : -1;
      var targetMonth = dateParts[1] ? parseInt(dateParts[1],10)-1 : -1;

      // ── STEP 2: Wait for date cells to appear, pick journey date ─────────
      function waitDateCells() {
        s1att++;
        var now = Date.now();

        if ((window.__irctcAvl401Count||0) >= 2 && !s1Cooldown) {
          log('401 — waiting 3s then re-clicking class tab');
          window.__irctcAvl401Count = 0; s1Cooldown = true;
          later(function() { s1Cooldown=false; lastClassClick=Date.now(); clickClassTab(); later(waitDateCells,1500); }, 3000);
          return;
        }
        if ((window.__irctcAvl503Count||0) >= 1) {
          var delay = Math.min(1000*Math.pow(1.5,Math.min(window.__irctcAvl503Count,5)),8000);
          if (now-lastClassClick > delay) { window.__irctcAvl503Count=0; lastClassClick=now; clickClassTab(); }
        } else if (!s1Cooldown && (window.__irctcAvl401Count||0)===0 && now-lastClassClick>7000) {
          lastClassClick=now; clickClassTab();
        }

        var dateCells = qsAll('div.pre-avl', searchRoot).filter(function(d) {
          var s = d.querySelector('strong');
          return s && /^(mon|tue|wed|thu|fri|sat|sun)/i.test(s.textContent.trim());
        });
        log('Date cells: ' + dateCells.length + ' (attempt ' + s1att + ')');

        if (!dateCells.length) {
          if (s1att < 60) { later(waitDateCells, s1Cooldown?1500:800); return; }
          alert('Availability did not load. Try again.'); return;
        }

        // Match journey date
        var targetCell = null;
        dateCells.forEach(function(d) {
          if (targetCell) return;
          var s = d.querySelector('strong');
          var txt = s.textContent.trim().toLowerCase();
          var dm = txt.match(/(\d+)/), mm = txt.match(/([a-z]{3})$/);
          if (dm && mm && parseInt(dm[1],10)===targetDay && months.indexOf(mm[1])===targetMonth) targetCell=d;
        });
        if (!targetCell) { log('Date not matched — using first cell'); targetCell=dateCells[0]; }

        log('STEP 2: Date cell "' + targetCell.querySelector('strong').textContent.trim() + '"');
        targetCell.scrollIntoView({ behavior: 'smooth', block: 'center' });

        later(function() {
          targetCell.focus();
          targetCell.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
          targetCell.click();

          // ── STEP 3: Wait for Book Now ──────────────────────────────────
          var s3att = 0;
          function waitBookNow() {
            s3att++;
            var bookBtn = null, allBtns = null;
            var btns = qsAll('button', searchRoot).filter(function(b) { return /book\s*now/i.test(b.textContent.trim()); });
            if (btns.length) {
              allBtns = btns;
              btns.forEach(function(b) { if (!bookBtn && b.className.indexOf('disable-book')===-1) bookBtn=b; });
            }
            if (bookBtn) {
              log('STEP 3: Book Now enabled! Clicking.');
              bookBtn.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
              bookBtn.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
              bookBtn.click();
            } else if (s3att < 30) {
              if (s3att % 5 === 0) { log('Re-clicking date cell'); targetCell.dispatchEvent(new MouseEvent('click',{bubbles:true})); targetCell.click(); }
              later(waitBookNow, 1000);
            } else if (allBtns && allBtns.length) {
              log('Timeout — force-clicking Book Now'); allBtns[0].click();
            } else {
              alert('Book Now not found. Please click manually.');
            }
          }
          later(waitBookNow, 800);
        }, 300);
      }
      later(waitDateCells, 800);
    }, 300);
  }

  later(tryBook, 500);
  return 'Auto-selecting train...';
}
