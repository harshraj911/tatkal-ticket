'use strict';
var passengers = [];

document.addEventListener('DOMContentLoaded', function () {
  var tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  var dateEl = document.getElementById('jDate');
  if (dateEl) dateEl.value = tomorrow.toISOString().split('T')[0];

  ['from','to'].forEach(function(id) {
    var el = document.getElementById(id);
    if (el) el.addEventListener('input', function() { this.value = this.value.toUpperCase(); });
  });

  document.querySelectorAll('.tab').forEach(function(tab) {
    tab.addEventListener('click', function() { showTab(this.dataset.tab); });
  });

  var stepMap = {
    'btn-login':'login','btn-search':'search','btn-fixquota':'fixquota',
    'btn-selectTrain':'selectTrain','btn-passengers':'passengers',
    'btn-captcha':'captcha','btn-payment':'payment','btn-all':'all'
  };
  Object.keys(stepMap).forEach(function(id) {
    var el = document.getElementById(id);
    if (el) el.addEventListener('click', function() { runStep(stepMap[id]); });
  });

  document.getElementById('btn-saveJourney').addEventListener('click', saveJourney);
  document.getElementById('btn-addPax').addEventListener('click', addPax);
  document.getElementById('btn-savePax').addEventListener('click', savePax);
  document.getElementById('btn-saveSettings').addEventListener('click', saveSettings);
  document.getElementById('btn-clearAll').addEventListener('click', clearAll);
  var rb = document.getElementById('btn-refresh');
  if (rb) rb.addEventListener('click', detectPage);
  loadSaved();
  detectPage();
});

function showTab(name) {
  document.querySelectorAll('.panel').forEach(function(p) { p.classList.remove('active'); });
  document.querySelectorAll('.tab').forEach(function(t) { t.classList.remove('active'); });
  var panel = document.getElementById('p-' + name);
  var tab   = document.getElementById('t-' + name);
  if (panel) panel.classList.add('active');
  if (tab)   tab.classList.add('active');
}

function showMsg(id, text, type) {
  var el = document.getElementById(id);
  if (!el) return;
  el.textContent = text;
  el.className = 'msg ' + type + ' show';
  setTimeout(function() { el.classList.remove('show'); }, 5000);
}

function addPax() {
  if (passengers.length >= 4) { showMsg('paxMsg','Max 4 passengers for Tatkal.','error'); return; }
  passengers.push({ name:'', age:'', gender:'M', berth:'NP' });
  renderPax();
}
function removePax(i) { passengers.splice(i, 1); renderPax(); }

function renderPax() {
  var container = document.getElementById('paxList');
  if (!container) return;
  container.innerHTML = '';
  if (!passengers.length) {
    var e = document.createElement('div');
    e.style.cssText = 'text-align:center;padding:14px;color:#8b949e;font-size:11px;';
    e.textContent = 'No passengers yet. Click Add Passenger.';
    container.appendChild(e); return;
  }
  passengers.forEach(function(p, i) {
    var card = document.createElement('div'); card.className = 'pax-card';
    var head = document.createElement('div'); head.className = 'pax-head';
    var title = document.createElement('span'); title.className = 'pax-title';
    title.textContent = 'Passenger ' + (i+1); head.appendChild(title);
    var delBtn = document.createElement('button'); delBtn.className = 'btn-del';
    delBtn.textContent = '✕ Remove';
    delBtn.addEventListener('click', (function(idx) { return function() { removePax(idx); }; })(i));
    head.appendChild(delBtn); card.appendChild(head);
    var row1 = document.createElement('div');
    row1.style.cssText = 'display:grid;grid-template-columns:1fr 68px;gap:6px;margin-bottom:5px';
    var nameInput = document.createElement('input');
    nameInput.type = 'text'; nameInput.placeholder = 'Full Name (as on ID)'; nameInput.value = p.name||'';
    nameInput.addEventListener('input', (function(idx) { return function() { passengers[idx].name = this.value.toUpperCase(); this.value = passengers[idx].name; }; })(i));
    var ageInput = document.createElement('input');
    ageInput.type = 'number'; ageInput.placeholder = 'Age'; ageInput.value = p.age||'';
    ageInput.min = '1'; ageInput.max = '120';
    ageInput.addEventListener('input', (function(idx) { return function() { passengers[idx].age = this.value; }; })(i));
    row1.appendChild(nameInput); row1.appendChild(ageInput); card.appendChild(row1);
    var row2 = document.createElement('div');
    row2.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:6px';
    var gSel = document.createElement('select');
    [['M','Male'],['F','Female'],['T','Transgender']].forEach(function(o) {
      var opt = document.createElement('option'); opt.value = o[0]; opt.textContent = o[1];
      if (p.gender === o[0]) opt.selected = true; gSel.appendChild(opt);
    });
    gSel.addEventListener('change', (function(idx) { return function() { passengers[idx].gender = this.value; }; })(i));
    var bSel = document.createElement('select');
    [['NP','No Pref'],['LB','Lower'],['MB','Middle'],['UB','Upper'],['SL','Side Lower'],['SU','Side Upper']].forEach(function(o) {
      var opt = document.createElement('option'); opt.value = o[0]; opt.textContent = o[1];
      if (p.berth === o[0]) opt.selected = true; bSel.appendChild(opt);
    });
    bSel.addEventListener('change', (function(idx) { return function() { passengers[idx].berth = this.value; }; })(i));
    row2.appendChild(gSel); row2.appendChild(bSel); card.appendChild(row2);
    container.appendChild(card);
  });
}

function saveJourney() {
  var from = (document.getElementById('from').value||'').trim().toUpperCase();
  var to   = (document.getElementById('to').value||'').trim().toUpperCase();
  var date = document.getElementById('jDate').value;
  if (!from||!to) { showMsg('journeyMsg','Enter From and To station codes.','error'); return; }
  if (!date)      { showMsg('journeyMsg','Select a journey date.','error'); return; }
  var data = { from:from, to:to, jDate:date,
    trainNo:(document.getElementById('trainNo').value||'').trim(),
    tClass:document.getElementById('tClass').value,
    quota:document.getElementById('quota').value };
  chrome.storage.local.get(['irctcData'], function(res) {
    chrome.storage.local.set({ irctcData: Object.assign(res.irctcData||{}, data) }, function() {
      showMsg('journeyMsg','✅ Saved!','success');
      setTimeout(function() { showTab('passengers'); }, 800);
    });
  });
}

function savePax() {
  if (!passengers.length) { showMsg('paxMsg','Add at least one passenger.','error'); return; }
  if (!passengers.every(function(p) { return p.name && p.age; })) {
    showMsg('paxMsg','Fill name & age for all passengers.','error'); return;
  }
  var data = { passengers:passengers,
    irctcUser:(document.getElementById('irctcUser').value||'').trim(),
    irctcPass:document.getElementById('irctcPass').value };
  chrome.storage.local.get(['irctcData'], function(res) {
    chrome.storage.local.set({ irctcData: Object.assign(res.irctcData||{}, data) }, function() {
      showMsg('paxMsg','✅ Saved!','success');
      setTimeout(function() { showTab('settings'); }, 800);
    });
  });
}

function saveSettings() {
  var data = { payMethod:document.getElementById('payMethod').value,
    upiId:(document.getElementById('upiId').value||'').trim(),
    autoClick:document.getElementById('autoClick').value };
  chrome.storage.local.get(['irctcData'], function(res) {
    chrome.storage.local.set({ irctcData: Object.assign(res.irctcData||{}, data) }, function() {
      showMsg('settingsMsg','✅ Settings saved!','success');
      setTimeout(function() { showTab('autofill'); }, 800);
    });
  });
}

function clearAll() {
  if (!confirm('Clear all saved data?')) return;
  chrome.storage.local.clear(function() {
    passengers = [{ name:'', age:'', gender:'M', berth:'NP' }];
    renderPax();
    ['from','to','trainNo','irctcUser','irctcPass','upiId'].forEach(function(id) {
      var el = document.getElementById(id); if (el) el.value = '';
    });
    var tm = new Date(); tm.setDate(tm.getDate()+1);
    document.getElementById('jDate').value = tm.toISOString().split('T')[0];
    showMsg('settingsMsg','All data cleared.','success');
  });
}

function loadSaved() {
  chrome.storage.local.get(['irctcData'], function(res) {
    var d = res.irctcData || {};
    function sv(id, val) { var el = document.getElementById(id); if (el && val) el.value = val; }
    sv('from',d.from); sv('to',d.to); sv('jDate',d.jDate); sv('trainNo',d.trainNo);
    sv('tClass',d.tClass); sv('quota',d.quota); sv('irctcUser',d.irctcUser);
    sv('irctcPass',d.irctcPass); sv('payMethod',d.payMethod); sv('upiId',d.upiId);
    sv('autoClick',d.autoClick);
    passengers = (d.passengers && d.passengers.length) ? d.passengers : [{ name:'', age:'', gender:'M', berth:'NP' }];
    renderPax();
  });
}

function detectPage() {
  chrome.tabs.query({ active:true, currentWindow:true }, function(tabs) {
    if (!tabs || !tabs[0]) return;
    var url = tabs[0].url || '';
    var labelEl = document.getElementById('pageLabel');
    var textEl  = document.getElementById('statusText');
    var msgEl   = document.getElementById('autoMsg');
    if (url.indexOf('irctc.co.in') === -1) {
      if (textEl) textEl.textContent = 'Not on IRCTC';
      if (labelEl) labelEl.textContent = 'Not on IRCTC';
      if (msgEl) { msgEl.textContent = '⚠️ Open irctc.co.in first!'; msgEl.className = 'msg error show'; }
      return;
    }
    var pages = [
      { key:'login',          label:'🔐 Login page',       hint:'Click Auto-Fill Login.' },
      { key:'train-search',   label:'🔍 Train Search',     hint:'Click Fill & Search Trains.' },
      { key:'train-list',     label:'📋 Train Results',    hint:'Click Select Train & Book.' },
      { key:'booking',        label:'👥 Passenger page',   hint:'Click Fill Passengers.' },
      { key:'review-journey', label:'🤖 Review & CAPTCHA', hint:'Click Solve CAPTCHA.' },
      { key:'payment',        label:'💳 Payment page',     hint:'Click Fill Payment.' }
    ];
    for (var i=0; i<pages.length; i++) {
      if (url.indexOf(pages[i].key) !== -1) {
        if (labelEl) labelEl.textContent = pages[i].label;
        if (textEl)  textEl.textContent  = pages[i].hint;
        if (msgEl)   { msgEl.textContent = '✅ ' + pages[i].hint; msgEl.className = 'msg success show'; }
        return;
      }
    }
    if (labelEl) labelEl.textContent = '✅ IRCTC detected';
    if (textEl)  textEl.textContent  = 'Go to Train Search.';
  });
}

function runStep(action) {
  chrome.storage.local.get(['irctcData'], function(res) {
    var d = res.irctcData || {};
    var fmtDate = '';
    if (d.jDate) {
      var pts = d.jDate.split('-');
      if (pts.length === 3) fmtDate = pts[2] + '/' + pts[1] + '/' + pts[0];
    }
    var payload = {
      action:action, from:d.from||'', to:d.to||'',
      date:fmtDate, isoDate:d.jDate||'',
      tClass:d.tClass||'SL', quota:d.quota||'TATKAL',
      trainNo:d.trainNo||'', user:d.irctcUser||'', pass:d.irctcPass||'',
      passengers:d.passengers||[], payMethod:d.payMethod||'UPI',
      upiId:d.upiId||'', autoClick:d.autoClick||'yes'
    };
    chrome.tabs.query({ active:true, currentWindow:true }, function(tabs) {
      if (!tabs || !tabs[0]) { showMsg('autoMsg','❌ No active tab.','error'); return; }
      if (tabs[0].url.indexOf('irctc.co.in') === -1) {
        showMsg('autoMsg','❌ Open irctc.co.in first!','error'); return;
      }
      var tabId = tabs[0].id;
      payload.tabId = tabId;

      if (action === 'search') {
        chrome.storage.session.set({ armedTabId:tabId, armedPayload:{
          trainNo:d.trainNo||'', tClass:d.tClass||'SL',
          quota:d.quota||'TATKAL', autoClick:d.autoClick||'yes'
        }});
      }

      showMsg('autoMsg','⏳ Running...','info');
      chrome.scripting.executeScript({
        target: { tabId:tabId },
        func: irctcAutoFill,
        args: [payload]
      }, function(results) {
        if (chrome.runtime.lastError) {
          showMsg('autoMsg','❌ ' + chrome.runtime.lastError.message,'error');
        } else {
          var r = results && results[0] && results[0].result;
          showMsg('autoMsg', r || '✅ Done!','success');
        }
      });
    });
  });
}

// ── INJECTED INTO IRCTC PAGE ──────────────────────────────────────────────────
function irctcAutoFill(p) {
  'use strict';
  function qs(s,r)    { return (r||document).querySelector(s); }
  function qsAll(s,r) { return Array.from((r||document).querySelectorAll(s)); }
  function T(fn,ms)   { return setTimeout(fn, ms||0); }
  function log(m)     { console.log('[IRCTC-EXT] ' + m); }

  function nativeSet(el, val) {
    try {
      var s = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value');
      if (s && s.set) s.set.call(el, val); else el.value = val;
    } catch(e) { el.value = val; }
  }

  function fire(el) {
    ['input','change','blur'].forEach(function(ev) {
      try { el.dispatchEvent(new Event(ev,{bubbles:true,cancelable:true})); } catch(e) {}
    });
  }

  // Type char-by-char — required for Angular autocomplete debounce
  function typeInto(el, val, cb) {
    el.focus(); nativeSet(el,''); fire(el);
    var i = 0;
    function next() {
      if (i >= val.length) { T(cb, 300); return; }
      nativeSet(el, val.substring(0, i+1));
      el.dispatchEvent(new InputEvent('input',{bubbles:true,data:val[i]}));
      el.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true}));
      i++;
      T(next, 100);
    }
    next();
  }

  function fillAutocomplete(inputEl, value, cb) {
    if (!inputEl||!value) { T(cb,100); return; }
    typeInto(inputEl, value, function() {
      var tries = 0;
      var tmr = setInterval(function() {
        tries++;
        var items = qsAll('p-autocomplete li,.p-autocomplete-panel li,.p-autocomplete-items li');
        var visible = items.filter(function(el) { var r=el.getBoundingClientRect(); return r.width>0&&r.height>0; });
        if (visible.length > 0) {
          clearInterval(tmr);
          var up = value.toUpperCase();
          var best = null;
          visible.forEach(function(li) { if (!best && li.textContent.toUpperCase().indexOf(up)!==-1) best=li; });
          if (!best) best = visible[0];
          best.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));
          best.click();
          T(cb, 250);
        } else if (tries >= 25) { clearInterval(tmr); T(cb,100); }
      }, 100);
    });
  }

  function setPrimeDropdown(fcn, targetText, cb) {
    targetText = targetText.toUpperCase();
    var tries = 0;
    function attempt() {
      tries++;
      var pd = qs('p-dropdown[formcontrolname="' + fcn + '"]');
      if (!pd && tries < 10) { T(attempt,250); return; }
      if (!pd) { T(cb,100); return; }
      (pd.querySelector('.ui-dropdown-label,.ui-dropdown') || pd).click();
      T(function() {
        var panel = qsAll('.ui-dropdown-panel').filter(function(p) { var r=p.getBoundingClientRect(); return r.width>0&&r.height>0; })[0];
        if (!panel) { if (tries<10) T(attempt,250); else T(cb,100); return; }
        var items = qsAll('li.ui-dropdown-item,li[role="option"]', panel);
        log('Panel open, ' + items.length + ' items. Looking for "' + targetText + '"');
        var matched = null;
        items.forEach(function(li) {
          if (matched) return;
          var t = li.textContent.trim().toUpperCase();
          log('  item: "' + t + '"');
          if (t === targetText || t.indexOf(targetText) !== -1) matched = li;
        });
        if (matched) { log('Clicking option: "'+matched.textContent.trim()+'"'); matched.click(); T(cb,250); }
        else { document.body.click(); if (tries<10) T(attempt,300); else T(cb,100); }
      }, 300);
    }
    attempt();
  }

  function setQuota(qv, cb) {
    var m = {TATKAL:'TATKAL',TQ:'TATKAL',PT:'PREMIUM TATKAL',GN:'GENERAL'};
    log('setQuota: "' + (m[qv]||qv) + '"');
    setPrimeDropdown('journeyQuota', m[qv]||qv, cb);
  }

  function setClass(cv, cb) {
    var m = {SL:'Sleeper (SL)','3A':'Third AC (3A)','2A':'Second AC (2A)',
             '1A':'First AC (1A)',CC:'Chair Car (CC)','2S':'Second Sitting (2S)','3E':'AC 3 Economy (3E)'};
    var targetText = (m[cv]||cv).toUpperCase();
    log('setClass: "' + targetText + '"');
    var tries = 0;
    function attempt() {
      tries++;
      var pd = qs('p-dropdown[formcontrolname="journeyClass"]');
      if (!pd && tries<10) { T(attempt,250); return; }
      if (!pd) { T(cb,100); return; }
      (pd.querySelector('.ui-dropdown-label,.ui-dropdown') || pd).click();
      T(function() {
        var panel = qsAll('.ui-dropdown-panel').filter(function(p) { var r=p.getBoundingClientRect(); return r.width>0&&r.height>0; })[0];
        if (!panel) { if (tries<10) T(attempt,250); else T(cb,100); return; }
        var items = qsAll('li.ui-dropdown-item,li[role="option"]', panel);
        log('Class panel open, ' + items.length + ' items');
        var cu = cv.toUpperCase(), matched = null;
        items.forEach(function(li) {
          if (matched) return;
          var t = li.textContent.trim().toUpperCase();
          if (t.indexOf('('+cu+')')!==-1 || t===targetText) matched=li;
        });
        if (matched) { log('Clicking class: "'+matched.textContent.trim()+'"'); matched.click(); T(cb,250); }
        else { document.body.click(); if (tries<10) T(attempt,300); else T(cb,100); }
      }, 300);
    }
    attempt();
  }

  function fillDate(dateStr, cb) {
    if (!dateStr) { T(cb,100); return; }
    var parts = dateStr.split('/');
    if (parts.length !== 3) { T(cb,100); return; }
    var day=parseInt(parts[0],10), month=parseInt(parts[1],10)-1, year=parseInt(parts[2],10);

    // Try to find the date input — IRCTC uses p-calendar with an inner input
    var dEl = qs('p-calendar[formcontrolname="journeyDate"] input')
           || qs('[formcontrolname="journeyDate"] input')
           || qs('p-calendar input')
           || qs('input[placeholder="DD/MM/YYYY"]');

    if (!dEl) { log('Date input not found'); T(cb,100); return; }

    // Step 1: Try directly setting the value (works if calendar accepts typed input)
    dEl.focus();
    nativeSet(dEl, dateStr);
    ['input','change','keyup','blur'].forEach(function(ev) {
      try { dEl.dispatchEvent(new Event(ev,{bubbles:true,cancelable:true})); } catch(e) {}
    });

    T(function() {
      // Check if value was accepted
      if (dEl.value && dEl.value.indexOf(parts[0]) !== -1) {
        log('Date set via direct input: ' + dEl.value);
        document.body.click();
        T(cb, 200);
        return;
      }

      // Step 2: Open the calendar picker and navigate to correct month/year
      dEl.focus();
      dEl.click();
      dEl.dispatchEvent(new MouseEvent('click', {bubbles:true, cancelable:true}));

      T(function() {
        var cal = qs('.p-datepicker,.ui-datepicker,.p-calendar-panel');
        if (!cal) {
          // Calendar didn't open — try typing char by char
          nativeSet(dEl, '');
          var dateChars = dateStr.split('');
          var ci = 0;
          function typeChar() {
            if (ci >= dateChars.length) {
              dEl.dispatchEvent(new Event('change',{bubbles:true}));
              dEl.dispatchEvent(new Event('blur',{bubbles:true}));
              T(cb, 200);
              return;
            }
            nativeSet(dEl, dateStr.substring(0, ci+1));
            dEl.dispatchEvent(new InputEvent('input',{bubbles:true,data:dateChars[ci]}));
            dEl.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true}));
            ci++;
            T(typeChar, 80);
          }
          typeChar();
          return;
        }

        var months=['january','february','march','april','may','june','july','august','september','october','november','december'];
        var nav=0;
        function tryNav() {
          if (nav++>24) { document.body.click(); T(cb,150); return; }
          // Read current month/year from the calendar header
          var mEl = qs('.p-datepicker-month,.p-datepicker-title .p-link:first-child,.ui-datepicker-month', cal)
                 || qs('.p-datepicker-title', cal);
          var yEl = qs('.p-datepicker-year,.ui-datepicker-year', cal);
          var cm=-1, cy=-1;
          if (mEl) months.forEach(function(m,i){ if(mEl.textContent.toLowerCase().indexOf(m)!==-1) cm=i; });
          if (yEl) cy=parseInt(yEl.textContent,10);
          else if (mEl) { var ym=mEl.textContent.match(/\d{4}/); if(ym) cy=parseInt(ym[0],10); }

          log('Calendar: month=' + cm + ' year=' + cy + ' target=' + month + '/' + year);

          if (cm === -1 || cy === -1) {
            // Header not readable yet, wait
            T(tryNav, 300);
            return;
          }

          var diff=(year-cy)*12+(month-cm);
          if (diff===0) {
            // Click the correct day
            var dayEls = Array.from(cal.querySelectorAll('td:not(.p-disabled):not(.p-datepicker-other-month) a,' +
              'td:not(.p-disabled):not(.p-datepicker-other-month) span,' +
              'td:not(.ui-datepicker-other-month) a'))
              .filter(function(e){ return parseInt(e.textContent.trim(),10)===day; });
            if (dayEls.length) {
              log('Clicking day: ' + day);
              dayEls[0].click();
              T(cb, 200);
            } else {
              log('Day element not found for day ' + day);
              T(cb, 150);
            }
            return;
          }
          var btn = qs(diff>0 ? '.p-datepicker-next,.ui-datepicker-next' : '.p-datepicker-prev,.ui-datepicker-prev', cal);
          if (btn) { btn.click(); T(tryNav, 250); }
          else { document.body.click(); T(cb,150); }
        }
        tryNav();
      }, 400);
    }, 350);
  }

  // ── LOGIN ─────────────────────────────────────────────────────────────────
  if (p.action === 'login') {
    var la=0;
    function tryLogin() {
      la++;
      // Look inside the modal dialog first, then fall back to full-page selectors
      var modal = qs('.ui-dialog-content,.irmodal,app-login') || document;
      var uEl = qs('input[formcontrolname="userid"],input[placeholder="User Name"],#userId', modal)
             || qs('input[formcontrolname="userid"],input[placeholder="User Name"],#userId');
      var pEl = qs('input[formcontrolname="password"],input[type="password"],#pwd', modal)
             || qs('input[formcontrolname="password"],input[type="password"],#pwd');
      if ((!uEl||!pEl) && la<25) { T(tryLogin,400); return; }
      if (!uEl||!pEl) { log('Login inputs not found after ' + la + ' tries'); return; }
      log('Found login inputs. Filling username...');
      typeInto(uEl, p.user, function() {
        uEl.dispatchEvent(new Event('blur',{bubbles:true}));
        T(function() {
          log('Filling password...');
          typeInto(pEl, p.pass, function() {
            pEl.dispatchEvent(new Event('blur',{bubbles:true}));
            // Mark the Angular form controls as touched/dirty so validation passes
            T(function() {
              [uEl, pEl].forEach(function(el) {
                el.dispatchEvent(new Event('focus',{bubbles:true}));
                el.dispatchEvent(new Event('input',{bubbles:true}));
                el.dispatchEvent(new Event('change',{bubbles:true}));
                el.dispatchEvent(new Event('blur',{bubbles:true}));
              });
            }, 100);
            if (p.autoClick !== 'yes') return;
            T(function() {
              // Find submit button — search within modal first
              var btn = null;
              var searchRoot = qs('.ui-dialog-content,.irmodal,app-login') || document;
              // Priority: type=submit button with known classes
              btn = qs('button[type="submit"].search_btn,button[type="submit"].train_Search', searchRoot)
                 || qs('button[type="submit"]', searchRoot);
              if (!btn) {
                qsAll('button', searchRoot).forEach(function(b) {
                  if (!btn && b.textContent.trim().toUpperCase() === 'SIGN IN') btn = b;
                });
              }
              if (!btn) {
                // Last resort — full document search
                qsAll('button').forEach(function(b) {
                  if (!btn && b.textContent.trim().toUpperCase() === 'SIGN IN') btn = b;
                });
              }
              if (btn) {
                log('Clicking SIGN IN button: ' + btn.className);
                btn.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));
                btn.click();
              } else {
                log('SIGN IN button not found — pressing Enter');
                pEl.dispatchEvent(new KeyboardEvent('keydown',{keyCode:13,key:'Enter',bubbles:true,cancelable:true}));
                pEl.dispatchEvent(new KeyboardEvent('keypress',{keyCode:13,key:'Enter',bubbles:true,cancelable:true}));
                pEl.dispatchEvent(new KeyboardEvent('keyup',{keyCode:13,key:'Enter',bubbles:true,cancelable:true}));
              }
            }, 500);
          });
        }, 100);
      });
    }
    T(tryLogin, 200);
    return '⏳ Filling login...';
  }

  // ── FIX QUOTA ─────────────────────────────────────────────────────────────
  if (p.action === 'fixquota') {
    var want=({TATKAL:'TATKAL',TQ:'TATKAL',PT:'PREMIUM TATKAL',GN:'GENERAL'}[p.quota]||p.quota).toUpperCase();
    var fq=0;
    function doFix() {
      fq++;
      var pd=qs('p-dropdown[formcontrolname="journeyQuota"]');
      var cur=pd?(pd.querySelector('.ui-dropdown-label')||{textContent:''}).textContent.trim().toUpperCase():'';
      if (cur===want) { log('✅ Quota confirmed: '+cur); return; }
      setQuota(p.quota, function() {
        var after=pd?(pd.querySelector('.ui-dropdown-label')||{textContent:''}).textContent.trim().toUpperCase():'';
        if (after!==want && fq<8) T(doFix,500);
      });
    }
    doFix();
    return '⏳ Forcing quota...';
  }

  // ── SEARCH ────────────────────────────────────────────────────────────────
  if (p.action === 'search') {
    if (!p.from||!p.to) return '⚠️ Save From/To station codes first!';
    if (!p.date)        return '⚠️ Save a journey date first!';
    var sa=0;
    function trySearch() {
      sa++;
      var fromInput = qs('p-autocomplete[formcontrolname="origin"] input') ||
                      qs('[formcontrolname="origin"] input') || qs('input[placeholder="From"]');
      if (!fromInput && sa<20) { T(trySearch,300); return; }
      if (!fromInput) return '⚠️ Search form not found.';

      fillAutocomplete(fromInput, p.from, function() {
        T(function() {
          var toInput = qs('p-autocomplete[formcontrolname="destination"] input') ||
                        qs('[formcontrolname="destination"] input') || qs('input[placeholder="To"]');
          fillAutocomplete(toInput, p.to, function() {
            T(function() {
              fillDate(p.date, function() {
                T(function() {
                  setQuota(p.quota, function() {
                    T(function() {
                      setClass(p.tClass, function() {
                        T(function() {
                          if (p.autoClick !== 'yes') return;
                          var sb = qs('button.search_btn,button.train_Search');
                          if (!sb) qsAll('button').forEach(function(b) {
                            var t=b.textContent.trim().toLowerCase();
                            if (!sb&&(t==='search trains'||t==='search')) sb=b;
                          });
                          if (!sb) { alert('Search button not found.'); return; }

                          // Watch for quota reset after search navigation
                          var wantQ=({TATKAL:'TATKAL',TQ:'TATKAL',PT:'PREMIUM TATKAL',GN:'GENERAL'}[p.quota]||p.quota).toUpperCase();
                          var qFixed=false;
                          var qInt=setInterval(function() {
                            if (qFixed) { clearInterval(qInt); return; }
                            var pd=qs('p-dropdown[formcontrolname="journeyQuota"]');
                            if (!pd) return;
                            var cur=(pd.querySelector('.ui-dropdown-label')||{textContent:''}).textContent.trim().toUpperCase();
                            if (cur===wantQ) { qFixed=true; clearInterval(qInt); log('✅ Quota = '+wantQ); return; }
                            setQuota(p.quota, function() {
                              var after=(pd.querySelector('.ui-dropdown-label')||{textContent:''}).textContent.trim().toUpperCase();
                              if (after===wantQ) { qFixed=true; clearInterval(qInt); log('✅ Quota locked: '+after); }
                            });
                          }, 800);
                          T(function(){ clearInterval(qInt); }, 12000);

                          sb.click();
                        }, 200);
                      });
                    }, 200);
                  });
                }, 200);
              });
            }, 150);
          });
        }, 150);
      });
    }
    T(trySearch, 200);
    return '⏳ Filling search form...';
  }

  // ── SELECT TRAIN ──────────────────────────────────────────────────────────
  // ACTUAL IRCTC HTML FLOW (confirmed from page source):
  //
  // STEP 1 — Class tab click (initial state, "Refresh" shown):
  //   <div class="pre-avl">
  //     <strong>Sleeper (SL)</strong>
  //     <div class="link">Refresh ↺</div>
  //   </div>
  //   Clicking this fires avlFarenquiry API → replaces content with date tabs
  //
  // STEP 2 — Date selection (after API response):
  //   Inside <p-tabmenu> a date tab appears, and inside the table:
  //   <div class="pre-avl">
  //     <strong>Sat, 14 Mar</strong>
  //     <div class="AVAILABLE col-xs-12">AVAILABLE-0018</div>  ← or WL/RAC
  //   </div>
  //   Click the date cell for the journey date → enables Book Now
  //
  // STEP 3 — Book Now:
  //   <button class="btnDefault train_Search"> Book Now </button>  (no disable-book)
  //
  // Train is identified by: button#T_NNNNN (OTHER DATES btn) only present on some trains.
  // Trains without quota-availability on search date don't have T_NNNNN but do have pre-avl.

  if (p.action === 'selectTrain') {
    var sta=0;
    function tryBook() {
      sta++;
      var tClass=(p.tClass||'SL').toUpperCase(), trainNo=(p.trainNo||'').trim();

      // Wait for page to render any pre-avl
      var allAvl=qsAll('div.pre-avl');
      if (!allAvl.length && sta<30) { T(tryBook,700); return; }
      if (!allAvl.length) { alert('Train list did not load.'); return; }

      // ── Find the correct train block ─────────────────────────────────────
      var trainBlock=null;

      if (trainNo) {
        // Anchor: div[id="trainAds_0_NNNNN"] is always present per train
        // or button#T_NNNNN (OTHER DATES). Walk up from either to app-train-avl-enq.
        var anchor = qs('button[id="T_'+trainNo+'"]')
                  || qs('[id="trainAds_0_'+trainNo+'"]');
        if (!anchor && sta<30) { T(tryBook,700); return; }
        if (!anchor) {
          // Try locating via train heading text "(NNNNN)"
          var headings = qsAll('.train-heading strong');
          headings.forEach(function(h) {
            if (!trainBlock && h.textContent.indexOf('('+trainNo+')')!==-1) {
              var n=h.parentElement;
              for(var i=0;i<20;i++){
                if(!n) break;
                if(n.tagName&&n.tagName.toLowerCase()==='app-train-avl-enq'){trainBlock=n;break;}
                n=n.parentElement;
              }
            }
          });
          if (!trainBlock) { alert('Train '+trainNo+' not found. Is it running on this date?'); return; }
        } else {
          // Walk up from anchor to app-train-avl-enq
          var n=anchor.parentElement;
          for(var i=0;i<20;i++){
            if(!n) break;
            if(n.tagName&&n.tagName.toLowerCase()==='app-train-avl-enq'){trainBlock=n;break;}
            n=n.parentElement;
          }
          if (!trainBlock) { alert('Could not locate train block for '+trainNo+'.'); return; }
        }
        log('Found train block for '+trainNo);
      }

      // ── STEP 1: Find & click the CLASS tab (has "Refresh" text, not a date) ─
      var searchRoot = trainBlock || document;
      var classTab = null;

      // Class tabs have <strong>Sleeper (SL)</strong> and a "Refresh" child
      // Date tabs have <strong>Sat, 14 Mar</strong> — we want the class tab
      qsAll('div.pre-avl', searchRoot).forEach(function(d) {
        if (classTab) return;
        var s = d.querySelector('strong');
        if (!s) return;
        var txt = s.textContent.trim().toUpperCase();
        // Match class code: "SLEEPER (SL)", "AC 3 TIER (3A)", etc.
        // Also match bare class names without parens: "SLEEPER (SL)" or just text containing tClass
        var hasRefresh = d.textContent.toLowerCase().indexOf('refresh') !== -1;
        var isDateCell = /^(mon|tue|wed|thu|fri|sat|sun)/i.test(s.textContent.trim());
        if (!isDateCell && (txt.indexOf('('+tClass+')')!==-1 || txt===tClass)) {
          classTab = d;
        }
      });

      if (!classTab) {
        if (sta<30) { T(tryBook,700); return; }
        alert('Class "'+tClass+'" tab not found for this train.'); return;
      }

      log('STEP 1: Clicking class tab "'+classTab.querySelector('strong').textContent.trim()+'"');
      classTab.scrollIntoView({behavior:'smooth',block:'center'});

      // Patch fetch to track avlFarenquiry responses
      if (!window.__irctcFetchPatched) {
        window.__irctcFetchPatched = true;
        window.__irctcAvl503Count = 0;
        window.__irctcAvl401Count = 0;
        window.__irctcAvlSuccess = false;
        var _origFetch = window.fetch;
        window.fetch = function() {
          var url = arguments[0];
          var r = _origFetch.apply(this, arguments);
          if (typeof url === 'string' && url.indexOf('avlFarenquiry') !== -1) {
            r.then(function(res) {
              if (res.status === 503) {
                window.__irctcAvl503Count = (window.__irctcAvl503Count||0) + 1;
                window.__irctcAvl401Count = 0;
                window.__irctcAvlSuccess = false;
              } else if (res.status === 401) {
                window.__irctcAvl401Count = (window.__irctcAvl401Count||0) + 1;
                window.__irctcAvl503Count = 0;
                window.__irctcAvlSuccess = false;
              } else if (res.status === 200) {
                window.__irctcAvl401Count = 0;
                window.__irctcAvl503Count = 0;
                window.__irctcAvlSuccess = true;
              }
            }).catch(function(){});
          }
          return r;
        };
      }
      window.__irctcAvl401Count = 0;
      window.__irctcAvl503Count = 0;
      window.__irctcAvlSuccess = false;

      function clickClassTab() {
        classTab.focus();
        classTab.dispatchEvent(new MouseEvent('mouseenter',{bubbles:true}));
        classTab.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));
        classTab.click();
      }

      T(function() {
        clickClassTab();
        var step1Attempts=0, lastClassClick=Date.now();
        var step1Cooldown=false;

        // ── STEP 2: Wait for date tabs to load, then click journey date ────
        function waitForDateTabs() {
          step1Attempts++;
          var now = Date.now();

          // Handle 401 on avlFarenquiry — wait 3s, re-click class tab
          if ((window.__irctcAvl401Count||0) >= 2 && !step1Cooldown) {
            log('401 on class tab — waiting 3s then re-clicking');
            window.__irctcAvl401Count = 0;
            step1Cooldown = true;
            T(function() { step1Cooldown=false; lastClassClick=Date.now(); clickClassTab(); T(waitForDateTabs,1500); }, 3000);
            return;
          }
          // Handle 503
          if ((window.__irctcAvl503Count||0) >= 1) {
            var delay = Math.min(1000*Math.pow(1.5,Math.min(window.__irctcAvl503Count,5)),8000);
            if (now-lastClassClick > delay) {
              log('503 — re-clicking class tab');
              window.__irctcAvl503Count=0; lastClassClick=now; clickClassTab();
            }
          } else if (!step1Cooldown && (window.__irctcAvl401Count||0)===0 && (now-lastClassClick)>6000) {
            log('No API response — re-clicking class tab');
            lastClassClick=now; clickClassTab();
          }

          // Look for date cells: pre-avl cells that contain a date AND avail/WL status
          // These appear inside a <table> within the active p-tabmenu panel
          // They have <strong>Sat, 14 Mar</strong> and a status div (AVAILABLE/WL/RAC class)
          var dateCells = qsAll('div.pre-avl', searchRoot).filter(function(d) {
            var s = d.querySelector('strong');
            if (!s) return false;
            var txt = s.textContent.trim();
            // Date cell: starts with day abbreviation Mon/Tue/Wed/Thu/Fri/Sat/Sun
            return /^(mon|tue|wed|thu|fri|sat|sun)/i.test(txt);
          });

          log('Date cells found: '+dateCells.length+' (step1 attempt '+step1Attempts+')');

          if (!dateCells.length) {
            if (step1Attempts < 60) { T(waitForDateTabs, step1Cooldown?1500:800); return; }
            alert('Availability did not load. Try clicking "Select Train & Book" again.'); return;
          }

          // ── Find the date cell matching our journey date ─────────────────
          // p.isoDate = "2026-03-14", p.date = "14/03/2026"
          var targetDateCell = null;
          var dateParts = (p.date||'').split('/'); // [DD, MM, YYYY]
          var months=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
          var targetDay = dateParts[0] ? parseInt(dateParts[0],10) : -1;
          var targetMonth = dateParts[1] ? parseInt(dateParts[1],10)-1 : -1; // 0-indexed

          dateCells.forEach(function(d) {
            if (targetDateCell) return;
            var s = d.querySelector('strong');
            var txt = s.textContent.trim().toLowerCase(); // "sat, 14 mar"
            var dayMatch = txt.match(/(\d+)/);
            var monMatch = txt.match(/([a-z]{3})$/);
            if (!dayMatch || !monMatch) return;
            var cellDay = parseInt(dayMatch[1],10);
            var cellMonth = months.indexOf(monMatch[1]);
            if (cellDay===targetDay && cellMonth===targetMonth) targetDateCell=d;
          });

          // Fallback: pick first date cell if we can't match
          if (!targetDateCell) {
            log('Could not match journey date, using first date cell');
            targetDateCell = dateCells[0];
          }

          log('STEP 2: Clicking date cell "'+targetDateCell.querySelector('strong').textContent.trim()+'"');
          targetDateCell.scrollIntoView({behavior:'smooth',block:'center'});

          T(function() {
            targetDateCell.focus();
            targetDateCell.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));
            targetDateCell.click();

            // ── STEP 3: Wait for Book Now to become enabled ────────────────
            var step3Attempts=0;
            function waitBookNow() {
              step3Attempts++;
              var bookBtn=null, allBtns=null, n=searchRoot;
              var btns = qsAll('button', n).filter(function(b){return /book\s*now/i.test(b.textContent.trim());});
              if (btns.length) {
                allBtns = btns;
                btns.forEach(function(b){if(!bookBtn&&b.className.indexOf('disable-book')===-1)bookBtn=b;});
              }
              if (bookBtn) {
                log('STEP 3: Book Now enabled! Clicking.');
                bookBtn.scrollIntoView({behavior:'smooth',block:'nearest'});
                bookBtn.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));
                bookBtn.click();
              } else if (step3Attempts < 30) {
                // Re-click date cell every 5s if Book Now still disabled
                if (step3Attempts % 5 === 0) {
                  log('Book Now still disabled — re-clicking date cell');
                  targetDateCell.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));
                  targetDateCell.click();
                }
                T(waitBookNow, 1000);
              } else if (allBtns&&allBtns.length) {
                log('Timeout — force-clicking Book Now');
                allBtns[0].click();
              } else {
                alert('Book Now not found. Please click it manually.');
              }
            }
            T(waitBookNow, 800);
          }, 300);
        }
        T(waitForDateTabs, 800);
      }, 300);
    }
    T(tryBook, 400);
    return '⏳ Selecting train...';
  }

  // ── PASSENGERS ────────────────────────────────────────────────────────────
  if (p.action === 'passengers') {
    var pList=p.passengers||[];
    if (!pList.length) return '\u26a0\ufe0f No passengers saved.';

    // Deep Angular form update:
    // 1. Set native DOM value via prototype setter
    // 2. Fire input/change/blur events so Angular's DefaultValueAccessor picks it up
    // 3. ALSO reach into Angular's __ngContext__ / __ngModel__ to call setValue directly
    function ngSet(el, val) {
      if (!el) return;
      try {
        var proto = (el.tagName==='SELECT') ? window.HTMLSelectElement.prototype : window.HTMLInputElement.prototype;
        var desc = Object.getOwnPropertyDescriptor(proto, 'value');
        if (desc && desc.set) desc.set.call(el, val); else el.value = val;
      } catch(e) { el.value = val; }
      // Fire all events Angular's DefaultValueAccessor and ReactiveFormsModule listen to
      ['focus','input','change','blur','keyup'].forEach(function(ev) {
        try { el.dispatchEvent(new Event(ev, {bubbles:true, cancelable:true})); } catch(e){}
      });
      // Try to update Angular FormControl directly via __ngContext__
      try {
        var ctx = el.__ngContext__ || el.__ngModel__;
        if (ctx) {
          // Angular Ivy: lView context
          var lView = Array.isArray(ctx) ? ctx : null;
          if (!lView) {
            // Try walking __ngContext__ which is an LView array in Ivy
            var raw = el.__ngContext__;
            if (raw && raw[8]) {
              // slot 8 often holds the control; try calling setValue
              var ctrl = raw[8];
              if (ctrl && typeof ctrl.setValue === 'function') ctrl.setValue(val, {emitEvent:true, emitModelToViewChange:true});
            }
          }
        }
      } catch(e) {}
    }

    // Set select by exact value, then by partial text
    function ngSelect(sel, val, textHint) {
      if (!sel) return;
      var matched = false;
      for (var i=0; i<sel.options.length; i++) {
        if (sel.options[i].value === val) { ngSet(sel, val); matched=true; break; }
      }
      if (!matched && textHint) {
        var h = textHint.toLowerCase();
        for (var j=0; j<sel.options.length; j++) {
          if (sel.options[j].text.toLowerCase().indexOf(h) !== -1) {
            ngSet(sel, sel.options[j].value); matched=true; break;
          }
        }
      }
      if (!matched) log('Select unmatched: "'+val+'" / "'+textHint+'"');
    }

    // Simulate real typing char-by-char into the p-autocomplete input
    // This is the most reliable way to satisfy Angular's ControlValueAccessor
    function typeInto(el, text, onDone) {
      if (!el) { if (onDone) onDone(); return; }
      el.focus();
      // Clear first
      var clearDesc = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value');
      if (clearDesc && clearDesc.set) clearDesc.set.call(el, ''); else el.value = '';
      el.dispatchEvent(new Event('input', {bubbles:true}));

      var chars = text.split('');
      var i = 0;
      function typeNext() {
        if (i >= chars.length) {
          el.dispatchEvent(new Event('change', {bubbles:true}));
          el.dispatchEvent(new Event('blur',   {bubbles:true}));
          if (onDone) onDone();
          return;
        }
        var current = text.substring(0, i+1);
        // Set value up to current char
        try {
          var d = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value');
          if (d && d.set) d.set.call(el, current); else el.value = current;
        } catch(e) { el.value = current; }
        el.dispatchEvent(new KeyboardEvent('keydown',  {bubbles:true, key:chars[i]}));
        el.dispatchEvent(new KeyboardEvent('keypress', {bubbles:true, key:chars[i]}));
        el.dispatchEvent(new Event('input', {bubbles:true, cancelable:true}));
        el.dispatchEvent(new KeyboardEvent('keyup',    {bubbles:true, key:chars[i]}));
        i++;
        // Small delay per char to let Angular process each event
        T(typeNext, 18);
      }
      typeNext();
    }

    // Fields per app-passenger (confirmed from actual IRCTC HTML):
    // Name:        input.ui-autocomplete-input  (PrimeNG p-autocomplete inner input)
    // Age:         input[formcontrolname="passengerAge"]
    // Gender:      select[formcontrolname="passengerGender"]      M/F/T
    // Nationality: select[formcontrolname="passengerNationality"] IN=India
    // Berth:       select[formcontrolname="passengerBerthChoice"] ""/LB/MB/UB/SL/SU

    var pa=0;
    function tryPax() {
      pa++;
      var paxComps = qsAll('app-passenger').filter(function(e){ return e.offsetParent!==null; });
      log('app-passenger found: '+paxComps.length+' (attempt '+pa+')');
      if (!paxComps.length && pa<20) { T(tryPax, 700); return; }
      if (!paxComps.length) { log('Passenger form not found after '+pa+' attempts'); return; }

      function fillOne(idx) {
        if (idx >= pList.length) {
          log('All '+pList.length+' passenger(s) filled \u2713');
          // Wait a moment then verify Angular validity before clicking Continue
          T(function() {
            // Check if the form has ng-invalid — if so, don't click yet
            var form = qs('app-passenger')&&qs('app-passenger').closest('form,[novalidate]');
            var stillInvalid = form && form.classList.contains('ng-invalid');
            if (stillInvalid) {
              log('Form still ng-invalid — re-verifying fields');
              // Re-run a quick fix pass on all passengers
              paxComps.forEach(function(comp, i) {
                if (i >= pList.length) return;
                var pax = pList[i];
                var ageEl = comp.querySelector('input[formcontrolname="passengerAge"]');
                if (ageEl && !ageEl.value) { ngSet(ageEl, String(pax.age)); }
                var gEl = comp.querySelector('select[formcontrolname="passengerGender"]');
                if (gEl && !gEl.value) ngSelect(gEl, pax.gender, '');
              });
            }
            if (p.autoClick === 'yes') {
              T(function() {
                var btn = qs('button[type="submit"].train_Search')
                       || qs('button[type="submit"].btnDefault')
                       || qs('button[type="submit"]');
                if (!btn) qsAll('button').forEach(function(b){
                  if (!btn && /^(continue|proceed|next)$/i.test(b.textContent.trim())) btn=b;
                });
                if (btn) { log('Clicking Continue: "'+btn.textContent.trim()+'"'); btn.click(); }
                else log('Continue button not found');
              }, 600);
            }
          }, 500);
          return;
        }

        var pax  = pList[idx];
        var comp = paxComps[idx];
        if (!comp) { log('No comp for pax '+(idx+1)); fillOne(idx+1); return; }
        log('Filling pax '+(idx+1)+'/'+pList.length+': '+pax.name+', age='+pax.age+', gender='+pax.gender+', berth='+(pax.berth||'NP'));

        // ── NAME via char-by-char typing ──────────────────────────────────────
        var nameEl = comp.querySelector('input.ui-autocomplete-input')
                  || comp.querySelector('p-autocomplete input[type="text"]')
                  || comp.querySelector('input[placeholder="Name"]');

        typeInto(nameEl, pax.name, function() {
          // ── AGE ──────────────────────────────────────────────────────────────
          var ageEl = comp.querySelector('input[formcontrolname="passengerAge"]')
                   || comp.querySelector('input[placeholder="Age"]')
                   || comp.querySelector('input[type="number"]');
          if (ageEl) { ageEl.focus(); ngSet(ageEl, String(pax.age)); ageEl.blur(); }
          else log('Age input not found for pax '+(idx+1));

          T(function() {
            // ── GENDER ────────────────────────────────────────────────────────
            var gEl = comp.querySelector('select[formcontrolname="passengerGender"]');
            if (gEl) ngSelect(gEl, pax.gender, pax.gender==='M'?'male':pax.gender==='F'?'female':'transgender');
            else log('Gender select not found for pax '+(idx+1));

            T(function() {
              // ── NATIONALITY (India = "IN") ─────────────────────────────────
              var natEl = comp.querySelector('select[formcontrolname="passengerNationality"]');
              if (natEl) ngSelect(natEl, 'IN', 'india');

              T(function() {
                // ── BERTH CHOICE ──────────────────────────────────────────────
                var bEl  = comp.querySelector('select[formcontrolname="passengerBerthChoice"]');
                var bVal = (!pax.berth || pax.berth === 'NP') ? '' : pax.berth;
                if (bEl) ngSelect(bEl, bVal, bVal);

                log('Pax '+(idx+1)+' fields set \u2713');
                T(function(){ fillOne(idx+1); }, 300);
              }, 150);
            }, 150);
          }, 200);
        });
      }

      fillOne(0);
    }
    T(tryPax, 600);
    return '\u23f3 Filling passengers...';
  }

  // ── CAPTCHA ───────────────────────────────────────────────────────────────
  if (p.action === 'captcha') {
    var ca=0;
    function tryCaptcha() {
      ca++;
      var img  =qs('app-captcha img')||qs('img[src*="captcha"]')||qs('img[alt*="aptcha"]');
      var cinput=qs('input[placeholder*="aptcha"]')||qs('input[id*="captcha"]')||qs('input[formcontrolname*="captcha"]');
      if (!img&&ca<10) { T(tryCaptcha,400); return; }
      if (!img||!cinput) { log('CAPTCHA not found'); return; }

      function processImg(cb) {
        try {
          var W=img.naturalWidth||200, H=img.naturalHeight||60;
          var c=document.createElement('canvas'); c.width=W*3; c.height=H*3;
          var ctx=c.getContext('2d');
          ctx.fillStyle='#fff'; ctx.fillRect(0,0,c.width,c.height);
          ctx.drawImage(img,0,0,c.width,c.height);
          var id=ctx.getImageData(0,0,c.width,c.height),d=id.data;
          for(var i=0;i<d.length;i+=4){var b=0.299*d[i]+0.587*d[i+1]+0.114*d[i+2];var v=b<140?0:255;d[i]=d[i+1]=d[i+2]=v;d[i+3]=255;}
          ctx.putImageData(id,0,0); cb(c.toDataURL('image/png'));
        } catch(e) {
          fetch(img.src,{credentials:'include'}).then(function(r){return r.blob();}).then(function(blob){
            var url=URL.createObjectURL(blob),img2=new Image();
            img2.onload=function(){img.src=url;T(function(){processImg(cb);},50);}; img2.src=url;
          }).catch(function(){cb(null);});
        }
      }

      function runOCR(dataUrl) {
        if (!dataUrl) return;
        if (window.__tesseractLoaded) { doOCR(dataUrl); return; }
        var s=document.createElement('script');
        s.src='https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
        s.onload=function(){window.__tesseractLoaded=true;doOCR(dataUrl);};
        document.head.appendChild(s);
      }

      function doOCR(dataUrl) {
        Tesseract.recognize(dataUrl,'eng').then(function(res) {
          var text=(res.data.text||'').replace(/[^a-zA-Z0-9]/g,'').trim();
          log('CAPTCHA: "'+text+'"');
          if (!text) return;
          nativeSet(cinput,text); fire(cinput);
          if (p.autoClick==='yes') {
            T(function() {
              var btn=qs('button.train_Search');
              if (!btn) qsAll('button').forEach(function(b){var t=b.textContent.trim().toLowerCase();if(!btn&&(t==='continue'||t==='proceed'||t==='submit'))btn=b;});
              if (btn) btn.click();
            }, 300);
          }
        });
      }
      processImg(runOCR);
    }
    T(tryCaptcha, 200);
    return '⏳ Solving CAPTCHA...';
  }

  // ── PAYMENT ───────────────────────────────────────────────────────────────
  if (p.action === 'payment') {
    var pp=0;
    function tryPay() {
      pp++;
      var m=p.payMethod;
      if (m==='UPI') {
        var found=false;
        qsAll('[value*="UPI"],[value*="upi"],[id*="upi"],label[for*="upi"]').forEach(function(el){el.click();found=true;});
        T(function(){
          var uIn=qs('input[placeholder*="UPI"],input[placeholder*="VPA"],input[id*="upi"]');
          if(uIn){nativeSet(uIn,p.upiId);fire(uIn);}
        },300);
        if (!found&&pp<8) T(tryPay,500);
      } else {
        var sel={'WALLET':'[value*="WALLET"],[title*="Wallet"]','NB':'[value*="NB"],[value*="netbanking"]','CARD':'[value*="CARD"],[id*="card"]'}[m]||'';
        if (sel) qsAll(sel).forEach(function(el){el.click();});
      }
    }
    T(tryPay, 200);
    return '⏳ Selecting payment...';
  }

  // ── AUTO ──────────────────────────────────────────────────────────────────
  if (p.action === 'all') {
    var u=window.location.href, a='search';
    if      (u.indexOf('login')          !== -1) a='login';
    else if (u.indexOf('train-list')     !== -1) a='selectTrain';
    else if (u.indexOf('booking')        !== -1) a='passengers';
    else if (u.indexOf('review-journey') !== -1) a='captcha';
    else if (u.indexOf('payment')        !== -1) a='payment';
    else if (document.querySelector('input[placeholder*="aptcha"]')) a='captcha';
    return irctcAutoFill(Object.assign({},p,{action:a}));
  }

  return '✅ Done!';
}
