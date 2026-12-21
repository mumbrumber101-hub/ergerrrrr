/* Keep the original passage controls and their handlers at every screen size. */
(() => {
  'use strict';
  function init() {
    if (window.__aaeCompactFilters) return;
    const panel = document.getElementById('passagesPanel');
    const toolbar = panel?.querySelector('.toolbar');
    const search = document.getElementById('searchInput');
    const filters = ['categorySelect', 'storySelect', 'speciesSelect'].map(id => document.getElementById(id));
    if (!toolbar || !search || filters.some(control => !control || !toolbar.contains(control))) return;
    window.__aaeCompactFilters = { version: 'compact-filters-3' };

    const count = toolbar.querySelector('.count-display');
    const random = toolbar.querySelector('.random-discovery-btn');
    const clear = toolbar.querySelector('[data-clear-all]');
    const copy = panel.querySelector('.aae-results-tools');
    const scope = toolbar.querySelector('.aae-search-scope');
    const whole = toolbar.querySelector('.aae-whole-words');
    const details = document.createElement('details');
    details.id = 'aae-passage-filters';
    const summary = document.createElement('summary');
    summary.id = 'aae-filter-summary';
    summary.textContent = 'Filters';
    const fields = document.createElement('div');
    fields.className = 'aae-filter-fields';
    details.append(summary, fields);
    filters.forEach((control, index) => {
      const label = document.createElement('label');
      label.className = 'aae-filter-field';
      label.htmlFor = control.id;
      const caption = document.createElement('span');
      caption.textContent = ['Category', 'Work', 'Species'][index];
      label.append(caption, control);
      fields.append(label);
    });
    if (scope) fields.append(scope);
    if (whole) fields.append(whole);
    toolbar.classList.add('aae-compact-toolbar');
    const active = document.createElement('div');
    active.className = 'aae-active-filters';
    active.setAttribute('role', 'group');
    active.setAttribute('aria-label', 'Active filters');
    toolbar.append(...[search, details, random, copy, clear, count, active].filter(Boolean));

    function removeFilter(key) {
      if (key === 'scope') return window.aaePassages.setScope('all');
      if (key === 'whole') return window.aaePassages.setWholeWords(false);
      if (key === 'story' && new URLSearchParams(location.hash.slice(1)).has('work')) {
        history.replaceState(history.state, '', location.pathname + location.search);
      }
      activeFilters[key] = '';
      if (key === 'crossTag') activeFilters.tagType = '';
      // A single native render resets pagination, updates the selects and rebuilds the shared URL.
      applyFilters();
    }

    let previous;
    function showFilters(state) {
      const labels = [];
      const entries = document.getElementById('entriesContainer');
      const bar = entries?.querySelector(':scope > .tag-filter-bar');
      // A pattern or linked passage can temporarily replace filtered results.
      // Leave its own notice intact. Only hide a tag bar when its control is here.
      const pattern = bar && !bar.querySelector('[data-clear-tag]');
      if (!pattern && !entries?.querySelector(':scope > .single-entry-notice')) {
        ['category', 'story', 'species'].forEach((key, i) => {
          const option = filters[i].selectedOptions[0];
          if (state[key]) labels.push([key, ['category filter', 'work filter', 'species filter'][i],
            option?.value ? option.label : state[key]]);
        });
        if (state.crossTag) {
          const type = state.tagType === 'cross' ? 'Cross-tag' : state.tagType === 'keyword' ? 'Keyword' : 'Species tag';
          labels.push(['crossTag', 'tag', type + ' · ' + state.crossTag]);
          if (bar) bar.hidden = true;
        }
        if (state.verification) labels.push(['verification', 'verification', 'Source · ' + state.verification]);
        if (scope?.querySelector('select')?.value === 'passage') labels.push(['scope', 'search scope', 'Passage text']);
        if (whole?.querySelector('input')?.checked) labels.push(['whole', 'search option', 'Whole words']);
      }
      // Do not replace focused controls as readers type, paginate, or switch views.
      const signature = JSON.stringify(labels);
      if (previous !== signature) {
        previous = signature;
        active.hidden = !labels.length;
        active.replaceChildren(...labels.map(([key, kind, text], index) => {
          const button = document.createElement('button');
          button.type = 'button';
          button.textContent = text;
          button.setAttribute('aria-label', 'Remove ' + kind + ' ' + text);
          const close = document.createElement('span');
          close.textContent = '×';
          close.setAttribute('aria-hidden', 'true');
          button.append(close);
          button.addEventListener('click', () => {
            removeFilter(key);
            const next = active.children[index] || active.lastElementChild || summary;
            next.focus({preventScroll:true});
          });
          return button;
        }));
      }
      return labels.length;
    }

    // Keep the original numeric nodes readable by the catalogue and result-link tools.
    // Only the formatted, human-readable status is announced.
    const visible = document.getElementById('visibleCount');
    const total = document.getElementById('totalCount');
    const formatter = new Intl.NumberFormat('en-US');
    const value = node => Number(node.textContent.replace(/,/g, ''));
    function sync() {
      const state = typeof activeFilters === 'undefined' ? {} : activeFilters;
      const options = showFilters(state);
      const filtered = !!(search.value.trim() || options);
      if (count && visible && total) {
        const found = value(visible), all = value(total);
        const prefix = filtered || found !== all ? formatter.format(found) + ' of ' : '';
        const message = prefix + formatter.format(all) + (all === 1 ? ' passage' : ' passages');
        if (count.textContent !== message) count.textContent = message;
      }
      if (clear) {
        if (!filtered && document.activeElement === clear) search.focus({preventScroll:true});
        clear.hidden = !filtered;
      }
    }
    if (count && visible && total) {
      const raw = document.createElement('span');
      raw.hidden = true;
      raw.append(visible, total);
      toolbar.append(raw);
      count.setAttribute('aria-atomic', 'true');
      new MutationObserver(sync).observe(raw, {childList:true, characterData:true, subtree:true});
    }
    // The native delegated Clear handler resets the query and selects. Reset the
    // supplemental options first so it applies every change in a single pass.
    if (clear) clear.addEventListener('click', () => {
      window.aaePassages?.setScope('all', {apply:false});
      window.aaePassages?.setWholeWords(false, {apply:false});
    });
    document.addEventListener('aae:passages-change', sync);
    toolbar.addEventListener('change', sync);
    sync();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once:true});
  else init();
})();

// Reading within the Wix page. The standalone document keeps its own controls.
(() => {
'use strict';
if (window===parent || !window.ResizeObserver || window.aaePageReader) return;
const origin='https://www.arriveateasterwine.com', root=document.documentElement;
const send=(op,val)=>parent.postMessage({type:'aae-content-1',op,val},origin);
let enabled=false, started=false, lastSize=0, pageY=0, onView, onCommand, onMode, anchor;
const css=s=>{const style=document.createElement('style');style.textContent=s;document.head.append(style)};
function measure(){
  if(!enabled)return;
  const h=Math.max(250,Math.ceil(document.body.getBoundingClientRect().height)+2);
  if(lastSize!==h){lastSize=h;send('size',h)}
}
function jump(y){
 if(enabled&&Number.isFinite(y)){measure();send('jump',Math.max(0,y))}
}
const api={active:()=>enabled,measure,css,jump,send,command:fn=>onCommand=fn,onView:fn=>onView=fn,onMode:fn=>onMode=fn};
function remember(at){
 const el=document.elementFromPoint(innerWidth*.42,at+20);
 const row=el?.closest('.entry,.letter-section,.work-row,.completion-entry,tr,article,section,main');
 if(row)anchor={el:row,delta:row.getBoundingClientRect().top-at};
}
addEventListener('scroll',()=>{if(started&&!enabled&&innerHeight<6000)remember(0)},{passive:true});
function mode(full,y){
 if(started&&enabled===!full)return;
 const old=started;
 if(old&&!full&&innerHeight<6000)remember(0);
 if(old&&full&&y<5)anchor=null;
 enabled=!full;lastSize=0;
 root.classList.toggle('aaeFlow',enabled);
 if(!started){
   started=true;
   css(`
    html.aaeFlow,html.aaeFlow body{height:auto!important;min-height:0!important;max-height:none!important;scroll-behavior:auto!important;overflow-anchor:none}
    html.aaeFlow{overflow:hidden!important;overflow:clip!important;scrollbar-width:none}
    html.aaeFlow body{display:flow-root!important;margin-block:0!important}
    html.aaeFlow main::after{content:none!important}
    html.aaeFlow .entry,html.aaeFlow .letter-section{scroll-margin-top:64px}
    html.aaeFlow :focus-visible{scroll-margin-block:64px 12px}
   `);
   setup(api);
   new ResizeObserver(measure).observe(document.body);
   document.fonts?.ready.then(measure);
   window.addEventListener('pageshow',()=>{lastSize=0;measure()});
 }
 onMode?.(enabled);
 if(enabled){window.scrollTo({top:0,behavior:'instant'});measure()}
 if(old&&anchor?.el.isConnected){
   const a=anchor;requestAnimationFrame(()=>{const dest=a.el.getBoundingClientRect().top+scrollY-a.delta;
    if(enabled)jump(dest);else window.scrollTo({top:dest,behavior:'instant'})});
 }
}
function start(){
 addEventListener('message',e=>{
  if(e.source!==parent||e.origin!==origin||e.data?.type!=='aae-layout-1')return;
  const {op,val}=e.data;
  if(op==='init'||op==='full'){
    const init=!started;
    mode(!!val.full,val.y||0);
    if(op==='init'&&enabled){lastSize=0;measure();onCommand?.(init?'initial':'repeat',val.hash)}
    return;
  }
  if(!enabled)return;
  if(op==='view'){
    if(!Number.isFinite(val?.y)||!Number.isFinite(val?.h))return;
    pageY=val.y;
    if(val.h>30)remember(pageY);
    root.style.setProperty('--aae-y',val.y+'px');
    root.style.setProperty('--aae-h',val.h+'px');
    onView?.(val);
  }else onCommand?.(op,val);
 });
 send('ready');
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
function setup(api){
 api.css(`
 html.aaeFlow .fixed-nav{position:static;padding-block:2px}
 html.aaeFlow .tabs.aae-disclosure-nav{position:static;padding-block:6px}
 html.aaeFlow .discovery-modal-overlay{inset:var(--aae-y,0px) 0 auto;height:var(--aae-h,520px);padding:8px}
 html.aaeFlow .discovery-modal{max-height:100%;overscroll-behavior:contain}
 html.aaeFlow .photo-dialog[open]{inset:calc(var(--aae-y,0px) + 8px) 0 auto;margin:0 auto;max-height:calc(var(--aae-h,520px) - 16px)}
 html.aaeFlow .photo-dialog .photo-image{max-height:calc(var(--aae-h,520px)*.5)}
 html.aaeFlow .passage-comparison-tray{bottom:auto;top:calc(var(--aae-y,0px) + var(--aae-h,520px) - 12px);transform:translate(-50%,-100%)}
 html.aaeFlow .panel :is(.entry,.entry-header,.results-context){scroll-margin-top:64px}
 `);
 // Resolve links from citations against the catalogue itself, including retired IDs.
 // Repeated resize/visibility handshakes must not reset a reader's current search.
 let linked = false;
 document.addEventListener('aae:passages-change',()=>{
   if (!linked || document.querySelector('#entriesContainer .single-entry-notice')) return;
   linked = false;
   parent.postMessage({type:'aae-ecological-clear-passage'},origin);
 });
 api.command((op,hash)=>{
   if (op==='initial' || op==='hash') {
     const id = new URLSearchParams((hash || '').replace(/^#/,'')).get('passage');
     if (id && id.length<=200 && (uiEntryById(id) ||
         Object.prototype.hasOwnProperty.call(DATABASE.redirects || {},id) ||
         (DATABASE.retired_entries || []).some(item=>item.id===id))) {
       linked = true;
       showEntryFromIndexNoHistory(id);
       api.measure();
     } else if (op==='hash' && !hash && linked) {
       linked = false;
       resetPassageFilters();
       applyFilters();
     }
   }
   if(op==='top'){
     api.jump(0);
     const search = document.querySelector('.panel.active .toolbar input[type=search],.panel.active .toolbar input[type=text]');
     const target = search?.getClientRects().length ? search : document.querySelector('.tab[aria-selected=true]');
     target?.focus({preventScroll:true});
   }
 });
}

})();
