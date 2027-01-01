'use strict';
/* Academic enrichment from the Economic Survey 2025-26 extract. Sits on top of the atlas: if its data does
   not load, everything underneath keeps working. No coordinates or boundaries are added here. */
(function(){
const $=id=>document.getElementById(id);
const h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=v=>v===null||v===undefined||v===''?'<span class="na" title="Not given in the source">–</span>':typeof v==='number'?v.toLocaleString('en-IN',{maximumFractionDigits:3}):h(v);
const FILES=['feature_profiles','study_sections','reference_tables','district_forest','survey_place_index','guided_journeys','connections'];
const THEMES={protected:{label:'Protected areas',types:['National park','Wildlife sanctuary','Biosphere reserve','Ramsar wetland','UNESCO cultural site'],sections:['protected_areas','biodiversity']},
  rivers:{label:'Physiography & rivers',types:['River','Physiography','Island'],sections:['physiography']},
  forest:{label:'Forest cover',types:['National park','Wildlife sanctuary','Biosphere reserve','Physiography'],sections:['forest_types','forest_cover','district_forest','trees_outside']},
  wetlands:{label:'Wetlands & fisheries',types:['Ramsar wetland','River','Island'],sections:['wetlands','fish_resources','fish_economy','fish_projects']},
  economy:{label:'Species & forest economy',types:['National park','Wildlife sanctuary','Biosphere reserve'],sections:['biodiversity','bamboo','forest_economy']}};
let E=null,loading=null,failed=false,recall=null;
const view={theme:'',section:null,sort:{},query:'',journey:null};
const profile=id=>E&&E.profiles.get(id), feat=id=>features.find(f=>f.id===id);
const get=name=>fetch('./data/enrich/'+name+'.json').then(r=>{if(!r.ok)throw Error(name+': HTTP '+r.status);return r.json()});
function load(){
  if(E)return Promise.resolve(E); if(loading)return loading; failed=false;
  loading=Promise.all(FILES.map(get)).then(([p,s,t,d,pl,j,c])=>{
    if(!Array.isArray(p)||p.some(x=>!x.id||!Array.isArray(x.prelims)))throw Error('Profiles are not in the expected shape');
    E={profiles:new Map(p.map(x=>[x.id,x])),sections:s,tables:t,districts:d,places:pl,journeys:j,links:c};
    for(const x of p){const f=feat(x.id);if(f)f._find=[x.surveyArea?.rowLabel,x.surveyDistricts?.text,x.overview,x.mapContext?.region,x.mapContext?.river,(x.prelims||[]).join(' ')].filter(Boolean).join(' ').toLowerCase();}
    return E}).catch(e=>{loading=null;failed=e.message;throw e});
  return loading;
}
const source=s=>s?`<span class="src" title="Economic Survey, Assam 2025-26 (supplied extract)">ES 2025-26 · ${s.table?'Table '+h(s.table)+' · ':''}p. ${h((s.printedPages||[]).join(', '))} (PDF ${h((s.pdfPages||[]).join(', '))})</span>`:'';
const more=(title,body,open)=>body?`<details class="more"${open?' open':''}><summary>${h(title)}</summary><div>${body}</div></details>`:'';
const list=a=>a&&a.length?`<ul class="fact">${a.map(x=>`<li>${h(x)}</li>`).join('')}</ul>`:'';
const sectionButton=id=>{const s=E.sections.find(x=>x.id===id);return s?`<button class="chip" data-section="${h(id)}">${h(s.title)} →</button>`:''};
const featureButton=id=>{const f=feat(id);return f?`<button class="chip" data-feature="${h(id)}">${h(f.name)}</button>`:''};

/* ---------- profile ---------- */
function chips(p){const out=[];if(p.surveyArea)out.push(['Area as printed',p.surveyArea.value.toLocaleString('en-IN')+' '+p.surveyArea.unit]);
  if(p.worldHeritageSurveyArea)out.push(['World Heritage entry',p.worldHeritageSurveyArea.value+' '+p.worldHeritageSurveyArea.unit]);
  const f=feat(p.id);if(f?.unesco)out.push(['Designation','UNESCO World Heritage']);else if(p.mapContext?.river&&out.length<3)out.push(['Basin',p.mapContext.river]);
  return out.slice(0,3).map(([k,v])=>`<div class="stat"><span>${h(k)}</span><b>${h(v)}</b></div>`).join('')}
function surveyBlock(p,f){const a=p.surveyArea,w=p.worldHeritageSurveyArea;let out='';
  if(a)out+=`<p><b>${h(a.value)} ${h(a.unit)}</b>, row “${h(a.rowLabel)}”. ${h(a.scope)}. ${source(a.source)}</p>`;
  if(w)out+=`<p><b>${h(w.value)} ${h(w.unit)}</b>, ${h(w.scope)}. ${source(w.source)}</p>`;
  if(p.surveyDistricts)out+=`<p>Districts: ${h(p.surveyDistricts.text)}. ${source(p.surveyDistricts.source)}</p>`;
  if(!a&&['National park','Wildlife sanctuary'].includes(f.type))out+='<p>This place has no row in Table 10.9 of the survey.</p>';
  out+=`<p class="small">Survey figures are not the notified legal area. ${h(p.analysisStatus||'')}. Older notes on this atlas have not been checked again.</p>`;
  if(f.links?.length)out+=f.links.map(u=>`<a class="link" target="_blank" rel="noopener" href="${h(u)}">${h(u)}</a>`).join('<br>');
  return out}
function renderProfile(f){
  const p=profile(f.id); if(!p)return;
  const geo=$('geometryProfile'),keep=$('v5-progress'),buttons=[$('testThis'),$('relateThis')].filter(Boolean),heritage=[...panel.children].filter(n=>n.classList.contains('heritage')||n.querySelector?.('.heritage-section'));
  const known=new Set((f.exam||[]).map(x=>x.toLowerCase().replace(/[^a-z0-9]+/g,'')));
  const quick=[...p.prelims,...(f.exam||[]).filter(x=>!p.prelims.some(y=>y.toLowerCase().replace(/[^a-z0-9]+/g,'')===x.toLowerCase().replace(/[^a-z0-9]+/g,'')))];void known;
  panel.innerHTML=`<button class="sheet-close" aria-label="Back to the map">↑ Map</button><div class="overline">${h(p.type)} · ${h(p.mapContext?.region||f.region)}</div><h2 class="panel-title">${h(p.name)}</h2><p class="small">${h(p.overview)}</p><div class="stats">${chips(p)}</div>
    <div class="card"><h3>Quick revision</h3>${list(quick.slice(0,6))}${quick.length>6?more('More points',list(quick.slice(6))):''}${p.examTrap?`<p class="trap"><b>Exam trap:</b> ${h(p.examTrap)}</p>`:''}</div>
    ${more('Landscape & ecology',`<p>${h(p.landscapeAndEcology)}</p>`)}
    ${more('APSC / UPSC Mains',`<p>${h(p.mains||f.analysis)}</p>${f.analysis&&p.mains!==f.analysis?`<p>${h(f.analysis)}</p>`:''}<p class="small">Editorial interpretation, not a survey observation.</p>`)}
    ${more('Related places',`<div class="chips">${(p.relatedFeatureIds||[]).map(featureButton).join('')}</div><p class="small">Related for study. It does not mean their boundaries touch.</p>`)}
    ${more('Survey data & sources',surveyBlock(p,f))}
    <div class="chips"><span class="small">Study this landscape:</span>${(p.studySections||[]).map(sectionButton).join('')}</div>`;
  heritage.forEach(n=>panel.append(n));
  if(geo)panel.append(more_(geo)); buttons.forEach(b=>panel.append(b));
  const rc=document.createElement('div');rc.innerHTML=`<details class="more" data-recall="feature:${h(f.id)}"><summary>Self-check (draft, not scored)</summary><div></div></details>`;panel.append(rc.firstChild);
  if(keep)panel.append(keep);
}
function more_(node){const d=document.createElement('details');d.className='more';d.innerHTML='<summary>Mapped geometry</summary>';node.classList.remove('card');d.append(node);return d}

/* ---------- self-check cards: draft wording, never scored ---------- */
function fillRecall(box){const key=box.dataset.recall,slot=box.querySelector('div');if(slot.dataset.done)return;slot.textContent='Loading…';
  (recall?Promise.resolve(recall):get('recall_cards').then(x=>(recall=x))).then(all=>{const[kind,id]=key.split(':');const s=E.sections.find(x=>x.id===id);
    const cards=all.filter(c=>kind==='feature'?c.featureId===id:!c.featureId&&(c.sectionId===id||(s&&c.source?.printedPages?.some(n=>s.source.printedPages.includes(n))))).slice(0,8);
    slot.dataset.done='1';slot.innerHTML=cards.length?cards.map(c=>`<details class="flash"><summary>${h(c.front)}</summary><p>${h(c.back)}</p>${c.status==='review_only_not_scored'?'<p class="trap"><b>Check before relying:</b> the source gives conflicting or unverified figures here.</p>':''}</details>`).join('')+'<p class="small">These prompts have not been through editorial review and count for nothing in your record.</p>':'<p class="small">No prompts for this yet.</p>'}).catch(e=>{slot.textContent='Could not load the prompts. Close and open to try again. '+e.message});}

/* ---------- tables ---------- */
function table(id,columns,rows,o={}){const s=view.sort[id],sorted=s?[...rows].sort((a,b)=>{const x=a[s.i],y=b[s.i];if(x===null||x===undefined)return 1;if(y===null||y===undefined)return -1;return (typeof x==='number'&&typeof y==='number'?x-y:String(x).localeCompare(String(y)))*s.d}):rows;
  return `<div class="tablewrap" tabindex="0"><table class="data" data-table="${h(id)}"><thead><tr>${columns.map((c,i)=>`<th${s&&s.i===i?` aria-sort="${s.d>0?'ascending':'descending'}"`:''}><button data-sort="${i}">${h(c)}</button></th>`).join('')}</tr></thead><tbody>${sorted.map((r,n)=>`<tr${o.row?o.row(r,n):''}>${r.map((v,i)=>`<td${typeof v==='number'?' class="n"':''}>${o.cell?o.cell(v,i,r):num(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`}
function bars(parts,rows){const colours=['#14532d','#2f8f4e','#9bc53d','#d9c27a','#d8d8d8'];const max=Math.max(...rows.map(r=>r[1].reduce((a,b)=>a+(b||0),0)));
  return `<div class="bars">${rows.map(([label,values])=>`<div class="barrow"><span>${h(label)}</span><div class="bar">${values.map((v,i)=>v?`<i style="width:${v/max*100}%;background:${colours[i]}" title="${h(parts[i])}: ${v.toLocaleString('en-IN')}"></i>`:'').join('')}</div><b>${Math.round(values.reduce((a,b)=>a+(b||0),0)).toLocaleString('en-IN')}</b></div>`).join('')}<p class="key">${parts.map((p,i)=>`<span><i style="background:${colours[i]}"></i>${h(p)}</span>`).join('')}</p></div>`}
function referenceTable(t){let chart='';
  if(t.id==='10.2')chart=bars(['Very dense','Moderately dense','Open'],t.rows.map(r=>[String(r[0]),r.slice(1,4)]))+'<p class="small">Forest cover only, km². Scrub and non-forest are left out of the total, as they are not forest cover.</p>';
  if(t.id==='9.3_series')chart=bars(['Fish, lakh MT'],t.rows.map(r=>[String(r[0]),[r[1]]]));
  const linked=t.id==='10.9'?{cell:(v,i,r)=>i===0?featureButton(v)||h(v):num(v)}:{};
  return `<section class="reftable" id="table-${h(t.id)}"><h4>${h(t.title)}</h4>${chart}${table(t.id,t.columns,t.rows,linked)}${source(t.source)}${t.note?`<p class="small">${h(t.note)}</p>`:''}</section>`}
function districtBlock(){const d=E.districts,q=view.query.toLowerCase(),mark=['Dima Hasao','Karbi Anglong','Majuli'];
  const rows=d.filter(x=>!q||x.district.toLowerCase().includes(q)).map(x=>[x.district,x.assessmentAreaKm2,x.veryDenseKm2,x.moderateDenseKm2,x.openKm2,x.totalForestKm2,x.forestPercent,x.changeVs2021Km2,x.scrubKm2]);
  return `<section class="reftable"><h4>All ${d.length} district rows</h4><label class="small">Find a district <input type="search" id="districtFind" value="${h(view.query)}"></label><p class="small">Select a column heading to sort. District names and areas are those of the survey, not today's boundaries, so they are not painted on the map.</p>${table('districts',['District','Area km²','Very dense','Mod. dense','Open','Forest km²','Forest %','Change since 2021 km²','Scrub'],rows,{row:r=>mark.some(m=>r[0].includes(m))?' class="mark"':''})}${source(d[0]?.source)}</section>`}
function placesBlock(){return `<section class="reftable"><h4>Places named in the survey without a verified location</h4><p class="small">Listed, not pinned.</p>${table('places',['Place','Level','What the survey says','Printed page'],E.places.map(p=>[p.name,p.placeLevel,p.fact,p.source.printedPages.join(', ')]))}</section>`}

/* ---------- study ---------- */
function renderSections(){const t=THEMES[view.theme];return E.sections.filter(s=>!t||t.sections.includes(s.id))}
function matches(q){const out=[];for(const s of E.sections){const tables=E.tables.filter(t=>t.sectionId===s.id);const hay=[s.title,...s.essentials,...(s.detail||[]).map(x=>typeof x==='string'?x:JSON.stringify(x)),s.mainsAnalysis,...s.examTraps,...tables.map(t=>t.title+' '+t.rows.map(r=>r.join(' ')).join(' ')),...E.places.filter(p=>p.sectionId===s.id).map(p=>p.name+' '+p.fact),s.id==='district_forest'?E.districts.map(d=>d.district).join(' '):''].join(' ').toLowerCase();if(hay.includes(q))out.push(s)}return out}
function renderStudyRich(){
  document.body.classList.add('study-wide');
  const q=(state.search||'').trim();
  if(view.section&&!q){const s=E.sections.find(x=>x.id===view.section);if(s)return renderSection(s)}
  const shown=q?matches(q):renderSections(),hits=q?features.filter(visible):[];
  panel.innerHTML=`<div class="overline">Economic Survey 2025–26</div><h2 class="panel-title">${q?'Search results':'Assam by theme'}</h2>${q?'':'<p class="small">Thirteen short sections, with their tables. Figures are as the survey prints them.</p>'}
    <div class="feature-list">${shown.map(s=>`<button class="feature-button" data-section="${h(s.id)}"><b>${h(s.title)}</b><small>${h(s.essentials[0]||'')}</small></button>`).join('')||'<p class="small">No section matches.</p>'}</div>
    ${q&&hits.length?`<h3>Places</h3><div class="chips">${hits.map(f=>featureButton(f.id)).join('')}</div>`:''}
    ${!q?`<details class="more"><summary>All places on this map (${features.filter(visible).length})</summary><div class="chips">${features.filter(visible).map(f=>featureButton(f.id)).join('')}</div></details>`:''}`;
}
function renderSection(s){
  const tables=E.tables.filter(t=>t.sectionId===s.id),all=E.sections,i=all.findIndex(x=>x.id===s.id);
  const detail=(s.detail||[]).map(x=>typeof x==='string'?x:Object.values(x).join(': '));
  panel.innerHTML=`<button class="chip" data-back>← All sections</button><div class="overline">Section ${i+1} of ${all.length}</div><h2 class="panel-title">${h(s.title)}</h2>${source(s.source)}
    <div class="card"><h3>Overview</h3>${list(s.essentials)}${s.examTraps?.length?`<div class="trap"><b>Exam traps</b>${list(s.examTraps)}</div>`:''}</div>
    ${more('In depth',list(detail))}${more('Mains angle',s.mainsAnalysis?`<p>${h(s.mainsAnalysis)}</p><p class="small">Editorial interpretation.</p>`:'')}
    ${s.id==='district_forest'?districtBlock():''}${tables.map(referenceTable).join('')}${E.places.some(p=>p.sectionId===s.id)?placesBlock():''}${s.id==='protected_areas'?protectedExtra():''}
    <details class="more" data-recall="section:${h(s.id)}"><summary>Self-check (draft, not scored)</summary><div></div></details>
    <div class="chips"><button class="chip" data-bookmark="${h(s.id)}">${marked().includes(s.id)?'★ Bookmarked':'☆ Bookmark this section'}</button>${i>0?`<button class="chip" data-section="${h(all[i-1].id)}">← ${h(all[i-1].title)}</button>`:''}${i<all.length-1?`<button class="chip" data-section="${h(all[i+1].id)}">${h(all[i+1].title)} →</button>`:''}</div>`;
}
function protectedExtra(){const listed=new Set(E.tables.find(t=>t.id==='10.9').rows.map(r=>r[0]));const other=features.filter(f=>!listed.has(f.id)&&['National park','Wildlife sanctuary','Biosphere reserve','Ramsar wetland','UNESCO cultural site'].includes(f.type));
  return `<section class="reftable"><h4>Other designations on this map</h4><p class="small">Table 10.9 covers 8 national parks and 17 wildlife sanctuaries. These are shown separately.</p><div class="chips">${other.map(f=>featureButton(f.id)).join('')}</div></section>`}
const BOOK='parishram_assam_atlas_sections_v1';
const marked=()=>{try{const x=JSON.parse(localStorage.getItem(BOOK)||'[]');return Array.isArray(x)?x:[]}catch(e){return[]}};

/* ---------- connections and journeys ---------- */
function renderConnections(){
  const chosen=feat(state.selected)||features[0];if(!chosen)return;
  const linked=[...new Set(E.links.filter(l=>l.from===chosen.id&&l.type==='related_study').map(l=>l.to))],context=[...new Set(E.links.filter(l=>l.from===chosen.id&&l.type==='study_context').map(l=>l.to))];
  const box=document.createElement('div');
  if(view.journey){const j=E.journeys.find(x=>x.id===view.journey.id),n=view.journey.at,f=feat(j.orderedFeatureIds[n]);
    box.innerHTML=`<div class="card journey"><h3>${h(j.title)}</h3><p class="small">Stop ${n+1} of ${j.orderedFeatureIds.length}. A study order, not a travel route.</p><p><b>${h(f.name)}</b>: ${h(profile(f.id)?.overview||f.summary)}</p><p class="small">${h(j.activity)}</p><p class="trap"><b>Think:</b> ${h(j.mainsPrompt)}</p><div class="chips"><button class="chip" data-step="-1"${n?'':' disabled'}>← Previous</button><button class="chip" data-step="1"${n<j.orderedFeatureIds.length-1?'':' disabled'}>Next →</button>${featureButton(f.id)}${sectionButton(j.sectionId)}<button class="chip" data-end>End journey</button></div></div>`}
  else box.innerHTML=`<div class="card"><h3>Connected for study: ${h(chosen.name)}</h3><div class="chips">${linked.map(featureButton).join('')||'<span class="small">None listed.</span>'}</div>${context.length?`<div class="chips">${context.map(sectionButton).join('')}</div>`:''}<p class="small">Related study, not proof that places are next to each other.</p></div><div class="card"><h3>Guided journeys</h3><div class="feature-list">${E.journeys.map(j=>`<button class="feature-button" data-journey="${h(j.id)}"><b>${h(j.title)}</b><small>${j.orderedFeatureIds.length} places</small></button>`).join('')}</div></div>`;
  panel.prepend(box);
}
function ring(ids){if(!map)return;for(const m of ringed)map.removeLayer(m);ringed=[];ids.map(feat).filter(Boolean).forEach(f=>ringed.push(L.circleMarker([f.lat,f.lng],{radius:14,color:'#e08a00',weight:3,fill:false,interactive:false}).addTo(map)))}
let ringed=[];
function go(j,at){view.journey={id:j.id,at};const f=feat(j.orderedFeatureIds[at]);state.selected=f.id;draw();window.renderPanel()}

/* ---------- wiring ---------- */
function openSection(id){view.section=id;view.query='';state.mode='study';state.quiz=null;if(state.search){state.search='';$('search').value=''}setModeButtons();draw();window.renderPanel();panel.scrollTop=0}
const basePanel=window.renderPanel,baseStudy=window.renderStudy,baseRel=window.renderRelationships,baseVisible=window.visible;
window.visible=f=>{const t=THEMES[view.theme];if(t&&!t.types.includes(f.type)&&!(view.theme==='protected'&&f.unesco))return false;if(baseVisible(f))return true;return !!(state.search&&f._find?.includes(state.search)&&(state.filter==='all'||f.type===state.filter))};
window.renderStudy=()=>{if(E)renderStudyRich();else{baseStudy();enrichNotice()}};
window.renderRelationships=()=>{baseRel();if(E){renderConnections();const j=view.journey&&E.journeys.find(x=>x.id===view.journey.id);ring(j?j.orderedFeatureIds:E.links.filter(l=>l.from===(state.selected||features[0]?.id)&&l.type==='related_study').map(l=>l.to))}};
window.renderPanel=()=>{document.body.classList.toggle('study-wide',state.mode==='study'&&!!E);if(state.mode!=='relationships'){ring([]);view.journey=null}
  basePanel();const f=state.mode==='explore'&&feat(state.selected);document.body.classList.toggle('has-profile',!!f);if(f&&E)renderProfile(f);else if(f)enrichNotice()};
function enrichNotice(){if(!failed||$('enrichRetry'))return;const d=document.createElement('div');d.className='notice';d.innerHTML=`Survey notes did not load (${h(failed)}). The map and the earlier notes still work. <button class="chip" id="enrichRetry">Try again</button>`;panel.prepend(d);$('enrichRetry').onclick=start}
panel.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(b.classList.contains('sheet-close')){document.querySelector('.map-wrap').scrollIntoView({behavior:'smooth',block:'start'});return}
  if(d.section)openSection(d.section);else if(d.feature){view.journey=null;selectFeature(d.feature)}
  else if('back'in d){view.section=null;window.renderPanel()}
  else if(d.journey){go(E.journeys.find(x=>x.id===d.journey),0)}
  else if(d.step){go(E.journeys.find(x=>x.id===view.journey.id),view.journey.at+Number(d.step))}
  else if('end'in d){view.journey=null;window.renderPanel()}
  else if(d.bookmark){const s=marked(),next=s.includes(d.bookmark)?s.filter(x=>x!==d.bookmark):[...s,d.bookmark];try{localStorage.setItem(BOOK,JSON.stringify(next))}catch(x){}window.renderPanel()}
  else if(d.sort!==undefined){const id=b.closest('table').dataset.table,i=Number(d.sort),old=view.sort[id];view.sort[id]={i,d:old&&old.i===i?-old.d:1};const at=panel.scrollTop;window.renderPanel();panel.scrollTop=at}});
panel.addEventListener('toggle',e=>{if(e.target.matches?.('details[data-recall]')&&e.target.open)fillRecall(e.target)},true);
panel.addEventListener('input',e=>{if(e.target.id==='districtFind'){view.query=e.target.value;const at=panel.scrollTop;window.renderPanel();panel.scrollTop=at;const i=$('districtFind');i.focus();i.setSelectionRange(i.value.length,i.value.length)}});
$('reset').addEventListener('click',()=>{view.theme='';view.section=null;view.journey=null;themeButtons();draw();window.renderPanel()});
document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.mode==='study'){view.section=null;window.renderPanel()}if(b.dataset.mode!=='study')document.body.classList.remove('study-wide','has-profile');setTimeout(()=>map?.invalidateSize(),50)}));
const bar=document.createElement('div');bar.className='themes';bar.setAttribute('role','group');bar.setAttribute('aria-label','Theme');document.querySelector('.toolbar').after(bar);
function themeButtons(){bar.innerHTML=[['','Everything'],...Object.entries(THEMES).map(([k,t])=>[k,t.label])].map(([k,l])=>`<button data-theme-key="${k}" aria-pressed="${view.theme===k}">${h(l)}</button>`).join('')}
bar.onclick=e=>{const b=e.target.closest('[data-theme-key]');if(!b)return;view.theme=b.dataset.themeKey;view.section=null;themeButtons();if(state.mode==='test'){state.quiz=null;nextQuiz()}draw();if(state.mode!=='test')window.renderPanel()};
themeButtons();
/* On a phone the layer controls sit behind a button, so that they do not cover the map. */
const toggle=document.createElement('button');toggle.type='button';toggle.className='layers-toggle';toggle.textContent='Layers';toggle.setAttribute('aria-expanded','false');
toggle.onclick=()=>{const open=document.querySelector('.map-wrap').classList.toggle('layers-open');toggle.setAttribute('aria-expanded',String(open))};document.querySelector('.map-wrap').append(toggle);
new ResizeObserver(()=>map?.invalidateSize()).observe($('map'));
/* A link from a question or from search: ?feature=AS_NP_KAZIRANGA or ?section=forest_cover, or ?choose=ID,ID */
function follow(){const q=new URLSearchParams(location.search),f=q.get('feature'),s=q.get('section'),c=q.get('choose');
  if(s&&E?.sections.some(x=>x.id===s))openSection(s);
  else if(f&&feat(f)){selectFeature(f);if(window.matchMedia('(max-width:850px)').matches)setTimeout(()=>panel.scrollIntoView({block:'start'}),300)}
  else if(c){const ids=c.split(',').filter(feat);if(ids.length){panel.innerHTML=`<div class="overline">More than one match</div><h2 class="panel-title">Which did you mean?</h2><div class="chips">${ids.map(id=>`<button class="chip" data-feature="${h(id)}">${h(feat(id).name)} · ${h(feat(id).type)}</button>`).join('')}</div>`;ring(ids)}}}
function start(){load().then(()=>{draw();window.renderPanel();follow()}).catch(()=>{window.renderPanel();follow()})}
const wait=setInterval(()=>{if(features.length){clearInterval(wait);start()}},100);
})();
