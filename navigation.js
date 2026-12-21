/* Preserve the catalogue's buttons, native handlers, view links and history. */
(() => {
  'use strict';

  function tidyWorks() {
    const paths = document.getElementById('readingPaths');
    const input = document.getElementById('worksSearch');
    const count = document.getElementById('worksCount');
    if (!paths || !count || !input) return;
    const grid = document.getElementById('worksGrid');
    if (grid) {
      function labelPassages() {
        for (const link of grid.querySelectorAll('button[data-work-link]')) {
          if (link.textContent.trim() === '1 passages') link.textContent = '1 passage';
        }
      }
      labelPassages();
      new MutationObserver(labelPassages).observe(grid, { childList:true });
    }
    const drawer = document.createElement('details');
    drawer.className = 'aae-paths';
    const title = document.createElement('summary');
    title.textContent = 'Reading paths';
    paths.before(drawer);
    drawer.append(title, paths);
    function sync() {
      drawer.hidden = !!input.value.trim() || !paths.childElementCount;
      if (count.textContent === '1 works') count.textContent = '1 work';
    }
    input.addEventListener('input', sync);
    const observer = new MutationObserver(sync);
    observer.observe(paths, { childList:true });
    observer.observe(count, { childList:true });
    sync();
  }

  function navigation() {
    const nav = document.querySelector('nav.tabs');
    const groups = nav?.querySelector('.aae-nav-groups');
    const primary = document.getElementById('tab-passages')?.closest('.aae-nav-group');
    const more = document.getElementById('tab-patterns')?.closest('.aae-nav-group');
    if (!groups || !primary || !more || primary === more) return;
    const tabs = group => [...group.querySelectorAll('[role="tab"][data-panel]')];
    // Leave any new catalogue sections accessible in Browse.
    for (const tab of tabs(groups)) {
      (['passages','works','compare'].includes(tab.dataset.panel) ? primary : more).append(tab);
    }
    nav.setAttribute('role','navigation');
    nav.classList.add('aae-disclosure-nav');
    groups.classList.add('aae-disclosure-groups');
    primary.classList.add('aae-primary-tabs');
    primary.setAttribute('role','tablist');
    primary.setAttribute('aria-label','Main sections');
    more.id = 'aae-browse-sections';
    more.classList.add('aae-tools-tabs');
    more.setAttribute('role','tablist');
    more.setAttribute('aria-label','More ecological sections');
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'aae-browse-button';
    toggle.setAttribute('aria-controls', more.id);
    toggle.textContent = 'Browse';
    more.before(toggle);
    // Wix explains the photograph links under About. Keep this help discoverable
    // in Browse when opening the catalogue in its own window.
    const hint = document.querySelector('#passagesPanel .photo-help');
    if (hint && !document.querySelector('.aae-open-window')) more.append(hint);
    const actions = document.createElement('div');
    actions.className = 'aae-reader-actions';
    for (const item of document.querySelectorAll('.view-controls,.fixed-nav')) actions.append(item);
    groups.append(actions);
    for (const [id, label] of [['backBtn','Go back'],['refreshBtn','Refresh']]) {
      document.getElementById(id)?.setAttribute('aria-label',label);
    }

    function visible(group) {
      return group.hidden ? [] : tabs(group).filter(t=>!t.disabled && !t.hidden);
    }
    function sync() {
      const active = more.querySelector('[aria-selected="true"]');
      const label = !active || !more.hidden ? 'Browse' : active.textContent.trim();
      if (toggle.textContent !== label) toggle.textContent = label;
      toggle.setAttribute('aria-label', label === 'Browse' ? label : label + ' · Browse');
      toggle.classList.toggle('active', !!active);
      for (const group of [primary,more]) {
        const choices = visible(group);
        const stop = choices.find(t => t.getAttribute('aria-selected') === 'true') || choices[0];
        tabs(group).forEach(t=>{ t.tabIndex = t === stop ? 0 : -1; });
      }
    }
    function disclose(open) {
      toggle.setAttribute('aria-expanded',String(open));
      more.hidden = !open;
      sync();
    }
    disclose(false);
    toggle.addEventListener('click',()=>disclose(more.hidden));
    nav.addEventListener('keydown',event=>{
      if (event.key === 'Escape' && !more.hidden) {
        event.preventDefault();
        event.stopPropagation();
        disclose(false);
        toggle.focus({preventScroll:true});
        return;
      }
      if (event.target === toggle && event.key === 'ArrowDown') {
        event.preventDefault();
        disclose(true);
        more.querySelector('[tabindex="0"]')?.focus();
        return;
      }
      const tab = event.target.closest('[role="tab"][data-panel]');
      if (!tab || !['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
      // Intercept the native all-tabs handler so keyboard focus never enters a closed group.
      event.preventDefault();
      event.stopPropagation();
      const choices = visible(tab.closest('.aae-nav-group'));
      const index = event.key === 'Home' ? 0 : event.key === 'End' ? choices.length-1 :
        (choices.indexOf(tab)+(event.key==='ArrowRight'?1:-1)+choices.length)%choices.length;
      const next = choices[index];
      if (next) {
        stepping = true;
        try { next.click(); } finally { stepping = false; }
        next.focus({preventScroll:true});
        next.scrollIntoView({block:'nearest',inline:'nearest'});
      }
    },true);
    let stepping = false;
    nav.addEventListener('click',event=>{
      const tab = event.target.closest('[role="tab"][data-panel]');
      if (!tab || stepping) return;
      const restore = more.contains(tab) && more.contains(document.activeElement);
      queueMicrotask(()=>{
        disclose(false);
        if (restore) toggle.focus({preventScroll:true});
      });
    },true);
    document.addEventListener('click',event=>{
      if (!more.hidden && !nav.contains(event.target)) disclose(false);
    });
    new MutationObserver(sync).observe(nav,{attributes:true,attributeFilter:['aria-selected'],subtree:true});
  }

  // The Wix toolbar owns full screen. Share the native current-results link with
  // that toolbar, retaining the local link until the host confirms receipt.
  function windowLink() {
    const link = document.querySelector('.aae-open-window');
    if (!link || window === parent) return;
    const hosts = ['https://www.arriveateasterwine.com','https://arriveateasterwine.com'];
    let host = location.ancestorOrigins?.[0];
    if (!host && document.referrer) host = new URL(document.referrer).origin;
    if (host && !hosts.includes(host)) return;
    // Reserve room for the host's native Window menu. Keep the original toolbar
    // until both the reader and this version of the host are present.
    let tracking = false;
    function matchToolbar() {
      const actions = document.querySelector('.aae-reader-actions');
      const nav = actions?.closest('nav');
      if (tracking || !nav || !window.ResizeObserver) return;
      tracking = true;
      actions.classList.add('aae-window-slot');
      let pending = false;
      function measure() {
        pending = false;
        if (!document.documentElement.classList.contains('aaeFlow')) return;
        const row = actions.getBoundingClientRect();
        const search = document.querySelector('.panel.active .toolbar input[type=search],.panel.active .toolbar input[type=text]');
        const top = Math.max(0,Math.round(row.top+(row.height-44)/2));
        const end = Math.ceil(Math.max(nav.getBoundingClientRect().bottom,search?.getBoundingClientRect().bottom || 0));
        parent.postMessage({type:'aae-ecological-rail',top,end},host);
      }
      const schedule = () => {
        if (!pending) { pending=true; requestAnimationFrame(measure); }
      };
      const resize = new ResizeObserver(schedule);
      resize.observe(actions);
      resize.observe(nav);
      document.querySelectorAll('.panel .toolbar').forEach(element=>resize.observe(element));
      const changed = new MutationObserver(schedule);
      for (const node of [document.documentElement,...document.querySelectorAll('.panel')]) {
        changed.observe(node,{attributes:true,attributeFilter:['class']});
      }
      addEventListener('resize',schedule);
      addEventListener('pageshow',schedule);
      schedule();
    }
    let last = '';
    function send() {
      if (link.href === last) return;
      last = link.href;
      parent.postMessage({type:'aae-ecological-window',url:last},host || hosts[0]);
    }
    window.addEventListener('message',event=>{
      if (event.source !== parent || !hosts.includes(event.origin)) return;
      host = event.origin;
      if (event.data?.type === 'aae-ecological-window-mounted') {
        link.hidden = true;
        if (event.data.inline) matchToolbar();
      }
      if (event.data?.type === 'aae-ecological-window-request') { last = ''; send(); }
    });
    new MutationObserver(send).observe(link,{attributes:true,attributeFilter:['href']});
    send();
  }
  function init() {
    if (window.__aaeEcologicalNavigation) return;
    window.__aaeEcologicalNavigation = { version:'browse-2' };
    tidyWorks();
    navigation();
    windowLink();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',init,{once:true});
  else init();
})();
