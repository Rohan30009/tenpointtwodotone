'use strict';
/* Academic layer (content-src/atlas-pack/academic-v2). It sits on top of app.js, v5.js, heritage.js and enrich.js.
   Camera rule: nothing here moves or zooms the map except "Focus on map", "Fit Assam", "Reset view",
   "Fit loaded geometry" and the learner-switched "Follow tour" (pan only, same zoom). */
(function(){
const $=id=>document.getElementById(id);
const h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KEY='parishram_assam_atlas_academic_v1';
let P=null,GEO=null,byId=new Map(),mcqById=new Map(),loadError='';
let store={revised:{},attempts:[],review:{},test:{mode:'pin',at:{pin:0,order:0,match:0,mcq:0},draft:{}},timer:false};
try{const s=JSON.parse(localStorage.getItem(KEY)||'null');if(s&&s.revised&&Array.isArray(s.attempts))store={...store,...s}}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(store))}catch(e){}};
const ui={cat:'all',sub:'all',tab:'overview',study:'lessons',lesson:null,tour:null,follow:false,link:'chains',chain:null,cmp:['AS_NP_KAZIRANGA','AS_NP_MANAS'],recall:null,started:Date.now()};

/* ---------- categories ---------- */
const WET=['AS_RAMSAR_DEEPOR','AS_WLS_DEEPOR','AS_WLS_PANIDIHING'];
const isWet=f=>WET.includes(f.id)||f.type==='wetland';
const CATS=[
 ['all','All','all',()=>true],
 ['np','National Parks','tree',f=>f.type==='National park'],
 ['wls','Sanctuaries','paw',f=>f.type==='Wildlife sanctuary'],
 ['wet','Wetlands','drop',isWet],
 ['forest','Forest Cover','leaf',f=>['National park','Wildlife sanctuary','Biosphere reserve'].includes(f.type)&&!isWet(f)],
 ['land','Physiography & Rivers','peak',f=>['River','Physiography','Island','river'].includes(f.type)],
 ['heritage','Heritage','temple',f=>!!f.unesco]];
const ABOUT={all:'Every located feature. Choose a category to narrow the map, or select a pin.',
 np:'Statutory national parks. A park can also sit inside a tiger reserve, biosphere reserve or World Heritage property; each designation has its own extent.',
 wls:'Statutory wildlife sanctuaries, a separate category from national parks.',
 wet:'Deepor Beel (sanctuary and Ramsar site are separate records) and bird wetlands. A beel is not automatically a Ramsar site.',
 forest:'Forested protected areas. There is no verified forest-cover layer for the map, so canopy figures are read from the district table, not painted.',
 land:'Rivers, hills and the river island. River lines shown are 1:10m centrelines for the Brahmaputra, Barak and Manas; other tributaries have locators only.',
 heritage:'Three UNESCO World Heritage properties: two natural, one cultural.'};
const BANK={AS_RIVER_SUBANSIRI:'north',AS_RIVER_JIABHARALI:'north',AS_RIVER_MANAS:'north',AS_RIVER_KOPILI:'south',AS_RIVER_BURHIDIHING:'south',AS_RIVER_BRAHMAPUTRA:'main',AS_RIVER_BARAK:'barak',AS_HILL_BARAIL:'hills',AS_HILL_KARBI:'hills'};
const SUBS=[['all','All Assam'],['north','North bank'],['south','South bank'],['main','Brahmaputra main stem'],['barak','Barak valley'],['hills','Hill regions']];
function bankOf(f){if(BANK[f.id])return BANK[f.id];const r=(f.region||'').toLowerCase();if(f.id==='AS_SUP_RIVER_SONAI')return'barak';if(r.includes('north bank')||r.includes('north-bank'))return'north';if(r.includes('south bank'))return'south';if(f.id==='AS_SUP_RIVER_SIANG')return'main';return''}
const ALIAS={AS_RIVER_JIABHARALI:'jia bhoroli bharali kameng',AS_RIVER_BURHIDIHING:'buri dihing',AS_WLS_HOOLLONGAPAR:'hollongapar hoolock gibbon sanctuary',AS_NP_ORANG:'rajiv gandhi orang',AS_NP_DIBRU:'dibru saikhowa',AS_NP_SIKHNA_JWHWLAO:'sikhna jwhwlao',AS_WLS_POBITORA:'pobitora pabitora',AS_UNESCO_CHARAIDEO:'maidam moidam ahom',AS_RAMSAR_DEEPOR:'dipor beel',AS_WLS_DEEPOR:'dipor beel',AS_SUP_RIVER_SIANG:'tsangpo dihang siang',AS_SUP_RIVER_DISANG:'desang',AS_SUP_RIVER_DIKHOW:'dikhau'};
const contextFeature=c=>({id:c.id,name:c.name,type:c.type,region:c.mapContext.region,context:true,badge:c.statusBadge});
const allFeatures=()=>features.concat(P?P.context.map(contextFeature):[]);
const get=id=>features.find(f=>f.id===id)||byId.get(id);
const card=id=>P&&(P.cards.find(c=>c.id===id)||P.context.find(c=>c.id===id));
const located=f=>f&&Number.isFinite(f.lat);
const hay=f=>[f.name,f.type,f.region,f.river,f.unesco?'UNESCO World Heritage':'',ALIAS[f.id],f._find,card(f.id)?.tabs.overview.signatureSpecies.join(' ')].filter(Boolean).join(' ').toLowerCase();
const catOk=f=>{const c=CATS.find(x=>x[0]===ui.cat);return c[3](f)&&(ui.cat!=='land'||ui.sub==='all'||bankOf(f)===ui.sub)};
const eligible=f=>catOk(f)&&(state.filter==='all'||f.type===state.filter||(state.filter==='UNESCO World Heritage'&&!!f.unesco))&&(!state.search||hay(f).includes(state.search));
window.visible=eligible;

/* ---------- icons and badges ---------- */
const PATHS={all:'<circle cx="12" cy="12" r="5"/>',tree:'<path d="M12 3 6 11h3l-4 6h6v4h2v-4h6l-4-6h3z"/>',paw:'<circle cx="7" cy="9" r="2.2"/><circle cx="12" cy="6.5" r="2.2"/><circle cx="17" cy="9" r="2.2"/><path d="M12 11c3 0 6 4 5 6.500-1 2-3 .5-5 .5s-4 1.500-5-.5c-1-2.500 2-6.500 5-6.500z"/>',drop:'<path d="M12 3s6.500 7.500 6.500 12a6.500 6.500 0 0 1-13 0C5.500 10.500 12 3 12 3z"/>',leaf:'<path d="M20 4C9 4 4 9 4 15c0 2 .5 3.500 1.500 5C7 14 11 11 15 10c-4 3-6 6-7 10 8 1 12-5 12-16z"/>',peak:'<path d="m2 19 7-12 4 6 3-4 6 10z"/>',wave:'<path d="M2 9c3-3 5-3 8 0s5 3 8 0l4-1v3c-4 4-7 4-10 1s-5-3-8 0H2zM2 16c3-3 5-3 8 0s5 3 8 0l4-1v3c-4 4-7 4-10 1s-5-3-8 0H2z"/>',temple:'<path d="M12 3 4 8v2h16V8zM6 11h2v7H6zm5 0h2v7h-2zm5 0h2v7h-2zM4 19h16v2H4z"/>',globe:'<path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 2c4 2 4 12 0 14-4-2-4-12 0-14zM4 11h16v2H4z"/>',island:'<path d="M3 18c4-7 14-7 18 0z"/><path d="M11 13V8c-2-2-4-1-5 0 0-4 4-4 6-2 1-3 5-3 6 0-2-1-4 0-5 1v6z"/>'};
const icon=(n,cls='')=>`<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${PATHS[n]}</svg>`;
const KIND={'National park':['tree','#1f6b3a','National park'],'Wildlife sanctuary':['paw','#5d7f1f','Wildlife sanctuary'],'Biosphere reserve':['globe','#7a4590','Biosphere reserve'],'Ramsar wetland':['drop','#0e7490','Ramsar wetland'],'River':['wave','#1668a8','River'],'Physiography':['peak','#8a5a2b','Hill range'],'Island':['island','#8a6d10','River island'],'UNESCO cultural site':['temple','#9a4a22','Cultural heritage']};
const TIGER=['AS_NP_KAZIRANGA','AS_NP_MANAS','AS_NP_NAMERI','AS_NP_ORANG'];
function badges(f){if(f.context)return[f.badge];const b=[KIND[f.type]?.[2]||f.type];if(TIGER.includes(f.id))b.push('Tiger reserve (separate extent)');if(f.unesco)b.push('UNESCO World Heritage · '+f.unesco.kind);if(f.id==='AS_NP_MANAS')b.push('In Manas Biosphere Reserve landscape');return b}

/* ---------- mastery: exposure and evidence are kept apart ---------- */
const day=t=>new Date(t).toLocaleDateString('en-CA');
function mastered(id){const a=store.attempts.filter(x=>x.featureId===id);return a.length>1&&a[a.length-1].ok&&new Set(a.filter(x=>x.ok).map(x=>day(x.at))).size>1}
const counts=()=>({mastered:features.filter(f=>mastered(f.id)).length,revised:features.filter(f=>store.revised[f.id]).length});
function record(featureId,ok,mode,item){if(!featureId)return;const at=Date.now();if(features.some(f=>f.id===featureId))store.attempts.push({featureId,ok,mode,item,at});if(store.attempts.length>2000)store.attempts=store.attempts.slice(-2000);
 if(!ok)store.review[item+'|'+featureId]={item,featureId,mode,at};else delete store.review[item+'|'+featureId];save();footer()}
function toReview(featureId,item,mode){store.review[item+'|'+featureId]={item,featureId,mode,at:Date.now()};save()}

/* ---------- map ---------- */
let geoLayer=null,extraLayer=null,pins=[];
function contextLayer(){if(!map||!GEO||geoLayer)return;geoLayer=L.layerGroup().addTo(map);extraLayer=L.layerGroup().addTo(map);
 /* A panel or bar that changes the map's size must not move its centre, not even by a rounded pixel. */
 const resize=map.invalidateSize;map.invalidateSize=function(){const c=this.getCenter(),was=this.getSize();resize.call(this,{pan:false});const now=this.getSize();if(now.x!==was.x||now.y!==was.y)this.setView(c,this.getZoom(),{reset:true});return this};
 map.createPane('frame');map.getPane('frame').style.zIndex=350;map.getPane('frame').style.pointerEvents='none';
 L.geoJSON({type:'Feature',geometry:GEO.state.geometry},{pane:'frame',interactive:false,style:{color:'#ffffff',weight:6,fill:false,opacity:.9}}).addTo(geoLayer);
 L.geoJSON({type:'Feature',geometry:GEO.state.geometry},{pane:'frame',interactive:false,style:{color:'#0f4a3f',weight:2.5,fillColor:'#2f8f4e',fillOpacity:.05}}).addTo(geoLayer);
 for(const r of GEO.rivers.features){const major=/Brahmaputra|Barak$|Dihang/.test(r.properties.name);L.geoJSON(r,{pane:'frame',interactive:false,style:{color:'#1b79bd',weight:major?5:3,opacity:.85}}).addTo(geoLayer)}
 const tag=(lat,lng,text,cls)=>L.marker([lat,lng],{pane:'frame',interactive:false,keyboard:false,icon:L.divIcon({className:'place-label '+cls,html:`<span>${h(text)}</span>`,iconSize:[0,0]})}).addTo(geoLayer);
 [['BHUTAN',27.3,90.9],['ARUNACHAL PRADESH',27.75,93.7],['NAGALAND',26.05,94.55],['MANIPUR',24.75,93.9],['MIZORAM',23.7,92.8],['TRIPURA',23.8,91.7],['MEGHALAYA',25.55,91.2],['BANGLADESH',24.5,90.6],['WEST BENGAL',26.55,89.1]].forEach(x=>tag(x[1],x[2],x[0],'state'));
 tag(26.12,90.9,'Brahmaputra →  flows west','river');tag(24.98,92.45,'Barak','river');
}
function pinHtml(f,o){const k=KIND[f.type]||['all','#555'];return `<div class="pin${o.on?' on':''}${o.done?' done':''}" style="--c:${k[1]}">${o.letter?`<b>${o.letter}</b>`:icon(k[0])}</div>${o.label?`<span class="pin-label">${h(f.name.replace(/ (National Park|Wildlife Sanctuary)$/,''))}</span>`:''}`}
function addPin(f,o,click){const m=L.marker([f.lat,f.lng],{autoPanOnFocus:false,keyboard:true,title:o.letter?'Pin '+o.letter:o.label===false?'':f.name,alt:o.letter?'Pin '+o.letter:f.name,zIndexOffset:o.on?1000:0,icon:L.divIcon({className:'pin-wrap',html:pinHtml(f,o),iconSize:[30,30],iconAnchor:[15,15]})}).addTo(map);if(click)m.on('click keypress',e=>{if(e.type==='keypress'&&e.originalEvent.key!=='Enter')return;click(f)});pins.push({m,f,o});return m}
/* Labels are dropped by priority when they would collide. This only hides text; it never moves the map. */
function declutter(){const taken=[];const rank=p=>p.o.on?0:p.f.unesco?1:p.f.type==='National park'?2:p.f.type==='River'?3:p.f.type==='Island'?4:5;
 pins.filter(p=>p.o.label).sort((a,b)=>rank(a)-rank(b)).forEach(p=>{const el=p.m.getElement()?.querySelector('.pin-label');if(!el)return;el.style.visibility='';const r=el.getBoundingClientRect();if(!r.width)return;const hit=taken.some(t=>!(r.right<t.left||r.left>t.right||r.bottom<t.top||r.top>t.bottom));if(hit&&!p.o.on)el.style.visibility='hidden';else taken.push(r)})}
window.draw=function(){if(!map)return;contextLayer();markers.forEach(m=>map.removeLayer(m));markers=[];pins.forEach(p=>map.removeLayer(p.m));pins=[];
 const n=features.filter(eligible).length;const c=$('count');
 if(c)c.textContent=`${n} of ${features.length} located features shown`;
 if(state.mode==='test'){testPins();return}
 if(!$('showPoints').checked){if(c)c.textContent='Feature locators hidden';return}
 const labels=$('showLabels').checked,lesson=state.mode==='study'&&ui.study==='lessons'&&ui.lesson&&P?.lessons.find(l=>l.id===ui.lesson);
 const set=lesson?features.filter(f=>lesson.featureIds.includes(f.id)):features.filter(eligible);
 if(c&&lesson)c.textContent=`${set.length} lesson places shown`;
 for(const f of set)addPin(f,{on:state.selected===f.id||(ui.tour&&P.tours.find(t=>t.id===ui.tour.id).orderedFeatureIds[ui.tour.at]===f.id),done:mastered(f.id),label:labels},pick);
 declutter();
};
function footer(){const el=$('mastery');if(!el||!features.length)return;const c=counts();el.innerHTML=`<b>${c.mastered} / ${features.length} mastered</b><span class="meter" role="progressbar" aria-valuemin="0" aria-valuemax="${features.length}" aria-valuenow="${c.mastered}" aria-label="Features mastered"><i style="width:${c.mastered/features.length*100}%"></i></span><small>${c.revised} marked revised. Mastered means correct on two different days with the latest try right.</small>`}

/* ---------- selection ---------- */
function pick(f){if(state.mode==='test')return;selectFeature(f.id)}
window.selectFeature=function(id){const f=get(id);if(!f)return;state.selected=id;ui.tab='overview';ui.tour=null;state.mode='explore';setModeButtons();document.body.classList.remove('study-wide');window.renderPanel();draw();if(located(f))window.dispatchEvent(new CustomEvent('atlas-feature-selected',{detail:{id}}));panel.scrollTop=0};

/* ---------- panel: explore ---------- */
const chip=id=>{const f=get(id);return f?`<button class="chip" data-a="open" data-id="${h(id)}">${h(f.name)}${f.context?' <em>context only</em>':''}</button>`:''};
const sources=refs=>`<details class="more"><summary>Sources</summary><div><ul class="fact">${(refs||[]).map(r=>{const s=P.sources[r];return`<li>${s.url&&/^https?:/.test(s.url)?`<a class="link" target="_blank" rel="noopener" href="${h(s.url)}">${h(s.title)}</a>`:h(s.title)}</li>`}).join('')}</ul><p class="small">Sources support the card as a whole, not each sentence. Descriptions are editorial study notes, not a legal register or a current census.</p></div></details>`;
const box=(title,text)=>text?`<div class="card"><h3>${h(title)}</h3><p>${h(text)}</p></div>`:'';
function quickCheck(ids){const q=ids?.map(i=>mcqById.get(i)).find(Boolean);return q?`<div class="card qc" data-q="${h(q.id)}"><h3>Quick check <small>original practice, not a past paper</small></h3>${mcqBody(q)}</div>`:''}
const order=new Map();
function shuffled(q){if(!order.has(q.id)){const o=q.options.map((t,i)=>({t,ok:i===q.answerIndex}));for(let i=o.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[o[i],o[j]]=[o[j],o[i]]}order.set(q.id,o)}return order.get(q.id)}
function mcqBody(q){return `<p><b>${h(q.question)}</b></p>${shuffled(q).map((o,i)=>`<button class="quiz-option" data-a="mcq" data-q="${h(q.id)}" data-i="${i}">${h(o.t)}</button>`).join('')}<div class="fb" role="status"></div>`}
function answerMcq(btn){const q=mcqById.get(btn.dataset.q),wrap=btn.parentElement,o=shuffled(q),i=Number(btn.dataset.i);const fid=q.featureIds[0];
 wrap.querySelectorAll('.quiz-option').forEach((b,n)=>{b.disabled=true;if(o[n].ok)b.classList.add('correct');else if(n===i)b.classList.add('wrong')});
 record(fid,o[i].ok,'mcq',q.id);
 wrap.querySelector('.fb').innerHTML=`<p class="small"><b>${o[i].ok?'Correct.':'Not quite.'}</b> ${h(q.explanation)}</p><div class="chips">${chip(fid)}${o[i].ok?'':`<button class="chip" data-a="recall" data-id="${h(fid)}">Recall this</button><button class="chip" data-a="retry" data-q="${h(q.id)}">Try again</button>`}</div>${o[i].ok?'':'<p class="small">Added to your review list.</p>'}`}

function overview(f,c){const o=c.tabs.overview,sp=o.signatureSpecies||[],full=P.cards.includes(c);
 const chips=a=>a.map(s=>`<span class="pill">${h(s)}</span>`).join('');
 return `${o.habitat?box('Habitat',o.habitat):''}
 ${sp.length?`<div class="card"><h3>Signature species <small>a selection, not a census</small></h3>${chips(sp.slice(0,3))}${sp.length>3?`<details class="more"><summary>${sp.length-3} more</summary><div>${chips(sp.slice(3))}</div></details>`:''}</div>`:''}
 <div class="card context"><h3>Why this location matters</h3><p>${h(o.ecologicalContext)}</p></div>
 ${o.vegetation?box('Vegetation',o.vegetation):''}${o.conservationResponse?box('Conservation',o.conservationResponse):''}
 ${quickCheck(c.quickCheckIds)}
 ${full?`<details class="more"><summary>Mains angle</summary><div><p><b>${h(c.mains.prompt)}</b></p><ul class="fact">${c.mains.framework.map(x=>`<li>${h(x)}</li>`).join('')}</ul></div></details>`:''}
 ${c.inlineSelfCheck?`<details class="more"><summary>${h(c.inlineSelfCheck.prompt)}</summary><div><p>${h(c.inlineSelfCheck.answer)}</p></div></details>`:''}`}
function traps(f,c){const d=c.designationFacts||[];
 return `${(c.tabs.examTraps||[]).map(t=>`<div class="trapcard"><b>Do not confuse</b><p>${h(t)}</p></div>`).join('')}
 ${d.length?`<div class="card"><h3>Designation facts</h3><ul class="fact">${d.map(x=>`<li>${h(x.name)}${x.areaHa?`: ${x.areaHa.toLocaleString('en-IN')} ha`:''}${x.year?` (${x.year})`:''}. <span class="small">${h(P.sources[x.source]?.title||x.source)}</span></li>`).join('')}</ul></div>`:''}
 ${c.prelims?.length?`<div class="card right"><h3>Hold on to this</h3><ul class="fact">${c.prelims.map(x=>`<li>${h(x)}</li>`).join('')}</ul></div>`:''}`}
function connections(f,c){const k=c.tabs.connections,ch=P.chains.filter(x=>x.from===f.id||x.to===f.id),cm=P.comparisons.filter(x=>x.featureIds.includes(f.id)),ls=P.lessons.filter(x=>x.featureIds.includes(f.id));
 return `<div class="card"><h3>Study relationships</h3><p>${h(k.explanation)}</p><div class="chips">${k.relatedFeatureIds.map(chip).join('')}</div><p class="small">Related for study. It does not mean boundaries touch or a corridor exists.</p></div>
 ${ch.map(x=>chainCard(x)).join('')}
 ${cm.length?`<div class="card"><h3>Compare</h3><div class="chips">${cm.map(x=>`<button class="chip" data-a="group" data-id="${h(x.id)}">${h(x.featureIds.map(i=>get(i).name.replace(/ (National Park|Wildlife Sanctuary)$/,'')).join(' · '))}</button>`).join('')}</div></div>`:''}
 ${ls.length?`<div class="card"><h3>Lessons with this place</h3><div class="chips">${ls.map(x=>`<button class="chip" data-a="lesson" data-id="${h(x.id)}">${h(x.title)}</button>`).join('')}</div></div>`:''}`}

function renderFeature(f){
 const c=card(f.id);if(!c)return false;
 /* Keep what the older layers built (survey figures, heritage notes, geometry, progress), without the older prose. */
 const kept=[];panel.querySelectorAll('details.more').forEach(d=>{const t=d.querySelector(':scope>summary')?.textContent||'';if(/^(Survey data|Mapped geometry)/.test(t))kept.push(d);if(d.dataset.recall){d.querySelector('summary').textContent='Earlier draft prompts (not scored)';kept.push(d)}});
 const study=[...panel.querySelectorAll('button[data-section]')],heritage=panel.querySelector('.heritage-extension'),progress=$('v5-progress');
 const full=!f.context,tabs=[['overview','Overview'],['traps','Exam Traps'],['links','Connections']];
 const a=full&&enrichArea(c);
 const stats=[['Where',c.tabs.overview.where],full&&f.river?['Basin',f.river]:null,a?[a[0],a[1]]:null].filter(Boolean);
 panel.innerHTML=`<button class="sheet-close" aria-label="Back to the map">↑ Map</button><div class="overline">${h(full?KIND[f.type]?.[2]||f.type:'Context list · not counted')}</div><h2 class="panel-title">${h(f.name)}</h2>
 <div class="badges">${badges(f).map(b=>`<span class="pill">${h(b)}</span>`).join('')}${mastered(f.id)?'<span class="pill ring">✓ Mastered</span>':store.revised[f.id]?'<span class="pill">Revised</span>':''}</div>
 <div class="stats">${stats.map(([k,v])=>`<div class="stat${k==='Where'?' wide':''}"><span>${h(k)}</span><b>${h(v)}</b></div>`).join('')}</div>
 ${full?'':'<div class="notice">No verified map location is held for this entry, so it is listed and not pinned.</div>'}
 <div class="tabs" role="tablist" aria-label="Card sections">${tabs.map(([k,t])=>`<button role="tab" id="tab-${k}" aria-controls="tabbody" aria-selected="${ui.tab===k}" tabindex="${ui.tab===k?0:-1}" data-a="tab" data-id="${k}">${t}</button>`).join('')}</div>
 <div id="tabbody" role="tabpanel" aria-labelledby="tab-${ui.tab}">${ui.tab==='overview'?overview(f,c):ui.tab==='traps'?traps(f,c):connections(f,c)}</div>
 ${sources(c.sourceRefs)}
 <div class="chips actions">${full?`<button class="btn" data-a="revise" data-id="${h(f.id)}" aria-pressed="${!!store.revised[f.id]}">${store.revised[f.id]?'✓ Revised':'Mark Revised'}</button><button class="btn secondary" data-a="focus" data-id="${h(f.id)}">Focus on map</button>`:''}<button class="btn secondary" data-a="compare" data-id="${h(f.id)}">Compare</button><button class="btn secondary" data-a="recall" data-id="${h(f.id)}">Recall</button></div>`;
 if(full){const more=document.createElement('div');more.className='legacy';if(study.length){const s=document.createElement('div');s.className='chips';s.innerHTML='<span class="small">Survey sections:</span>';study.forEach(b=>s.append(b));more.append(s)}if(heritage){heritage.querySelectorAll('details').forEach(d=>d.open=false);more.append(heritage)}kept.forEach(k=>more.append(k));if(progress)more.append(progress);panel.append(more)}
 return true}
function enrichArea(c){const s=c.surveyArea;return s?['Area as printed in survey row',`${s.value.toLocaleString('en-IN')} ${s.unit}`]:null}

function renderCategory(){const list=allFeatures().filter(eligible),c=CATS.find(x=>x[0]===ui.cat);
 const loc=list.filter(f=>!f.context),ctx=list.filter(f=>f.context);
 const item=f=>`<button class="feature-button" data-a="open" data-id="${h(f.id)}">${icon(f.context?'all':KIND[f.type]?.[0]||'all')}<b>${h(f.name)}</b><small>${h(f.context?f.badge:f.region)}${mastered(f.id)?' · ✓ mastered':''}</small></button>`;
 panel.innerHTML=`<div class="overline">${state.search?'Search results':'Category'}</div><h2 class="panel-title">${h(state.search?`“${state.search}”`:c[1])}</h2><p class="small">${h(ABOUT[ui.cat])}</p>
 ${ui.cat==='forest'?'<div class="card"><h3>Forest figures</h3><p>District canopy classes, survey period and denominators are in the survey tables.</p><button class="chip" data-section="district_forest">District forest table →</button> <button class="chip" data-section="forest_cover">Forest cover →</button></div>':''}
 ${ui.cat==='land'&&ui.sub==='main'?journeyStrip():''}
 ${loc.length?`<div class="feature-list">${loc.map(item).join('')}</div>`:'<div class="notice">No located feature matches. Try another category or clear the search.</div>'}
 ${ctx.length?`<details class="more"${loc.length&&ui.cat!=='land'?'':' open'}><summary>Context list, no map point (${ctx.length})</summary><div class="feature-list">${ctx.map(item).join('')}</div></details>`:''}`}
const journeyStrip=()=>`<div class="card"><h3>River journey (schematic)</h3><ol class="journey-strip"><li><b>Yarlung Tsangpo</b><small>Tibet</small></li><li><b>Siang / Dihang</b><small>Arunachal Pradesh</small></li><li><b>Brahmaputra</b><small>Assam</small></li><li><b>Jamuna</b><small>Bangladesh</small></li></ol><p class="small">The source glacier is described differently by different references, so none is named here. The Jamuna is not the Yamuna.</p></div>`;

/* ---------- comparison ---------- */
function compareTable(ids){const fs=ids.map(get).filter(Boolean),cs=fs.map(f=>card(f.id));
 const areas=cs.map(c=>c?.surveyArea);const same=areas.every(Boolean)&&new Set(areas.map(a=>a.scope+a.source.table)).size===1;
 const rows=[['Location',c=>c.tabs.overview.where],['Habitat',c=>c.tabs.overview.habitat||c.tabs.overview.ecologicalContext],['Signature species',c=>(c.tabs.overview.signatureSpecies||[]).slice(0,4).join(', ')||'Not listed'],['Designation',(c,f)=>badges(f).join('; ')],
  [same?'Area (same survey table)':'Area (not directly comparable)',c=>c.surveyArea?`${c.surveyArea.value} ${c.surveyArea.unit}${same?'':' · '+c.surveyArea.scope}`:'No survey row'],['Distinctive trap',c=>c.tabs.examTraps?.[0]||'None recorded'],['Conservation logic',c=>c.tabs.overview.conservationResponse||c.tabs.connections.explanation]];
 return `<div class="tablewrap" tabindex="0"><table class="data cmp"><thead><tr><th scope="col"></th>${fs.map(f=>`<th scope="col"><button class="chip" data-a="open" data-id="${h(f.id)}">${h(f.name)}</button></th>`).join('')}</tr></thead><tbody>${rows.map(([t,fn])=>`<tr><th scope="row">${h(t)}</th>${fs.map((f,i)=>`<td>${h(fn(cs[i],f))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`}

/* ---------- connections ---------- */
const LINE={'tributary-to-mainstem':['#1668a8',null,'River joins main stem'],'hydrological process':['#1668a8','2 7','Water-driven process'],'documented landscape connectivity':['#1f6b3a','12 6','Documented landscape connectivity'],'designation overlap':['#7a4590','2 6','Shared designation'],'default':['#6b6b6b','6 8','Study comparison or mechanism']};
const lineFor=t=>LINE[t]||LINE.default;
const chainCard=x=>`<div class="card chain"><h3>${h(get(x.from).name)} → ${h(get(x.to).name)}</h3><p class="small"><span class="swatch" style="border-top:3px ${lineFor(x.relationType)[1]?'dashed':'solid'} ${lineFor(x.relationType)[0]}"></span> ${h(x.relationType)}</p><ol class="steps">${x.steps.map(s=>`<li>${h(s)}</li>`).join('')}</ol><div class="chips">${chip(x.from)}${chip(x.to)}<button class="chip" data-a="chain" data-id="${h(x.id)}" aria-pressed="${ui.chain===x.id}">Show link on map</button></div></div>`;
function drawChain(){if(!extraLayer)return;extraLayer.clearLayers();if(state.mode==='relationships'&&ui.link==='chains'&&ui.chain){const x=P.chains.find(c=>c.id===ui.chain),a=get(x.from),b=get(x.to);if(located(a)&&located(b)){const s=lineFor(x.relationType);L.polyline([[a.lat,a.lng],[b.lat,b.lng]],{color:s[0],weight:4,dashArray:s[1],interactive:false}).bindTooltip('Conceptual link, not a river course or corridor',{permanent:true,direction:'center'}).addTo(extraLayer)}}}
function renderConnect(){const tabs=[['chains','Cause and effect'],['compare','Compare'],['study','Related & journeys']];
 const head=`<div class="overline">Connections</div><h2 class="panel-title">How places relate</h2><div class="tabs" role="tablist" aria-label="Connection views">${tabs.map(([k,t])=>`<button role="tab" aria-selected="${ui.link===k}" tabindex="${ui.link===k?0:-1}" data-a="link" data-id="${k}">${t}</button>`).join('')}</div>`;
 if(ui.link==='study'){baseRelationships();panel.insertAdjacentHTML('afterbegin',head)}
 else if(ui.link==='compare'){const opts=(sel)=>allFeatures().map(f=>`<option value="${h(f.id)}"${f.id===sel?' selected':''}>${h(f.name)}</option>`).join('');
  panel.innerHTML=head+`<div class="chips">${P.comparisons.map(c=>`<button class="chip" data-a="group" data-id="${h(c.id)}" aria-pressed="${c.featureIds.join()===ui.cmp.join()}">${h(c.featureIds.map(i=>get(i).name.replace(/ (National Park|Wildlife Sanctuary)$/,'')).join(' · '))}</button>`).join('')}</div><div class="pickers"><label>First<select data-cmp="0">${opts(ui.cmp[0])}</select></label><label>Second<select data-cmp="1">${opts(ui.cmp[1])}</select></label></div>${P.comparisons.filter(c=>c.featureIds.join()===ui.cmp.join()).map(c=>`<p class="small"><b>Focus:</b> ${h(c.focus)}</p>`).join('')}${compareTable(ui.cmp)}`}
 else panel.innerHTML=head+`<p class="small">Three steps from cause to effect. A line on the map only joins two educational locators; it is not a surveyed river or corridor.</p>${P.chains.map(chainCard).join('')}`;
 drawChain()}

/* ---------- study ---------- */
const GROUPS=['Orientation','River basin','Wildlife landscapes','Wetlands','Southern hills','Designation','Forest','Heritage'];
const GROUP_OF={ORIENTATION:0,BASIN:1,NORTH:1,SOUTH:1,FLOODPLAIN:2,WEST:2,PRIMATES:2,WETLANDS:3,BARAK:4,STATUS:5,FOREST:6,HERITAGE:7};
const groupOf=l=>GROUP_OF[l.id.replace('AS_LESSON_','')]??0;
function miniMap(ids,letters){const rings=g=>g.type==='Polygon'?g.coordinates:g.coordinates.flat();const B=[89.6,23.9,96.2,28.1],W=340,H=W*(B[3]-B[1])/(B[2]-B[0])/Math.cos(26*Math.PI/180);const x=l=>(l-B[0])/(B[2]-B[0])*W,y=l=>(B[3]-l)/(B[3]-B[1])*H;const path=(r,z)=>'M'+r.map(p=>x(p[0]).toFixed(1)+' '+y(p[1]).toFixed(1)).join('L')+(z?'Z':'');
 return `<svg class="mini" viewBox="0 0 ${W} ${H.toFixed(0)}" role="img" aria-label="Small map of Assam with the lesson places highlighted">${rings(GEO.state.geometry).map(r=>`<path d="${path(r,1)}" class="land"/>`).join('')}${GEO.rivers.features.map(f=>f.geometry.coordinates.map(l=>`<path d="${path(l)}" class="rv"/>`).join('')).join('')}${ids.map((id,i)=>{const f=get(id);return located(f)?`<circle cx="${x(f.lng)}" cy="${y(f.lat)}" r="7" style="fill:${KIND[f.type]?.[1]}"/><text x="${x(f.lng)}" y="${y(f.lat)+3}" text-anchor="middle">${letters?letters[i]:i+1}</text>`:''}).join('')}</svg>`}
function lessonView(l){const tour=P.tours.find(t=>t.lessonId===l.id),ctx=l.featureIds.filter(i=>get(i)?.context);
 return `<button class="chip" data-a="lessons">← All lessons</button><div class="overline">${h(GROUPS[groupOf(l)])} · about ${l.durationMinutes} min</div><h2 class="panel-title">${h(l.title)}</h2>${miniMap(l.featureIds)}
 <ol class="keyed">${l.featureIds.map(i=>`<li>${chip(i)}</li>`).join('')}</ol>${ctx.length?'<p class="small">Entries marked “context only” have no verified location and are not on the map.</p>':''}
 <p>${h(l.narrative)}</p><div class="card context"><h3>On the map</h3><p>${h(l.mapActivity)}</p></div><div class="trapcard"><b>Exam trap</b><p>${h(l.examTrap)}</p></div>
 <details class="more"><summary>Mains transfer</summary><div><p>${h(l.mainsTransfer)}</p></div></details>
 ${l.practiceQuestionIds.slice(0,3).map(i=>quickCheck([i])).join('')}
 ${sources(l.sourceRefs)}<div class="chips">${tour?`<button class="btn" data-a="tour" data-id="${h(tour.id)}">Start guided tour</button>`:''}<button class="btn secondary" data-a="cards" data-id="${h(l.id)}">Recall cards (${l.recallCardIds.length})</button></div>`}
function renderLessons(){const l=ui.lesson&&P.lessons.find(x=>x.id===ui.lesson);
 const switcher=`<div class="tabs" role="tablist" aria-label="Study material"><button role="tab" aria-selected="true" data-a="study" data-id="lessons">Map lessons</button><button role="tab" aria-selected="false" data-a="study" data-id="survey">Survey themes</button></div>`;
 panel.innerHTML=l?lessonView(l):switcher+`<h2 class="panel-title">Learn Assam from the map</h2><p class="small">Twelve short lessons. Nothing is locked and the map keeps your zoom.</p>${GROUPS.map((g,i)=>{const ls=P.lessons.filter(x=>groupOf(x)===i);return ls.length?`<h3 class="group">${g}</h3><div class="feature-list">${ls.map(x=>`<button class="feature-button" data-a="lesson" data-id="${h(x.id)}"><b>${h(x.title)}</b><small>${x.featureIds.length} places · about ${x.durationMinutes} min</small></button>`).join('')}</div>`:''}).join('')}`}
function renderTour(){const t=P.tours.find(x=>x.id===ui.tour.id),n=ui.tour.at,s=t.stops[n],f=get(s.featureId);
 panel.innerHTML=`<button class="chip" data-a="endtour">← Leave tour</button><div class="overline">Guided tour · stop ${n+1} of ${t.stops.length}</div><h2 class="panel-title">${h(t.title)}</h2><h3>${h(f.name)}</h3>${located(f)?'':'<div class="notice">Context only: no map point for this stop.</div>'}<p>${h(s.narration)}</p><div class="trapcard"><b>Checkpoint</b><p>${h(s.checkpoint)}</p></div>
 <label class="toggle"><input type="checkbox" id="follow"${ui.follow?' checked':''}> Follow tour (moves the map, never zooms)</label>
 <div class="chips"><button class="btn secondary" data-a="step" data-id="-1"${n?'':' disabled'}>← Previous</button><button class="btn" data-a="step" data-id="1"${n<t.stops.length-1?'':' disabled'}>Next →</button>${located(f)?`<button class="btn secondary" data-a="focus" data-id="${h(f.id)}">Focus on map</button>`:''}</div><div class="chips">${chip(f.id)}</div>`}
function startTour(id,at){ui.tour={id,at};state.mode='study';ui.study='lessons';ui.lesson=P.tours.find(t=>t.id===id).lessonId;setModeButtons();const f=get(P.tours.find(t=>t.id===id).stops[at].featureId);state.selected=located(f)?f.id:null;draw();window.renderPanel();if(ui.follow&&located(f))map?.panTo([f.lat,f.lng])}

/* ---------- map test ---------- */
const MODES=[['pin','Pin select'],['order','Order it: west → east'],['match','Rapid match'],['mcq','Questions'],['identify','Identify'],['recall','Recall']];
const acts=m=>P.activities.filter(a=>a.mode==={pin:'pin_select',order:'order_west_to_east',match:'match'}[m]);
const itemsOf=m=>m==='mcq'?P.mcqs:acts(m);
const current=()=>{const m=store.test.mode,list=itemsOf(m);return list[store.test.at[m]%list.length]};
const LETTERS='ABCDEF';
function draftFor(a){let d=store.test.draft[a.id];if(!d){const ids=[...(a.featureIds||a.candidateFeatureIds||a.pairs.map(p=>p.featureId))];for(let i=ids.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[ids[i],ids[j]]=[ids[j],ids[i]]}
  if(a.mode==='order_west_to_east'&&ids.join()===a.correctOrder.join())ids.reverse();d=store.test.draft[a.id]={ids,done:false,answer:null};save()}return d}
function testPins(){if(!P)return;const m=store.test.mode;
 if(m==='identify'){if(state.quiz?.correct&&located(state.quiz.correct))addPin(state.quiz.correct,{on:true,label:false});return}
 if(m!=='pin'&&m!=='order')return;const a=current(),d=draftFor(a);
 d.ids.forEach((id,i)=>{const f=get(id);addPin(f,{letter:LETTERS[i],label:d.done,on:d.done&&(m==='pin'?id===a.answerFeatureId:false)},m==='pin'?()=>answerPin(id):null)});
 if(extraLayer){extraLayer.clearLayers();if(m==='order'&&d.done)L.polyline(a.correctOrder.map(id=>[get(id).lat,get(id).lng]),{color:'#0f4a3f',weight:2,dashArray:'6 6',interactive:false}).addTo(extraLayer)}
 declutter()}
function answerPin(id){const a=current(),d=draftFor(a);if(d.done)return;d.done=true;d.answer=id;record(a.answerFeatureId,id===a.answerFeatureId,'pin',a.id);draw();renderTest()}
function feedback(ok,a,ids){return `<div class="card ${ok?'right':'wrongcard'}" role="status"><h3>${ok?'Correct':'Not quite'}</h3><p>${h(a.explanation)}</p><div class="chips">${ids.map(chip).join('')}</div><div class="chips">${ok?'':ids.map(i=>`<button class="chip" data-a="recall" data-id="${h(i)}">Recall ${h(get(i).name)}</button>`).join('')}<button class="chip" data-a="retest">Retry</button><button class="chip" data-a="next">Next →</button></div>${ok?'':'<p class="small">Saved to your review list.</p>'}</div>`}
function testBody(){const m=store.test.mode;if(m==='mcq'){const q=current();order.delete(q.id);return `<div class="card">${mcqBody(q)}</div><button class="btn secondary" data-a="next">Next question →</button>`}
 const a=current(),d=draftFor(a);
 if(m==='pin'){const ok=d.done&&d.answer===a.answerFeatureId;return `<p><b>${h(a.prompt)}</b></p><p class="small">Choose a lettered pin on the map or a button here. These are representative locators, not boundaries.</p><div class="choices">${d.ids.map((id,i)=>`<button class="quiz-option${d.done&&id===a.answerFeatureId?' correct':d.done&&id===d.answer?' wrong':''}" data-a="pin" data-id="${h(id)}"${d.done?' disabled':''}>Pin ${LETTERS[i]}${d.done?' · '+h(get(id).name):''}</button>`).join('')}</div>${d.done?feedback(ok,a,[a.answerFeatureId]):''}`}
 if(m==='order'){const ok=d.done&&d.ids.join()===a.correctOrder.join(),letter=Object.fromEntries((d.letters||(d.letters=[...d.ids])).map((id,i)=>[id,LETTERS[i]]));
  return `<p><b>${h(a.prompt)}</b></p><p class="small">West at the top. Drag, or use the arrow buttons.</p><ol class="order">${d.ids.map((id,i)=>`<li draggable="${!d.done}" data-i="${i}" class="${d.done?(a.correctOrder[i]===id?'correct':'wrong'):''}"><span class="letter">${letter[id]}</span><span>${h(get(id).name)}</span>${d.done?'':`<span class="moves"><button data-a="move" data-id="${i}:-1" aria-label="Move ${h(get(id).name)} up"${i?'':' disabled'}>↑</button><button data-a="move" data-id="${i}:1" aria-label="Move ${h(get(id).name)} down"${i<d.ids.length-1?'':' disabled'}>↓</button></span>`}</li>`).join('')}</ol>${d.done?feedback(ok,a,a.correctOrder):'<details class="more"><summary>Hint (not graded)</summary><div><p>Compare longitude: follow the map from the western border towards the upper valley.</p></div></details><button class="btn" data-a="check">Check answer</button>'}`}
 const clues=d.ids.map(id=>a.pairs.find(p=>p.featureId===id)),names=a.pairs.map(p=>p.featureId),ans=d.answer||{},ok=d.done&&clues.every(p=>ans[p.featureId]===p.featureId);
 return `<p><b>${h(a.prompt)}</b></p>${clues.map(p=>`<label class="match${d.done?(ans[p.featureId]===p.featureId?' correct':' wrong'):''}"><span>${h(p.clue)}</span><select data-match="${h(p.featureId)}"${d.done?' disabled':''}><option value="">Choose a place</option>${names.map(n=>`<option value="${h(n)}"${ans[p.featureId]===n?' selected':''}>${h(get(n).name)}</option>`).join('')}</select>${d.done&&ans[p.featureId]!==p.featureId?`<em>Answer: ${h(get(p.featureId).name)}</em>`:''}</label>`).join('')}${d.done?feedback(ok,a,names):'<button class="btn" data-a="check">Check answer</button> <span class="small" id="matchMsg" role="status"></span>'}`}
function check(){const a=current(),d=draftFor(a);if(d.done)return;
 if(store.test.mode==='order'){d.done=true;const ok=d.ids.join()===a.correctOrder.join();a.correctOrder.forEach((id,i)=>record(id,d.ids[i]===id,'order',a.id))}
 else{const ans=d.answer||{};if(a.pairs.some(p=>!ans[p.featureId])){$('matchMsg').textContent='Choose a place for every clue.';return}d.done=true;a.pairs.forEach(p=>record(p.featureId,ans[p.featureId]===p.featureId,'match',a.id))}
 save();draw();renderTest()}
function renderTest(){if(!P){panel.innerHTML=`<p>${loadError?h(loadError):'Loading the practice sets…'}</p>`;return}
 const m=store.test.mode,head=`<div class="overline">Map test · original practice, not past papers</div><div class="modes" role="group" aria-label="Practice type">${MODES.map(([k,t])=>`<button class="chip" data-a="tmode" data-id="${k}" aria-pressed="${m===k}">${t}</button>`).join('')}</div>`;
 if(m==='recall'){panel.innerHTML=head+recallView();return}
 if(m==='identify'){baseQuiz();panel.insertAdjacentHTML('afterbegin',head);return}
 const list=itemsOf(m),at=store.test.at[m]%list.length;
 panel.innerHTML=head+`<div class="progress">${at+1} of ${list.length}${store.timer?` · <span id="clock">0:00</span>`:''} <label class="toggle"><input type="checkbox" id="timer"${store.timer?' checked':''}> Show timer (no penalty)</label></div>`+testBody()}
setInterval(()=>{const c=$('clock');if(c){const s=Math.floor((Date.now()-ui.started)/1000);c.textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}},1000);
function goTest(mode){store.test.mode=mode;save();ui.started=Date.now();state.mode='test';state.quiz=null;state.answered=false;setModeButtons();extraLayer?.clearLayers();if(mode==='identify'){baseNext();draw();renderTest()}else{draw();renderTest()}}

/* ---------- recall ---------- */
function recallList(){const r=ui.recall;if(r?.ids)return P.recall.filter(c=>r.ids.includes(c.id));if(r?.feature)return P.recall.filter(c=>c.featureId===r.feature);const due=new Set(Object.values(store.review).map(x=>x.featureId));return P.recall.filter(c=>due.has(c.featureId))}
function recallView(){const list=recallList(),due=Object.values(store.review);
 return `<h2 class="panel-title">Recall</h2><p class="small">Say the answer before you open a card. ${due.length} item(s) on your review list, ${P.recall.length} cards in the atlas.</p>
 <div class="pickers"><label>Cards for<select id="recallPick"><option value="">My review list</option>${allFeatures().map(f=>`<option value="${h(f.id)}"${ui.recall?.feature===f.id?' selected':''}>${h(f.name)}</option>`).join('')}</select></label></div>
 ${list.map(c=>`<details class="flash"><summary>${h(c.front)}</summary><p>${h(c.back)}</p><div class="chips">${chip(c.featureId)}<button class="chip" data-a="again" data-id="${h(c.featureId)}">Keep on review list</button></div></details>`).join('')||'<div class="notice">Nothing is due. Choose a place above, or answer some questions.</div>'}
 ${due.length?`<h3>Retest</h3><div class="feature-list">${due.map(x=>`<button class="feature-button" data-a="redo" data-id="${h(x.item)}|${h(x.featureId)}"><b>${h(get(x.featureId)?.name)}</b><small>${h(MODES.find(m=>m[0]===x.mode)?.[1]||x.mode)}</small></button>`).join('')}</div>`:''}`}
function redo(item){const m=P.mcqs.some(q=>q.id===item)?'mcq':item.startsWith('AS_ORDER')?'order':item.startsWith('AS_MATCH')?'match':'pin';const i=itemsOf(m).findIndex(x=>x.id===item);if(i<0)return;store.test.at[m]=i;delete store.test.draft[item];goTest(m)}

/* ---------- reference ---------- */
function renderReference(){const o=Math.round((reliefOverlay?.options.opacity??.28)*100);
 panel.innerHTML=`<div class="overline">Reference</div><h2 class="panel-title">Tables and layers</h2>
 <div class="card"><h3>Overlay layers</h3><label class="slider">Relief shading <input type="range" id="reliefOpacity" min="0" max="100" value="${o}"><output>${o}%</output></label><p class="unavail"><b>Forest cover: unavailable.</b> No verified map layer is held. Use the district table.</p><p class="unavail"><b>Flood-prone zones: unavailable.</b> No licensed hazard geometry is held, so none is drawn. Flooding follows monsoon runoff, sediment and drainage constraints; consult the ASDMA atlas for zones.</p></div>
 ${P?P.tables.map(t=>`<section class="reftable"><h4>${h(t.title)}</h4><div class="tablewrap" tabindex="0"><table class="data"><thead><tr>${t.columns.map(c=>`<th scope="col">${h(c)}</th>`).join('')}</tr></thead><tbody>${t.rows.map(r=>`<tr>${r.map(v=>`<td>${h(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>`).join(''):''}
 <button class="chip" data-a="plates">Show the earlier reference plates</button>`}

/* ---------- panel router ---------- */
const basePanel=window.renderPanel,baseRelationships=window.renderRelationships,baseQuiz=window.renderQuiz,baseNext=window.nextQuiz;
window.renderQuiz=()=>renderTest();
window.nextQuiz=()=>{if(store.test.mode==='identify'){baseNext()}else{state.quiz=null;draw();renderTest()}};
window.renderRelationships=()=>{if(P)renderConnect();else baseRelationships()};
window.renderPanel=function(){
 document.body.dataset.view=state.mode;
 if(!P){basePanel();return}
 if(state.mode!=='relationships'&&state.mode!=='test')extraLayer?.clearLayers();
 const f=state.mode==='explore'&&get(state.selected);
 if(state.mode==='study'&&ui.study==='lessons'){basePanel();document.body.classList.remove('study-wide','has-profile');if(ui.tour)renderTour();else renderLessons();return}
 if(state.mode==='study'){basePanel();panel.insertAdjacentHTML('afterbegin',`<div class="tabs" role="tablist" aria-label="Study material"><button role="tab" aria-selected="false" data-a="study" data-id="lessons">Map lessons</button><button role="tab" aria-selected="true" data-a="study" data-id="survey">Survey themes</button></div>`);return}
 if(state.mode==='relationships'){renderConnect();return}
 if(state.mode==='test'){renderTest();return}
 document.body.classList.remove('study-wide');
 if(state.mode==='references'){renderReference();return}
 if(f){if(!f.context)basePanel();document.body.classList.toggle('has-profile',true);if(renderFeature(f))return}
 document.body.classList.remove('has-profile');renderCategory()};

/* ---------- controls ---------- */
const bar=document.createElement('div');bar.className='cats';bar.setAttribute('role','group');bar.setAttribute('aria-label','Category');document.querySelector('.toolbar').after(bar);
const subbar=document.createElement('div');subbar.className='cats sub';subbar.setAttribute('role','group');subbar.setAttribute('aria-label','River and hill groups');bar.after(subbar);
function bars(){bar.innerHTML=CATS.map(([k,t,i])=>`<button data-cat="${k}" aria-pressed="${ui.cat===k}">${icon(i)}${h(t)}</button>`).join('');subbar.hidden=ui.cat!=='land';subbar.innerHTML=SUBS.map(([k,t])=>`<button data-sub="${k}" aria-pressed="${ui.sub===k}">${t}</button>`).join('')}
/* A change of category or search always shows something that belongs to it. */
function refilter(){const f=get(state.selected);if(f&&!eligible(f))state.selected=null;if(state.mode!=='test'){if(state.mode!=='relationships'){state.mode='explore';setModeButtons()}draw();window.renderPanel();panel.scrollTop=0}else draw()}
bar.onclick=e=>{const b=e.target.closest('[data-cat]');if(!b)return;ui.cat=b.dataset.cat;ui.sub='all';bars();state.selected=null;ui.tour=null;refilter()};
subbar.onclick=e=>{const b=e.target.closest('[data-sub]');if(!b)return;ui.sub=b.dataset.sub;bars();state.selected=null;refilter()};
$('search').addEventListener('input',()=>{if(P&&state.mode==='explore'){if(state.search)state.selected=null;refilter()}});
$('typeFilter').addEventListener('change',()=>{if(P&&state.mode==='explore')refilter()});
$('reset').addEventListener('click',()=>{ui.cat='all';ui.sub='all';ui.study='lessons';ui.lesson=null;ui.tour=null;ui.chain=null;bars();draw();window.renderPanel()});
document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>{ui.tour=null;if(b.dataset.mode==='study'){ui.study='lessons';ui.lesson=null}if(b.dataset.mode!=='relationships')ui.chain=null;extraLayer?.clearLayers();draw();window.renderPanel();panel.scrollTop=0;setTimeout(()=>map?.invalidateSize(),50)}));

panel.addEventListener('click',e=>{
 if(e.target.closest('button[data-section]')){ui.study='survey';return}
 const b=e.target.closest('button[data-a]');if(!b)return;const{a,id}=b.dataset;
 if(a==='open'){const f=get(id);if(!catOk(f)){ui.cat='all';ui.sub='all';bars()}selectFeature(id)}
 else if(a==='tab'){ui.tab=id;const at=panel.scrollTop;window.renderPanel();panel.scrollTop=at;$('tab-'+id)?.focus({preventScroll:true})}
 else if(a==='revise'){if(store.revised[id])delete store.revised[id];else store.revised[id]=Date.now();save();footer();const at=panel.scrollTop;window.renderPanel();panel.scrollTop=at}
 else if(a==='focus'){const f=get(id);map?.flyTo([f.lat,f.lng],Math.max(map.getZoom(),9),{duration:.6})}
 else if(a==='compare'){ui.cmp=[id,ui.cmp.find(x=>x!==id)||'AS_NP_KAZIRANGA'];ui.link='compare';state.mode='relationships';setModeButtons();draw();window.renderPanel();panel.scrollTop=0}
 else if(a==='group'){ui.cmp=[...P.comparisons.find(c=>c.id===id).featureIds];ui.link='compare';state.mode='relationships';setModeButtons();draw();window.renderPanel();panel.scrollTop=0}
 else if(a==='link'){ui.link=id;ui.chain=null;window.renderPanel()}
 else if(a==='chain'){ui.chain=ui.chain===id?null:id;ui.link='chains';if(state.mode!=='relationships'){state.mode='relationships';setModeButtons();draw()}const at=panel.scrollTop;window.renderPanel();panel.scrollTop=at}
 else if(a==='study'){ui.study=id;ui.lesson=null;ui.tour=null;state.mode='study';draw();window.renderPanel()}
 else if(a==='lesson'){ui.study='lessons';ui.lesson=id;ui.tour=null;state.mode='study';state.selected=null;setModeButtons();draw();window.renderPanel();panel.scrollTop=0}
 else if(a==='lessons'){ui.lesson=null;draw();window.renderPanel()}
 else if(a==='tour')startTour(id,0)
 else if(a==='step')startTour(ui.tour.id,ui.tour.at+Number(id))
 else if(a==='endtour'){ui.tour=null;state.selected=null;draw();window.renderPanel()}
 else if(a==='cards'){const l=P.lessons.find(x=>x.id===id);ui.recall={ids:l.recallCardIds};goTest('recall')}
 else if(a==='recall'){ui.recall={feature:id};goTest('recall')}
 else if(a==='again'){toReview(id,'card:'+id,'recall');b.textContent='On your review list';b.disabled=true}
 else if(a==='redo'){const item=id.split('|')[0];if(item.startsWith('card:')){ui.recall={feature:id.split('|')[1]};delete store.review[id];save();renderTest()}else redo(item)}
 else if(a==='tmode'){if(id==='recall')ui.recall=null;goTest(id)}
 else if(a==='mcq')answerMcq(b)
 else if(a==='retry'){order.delete(b.dataset.q);const wrap=b.closest('.fb').parentElement,q=mcqById.get(b.dataset.q);wrap.querySelectorAll('.quiz-option,.fb,p:has(>b:only-child)').forEach(n=>n.remove());wrap.insertAdjacentHTML('beforeend',mcqBody(q))}
 else if(a==='pin')answerPin(id)
 else if(a==='check')check()
 else if(a==='move'){const[i,by]=id.split(':').map(Number),d=draftFor(current());[d.ids[i],d.ids[i+by]]=[d.ids[i+by],d.ids[i]];save();renderTest();panel.querySelector(`[data-id="${i+by}:${by}"]:not(:disabled), [data-id^="${i+by}:"]:not(:disabled)`)?.focus()}
 else if(a==='retest'){delete store.test.draft[current().id];save();draw();renderTest()}
 else if(a==='next'){const m=store.test.mode;const cur=current();delete store.test.draft[cur.id];store.test.at[m]=(store.test.at[m]+1)%itemsOf(m).length;save();draw();renderTest();panel.scrollTop=0}
 else if(a==='plates'){$('references').classList.remove('hidden')}
});
let dragFrom=null;
panel.addEventListener('dragstart',e=>{const li=e.target.closest?.('.order li');if(li){dragFrom=Number(li.dataset.i);e.dataTransfer.setData('text/plain',String(dragFrom))}});
panel.addEventListener('dragover',e=>{if(e.target.closest?.('.order li'))e.preventDefault()});
panel.addEventListener('drop',e=>{const li=e.target.closest?.('.order li');if(!li||dragFrom===null)return;e.preventDefault();const d=draftFor(current()),[x]=d.ids.splice(dragFrom,1);d.ids.splice(Number(li.dataset.i),0,x);dragFrom=null;save();renderTest()});
panel.addEventListener('change',e=>{const t=e.target;
 if(t.dataset.match){const d=draftFor(current());d.answer={...d.answer,[t.dataset.match]:t.value};save()}
 else if(t.dataset.cmp!==undefined){ui.cmp=ui.cmp.slice(0,2);ui.cmp[Number(t.dataset.cmp)]=t.value;window.renderPanel()}
 else if(t.id==='follow'){ui.follow=t.checked;const f=get(P.tours.find(x=>x.id===ui.tour.id).stops[ui.tour.at].featureId);if(ui.follow&&located(f))map?.panTo([f.lat,f.lng])}
 else if(t.id==='timer'){store.timer=t.checked;save();renderTest()}
 else if(t.id==='recallPick'){ui.recall=t.value?{feature:t.value}:null;renderTest()}});
panel.addEventListener('input',e=>{if(e.target.id==='reliefOpacity'){reliefOverlay?.setOpacity(e.target.value/100);e.target.nextElementSibling.textContent=e.target.value+'%'}});
/* Arrow keys: along tabs when a tab has focus, otherwise through the shown features. */
document.addEventListener('keydown',e=>{if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;const by=e.key==='ArrowRight'?1:-1,el=document.activeElement;
 if(el?.getAttribute('role')==='tab'){const all=[...el.parentElement.querySelectorAll('[role=tab]')],n=all[(all.indexOf(el)+by+all.length)%all.length];e.preventDefault();const id=n.dataset.id;n.click();panel.querySelector(`[role=tab][data-id="${id}"]`)?.focus();return}
 if(state.mode!=='explore'||el?.closest?.('input,select,textarea,.leaflet-container,.tablewrap'))return;const list=features.filter(eligible);if(!list.length)return;const i=list.findIndex(f=>f.id===state.selected);selectFeature(list[(i+by+list.length)%list.length].id)});

/* Layers start closed at every width; one small legend; notes live behind Sources & accuracy. */
const legend=document.createElement('details');legend.className='atlas-legend';legend.innerHTML=`<summary>Legend</summary><ul>${Object.values(KIND).map(([i,c,t])=>`<li><span class="pin mini-pin" style="--c:${c}">${icon(i)}</span>${t}</li>`).join('')}<li><span class="swatch" style="border-top:4px solid #1b79bd"></span>River centreline (1:10m)</li><li><span class="swatch" style="border-top:3px solid #0f4a3f"></span>Assam (2011 districts, simplified)</li><li><span class="pin mini-pin done" style="--c:#555"></span>Ring: mastered</li></ul>`;
document.querySelector('.map-wrap').append(legend);
$('guide').onclick=()=>{let d=$('accuracy');if(!d){d=document.createElement('dialog');d.id='accuracy';document.body.append(d)}d.innerHTML=`<h2>Sources &amp; accuracy</h2><p>Pins are approximate educational locators, not park centres or boundaries. No legal boundary is drawn. OpenStreetMap geometry you load is community mapping, not a notification.</p>${GEO?`<ul>${GEO.sources.map(s=>`<li><a class="link" href="${h(s.url)}" target="_blank" rel="noopener">${h(s.title)}</a>. ${h(s.licence)}. ${h(s.vintage)}. ${h(s.precision)}.</li>`).join('')}</ul><p>Not available as map layers: ${h(GEO.unavailable.join(', '))}.</p>`:''}<p>Basemap tiles need a connection; the state outline, rivers, pins and cards work without them once loaded. Practice questions are original, not past-paper questions. Saved progress stays in this browser.</p><form method="dialog"><button class="btn">Close</button></form>`;d.showModal()};
const foot=document.querySelector('footer');foot.innerHTML='<div id="mastery"></div><span id="count"></span>';
function boot(){return Promise.all(['pack','geo'].map(n=>fetch(`./data/academic/${n}.json`).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json()}))).then(([p,g])=>{P=p;GEO=g;P.context.map(contextFeature).forEach(f=>byId.set(f.id,f));P.mcqs.forEach(q=>mcqById.set(q.id,q))}).catch(e=>{loadError='The study layer did not load ('+e.message+'). The map and earlier notes still work.'})}
bars();
boot().then(()=>{const wait=setInterval(()=>{if(!features.length||!map)return;clearInterval(wait);map.on('zoomend moveend resize',declutter);
 const q=new URLSearchParams(location.search);if(q.get('section'))ui.study='survey';
 draw();footer();const id=q.get('feature');if(id&&get(id))selectFeature(id);else if(!q.get('choose'))window.renderPanel()},120)});
window.atlasAcademic={mastered,ui};
})();
