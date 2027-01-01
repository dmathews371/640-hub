/* ===== Work it from the to-do (Dave 12/31): no more back and forth =====
   Clicking an item on the to-do no longer closes the to-do and sends you to the page.
   - A form (person card, T-191, fix pop-up...) opens on top of the to-do. Close it and you're back on the list, refreshed.
   - A page (Claims, Equipment, Points...) opens in a work panel beside the to-do (over it on a small screen).
     "Back to to-do" closes the panel and puts the page you were on back the way it was.
   How: the to-do and the work panel are "keep" layers that closeDim() leaves alone; the page itself (main#app)
   is moved into the panel while it's open, so every page works there exactly as it does normally. */
/* copy of view that keeps Sets/Maps (view.off is a Set) */
function tdwCopy(v){const o={};Object.keys(v).forEach(k=>{const x=v[k];o[k]=x instanceof Set?new Set(x):x instanceof Map?new Map(x):Array.isArray(x)?x.slice():x&&typeof x==='object'&&x.constructor===Object?{...x}:x});return o}
const TDW={pend:0,pre:null,arm:false,open:false,snap:null,home:null,next:null,rm:0,t:null};

/* closeDim closes pop-ups, never the to-do or the work panel */
/* a pop-up open: close just the pop-up. Nothing but the to-do open: close the to-do (as before), unless this is
   the to-do's own click or a pop-up closed a moment ago (a save that closes twice must not close the list) */
closeDim=function(){const L=document.querySelectorAll('.dim:not(.keep)');L.forEach(x=>x.remove());if(L.length){TDW.rm=Date.now();tdwSoon();return}
  /* a bare closeDim() closes the to-do (and panel) as before, but not when a pop-up opens right after (closeDim();openDim(form))
     or, with the work panel open, when the page redraws right after (closeDim();render(): a page's own step) */
  if(TDW.arm||Date.now()-TDW.rm<400||!document.getElementById('tdBox'))return;clearTimeout(TDW.pend);TDW.pend=setTimeout(()=>{TDW.pend=0;tdwClose()},0);TDW.sync=true;queueMicrotask(()=>{TDW.sync=false})};
{const _od=openDim;openDim=function(){if(TDW.pend&&TDW.sync){clearTimeout(TDW.pend);TDW.pend=0}return _od.apply(this,arguments)}}
function tdwClose(){tdwPanelClose();document.querySelectorAll('.dim.keep').forEach(x=>x.remove())}

/* the to-do is a keep layer; opening it again just refreshes it */
{const _o=tdOpen;tdOpen=function(){if(TDW.open&&TDW.src==='home')tdwPanelClose();if(document.getElementById('tdBox')){if(TDW.pend){clearTimeout(TDW.pend);TDW.pend=0}if(!tdCan()){tdwClose();return}tdRedraw(true);return}const r=_o.apply(this,arguments);setTimeout(tdwFit,0);const b=document.getElementById('tdBox');if(b&&b.parentElement)b.parentElement.classList.add('keep');return r}}

/* a click on the to-do: anything that draws a page opens the work panel first */
{const _g=tdGo;tdGo=function(g){if(!document.getElementById('tdBox'))return _g.apply(this,arguments);TDW.arm=true;if(!TDW.open){TDW.src='td';TDW.pre={view:tdwCopy(view),y:window.scrollY}}try{return _g.apply(this,arguments)}finally{TDW.arm=false;tdwSoon()}}}
{const _r=render;render=function(){if(TDW.open&&TDW.pend&&TDW.sync){clearTimeout(TDW.pend);TDW.pend=0}if(TDW.arm&&!TDW.open&&(document.getElementById('tdBox')||(TDW.src==='home'&&view.tab!=='home')))tdwPanelOpen();const r=_r.apply(this,arguments);if(TDW.open)tdwHead();return r}}

function tdwPanelOpen(){const app=document.getElementById('app');if(!app)return;
  TDW.snap=TDW.pre||{view:tdwCopy(view),y:window.scrollY};TDW.snap.ciF=typeof CI!=='undefined'?CI.f:undefined;TDW.pre=null;TDW.home=app.parentNode;TDW.next=app.nextSibling;
  const td=document.getElementById('tdBox'),layer=td&&td.parentElement,hm=!td;TDW.src=hm?'home':'td';
  /* from Home: leave a still picture of Home where the page was, so Home stays in view behind the panel */
  if(hm){const g=document.createElement('div');g.id='tdwGhost';g.className=app.className;g.setAttribute('aria-hidden','true');g.innerHTML=app.innerHTML;g.querySelectorAll('[id]').forEach(x=>x.removeAttribute('id'));app.parentNode.insertBefore(g,app)}
  const h=`<div class="dim keep tdw${hm?' tdwhm':''}" id="tdwLayer"><div class="tdwbox" id="tdwBox" role="dialog" aria-label="${hm?'Working from Home':'Working from the to-do'}">
    <div class="tdwhead"><button class="btn red sm" data-tdw="back">‹ Back to ${hm?'Home':'to-do'}</button><b id="tdwTitle"></b><span class="sub" style="margin:0">Changes save as usual. ${hm?'Home updates when you go back.':'The to-do updates as you go.'}</span>
    <button class="btn ghost sm" data-tdw="stay" title="${hm?'Go to this page':'Close the to-do and stay on this page'}">Stay on this page</button></div><div id="tdwSlot"></div></div></div>`;
  if(layer)layer.insertAdjacentHTML('afterend',h);else document.body.insertAdjacentHTML('beforeend',h);
  document.getElementById('tdwSlot').appendChild(app);TDW.open=true;document.body.classList.add('tdwon');tdwFit()}
/* beside the to-do when there's room for the page (900px+), otherwise over it */
function tdwFit(){const w=document.getElementById('tdwBox'),t=document.getElementById('tdBox');if(!w)return;if(TDW.src==='home'&&!t){const W=window.innerWidth;w.style.width=(W<1100?W:Math.max(900,Math.round(W*.78)))+'px';return}const left=window.innerWidth-(t?t.getBoundingClientRect().width:0);w.style.width=(left>=900?left:window.innerWidth)+'px'}
window.addEventListener('resize',tdwFit);
function tdwHead(){const t=document.getElementById('tdwTitle');if(!t)return;const h=document.querySelector('#tdwSlot h1');t.textContent=h?h.textContent.trim():''}
function tdwPanelClose(keepPage){if(!TDW.open)return;const app=document.getElementById('app');
  if(app&&TDW.home)TDW.home.insertBefore(app,TDW.next&&TDW.next.parentNode===TDW.home?TDW.next:null);
  const L=document.getElementById('tdwLayer');if(L)L.remove();const G=document.getElementById('tdwGhost');if(G)G.remove();TDW.open=false;document.body.classList.remove('tdwon');
  if(!keepPage&&TDW.snap){if(typeof CI!=='undefined'&&TDW.snap.ciF!==undefined)CI.f=TDW.snap.ciF;Object.keys(view).forEach(k=>delete view[k]);Object.assign(view,TDW.snap.view);render();const y=TDW.snap.y;setTimeout(()=>window.scrollTo(0,y),0)}
  TDW.snap=null;tdwSoon()}

/* keep the list current while you work (a save, a closed pop-up) */
function tdwSoon(){clearTimeout(TDW.t);TDW.t=setTimeout(()=>{if(document.getElementById('tdBox')&&typeof tdRedraw==='function')tdRedraw();tdwFit()},700)}
document.addEventListener('hub-saved',tdwSoon);

document.addEventListener('click',e=>{const b=e.target.closest('[data-tdw]');if(!b)return;e.stopPropagation();
  if(b.dataset.tdw==='back')tdwPanelClose();else if(b.dataset.tdw==='stay'){tdwPanelClose(true);tdwClose();window.scrollTo(0,0)}},true);
/* clicking the grey area outside the to-do closes the to-do (and the panel) */
window.addEventListener('click',e=>{const b=e.target;if(b&&b.dataset&&b.dataset.tdbg&&e.target===b){e.stopPropagation();tdwClose()}},true);
/* Escape: a pop-up first, then the panel, then the to-do */
window.addEventListener('keydown',e=>{if(e.key!=='Escape'||document.querySelector('.dim:not(.keep)'))return;
  if(TDW.open){e.stopImmediatePropagation();tdwPanelClose()}else if(document.getElementById('tdBox')){e.stopImmediatePropagation();tdwClose()}},true);
/* the phone's or browser's Back button: same order */
window.addEventListener('popstate',()=>{if(Date.now()-TDW.rm<80)return;if(TDW.open)tdwPanelClose();else if(document.getElementById('tdBox'))tdwClose()});

/* Work it from Home (Dave 12/31): anything on Home that would take you to another page opens that page in the
   work panel over Home instead. Forms (Fix it here, this week's lists) still open as pop-ups over Home.
   Group buttons and Refresh stay on Home. */
window.addEventListener('click',e=>{if(view.tab!=='home'||TDW.open||document.getElementById('tdBox'))return;const b=e.target.closest('[data-hm],[data-hm2ci]');if(!b||b.closest('.dim'))return;
  TDW.arm=true;TDW.src='home';TDW.pre={view:tdwCopy(view),y:window.scrollY}},true);
window.addEventListener('click',()=>{if(TDW.src==='home'&&TDW.arm){TDW.arm=false;if(!TDW.open)TDW.pre=null}});
/* the grey strip beside the panel: back to Home */
window.addEventListener('click',e=>{if(TDW.open&&TDW.src==='home'&&e.target&&e.target.id==='tdwLayer'){e.stopPropagation();tdwPanelClose()}},true);
