/* Compact passage filters reuse the native controls and their event handlers. */
(() => {
  'use strict';
  if (window.__aaeCompactFilters) return;

  function init() {
    if (window.__aaeCompactFilters) return;
    const panel = document.getElementById('passagesPanel');
    const toolbar = panel && panel.querySelector('.toolbar');
    const search = document.getElementById('searchInput');
    const filters = ['categorySelect', 'storySelect', 'speciesSelect'].map(id => document.getElementById(id));
    if (!toolbar || !search || filters.some(control => !control || !toolbar.contains(control))) return;
    window.__aaeCompactFilters = { version: 'compact-filters-1' };

    const details = document.createElement('details');
    details.id = 'aae-passage-filters';
    details.hidden = true;
    const summary = document.createElement('summary');
    summary.id = 'aae-filter-summary';
    summary.textContent = 'Filters (0 active)';
    const fields = document.createElement('div');
    fields.className = 'aae-filter-fields';
    details.append(summary, fields);

    const count = toolbar.querySelector('.count-display');
    const random = toolbar.querySelector('.random-discovery-btn');
    const clear = toolbar.querySelector('[data-clear-all]');
    const actions = document.createElement('div');
    actions.className = 'aae-passage-actions';
    actions.hidden = true;
    const labels = filters.map((control, index) => {
      const label = document.createElement('label');
      label.className = 'aae-filter-field';
      label.htmlFor = control.id;
      const caption = document.createElement('span');
      caption.textContent = ['Category', 'Work', 'Species'][index];
      label.append(caption);
      fields.append(label);
      return label;
    });

    // Comment anchors restore the original desktop DOM order, including tab order.
    const managed = [...filters, count, random, clear].filter(Boolean);
    const anchors = new Map();
    managed.forEach(control => {
      const anchor = document.createComment('aae desktop position: ' + (control.id || control.className));
      control.parentNode.insertBefore(anchor, control);
      anchors.set(control, anchor);
    });
    toolbar.insertBefore(details, anchors.get(filters[0]));
    toolbar.append(actions);

    const media = window.matchMedia('(max-width: 650px)');
    let compact = null;

    function syncCount() {
      const active = filters.filter(control => String(control.value).trim() !== '').length;
      const text = `Filters (${active} active)`;
      if (summary.textContent !== text) summary.textContent = text;
    }

    function restore(control) {
      const anchor = anchors.get(control);
      if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(control, anchor.nextSibling);
    }

    function applyLayout() {
      const next = media.matches;
      if (next === compact) { syncCount(); return; }
      const focused = document.activeElement;
      const focusedControl = managed.find(control => control === focused || control.contains(focused));
      const summaryFocused = focused === summary;
      compact = next;

      if (compact) {
        // A focused select must never disappear into a newly collapsed disclosure.
        if (filters.includes(focusedControl)) details.open = true;
        details.hidden = false;
        actions.hidden = false;
        filters.forEach((control, index) => labels[index].append(control));
        if (count) toolbar.insertBefore(count, details);
        if (clear) actions.append(clear);
        if (random) actions.append(random);
        toolbar.classList.add('aae-compact-toolbar');
      } else {
        managed.forEach(restore);
        details.hidden = true;
        actions.hidden = true;
        toolbar.classList.remove('aae-compact-toolbar');
      }

      if (focusedControl && focusedControl.isConnected) focusedControl.focus({ preventScroll: true });
      else if (!compact && summaryFocused) filters[0].focus({ preventScroll: true });
      syncCount();
    }

    filters.forEach(control => control.addEventListener('change', () => queueMicrotask(syncCount)));
    if (clear) clear.addEventListener('click', () => queueMicrotask(syncCount));
    // Native tag/species navigation and restored links update the same result count.
    // Observe only its text, not the toolbar that this enhancement moves.
    const visibleCount = document.getElementById('visibleCount');
    if (visibleCount) new MutationObserver(syncCount).observe(visibleCount, { childList: true, characterData: true, subtree: true });
    if (typeof media.addEventListener === 'function') media.addEventListener('change', applyLayout);
    else media.addListener(applyLayout);
    applyLayout();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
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
 api.command(op=>{
   if(op==='top'){
     api.jump(0);
     document.querySelector('.tab[aria-selected=true]')?.focus({preventScroll:true});
   }
 });
}

})();
