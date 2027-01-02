'use strict'
const workSeconds=60,defaultCycle=81,minCycle=65,maxCycle=120
let cycleSeconds=defaultCycle,transitionSeconds=cycleSeconds-workSeconds
function useCycle(seconds){
 cycleSeconds=Number.isInteger(seconds)&&seconds>=minCycle&&seconds<=maxCycle?seconds:defaultCycle
 transitionSeconds=cycleSeconds-workSeconds
}
const $=id=>document.getElementById(id), phone=$('phone'),modal=$('modal')
// Physical order is the order of these rows. IDs are permanent storage keys,
// independent of position, display name and photo. Never reuse an ID. Move
// retired rows to retiredStations so old workouts and backups remain readable.
// Columns: ID, display name, measurement, photo index in photos.js.
const stations=[
 [0,'BOSU ball plank','breaks',0],
 [20,'Pec fly','lb',1],
 [2,'Hip abduction','plate',2],
 [19,'Hip adduction','plate',2],
 [3,'Crunch bench','reps',3],
 [4,'Chest press','pin',4],
 [5,'Stationary bike','bike',5],
 [6,'Mid row','pin',6],
 [7,'Ball twist','reps',7],
 [8,'Shoulder press','pin',8],
 [21,'Leg press','pin',19],
 [22,'Back extension','reps',20],
 [9,'Lat pulldown','pin',9],
 [10,'Reverse crunch','reps',10],
 [11,'Seated dip','pin',11],
 [12,'Fan bike','distance',12],
 [13,'Biceps curl','pin',13],
 [14,'Seated crunch','lb',14],
 [15,'Leg extension','pin',15],
 [16,'Stationary bike','bike',16],
 [17,'Leg raise','reps',17],
 [18,'Leg curl','pin',18]
]
const retiredStations=[[1,'Rear delt','pin',1]]
const stationOrder=stations.map(([id])=>id)
const catalog=[...stations,...retiredStations]
const machines={},types={},stationPhotos={}
if(!stationOrder.length)throw Error('The circuit needs a station')
for(const [id,name,type,photo] of catalog){
 if(!Number.isSafeInteger(id)||id<0||Object.hasOwn(machines,id))throw Error('Invalid or duplicate station ID '+id)
 machines[id]=name
 types[id]=type
 stationPhotos[id]=photos[photo]
}
const choices={}
const icons={restart:'M3 4V10H9M3 10A9 9 0 1 1 5 18',skip:'M5 5L15 12L5 19ZM19 5V19',home:'M3 10L12 3L21 10V21H15V14H9V21H3Z',play:'M6 4L20 12 6 20Z',pause:'M8 5V19M16 5V19',chart:'M4 20V14M12 20V5M20 20V10',grid:'M3 3H10V10H3Z M14 3H21V10H14Z M3 14H10V21H3Z M14 14H21V21H14Z',left:'M15 5L8 12 15 19',right:'M9 5L16 12 9 19',close:'M5 5L19 19M5 19L19 5',add:'M12 3V15M6 9H18M4 14V21H20V14',info:'M12 2A10 10 0 1 0 12.01 2M12 11V17M12 7V7.2',down:'M12 3V15M6 9L12 15 18 9M4 16V21H20V16',up:'M12 15V3M6 9L12 3 18 9M4 16V21H20V16',settings:'M3 7H7M11 7H21M3 17H13M17 17H21M7 4H11V10H7ZM13 14H17V20H13Z'}
function icon(k,w=21){return `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="${k=='play'?'currentColor':'none'}" stroke="currentColor" stroke-width="${k=='pause'?3.2:2}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[k]}"/></svg>`}
function btn(act,label,cls='',attrs=''){return `<button class="${cls}" onclick="${act}" ${attrs}>${label}</button>`}
function ib(act,k,title){return btn(act,icon(k),'ico',`aria-label="${title}" title="${title}"`)}
const repRange=v=>typeof v==='string'&&/^[<>](?:[1-9]|[12][0-9]|3[0-9]|40)$/.test(v)
const plotValue=v=>repRange(v)?Number(v.slice(1))+(v[0]==='>'?1:-1):v
const escapeText=v=>String(v).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const mod=(n,l=circuit().length)=>(n%l+l)%l, clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const fresh=()=>({version:4,cycleSeconds:defaultCycle,order:stationOrder.slice(),modes:{},prefs:{},sessions:[],active:null,unit:'mi'})
let persistent=true,firstVisit=false
const demoMode = typeof examples !== 'undefined'
const storageKey = demoMode ? 'circuit.metro.demo.counts.v4' : 'circuit.metro.v1'
// demo.html sets examples to null for an empty, separate history.
const exampleData = demoMode ? examples : null
const initialData = () => exampleData ?? fresh()
// knownRaw is the stored text this tab last read or wrote. Anything else in
// storage came from another tab. Saving stops while recovery is on screen.
let knownRaw=null,recovery=null
const storage={
 load(){
  try{knownRaw=localStorage.getItem(storageKey)}catch{persistent=false;return initialData()}
  firstVisit=!exampleData&&knownRaw===null
  return JSON.parse(knownRaw)||initialData()
 },
 // False means another tab saved first and nothing was written.
 save(data){
  if(recovery)return true
  try{
   const found=localStorage.getItem(storageKey)
   if(found!==null&&found!==knownRaw)return false
   const raw=JSON.stringify(data)
   localStorage.setItem(storageKey,raw)
   knownRaw=raw
  }catch{persistent=false;notice('Storage unavailable · export before closing')}
  return true
 }
}
function migrate(data){
 // Older exports stored the interval index and skipped stations, but no lap.
 for(const session of data.sessions||[]){
  const counts=new Map()
  for(const r of session.sets){
   const seen=(counts.get(r.key)||0)+1
   counts.set(r.key,seen)
   if(r.lap!=null)continue
   const skipped=Array.isArray(session.bypasses)?session.bypasses.filter(b=>b?.n<=r.n).length:0
   r.lap=Number.isInteger(r.n)&&r.n>=0?1+Math.floor((r.n+skipped)/data.order.length):seen
  }
 }
 migratePair(data)
 if(data.version!==3)return data
 const old=data.order,active=data.active
 if(old.length!==21||!old.includes(1)||!old.includes(20))throw Error('Invalid station order')
 data.order=old.filter(id=>id!==1)
 if(active){
  const n=Math.max(0,Math.floor((active.t+(active.started==null?0:(Date.now()-active.started)/1000))/cycleSeconds))
  const a=active.anchors.findLast(x=>x.n<=n)
  const index=(a.index+n-a.n)%old.length
  const remap=i=>data.order.indexOf(old[i]===1?old[(i+1)%old.length]:old[i])
  for(const anchor of active.anchors){
   anchor.index=remap(anchor.index)
   anchor.missed=(anchor.missed||[]).filter(id=>id!==1)
   anchor.bypassed=anchor.missed.length
  }
  active.bypasses=(active.bypasses||[]).filter(row=>row.key!=='1:0')
  if(!active.anchors.some(x=>x.n===n))active.anchors.push({n,index:remap(index)})
  active.anchors.sort((a,b)=>a.n-b.n)
  for(const row of Object.values(active.sets)){
   if(row.key!=='1:0'||row.n<n)continue
   if(row.value!=null)(active.retained??=[]).push(row)
   delete active.sets[row.n]
  }
 }
 data.version=4
 return data
}
function migratePair(data){
 if(data.version===1)migrateHip(data)
 if(data.version!==2)return data
 const old=data.order.slice(),active=data.active,wasFly=data.modes[1]===1
 if(old.length!==20||!old.includes(1)||old.includes(20))throw Error('Invalid station order')
 data.order.splice(old.indexOf(1)+1,0,20)
 delete data.modes[1]
 for(const bag of [data.prefs,active?.loads]){
  if(bag&&Object.hasOwn(bag,'1:1')){bag['20:0']=bag['1:1'];delete bag['1:1']}
 }
 for(const session of [...data.sessions,...(active?[active]:[])]){
  for(const row of [...Object.values(session.sets),...session.retained||[],...session.bypasses||[]]){
   if(row.key==='1:1')row.key='20:0'
  }
 }
 if(active){
  const n=Math.max(0,Math.floor((active.t+(active.started==null?0:(Date.now()-active.started)/1000))/cycleSeconds))
  const translate=id=>id===1&&wasFly?20:id
  const map=new Map()
  for(const a of active.anchors){
   map.set(a.n,{...a,index:data.order.indexOf(translate(old[a.index])),missed:(a.missed||[]).map(translate)})
  }
  const a=active.anchors.findLast(x=>x.n<=n)
  const here=translate(old[(a.index+n-a.n)%old.length])
  if(!map.has(n))map.set(n,{n,index:data.order.indexOf(here)})
  for(const row of Object.values(active.sets)){
   map.set(row.n,{...map.get(row.n),n:row.n,index:data.order.indexOf(Number(row.key.split(':')[0]))})
  }
  active.anchors=[...map.values()].sort((a,b)=>a.n-b.n)
 }
 data.version=3
 return data
}
function migrateHip(data){
 if(data.version!==1)return data
 if(data.order?.length!==19||!data.order.includes(2))throw Error('Invalid station order')
 let prev=data.order.slice()
 data.order.splice(data.order.indexOf(2)+1,0,19)
 delete data.modes[2]
 for(let bag of [data.prefs,data.active?.loads]){
  if(bag&&Object.hasOwn(bag,'2:1')){bag['19:0']=bag['2:1'];delete bag['2:1']}
 }
 for(let r of [...data.sessions.flatMap(s=>s.sets),...Object.values(data.active?.sets||{})])if(r.key==='2:1')r.key='19:0'
 if(data.active){
  let r=data.active,n=Math.floor((r.t+(r.started==null?0:(Date.now()-r.started)/1000))/cycleSeconds)
  let anchor=r.anchors.findLast(a=>a.n<=n)
  const here=prev[(anchor.index+n-anchor.n)%19]
  let map=new Map(r.anchors.map(a=>[a.n,prev[a.index]]))
  map.set(n,here)
  for(let row of Object.values(r.sets))map.set(row.n,Number(row.key.split(':')[0]))
  r.anchors=Array.from(map,([n,id])=>({n,index:data.order.indexOf(id)})).sort((a,b)=>a.n-b.n)
 }
 data.version=2;return data
}
// Saved order describes the previous layout, never the next workout's route.
function reconcileStations(data){
 const previous=data.order
 const changed=previous.join(',')!==stationOrder.join(',')
 const excluded=new Set(data.excluded)
 const before=previous.filter(id=>!excluded.has(id))
 const active=data.active
 for(const session of data.sessions){
  for(const r of session.sets)r.stationTitle??=recordTitle(r.key,previous)
 }
 data.excluded=stationOrder.filter(id=>excluded.has(id))
 if(data.excluded.length===stationOrder.length)data.excluded=[]
 const next=stationOrder.filter(id=>!data.excluded.includes(id))
 if(!next.includes(data.lastStart))delete data.lastStart
 const oldDefault=data.defaultStart
 delete data.defaultStart
 if(active&&(changed||oldDefault!=null)){
  if(active.ready&&!Object.keys(active.sets).length&&!active.retained?.length){
   const start=(active.route??before)[active.anchors[0].index]
   const id=[start===oldDefault?null:start,data.lastStart,next[0]].find(id=>next.includes(id))
   active.anchors=[{n:0,index:next.indexOf(id)}]
   delete active.route
  }else{
   // Don't reinterpret interval indices in an unfinished workout.
   active.route??=before
  }
 }
 data.order=stationOrder.slice()
 return data
}
function recordTitle(k,order){
 const id=Number(k.split(':')[0]),number=order.indexOf(id)+1
 return (number?number+'. ':'')+machines[id]
}
const unrollPreview=demoMode&&document.body.hasAttribute('data-unroll')
if(unrollPreview){
 storage.load=initialData
 storage.save=()=>true
}
let needsCatalogSave=false
function prepareData(data){
 const object=v=>v!=null&&typeof v==='object'&&!Array.isArray(v)
 if(!object(data)||!(data.version<=4))throw Error('Unsupported data version')
 if(!Array.isArray(data.order)||!Array.isArray(data.sessions)||!data.sessions.every(s=>Array.isArray(s?.sets)&&s.sets.every(r=>typeof r?.key==='string')))throw Error('Invalid workout history')
 data.modes??={}
 data.prefs??={}
 const active=data.active
 if(active!=null&&(!Array.isArray(active.anchors)||!active.anchors.length||!active.anchors.every(x=>Number.isInteger(x?.n)&&Number.isInteger(x.index))||!object(active.sets)||!Object.values(active.sets).every(r=>typeof r?.key==='string')||!Number.isFinite(active.t)))throw Error('Invalid workout in progress')
 if(active)active.loads??={}
 // Existing live workouts used 80 seconds before the setting was introduced.
 if(active&&data.cycleSeconds==null&&!active.ready){
  const now=Date.now(),t=active.t+(active.started==null?0:(now-active.started)/1000)
  active.t=rebaseCycle(t,80,defaultCycle)
  active.rewound=(active.rewound||0)+t-active.t
  if(active.started!=null)active.started=now
  if(active.heldAt!=null)active.heldAt=now-(rebaseCycle(t+(now-active.heldAt)/1000,80,defaultCycle)-active.t)*1000
 }
 data.cycleSeconds??=defaultCycle
 migrate(data)
 needsCatalogSave=data.defaultStart!=null||data.order.join(',')!==stationOrder.join(',')||data.sessions.some(s=>s.sets.some(r=>r.stationTitle==null))
 return reconcileStations(data)
}
function loadData(){
 try{return prepareData(storage.load())}
 catch(error){
  console.error(error)
  recovery={raw:knownRaw}
  needsCatalogSave=false
  return fresh()
 }
}
let db=loadData(),run=db.active,screen='',view=null,drag=null,lastSlot=-1,lastPhase='',noticeTimer,wake,selected='4:0'
useCycle(db.cycleSeconds)
const loadedRaw=knownRaw
function save(){
 if(!storage.save(db)){adoptStored(true);return false}
 workoutSound.changed()
 return true
}
// The newest save wins. Catch up before this tab can write an older copy.
function adoptStored(announce=false){
 if(recovery||unrollPreview)return
 let raw
 try{raw=localStorage.getItem(storageKey)}catch{return}
 if(raw===null||raw===knownRaw)return
 let next
 try{next=prepareData(JSON.parse(raw))}
 catch(error){console.error(error);showRecovery(raw);return}
 knownRaw=raw
 db=next
 useCycle(db.cycleSeconds)
 run=db.active
 firstVisit=false
 home()
 workoutSound.transport(run.t)
 if(announce)notice('Updated from another tab')
}
window.addEventListener('storage',e=>{if(e.key===storageKey)adoptStored()})
window.addEventListener('pageshow',()=>adoptStored())
document.addEventListener('pointerdown',()=>adoptStored(true),true)
function showRecovery(raw){
 recovery={raw}
 workoutSound.reset()
 closeBox()
 screen='recovery'
 phone.innerHTML='<main class="recovery"><h1>Your saved workouts couldn’t be opened</h1><p>Nothing has been deleted. Export the saved data before starting over. If the app was just updated, close it completely and open it again first.</p>'+
  btn('location.reload()','Reload','primary')+btn('exportRecovery()','Export saved data','soft')+btn('startOver()','Start over','soft')+'</main>'
}
function exportRecovery(){
 saveFile(recovery.raw??'','circuit-recovery-')
}
function startOver(){
 if(!confirm('Start with an empty history? The unreadable data stays in this browser as a separate copy.'))return
 try{
  if(recovery.raw!=null)localStorage.setItem(storageKey+'.unreadable.'+Date.now(),recovery.raw)
  knownRaw=localStorage.getItem(storageKey)
 }catch{alert('There isn’t room to keep a copy. Export the saved data first, then clear this site’s data in browser settings.');return}
 recovery=null
 db=fresh()
 run=null
 home()
 showHome()
}
if(needsCatalogSave)save()
const key=id=>id+':'+(db.modes[id]||0)
const idOf=k=>Number(k.split(':')[0])
const stationName=k=>choices[idOf(k)]?.[Number(k.split(':')[1])]||machines[idOf(k)]
const stationNumber=k=>db.order.indexOf(idOf(k))+1
const title=k=>!stationNumber(k)?stationName(k):stationNumber(k)+'. '+stationName(k)
const poundStacks={20:{min:10,max:295,step:15},14:{min:10,max:200,step:10}}
const loaded=k=>['pin','plate','lb'].includes(types[idOf(k)])
const poundStack=k=>poundStacks[idOf(k)]
// Starting settings by permanent machine ID, in the units printed on the stack.
const startingLoads={
 20:130, // Pec fly, nearest setting to 135 lb
 2:6, 19:6, // Hip abduction and adduction
 4:6, // Chest press
 6:8, // Mid row
 8:6, // Shoulder press
 21:7, // Leg press
 9:6, // Lat pulldown
 11:6, // Seated dip
 13:6, // Biceps curl
 14:60, // Seated crunch (lb)
 15:4, // Leg extension
 18:6 // Leg curl
}
const defaultLoad=k=>loaded(k)?startingLoads[idOf(k)]??poundStack(k)?.min??6:null
const loadName=k=>types[idOf(k)]==='plate'?'Plate':'Pin'
const loadText=(k,v)=>poundStack(k)?v+' lb':loadName(k)+' '+v
function validLoad(k,v){
 const stack=poundStack(k)
 return Number.isInteger(v)&&(stack?v>=stack.min&&v<=stack.max&&(v-stack.min)%stack.step===0:v>=1&&v<=999)
}
function loadError(k){
 const stack=poundStack(k)
 return stack?'Choose '+stack.min+' to '+stack.max+' lb in '+stack.step+' lb steps.':'Choose a '+loadName(k).toLowerCase()+' from 1 to 999.'
}
function pref(k){
 const p=db.prefs[k]??={target:15,load:null,step:1}
 const stack=poundStack(k)
 if(stack){
  if(!validLoad(k,p.load))p.load=defaultLoad(k)
  if(!p.step||p.step%stack.step)p.step=stack.step
 }else p.load??=defaultLoad(k)
 return p
}

const isRep=k=>!['distance','breaks','bike'].includes(types[idOf(k)])
const labelLoad=(k,v)=>v==null?'Set weight':!loaded(k)?v+' lb':loadText(k,v)+(stackInfo(k,v).weight?' ('+stackInfo(k,v).weight+')':'')
const duration=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0')
const elapsed=()=>Math.max(0,run.t+(run.started==null?0:(Date.now()-run.started)/1000))
// The workout cursor freezes on pause. Only the gym band keeps rolling.
const holding=()=>run?.heldAt!=null
const gymTime=()=>holding()?run.t+Math.max(0,Date.now()-run.heldAt)/1000:elapsed()
function alignHold(){
 if(!holding())return
 const cursor=livePage(),phase=gymTime()%cycleSeconds
 // A station already shown during changeover owns the next work interval.
 const preparing=cursor>slot()&&phase>=workSeconds
 const target=(preparing?slot():cursor)*cycleSeconds+phase
 run.rewound=(run.rewound||0)+run.t-target
 run.t=target
 run.heldAt=Date.now()
 if(!preparing)delete run.preparedFor
}
const slot=()=>Math.floor(elapsed()/cycleSeconds)
// Keep physical numbering and saved history independent of the workout sequence.
function circuit(){
 return run?.route??(db.excluded?.length?db.order.filter(id=>!db.excluded.includes(id)):db.order)
}
function at(n){let a=run.anchors.findLast(x=>x.n<=n)||run.anchors[0];return circuit()[mod(a.index+n-a.n)]}
function skipped(n){return !!run?.skips?.[n]}
function upNext(){return elapsed()%cycleSeconds>=workSeconds}
function live(){return run?.started!=null}
function selectingNext(){return live()||upNext()}
function routeNext(index,delta=0){
 const n=slot(),dest=n+1,from=circuit().indexOf(at(n)),old=circuit().indexOf(at(dest))
 if(old===index)return
 const existing=run.anchors.find(x=>x.n===dest)
 const forward=mod(index-from-1)
 const prior=existing?.bypassed||0
 const bypassed=delta?clamp(prior+delta,0,circuit().length-1):forward<circuit().length/2?forward:0
 const missed=Array.from({length:bypassed},(_,j)=>circuit()[mod(from+1+j)])
 if(run.sets[dest]?.value!=null)(run.retained??=[]).push(run.sets[dest])
 delete run.sets[dest]
 run.anchors=run.anchors.filter(x=>x.n<dest)
 run.anchors.push({n:dest,index,bypassed,missed})
 for(const row of Object.values(run.sets).filter(r=>r.n>dest).sort((a,b)=>a.n-b.n)){
  if(at(row.n)!==idOf(row.key))run.anchors.push({n:row.n,index:circuit().indexOf(idOf(row.key))})
 }
 run.bypasses=run.anchors.flatMap(x=>(x.missed||[]).map(id=>({n:x.n,key:key(id)})))
 save()
}
function stationOffset(n){
 return n+run.anchors.reduce((s,a)=>s+(a.n<=n?a.bypassed||0:0),0)
}
function lapAt(n){
 return 1+Math.floor(stationOffset(n)/circuit().length)
}
function current(n){return run.sets[n]?.key||key(at(n))}
// Keep each ride as entered. Convert copies so charts and lists share one unit.
const meters={mi:1609.344,km:1000,m:1}
function inUnit(r,unit){
 if(types[idOf(r.key)]!=='distance'||r.unit===unit)return r
 const precision=unit==='m'?1:100
 const convert=v=>v==null?v:Math.round(v*meters[r.unit]/meters[unit]*precision)/precision
 return {...r,value:convert(r.value),distanceTarget:convert(r.distanceTarget),unit}
}
const records=k=>db.sessions.flatMap(s=>s.sets.filter(r=>r.key===k&&r.value!=null).map(r=>({...inUnit(r,db.unit),date:s.date})))
function notice(msg){$('toast')?.remove();let t=document.createElement('div');t.id='toast';t.textContent=msg;phone.append(t);clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>t.remove(),2600)}
function positionPanel(){
 if(!modal.open)return
 const area=$('work').getBoundingClientRect()
 Object.assign(modal.style,{left:area.left+'px',top:area.top+'px',width:area.width+'px',height:area.height+'px',maxHeight:area.height+'px'})
}
function updateHomeButton(open){
 const button=$('homeToggle')
 if(!button)return
 button.hidden=open&&modal.className==='homePage'
 $('workNav').classList.toggle('panelOpen',open)
}
function show(h,body,kind='',back='showHome()'){
 workoutSound.stopPreview()
 modal.className=kind
 const navigation=back==='showHome()'?'':ib(back,back==='closeBox()'?'close':'left',back==='closeBox()'?'Back to workout':'Back')
 const header=h?'<header><h2>'+h+'</h2>'+navigation+'</header>':''
 modal.innerHTML=header+body
 modal.setAttribute('aria-label',h||'Home')
 if(!modal.open)modal.show()
 modal.scrollTop=0
 $('work').inert=true
 updateHomeButton(true)
 positionPanel()
}
function closeBox(){
 workoutSound.stopPreview()
 if(modal.open){modal.close();firstVisit=false}
 if($('work'))$('work').inert=false
 updateHomeButton(false)
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&modal.open)closeBox()})
function readyOnly(){return run.ready&&!Object.keys(run.sets).length&&!run.retained?.length}
function home(){
 useCycle(db.cycleSeconds)
 view=null;drag=null
 // Older builds froze the enabled station list until the next workout.
 if(run?.route&&run.route.every(id=>db.order.includes(id))){
  applyExclusions(new Set(db.excluded))
  save()
 }
 if(!run){workoutSound.reset();wake?.release().catch(()=>{});wake=null}
 if(!run)startBox();else work()
 if(!persistent)notice('Temporary session — storage unavailable')
}
function homeLink(symbol,label,action){
 return btn(action,icon(symbol,21)+'<span class="fill">'+label+'</span>','item')
}
icons.history='M3 10A9 9 0 1 1 4 17M3 4V10H9M12 7V12L16 14'
icons.timer='M9 2H15M12 2V5M18 7L20 5M12 13L15 10M20 13A8 8 0 1 1 4 13A8 8 0 1 1 20 13'
icons.stations='M3 4H8V9H3Z M3 15H8V20H3Z M12 6.5H21 M12 17.5H21'
function showHome(){
 if(view!=null){view=null;draw()}
 const standalone=navigator.standalone||window.matchMedia('(display-mode: standalone)').matches
 const primary=readyOnly()?btn('chooseStart()',icon('grid',21)+'<span>Pick starting station</span>','homeWorkout'):
  btn('closeBox()','<img src="'+stationPhotos[at(livePage())]+'" alt=""><span class="fill">Back to workout<small>'+escapeText(title(current(livePage())))+'</small></span>','homeWorkout')
 const timing='<div class="item cycleSetting">'+icon('timer')+'<span class="fill">Cycle length</span>'+
  btn('adjustCycle(-1)','&minus;','','aria-label="Shorten cycle by one second"')+
  '<output id="cycleValue" aria-live="polite">'+cycleSeconds+' s</output>'+
  btn('adjustCycle(1)','+','','aria-label="Lengthen cycle by one second"')+'</div>'
 const links=homeLink('stations','Manage stations','manageStations()')+
  homeLink('chart','Progress','progress()')+homeLink('history','History','workoutHistory()')+
  homeLink('settings','Sound settings','workoutSound.panel()')+timing
 const tools=(standalone?'':homeLink('add','Add to Home Screen','installHelp()'))+
  homeLink('down','Export data','downloadData()')+
  homeLink('up','Import data','importData()')
 show('',primary+
  '<nav>'+links+'</nav><nav class="homeTools">'+tools+'</nav>','homePage')
}
// Keep the same station and elapsed seconds within it when the gym interval changes.
function rebaseCycle(t,from,to){
 return Math.floor(t/from)*to+Math.min(t%from,to-.001)
}
function adjustCycle(delta){
 const next=clamp(cycleSeconds+delta,minCycle,maxCycle)
 if(next===cycleSeconds)return
 const now=Date.now(),t=elapsed(),band=gymTime()
 syncResults(t)
 const target=rebaseCycle(t,cycleSeconds,next)
 if(holding())run.heldAt=now-(rebaseCycle(band,cycleSeconds,next)-target)*1000
 if(live())run.started=now
 run.rewound=(run.rewound||0)+t-target
 run.t=target
 useCycle(db.cycleSeconds=next)
 $('cycleValue').textContent=next+' s'
 save();draw()
}
function importData(){
 if(!readyOnly())return notice('Save or discard your workout before importing data')
 $('upload').click()
}
function installHelp(){
 const steps=list=>'<ol>'+list.map(step=>'<li>'+step+'</li>').join('')+'</ol>'
 const move=db.sessions.length?'<p>The iPhone app starts with an empty history. To keep your workouts, export your data here, then import it in the app.</p>':''
 show('Add to Home Screen','<h3>iPhone (Safari)</h3>'+steps(['Tap <b>≡</b> to the left of the address, then <b>Share</b>.','Tap <b>View More</b>, then <b>Add to Home Screen</b>.','Keep <b>Open as Web App</b> on, then tap <b>Add</b>.'])+
  move+
  '<h3>Android (Chrome)</h3>'+steps(['Tap the <b>⋮</b> menu.','Tap <b>Add to Home screen</b> and follow the prompts.']),'installPage')
}
function workoutHistory(expanded=-1,scroll=0){
 if(!db.sessions.length)return show('History','<p>Save your first workout to review it here, organized by date and lap.</p>','sessionHistory')
 const sessions=db.sessions.map((session,i)=>({session,i})).sort((a,b)=>b.session.date-a.session.date||b.i-a.i)
 const list=sessions.map(({session,i})=>{
  const date=new Date(session.date)
  const day=date.toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric',year:'numeric'})
  const time=date.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'})
  const count=session.sets.length
  return '<details data-session="'+i+'" '+(expanded===i?'open':'')+'><summary><span class="fill"><b>'+day+'</b><small>'+time+' · '+duration(session.seconds)+' · '+count+(count===1?' set':' sets')+'</small></span>'+icon('right',18)+'</summary><div></div></details>'
 }).join('')
 show('History',list,'sessionHistory')
 for(const details of modal.querySelectorAll('details')){
  const i=Number(details.dataset.session)
  const fill=()=>{
   if(!details.open||details.lastElementChild.childElementCount)return
   let lap
   details.lastElementChild.innerHTML=db.sessions[i].sets.map((r,j)=>{
    const heading=r.lap!==lap?'<h3>Lap '+r.lap+'</h3>':''
    lap=r.lap
    const effort=r.rating?'<small class="effort '+r.rating+'">'+effortLabel(r.rating,' ')+autoLabel(r)+'</small>':''
    return heading+btn('editHistorySet('+i+','+j+')','<span class="fill"><b>'+escapeText(r.stationTitle??title(r.key))+'</b><small>'+escapeText(describe(r))+'</small></span>'+effort+icon('right',15),'item')
   }).join('')||'<p>No sets logged</p>'
  }
  details.ontoggle=fill
  fill()
 }
 modal.scrollTop=scroll
}
function editHistorySet(i,j){
 const r=db.sessions[i].sets[j],id=idOf(r.key),scroll=modal.scrollTop
 const name=types[id]==='breaks'?'Breaks':types[id]==='distance'?'Distance ('+r.unit+')':'Reps'
 const value=r.fivePlus?'5+':r.value
 const weight=loaded(r.key)?configRow(r.key,'load','Weight',r.load??defaultLoad(r.key),1,999,''):''
 const effort=['Easy','Good','Hard'].map(v=>btn('setHistoryEffort(this)',effortLabel(v,' '),'','data-rating="'+v+'" aria-pressed="'+(r.rating===v)+'"')).join('')
 show(escapeText(r.stationTitle??title(r.key)),weight+'<label>'+name+'<input id="pastResult" value="'+escapeText(value)+'" inputmode="'+(types[id]==='distance'?'decimal':'text')+'"></label>'+
  '<div class="pastEffort">'+effort+'</div><p id="err" class="danger" role="alert"></p>'+
  btn('saveHistorySet('+i+','+j+','+scroll+')','Save changes','primary'),'historyEdit','workoutHistory('+i+','+scroll+')')
}
function setHistoryEffort(button){
 const selected=button.getAttribute('aria-pressed')==='true'
 for(const child of button.parentNode.children)child.setAttribute('aria-pressed',String(child===button&&!selected))
}
function saveHistorySet(i,j,scroll){
 const r=db.sessions[i].sets[j],id=idOf(r.key),raw=$('pastResult').value.trim().replace(',','.')
 const fivePlus=types[id]==='breaks'&&raw==='5+',range=isRep(r.key)&&repRange(raw)
 const value=fivePlus?5:range?raw:Number(raw)
 if(!range&&(!/^\d+(\.\d+)?$/.test(fivePlus?'5':raw)||value>99999||(types[id]!=='distance'&&!Number.isInteger(value)))){
  $('err').textContent='Check the result and try again.'
  return
 }
 if(types[id]==='distance'&&r.unit==='mi'&&!Number.isInteger(value*10)){
  $('err').textContent='Enter miles in tenths.';return
 }
 if(loaded(r.key)){
  const pin=Number($('load').value)
  if(!validLoad(r.key,pin)){$('err').textContent=loadError(r.key);return}
  r.load=pin
 }
 r.value=value
 if(fivePlus)r.fivePlus=true
 else delete r.fivePlus
 r.rating=modal.querySelector('[data-rating][aria-pressed="true"]')?.dataset.rating??null
 r.manual=true
 r.autofilled=false
 save();draw();workoutHistory(i,scroll)
}
function startBox(){
 const index=startIndex()
 run=db.active={date:Date.now(),started:null,ready:true,awaitingPlay:true,t:0,anchors:[{n:0,index}],sets:{},loads:{}}
 save();view=null;work()
}
async function stayAwake(){if(screen==='work'&&run&&!run.ready&&navigator.wakeLock&&(!wake||wake.released))try{wake=await navigator.wakeLock.request('screen')}catch{}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden){adoptStored();stayAwake()}})
function loopPosition(index){
 const row=Math.min(index+1,db.order.length-index)
 return 'style="grid-area:'+row+'/'+(index<db.order.length/2?1:2)+'"'
}
function stationHeading(id){
 const k=key(id)
 return '<span>'+stationNumber(k)+'</span><b>'+escapeText(stationName(k)).replace(' ','<br>')+'</b><img src="'+stationPhotos[id]+'" alt="">'
}
function startIndex(){
 const route=circuit()
 return Math.max(0,route.indexOf(db.lastStart))
}
function chooseStart(){
 if(!run.ready)return
 const selected=at(slot()),route=circuit()
 const rows=db.order.map((id,index)=>{
  const j=route.indexOf(id)
  if(j<0)return btn('enableAndStart('+id+')',stationHeading(id),'jumpTile inactiveStart',loopPosition(index)+' aria-label="Enable and start at '+escapeText(title(key(id)))+'"')
  const active=id===selected
  return btn('jump('+j+')',stationHeading(id),'jumpTile'+(active?' chosen':''),loopPosition(index)+(active?' aria-current="true"':''))
 }).join('')
 show('Pick starting station','<div class="jumpGrid">'+rows+'</div>','jumpPanel',modal.open?'showHome()':'closeBox()')
 modal.querySelector('.chosen')?.scrollIntoView({block:'nearest'})
}
function enableAndStart(id){
 if(!run.ready||!db.excluded?.includes(id))return
 const station=at(0)
 if(run.sets[0]?.value!=null&&!confirm('Replace the logged set in this interval?'))return
 db.excluded=db.excluded.filter(v=>v!==id)
 resetCircuit(station)
 delete run.sets[0]
 jump(circuit().indexOf(id))
 notice(stationName(key(id))+' enabled')
}
function goalText(id){
 if(types[id]==='distance')return bikeGoal(db.unit)+' '+db.unit
 return isRep(key(id))?pref(key(id)).target+' reps':'60 sec'
}
function stationSection(id,j){
 const off=db.excluded?.includes(id),remembered=!off&&db.lastStart===id
 const name=escapeText(title(key(id)))
 const editable=isRep(key(id))||types[id]==='distance'
 const step=d=>btn('adjustGoal('+id+','+d+')',d<0?'−':'+','goalStep','aria-label="'+(d<0?'Decrease':'Increase')+' goal for '+name+'"')
 const goal='<small>Goal</small><strong id="goal'+id+'">'+goalText(id)+'</strong>'
 const control=editable?btn('stationDetails('+id+')',goal,'goalText','aria-label="Edit settings for '+name+'"')+step(-1)+step(1):'<div class="goalText">'+goal+'</div>'
 const enabled='<label class="toggleStation"><input type="checkbox" aria-label="Enabled for '+name+'" onchange="toggleStation('+id+',this)" '+(off?'':'checked')+'>'+(off?'Disabled':'Enabled')+'</label>'
 return '<section aria-label="'+name+'" class="stationSection'+(off?' excluded':'')+(remembered?' remembered':'')+'" '+loopPosition(j)+'><div class="jumpTile">'+stationHeading(id)+'</div><div class="goalControls">'+control+'</div><div class="stationFlags">'+enabled+'</div></section>'
}
function manageStations(scroll=0){
 const rows=db.order.map(stationSection).join('')
 show('Manage stations','<div class="pick stationGrid">'+rows+'</div>','managePanel')
 modal.querySelector('.pick').scrollTop=scroll
}
function adjustGoal(id,d){
 const k=key(id)
 if(types[id]==='distance'){
  const value=bikeAdjust(bikeGoal(db.unit),d,db.unit)
  ;(db.bikeTargets??={})[db.unit]=value
 }else if(isRep(k)){
  const p=pref(k)
  p.target=clamp(p.target+d,5,40)
 }
 $('goal'+id).textContent=goalText(id)
 save();draw()
}
function toggleStation(id,input){
 const excluded=new Set(db.excluded)
 const enable=excluded.has(id)
 if(enable)excluded.delete(id)
 else excluded.add(id)
 if(excluded.size===db.order.length){
  if(input)input.checked=true
  return notice('Keep at least one station enabled')
 }
 applyExclusions(excluded)
 save();draw();manageStations(modal.querySelector('.pick').scrollTop)
}
function applyExclusions(excluded){
 const station=at(0),ready=readyOnly()
 if(!ready)syncResults(elapsed())
 const n=slot(),active=at(n),oldNext=at(n+1),prior=circuit()
 if(!ready)for(const row of Object.values(run.sets)){
  if(row.n<=n)row.lap??=lapAt(row.n)
 }
 delete run.route
 db.excluded=[...excluded]
 if(excluded.has(db.lastStart))delete db.lastStart
 if(ready)resetCircuit(excluded.has(station)?circuit()[startIndex()]:station)
 else {
  const route=circuit()
  const successor=id=>route.find(v=>db.order.indexOf(v)>db.order.indexOf(id))??route[0]
  const replacing=!route.includes(active)
  // During a transition the successor belongs to the next slot, not this one.
  let index=route.indexOf(active)
  if(replacing)index=mod(route.indexOf(successor(active))-Number(upNext()))
  // Remap by permanent ID. Completed sets keep their original station and lap.
  const past=run.anchors.filter(a=>a.n<=n)
  for(const a of past){
   const machine=prior[a.index]
   a.index=route.indexOf(route.includes(machine)?machine:successor(machine))
  }
  const here=past.find(a=>a.n===n)
  if(here)here.index=index
  else past.push({n,index})
  const override=run.anchors.find(a=>a.n===n+1)
  if(!replacing&&override&&route.includes(oldNext))past.push({...override,index:route.indexOf(oldNext)})
  run.anchors=past
  if(replacing){
   commitDraft()
   if(upNext())run.preparedFor=n+1
   run.autoNext=n+1
  }
  for(const row of Object.values(run.sets)){
   if(row.n<n||idOf(row.key)===at(row.n))continue
   if(row.value!=null)(run.retained??=[]).push(row)
   delete run.sets[row.n]
  }
  view=null
 }
}
function resetCircuit(station){
 delete run.route
 const index=circuit().indexOf(station)
 const next=circuit().find(id=>db.order.indexOf(id)>db.order.indexOf(station))
 run.anchors=[{n:0,index:index>=0?index:Math.max(0,circuit().indexOf(next))}]
 view=null
}
function stationDetails(id){
 const scroll=modal.querySelector('.pick').scrollTop
 const k=key(id),p=pref(k)
 const reps=isRep(k)?configRow(k,'target','Goal',p.target,5,40,'reps'):''
 const weight=loaded(k)?configRow(k,'load','Weight',p.load,1,999,'')+configRow(k,'step','Weight increment',p.step,1,100,stepUnit(k,p.step)):''
 const bike=types[id]==='distance'?'<div class="distanceGoal"><label>Distance goal<input id="distanceGoal" inputmode="decimal" value="'+bikeGoal(db.unit)+'"></label><div class="pair" id="units">'+['mi','km','m'].map(u=>btn('pickUnit(this)',u,u===db.unit?'on':'soft')).join('')+'</div></div>':''
 const back='manageStations('+scroll+')'
 show(title(k),'<div class="stationOptions">'+reps+weight+bike+'<p id="err" class="danger" role="alert"></p>'+btn('applySettings('+id+','+scroll+')','Save','primary')+'</div>','manageDetails',back)
}
function pickUnit(button){
 if(button.classList.contains('on'))return
 for(const v of button.parentNode.children)v.className=v===button?'on':'soft'
 $('distanceGoal').value=bikeGoal(button.textContent)
}
function applySettings(id,scroll){
 const k=key(id),p=pref(k),t=+$('target')?.value,l=+$('load')?.value,step=+$('step')?.value
 const ready=readyOnly()
 const valid=(v,max)=>Number.isInteger(v)&&v>=1&&v<=max
 if(isRep(k)&&(!valid(t,40)||t<5)){ $('err').textContent='Choose 5 to 40 reps.';return }
 if(loaded(k)&&!validLoad(k,l)){$('err').textContent=loadError(k);return}
 if(loaded(k)&&(!valid(step,100)||step%(poundStack(k)?.step??1))){$('err').textContent=poundStack(k)?'Use multiples of '+poundStack(k).step+' lb up to 100 lb.':'Choose an increment from 1 to 100.';return}
 if(types[id]==='distance'){
  const distance=Number($('distanceGoal').value.replace(',','.'))
  if(!(distance>0&&distance<=99999)){$('err').textContent='Enter a positive distance up to 99999.';return}
  const unit=$('units').querySelector('.on').textContent
  if(unit==='mi'&&!Number.isInteger(distance*10)){$('err').textContent='Enter miles in tenths.';return}
  db.unit=unit
  ;(db.bikeTargets??={})[db.unit]=distance
 }
 if(isRep(k))p.target=t
 if(loaded(k)&&p.load!==l){
  p.load=l
  delete run.loads[k]
  if(!ready&&loggedSets().some(r=>r.key===k))(run.manualLoads??={})[k]=true
 }
 if(loaded(k))p.step=step
 save();draw();manageStations(scroll)
}
function stepUnit(k,v){return poundStack(k)?'lb':loadName(k).toLowerCase()+(v===1?'':'s')}
function configRow(k,id,name,value,min,max,unit){
 const stack=id==='target'?null:poundStack(k)
 if(stack){
  min=id==='load'?stack.min:stack.step
  max=id==='load'?stack.max:Math.floor(max/stack.step)*stack.step
  unit='lb'
 }
 const pin=id==='load'&&!stack, info=stackInfo(k,value)
 const input='<input id="'+id+'" type="text" inputmode="numeric" aria-label="'+name+'" maxlength="'+String(max).length+'" data-min="'+min+'" data-max="'+max+'" data-key="'+k+'" value="'+value+'" onfocus="this.select()" oninput="adjustConfig(this,0)">'
 const val=pin?'<span class="pinBadge"><span>'+loadName(k)+'</span>'+input+'</span><small class="pinWeight">'+info.weight+'</small>':input+' '+unit
 const button=d=>btn('adjustConfig(document.getElementById(&quot;'+id+'&quot;),'+d+')',d<0?'−':'+','adjustButton','aria-label="'+(d<0?'Decrease ':'Increase ')+name+'"')
 return '<div class="configRow"><label class="'+(pin?'pinField':'')+'" data-band="'+info.band+'"><span class="metricName">'+name+'</span><span class="configValue">'+val+'</span></label>'+button(-1)+button(1)+'</div>'
}
function adjustConfig(field,delta){
 const {min,max,key}=field.dataset
 field.value=field.value.replace(/[^0-9]/g,'')
 const step=field.id==='target'?1:poundStack(key)?.step??1
 if(delta)field.value=clamp(+min+(Math.round(((+field.value||+min)-min)/step)+delta)*step,+min,+max)
 if(field.id==='load')refreshPin(field,key,+field.value)
 if(field.id==='step')field.nextSibling.textContent=' '+stepUnit(key,+field.value)
}

function jump(index,direction=0,offset=0){
if(selectingNext()&&!run.ready){
 routeNext(index,direction)
 view=null;closeBox()
 if(screen!=='work')work()
 else draw(livePage()>slot()?'both':'',direction||1)
 return
}
const following=false
const n=slot()+(following?1:0)
if(at(n)!==circuit()[index]){
if(run.sets[n]?.value!=null&&!confirm('Replace the logged set in this interval? Swipe back to edit earlier sets.')){draw();return}
if(run.skips)delete run.skips[n];delete run.sets[n];run.anchors=run.anchors.filter(a=>a.n<n);run.anchors.push({n,index});for(let row of Object.values(run.sets).filter(r=>r.n>n).sort((a,b)=>a.n-b.n)){if(at(row.n)!==idOf(row.key))run.anchors.push({n:row.n,index:circuit().indexOf(idOf(row.key))})}save()
}
view=null
if(run.ready)firstVisit=false
if(direction){draw('both',direction,offset)}else work()
}
function move(d,offset=0){jump(mod(circuit().indexOf(at(slot()+(selectingNext()?1:0)))+d),d,offset)}
function loggedSets(){
 return [...(run.retained||[]),...Object.values(run.sets)].filter(r=>r.value!=null)
}
function adjacent(d){
 const shown=livePage()
 let next=(view??shown)+d
 // Before the first recorded interval, browse the previous machine around the loop.
 if(slot()===0&&circuit().length>1)next=mod(next)
 return next===shown?null:next
}
function viewPage(target,d=1,offset=0){
 view=target
 draw('both',d,offset)
}
function keepSet(n,k=current(n)){
 return run.sets[n]??={n,key:k,...(types[idOf(k)]==='distance'?{distanceTarget:bikeGoal(db.unit)}:{}),load:loadFor(k),target:pref(k).target,unit:db.unit,rating:null,value:null}
}
// Only elapsed work creates a draft. Seeking never fills intervening slots.
function beginAuto(t){
 run.autoNext=Math.floor(t/cycleSeconds)+(t%cycleSeconds>=workSeconds?1:0)
 delete run.draft
}
function repEffort(value,target){
 return plotValue(value)<target?'Hard':'Good'
}
function resultAt(n){
 const r=run.sets[n]
 if(!r||run.draft!==n||r.cleared||!isRep(r.key))return r
 const value=r.value??r.target
 return {...r,value,rating:r.manual?r.rating:repEffort(value,r.target),
  autofilled:r.value==null&&!r.manual}
}
function commitDraft(){
 const n=run.draft
 if(n==null)return
 const r=resultAt(n)
 if(r&&!skipped(n))run.sets[n]=r
 delete run.draft
}
function syncResults(t){
 if(!live()||run.ready)return
 const n=Math.floor(t/cycleSeconds),transition=t%cycleSeconds>=workSeconds
 run.autoNext??=Math.floor(run.t/cycleSeconds)
 if(run.autoNext>n||run.autoNext===n&&(!transition||run.draft===n))return
 // Catch up on completed stations after screen lock without duplicating results.
 for(;run.autoNext<=n;run.autoNext++){
  const i=run.autoNext
  if(i===n&&!transition)break
  if(!skipped(i)){
   const r=keepSet(i)
   r.visited=true
   if(isRep(r.key)&&!r.cleared&&r.autofilled==null)run.draft=i
  }
  if(i===n){if(run.draft!==i)run.autoNext++;break}
  commitDraft()
 }
 save()
}
function loadFor(k){if(!loaded(k))return null;return (Object.hasOwn(run.loads,k)?run.loads[k]:pref(k).load)??defaultLoad(k)}
if(run)for(const r of Object.values(run.sets))r.load??=loadFor(r.key)
const effortColors={Easy:'#2864b8',Good:'#107858',Hard:'#c6343e',Unrated:'#858583'}
function lapSeries(k,lap,n=null,unit=db.unit){
 const compact=n!=null,rows=compact?db.sessions.slice(-7):db.sessions
 function point(sets,date,today=false){
  const matches=sets.filter(r=>r.key===k&&r.value!=null&&(r.lap??1)===lap).map(r=>inUnit(r,unit))
  const r=today?matches.find(x=>x.n===n)??matches.at(-1):matches.at(-1)
  return {date,today,r:r??null,value:r?(loaded(k)?r.load:plotValue(r.value)):null}
 }
 const series=rows.map(s=>point(s.sets,s.date))
 if(compact){
  const recent=[...(run.retained||[]),...Object.values(run.sets)].map(r=>({...r,lap:r.lap??lapAt(r.n)}))
  const now=point(recent,run.date,true)
  // Preview the setup without creating a logged set.
  if(n>=slot()&&now.r?.n!==n){
   const draft=run.sets[n]?.key===k?run.sets[n]:null
   const value=loaded(k)?draft?.load??loadFor(k):types[idOf(k)]==='distance'?draft?.distanceTarget??bikeGoal(unit):types[idOf(k)]==='breaks'?0:draft?.target??pref(k).target
   now.r={key:k,value:null,rating:draft?.rating??null}
   now.value=value
   now.planned=true
  }
  series.push(now)
 }
 return series
}
const lowestRep=goal=>Math.max(1,goal-5)
function repButton(value,goal){
 if(value==null)return null
 if(repRange(value))return value[0]==='<'?'<'+lowestRep(goal):'>'+goal
 return value<lowestRep(goal)?'<'+lowestRep(goal):value>goal?'>'+goal:value
}
function updateSetTarget(r,goal){
 // Range choices follow the keypad. Keep exact counts for history.
 if(repRange(r.value))r.value=repButton(r.value,goal)
 r.target=goal
}
function repColorClass(value,goal){
 const count=plotValue(value)
 return count<goal?'repBelow':count>goal?'repAbove':'repMet'
}
function missedGoal(value,goal){
 if(value==null||goal==null)return false
 if(repRange(value))return value[0]==='<'&&Number(value.slice(1))<=goal
 return value<goal
}
function lapGraph(k,lap,n=null){
 const compact=n!=null,id=idOf(k),unit=(compact&&run.sets[n]?.unit)||db.unit
 const rows=lapSeries(k,lap,n,unit).filter(row=>row.value!=null)
 const empty=compact&&!rows.some(row=>!row.planned)
 const currentGoal=isRep(k)?pref(k).target:types[id]==='distance'?bikeGoal(unit):null
 const values=rows.filter(a=>a.value!=null).map(a=>a.value)
 const lbs=!!stackLabels[id]?.lb&&values.every(v=>stackInfo(k,v).weight)
 const metric=loaded(k)?'Weight':types[id]==='breaks'?'Breaks':types[id]==='distance'?'Distance':'Reps'
 const convert=v=>lbs?stackInfo(k,v).weight:loaded(k)?loadText(k,v):types[id]==='distance'?(unit==='m'?v:v.toFixed(unit==='mi'?1:2))+' '+unit:v
 const top=compact?19:32,bottom=compact?83:106
 const height=compact?100:160
 const width=compact?346:Math.max(244,rows.length*56),left=compact?(types[id]==='breaks'?66:types[id]==='distance'?62:loaded(k)?52:32):0
 const lo=values.reduce((a,b)=>Math.min(a,b),Infinity),hi=values.reduce((a,b)=>Math.max(a,b),-Infinity)
 let parts=[],links=[],labels=[],prior=null
 const text=(x,y,v,size=12,color='#685f5a',anchor='middle',weight=500)=>'<text x="'+x+'" y="'+y+'" fill="'+color+'" font-size="'+size+'" text-anchor="'+anchor+'" font-weight="'+weight+'">'+escapeText(v)+'</text>'
 const slots=compact?Math.max(4,rows.length):Math.max(1,rows.length)
 const step=(width-left)/slots
 let low=lo,high=hi
 function yFor(value){
  if(high===low)return (top+bottom)/2
  const fraction=(value-low)/(high-low)
  return types[id]==='breaks'?top+(bottom-top)*fraction:bottom-(bottom-top)*fraction
 }
 if(compact){
  const stack=poundStack(k)
  const quantum=types[id]==='distance'?bikeStep(unit):stack?.step??1
  const offset=stack?.min??0
  const floor=loaded(k)&&!stack?1:0
  const ceiling=stack?(stack.max-offset)/quantum:lbs?stackLabels[id].lb.length:types[id]==='breaks'&&(!values.length||hi<=5)?5:Infinity
  const center=types[id]==='distance'?bikeGoal(unit):isRep(k)&&!loaded(k)?pref(k).target:floor+2
  const first=values.length?Math.floor(bikeNumber((lo-offset)/quantum)):Math.round(center/quantum)
  const last=values.length?Math.ceil(bikeNumber((hi-offset)/quantum)):first
  const stride=types[id]==='breaks'&&ceiling===5?1:Math.max(1,Math.ceil((last-first)/3))
  const count=Math.min(ceiling-floor,Math.max(4,Math.ceil((last-first)/stride)+2))
  const span=Math.min(count*stride,ceiling-floor)
  const start=Math.max(floor,Math.min(ceiling-span,Math.floor((first+last-span)/2)))
  low=bikeNumber(offset+start*quantum)
  high=bikeNumber(offset+(start+span)*quantum)
  const ticks=Array.from({length:count+1},(_,i)=>bikeNumber(offset+(start+Math.round(i*span/count))*quantum))
  for(const tick of ticks){
   const y=yFor(tick)
   const tickLabel=types[id]==='breaks'?(tick===5&&rows.some(a=>a.r?.fivePlus)?'5+':tick)+(tick===1?' break':' breaks'):convert(tick)
   parts.push(text(left-7,y+4,tickLabel,types[id]!=='breaks'&&String(tickLabel).length>7?10:12,'#70675e','end'))
   links.push('<path d="M'+left+' '+y+'H'+width+'" stroke="#e2dbd3" stroke-width="1"/>')
  }
 }
 for(let j=0;j<rows.length;j++){
  if(empty)break
  const {date,today,r,value,planned}=rows[j],x=left+step*(slots-rows.length+j+.5)
  if(today&&!compact)links.unshift('<rect x="'+(x-step*.48)+'" y="8" width="'+step*.96+'" height="'+(height-13)+'" fill="#ffac57" fill-opacity=".18"/>')
  if(!compact)parts.push(text(x,height-5,dateText(date),11))
  const y=yFor(value)
  const rate=r.rating||'Unrated',color=effortColors[rate]||effortColors.Unrated
  let v=!loaded(k)&&repRange(r.value)?r.value:r.fivePlus?'5+':convert(value)
  if(compact&&typeof v==='number'&&String(v).length>5)v=+v.toPrecision(3)
  const caption=planned?'Today, '+(loaded(k)?'selected weight ':'goal ')+v+' '+(loaded(k)?'':metric)+', '+rate:(today?'Today':dateText(date))+', '+describe(r)+(isRep(k)?' of '+r.target+' reps':'')+', '+rate+autoLabel(r)
  labels.push(caption)
  if(prior)links.push('<path d="M'+prior.x+' '+prior.y+'L'+x+' '+y+'" stroke="#aaa097" stroke-width="1.8" fill="none"/>')
  const goal=isRep(k)?r.target:types[id]==='distance'?r.distanceTarget:null
  const missed=!planned&&missedGoal(r.value,goal)
  const result=planned?'–':r.fivePlus?'5+':String(r.value)
  const font=Math.min(17,(step-5)/(.65*result.length))
  const ink=planned||!r.rating?'#625d57':color
  const mark=`<text x="${x}" y="${y+font*.35}" font-size="${font}" font-weight="900" text-anchor="middle" fill="${ink}" paint-order="stroke" stroke="${compact?'var(--station)':'#fffcf8'}" stroke-width="4" stroke-linejoin="round">${escapeText(result)}</text>`
  parts.push('<g><title>'+escapeText(caption+(missed?', goal missed':''))+'</title>'+mark+(!compact&&loaded(k)?text(x,y-12,v,String(v).length>4?11:13,'#322b27','middle',650):'')+'</g>')
  if(!compact&&id!==17&&!planned&&!today&&goal!=null&&goal!==currentGoal){
   const note=String(goal)
   parts.push(text(x,y+18,note,12,'#665748').replace('<text ','<text paint-order="stroke" stroke="#fffcf8" stroke-width="3" '))
  }
  prior={x,y}
 }
 if(empty){
  labels.push('Get going!')
  const tilt='translate('+((left+width)/2)+' 51) rotate(-9)'
  parts.push('<rect x="-61" y="-14" width="122" height="28" transform="'+tilt+'" fill="var(--station)"/>',
   '<text class="startPrompt" y="6" text-anchor="middle" transform="'+tilt+'">Get going!</text>')
 }
 const svg='<svg role="img" preserveAspectRatio="xMidYMax meet" aria-label="'+escapeText('Lap '+lap+', '+metric+'. '+labels.join('. '))+'" viewBox="0 0 '+width+' '+height+'" style="min-width:'+(compact?'0':width)+'px">'+links.join('')+parts.join('')+'</svg>'
 if(compact)return '<div class="lapGraph"><span class="historyLabel">History</span>'+svg+'</div>'
 return '<div class="plotWrap"><b>'+metric+'</b><div class="plotScroll">'+svg+'</div></div>'
}
function refreshGraph(field,n){
 const box=field.closest('.stationPage')?.querySelector('.lapGraph')
 if(box&&n===(displayedSlot()))box.outerHTML=lapGraph(current(n),lapAt(n),n)
}

function work(){
drag=null;closeBox();screen='work'
phone.innerHTML=`<div class="timerBar"><header class="row" id="workNav">
 <button class="ico" id="homeToggle" aria-label="Home" aria-controls="modal" onclick="showHome()">${icon('home')}</button>
 <div class="clockReadout"><b id="counter"></b></div>
 <div id="pace"><svg id="wave" style="overflow:visible"><svg width="100%" height="100%" viewBox="0 0 200 48" preserveAspectRatio="none"><path id="curve" stroke="#ffc593" stroke-width="2.6" fill="none"/><path d="M100 1V47" stroke="#ffffff55"/></svg><circle id="dot" cx="50%" r="6" fill="#ff893d"/></svg> ${btn('finishBox()','Finish','finishWorkout','aria-label="Finish workout"')}<button id="backLive" class="returnLive" onclick="closeBox();viewPage(null,view<=slot()?1:-1)" hidden>Return to <strong id="returnStation"></strong></button></div>${workoutSound.button()}<button id="pause" onclick="toggleClock()"></button>

</header>
<div id="track" role="slider" aria-label="Circuit time in seconds" tabindex="0" aria-valuemin="0" aria-valuemax="86400"><div id="belt"></div><div id="ticks"></div></div>
<div id="lapJump" role="slider" aria-label="Jump to station" tabindex="0" aria-valuemin="1"><div id="lapLabels"></div><div id="jumpPreview" hidden></div></div>
</div><main id="work"></main>`
draw();bindSwipe($('work'));bindTracker();stayAwake()
let tr=$('track')
tr.onpointerdown=e=>{
 if(drag||e.button>0)return
 tr.setPointerCapture(e.pointerId)
 if(live()){beginRoute(e);return}
 alignHold()
 drag={x:e.clientX,t:elapsed(),id:e.pointerId,offset:run.rewound||0}
}
tr.onpointermove=e=>{
 if(!drag||e.pointerId!==drag.id)return
 if(drag.route){moveRoute(e);return}
 scrubTo(clamp(drag.t+(drag.x-e.clientX)/scale(),0,86399))
 run.rewound=drag.offset+drag.t-run.t
}
tr.onpointerup=e=>finishDrag(e,false)
tr.onpointercancel=e=>finishDrag(e,true)
tr.onlostpointercapture=e=>finishDrag(e,false)
tr.onkeydown=e=>{
 if(drag||!['ArrowRight','ArrowLeft'].includes(e.key))return
 e.preventDefault()
 let d=e.key==='ArrowRight'?1:-1
 if(live()){commitRoute(d,0);return}
 alignHold()
 const time=elapsed(),target=clamp(time+d,0,86399)
 run.rewound=(run.rewound||0)+time-target;scrubTo(target);save();draw()
}
}
function trackerOrder(){return [...new Set([...db.order,...circuit()])]}
function jumpFromTracker(id){
 const index=circuit().indexOf(id)
 if(index<0){notice(title(key(id))+' is disabled');return}
 if(modal.open&&modal.className==='finishPage')return
 if(run.ready){jump(index);return}
 const n=slot()
 if(live()&&!upNext()){
  // Browse the nearest occurrence without changing the clock or the route.
  const shown=displayedSlot(),size=circuit().length
  for(let distance=0;distance<=size;distance++){
   for(const target of [n+distance,n-distance]){
    // Completed intervals keep their original machine when the route changes.
    if(target<0||idOf(current(target))!==id)continue
    closeBox()
    viewPage(target===livePage()?null:target,target<shown?-1:1)
    return
   }
  }
  notice('Station unavailable in this lap')
  return
 }
 view=null
 closeBox()
 if(id===at(n)){delete run.preparedFor;draw();return}
 // Route the selected machine into the next slot without inventing any sets.
 syncResults(elapsed())
 routeNext(index)
 if(upNext()){
  // Keep the completed result editable until the next work bell.
  run.preparedFor=n+1
  save();draw('both')
 }else skipStation(n)
}
function bindTracker(){
 const zone=$('lapJump'),strip=$('lapLabels'),label=$('jumpPreview')
 function preview(col){
  const id=trackerOrder()[col]
  strip.querySelectorAll('.aim').forEach(el=>el.classList.remove('aim'))
  for(const row of strip.children)row.children[col]?.classList.add('aim')
  label.textContent=title(key(id))+(circuit().includes(id)?'':' · Disabled')
  label.hidden=false
  zone.setAttribute('aria-valuenow',col+1)
  zone.setAttribute('aria-valuetext',label.textContent)
  return id
 }
 function point(e){
  const rect=strip.getBoundingClientRect(),size=trackerOrder().length
  const gap=parseFloat(getComputedStyle(strip.firstElementChild).columnGap)||0
  const col=clamp(Math.floor((e.clientX-rect.left+gap/2)*size/(rect.width+gap)),0,size-1)
  drag.station=preview(col)
 }
 zone.onpointerdown=e=>{
  if(drag||e.button!==0||modal.open&&modal.className==='finishPage')return
  e.preventDefault()
  zone.setPointerCapture(e.pointerId)
  drag={tracker:true,id:e.pointerId}
  point(e)
 }
 zone.onpointermove=e=>{if(drag?.tracker&&drag.id===e.pointerId)point(e)}
 function release(e,cancel){
  if(!drag?.tracker||drag.id!==e.pointerId)return
  const rect=zone.getBoundingClientRect()
  if(!cancel)point(e)
  const id=drag.station
  drag=null
  label.hidden=true
  renderLap(slot())
  if(!cancel&&e.clientY>=rect.top-48&&e.clientY<=rect.bottom+48)jumpFromTracker(id)
 }
 zone.onpointerup=e=>release(e,false)
 zone.onpointercancel=zone.onlostpointercapture=e=>release(e,true)
 zone.onkeydown=e=>{
  if(drag||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return
  e.preventDefault()
  const route=circuit(),i=route.indexOf(idOf(current(displayedSlot())))
  jumpFromTracker(route[e.key==='Home'?0:e.key==='End'?route.length-1:mod(i+(e.key==='ArrowRight'?1:-1))])
 }
}
function scrubTo(target){
 // Keep the starting picker and setup controls usable while syncing the clock.
 if(!modal.open)run.ready=false
 run.t=target
 if(modal.open&&modal.className==='jumpPanel'){
  const selected=db.order.indexOf(at(slot()))
  modal.querySelectorAll('.jumpTile').forEach((tile,i)=>{
   tile.classList.toggle('chosen',i===selected)
   if(i===selected)tile.setAttribute('aria-current','true')
   else tile.removeAttribute('aria-current')
  })
 }
}
function beginRoute(e){
 drag={route:true,n:slot(),x:e.clientX,dx:0,id:e.pointerId,start:e.timeStamp}
}
// Preview and release must agree, including a swipe back past the current station.
function routeSteps(dx){
 const width=cycleSeconds*scale(),distance=Math.abs(dx)
 return distance<Math.min(34,width*.28)?0:-Math.sign(dx)*Math.max(1,Math.round(distance/width))
}
function routeDestination(n,d){
 const route=circuit(),active=route.indexOf(at(n)),step=Math.sign(d)
 let index=route.indexOf(at(n+1)),delta=d
 for(let i=0;i<Math.abs(d);i++){
  index=mod(index+step,route.length)
  if(index===active){
   index=mod(index+step,route.length)
   delta+=step
  }
 }
 return {index,delta,id:route[index]}
}
function moveRoute(e){
 if(!drag?.route||drag.id!==e.pointerId)return
 drag.dx=clamp(e.clientX-drag.x,-3*cycleSeconds*scale(),3*cycleSeconds*scale())
 let strip=$('future')
 if(strip)strip.style.transform='translateX('+drag.dx+'px)'
}
function finishDrag(e,cancel){
 if(!drag||(e&&e.pointerId!==drag.id))return
 let g=drag;drag=null
 if(!g.route){save();draw();return}
 if(e&&!cancel)g.dx=clamp(e.clientX-g.x,-3*cycleSeconds*scale(),3*cycleSeconds*scale())
 if(g.n!==slot()||!live()){belt();return}
 const d=cancel?0:routeSteps(g.dx)
 commitRoute(d,g.dx)
}
function commitRoute(d,dx){
 if(d){
  const now=slot()
  const previewKey=view!=null&&view>now?current(view):null
  const {index,delta}=routeDestination(now,d)
  routeNext(index,delta===d?d:0)
  if(previewKey!==null){
   // A timeline edit changes interval numbers. Follow the machine across lap boundaries.
   view=null
   for(let i=now+1;i<=now+circuit().length;i++){
    if(current(i)!==previewKey)continue
    if(i!==livePage())view=i
    break
   }
   draw()
  }else if(livePage()>now&&view==null)draw('both',Math.sign(d))
  else belt()
  d=delta
 }
 const strip=$('future')
 if(!strip)return
 strip.style.transform=''
 if(strip.animate&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  strip.animate([{transform:'translateX('+(dx+d*cycleSeconds*scale())+'px)'},{transform:'translateX(0)'}],{duration:240,easing:'cubic-bezier(.2,.68,.25,1)'})
}
function repControl(n,v){
 const act='stepTarget('+n+','
 return '<div class="step repGoal">'+btn(act+'-1)','−','','aria-label="Decrease target reps"')+'<label><span class="metricName">Goal</span><input aria-label="Target reps" type="text" inputmode="numeric" maxlength="2" autocomplete="off" enterkeyhint="done" value="'+v+'" onfocus="this.select()" onclick="this.select()" oninput="typeTarget(this,'+n+')" onblur="this.value=this.dataset.valid??this.defaultValue" onkeydown="if(event.key===&quot;Enter&quot;)this.blur()"> reps</label>'+btn(act+'1)','+','','aria-label="Increase target reps"')+'</div>'
}
function setTarget(n,v){
 const k=current(n),past=view!=null&&n<=slot()
 if(!isRep(k)||!Number.isInteger(v)||v<5||v>40)return
 if(!past){
  if(n>slot()&&current(slot())===k)keepSet(slot(),k)
  pref(k).target=v
 }
 const r=past?keepSet(n,k):run.sets[n]
 if(r)updateSetTarget(r,v)
 save()
}
function stepTarget(n,d){
 setTarget(n,clamp((run.sets[n]?.target??pref(current(n)).target)+d,5,40))
 draw()
}
function typeTarget(field,n){
 field.value=field.value.replace(/[^0-9]/g,'').slice(0,2)
 const v=+field.value
 if(v<5||v>40)return
 field.dataset.valid=String(v)
 setTarget(n,v)
 refreshGraph(field,n)
 if(n!==(displayedSlot()))return
 const tmp=document.createElement('div')
 tmp.innerHTML=panels()
 field.closest('.stationPage').querySelector('.entry').innerHTML=tmp.querySelector('.entry').innerHTML
}
// Indexed by permanent station ID. Pounds per setting, top to bottom.
// HOIST values are the manufacturer's approximate resistance, not plate mass.
const hoist=lb=>({bands:['red','white','blue'],lb})
const stackLabels={
 4:hoist([50,65,75,100,115,135,145,160,175,190,205,220,235,250,265,280,295,310]),
 6:hoist([68,77,85,102,117,130,143,155,164,173,183,194,204,215,226,237,248,259]),
 8:hoist([45,49,55,62,69,76,83,90,97,104,111,118,125,132,139,146,153,160]),
 21:{lb:Array.from({length:20},(_,i)=>20+10*i)},
 // IMG_6301/6302 show 13 settings, but both installed stacks extend beyond 13.
 9:hoist(),
 11:hoist(),
 13:hoist([35,40,45,54,62,70,77,85,88,93,97,101,106,110,114,118,122,126]),
 15:hoist([36,44,52,66,78,91,102,115,126,138,149,161,173,184,195,206,217,228]),
 18:hoist([33,47,60,79,97,115,133,152,167,183,199,214,230,246,262,278,294,310])
}
function stackInfo(k,pin){
 const stack=stackLabels[idOf(k)],lb=stack?.lb?.[pin-1]
 return {band:stack?.bands?.[Math.floor((pin-1)/6)]??'',weight:lb==null?'':lb+' lb'}
}
function refreshPin(field,k,v){
 const label=field.closest('.pinField')
 if(!label)return
 const info=stackInfo(k,v)
 label.dataset.band=info.band
 label.querySelector('.pinWeight').textContent=info.weight
}
function machinePanel(i,switching,preview=null,browsing=view){
let n=slot(),k=preview??current(i),id=idOf(k),p=pref(k),r=preview?null:run.sets[i],l=r?r.load:loadFor(k),type=types[id]
let target=isRep(k)?repControl(i,r?.target??p.target):type==='breaks'?'<div class="staticGoal"><span class="metricName">Goal</span>60 seconds</div>':''
if(type==='distance')target=bikeField(i,true,r?.unit??db.unit,r?.distanceTarget??bikeGoal(db.unit))
const infoPin=stackInfo(k,l)
let pin=loaded(k)?'<label class="pinField" data-band="'+infoPin.band+'"><span class="pinBadge"><input type="text" data-unit="'+type+'" aria-label="'+(type==='lb'?'Weight in pounds':loadName(k)+' number')+'" inputmode="numeric" enterkeyhint="done" maxlength="3" autocomplete="off" value="'+(l??defaultLoad(k))+'" onfocus="this.select()" onclick="this.select()" oninput="typePin(this,'+i+')" onkeydown="if(event.key===&quot;Enter&quot;)this.blur()" onblur="this.value=this.dataset.valid??this.defaultValue">'+(type==='lb'?'lb':'<span>'+loadName(k)+'</span>')+'</span><span class="metricName">Weight</span><small class="pinWeight">'+infoPin.weight+'</small></label>':''
let controls=loaded(k)?`<div class="step">${btn('changeLoad(-1,'+i+')','−','','aria-label="Lower load"')} ${pin} ${btn('changeLoad(1,'+i+')','+','','aria-label="Raise load"')}</div>`:''

const skip=browsing!=null?'':run.ready
 ?btn('chooseStart()','Change','skipUpcoming changeStart','aria-label="Change starting station"')
 :btn('skipStation('+i+')','Skip','skipUpcoming','aria-label="Skip station"')
let head='<div class="station"><div class="photo"><img alt="'+title(k)+'" src="'+stationPhotos[id]+'"></div><div class="details"><h2'+(title(k).length>=16?' class="longTitle"':'')+'>'+escapeText(title(k))+'</h2>'+skip+'<div class="goalRow">'+target+'</div>'+controls+'</div></div>'
if(choices[id]&&browsing==null){
const options='<div class="pair"><b class="number">'+stationNumber(k)+'.</b>'+choices[id].map((name,j)=>btn('swapMode('+i+','+j+')',name,k===id+':'+j?'on':'soft')).join('')+'</div>'
head=head.replace('<h2>'+escapeText(title(k))+'</h2>','').replace('<div class="details">','<div class="details dual">'+options)
}

return '<section class="machine" aria-label="'+(switching?'Upcoming':'Current')+' station">'+head+'</section>'
}
function bikeSmile(id){
 const shades=id===16
 const eyes=shades?
 '<path d="M60 99Q98 94 137 102Q150 106 163 102Q202 94 240 99L240 111Q234 112 233 122C227 177 171 170 164 132Q150 109 136 132C129 170 73 177 67 122Q66 112 60 111Z"/><path d="M85 129L101 112M101 134L115 119M183 129L199 112M199 134L213 119" stroke="#fff5e5" stroke-width="5" opacity=".82"/>':
 '<ellipse cx="119" cy="116" rx="12" ry="28"/><ellipse cx="181" cy="116" rx="12" ry="28"/>'
 return '<svg class="bikeSmile" viewBox="0 0 300 300" aria-hidden="true" fill="#30251f" stroke-linecap="round"><g transform="rotate('+(shades?8:-9)+' 150 150)"><circle cx="150" cy="150" r="123" fill="#ff8b36"/>'+eyes+'<path d="M85 171C105 240 195 240 215 171M76 176L94 166M206 166L224 176" stroke="#30251f" stroke-width="10" fill="none"/></g><path fill="#f76a19" d="M50 14Q52 36 72 38Q52 40 50 62Q48 40 28 38Q48 36 50 14M264 221Q266 248 289 250Q266 252 264 279Q262 252 239 250Q262 248 264 221"/><path fill="#ffb951" d="M25 60Q26 72 37 73Q26 74 25 86Q24 74 13 73Q24 72 25 60"/></svg>'
}
// The timer owns the interval. Preparing the next machine only changes the page.
let advanceTimer=0
// A tap meant for the old page can land just after the clock turns it.
let autoDraw=false,shownSlot=null,tapGuard=0
function autoPage(...args){
 autoDraw=true
 try{draw(...args)}finally{autoDraw=false}
}
function livePage(){
 const n=slot()
 if(!upNext())return n
 return run.preparedFor===n+1||types[idOf(current(n))]==='bike'?n+1:n
}
function displayedSlot(){return view??livePage()}
function scheduleAdvance(n){
 clearTimeout(advanceTimer)
 const session=run,r=resultAt(n)
 if(!live()||!r?.manual||holding()||!upNext()||run.ready||view!=null||livePage()!==n||r.value==null||!r.rating)return
 const delay=r.rating==='Good'?750:1800
 advanceTimer=setTimeout(()=>{
  if(!live()||run!==session||screen!=='work'||view!=null||slot()!==n||!upNext())return
  if(drag||modal.open||$('work').classList.contains('swiping')){scheduleAdvance(n);return}
  const latest=resultAt(n)
  if(!latest?.manual||latest.value!==r.value||latest.rating!==r.rating)return
  run.preparedFor=n+1
  save()
  autoPage('both')
 },delay)
}
function skipStation(i){
 if(view!=null||drag||livePage()!==i)return
 if(run.ready)return
 const now=elapsed(),n=Math.floor(now/cycleSeconds),transition=now%cycleSeconds>=workSeconds
 syncResults(now)
 if(i>n)commitDraft()
 else if(run.draft===i)delete run.draft
 if(run.sets[i]?.value==null&&run.sets[i])delete run.sets[i].visited
 // During results entry, the next station already owns the upcoming interval.
 if(!transition||i>n){
  // Seek by one full cycle without changing the shared clock or rewriting the route.
  run.t=now+cycleSeconds
  run.rewound=(run.rewound||0)-cycleSeconds
  if(live()){run.started=Date.now();workoutSound.transport(run.t)}
  run.ready=false
 }
 run.autoNext=n+1
 if(transition)run.preparedFor=i+1
 save()
 draw('both')
}

function panels(preview=null,browsing=view){
const n=slot(),i=browsing??livePage(),k=preview??current(i),id=idOf(k),p=pref(k),r=preview?null:resultAt(i),type=types[id]
const preparing=!holding()&&browsing==null&&i>n
const head=machinePanel(i,preparing,preview,browsing)
let body='',value=run.draft===i&&!preview?run.sets[i]?.value:r?.value
if(isRep(k)||type==='breaks'){
 const breaks=type==='breaks',goal=r?.target??p.target,low=lowestRep(goal)
 const options=breaks?[0,1,2,3,4,5]:['<'+low,...Array.from({length:goal-low+1},(_,j)=>low+j),'>'+goal]
 const selected=breaks?(value>=5?5:value):repButton(value,goal)
 const countButton=v=>{
  const chosen=selected===v
  const label=breaks&&v===5?'5+':escapeText(v)
  const action=chosen&&run.sets[i]?.value!=null?'clearCount('+i+')':'record('+JSON.stringify(v)+','+i+')'
  const state=chosen?(breaks?'on':'on '+repColorClass(v,goal)):''
  return btn(escapeText(action),label,state,'aria-pressed="'+chosen+'"')
 }
 body='<div class="row label"><span>'+(breaks?'How many breaks?':'How many?')+'</span></div><div class="grid'+(breaks?' plank':'')+'">'+options.map(countButton).join('')+'</div>'
}else if(type==='distance'){
const u=r?.unit??db.unit
body='<div class="row label"><span>How far?</span></div>'+bikeField(i,false,u,value??r?.distanceTarget??bikeGoal(u))
}
if(type!=='bike'){
 const controls=effortButtons(k,i)
 body+='<div class="row label"><span>How hard?</span></div><div class="grid ratings">'+controls+'</div>'
}

if(browsing!=null&&i>n)body=''
if(type==='bike')body=bikeSmile(id)
const info=type!=='bike'?lapGraph(k,lapAt(i),i):''
const tail='<section class="activeEntry">'
return '<div class="stationPage'+(holding()?' held':'')+(browsing==null?'':i<=n?' historyPage':' previewPage')+'">'+head+tail+info+'<div class="entry">'+body+'</div></section></div>'
}
function motionFor(oldN,oldSwitch,n,switching){
 if(view!=null||drag||oldN<0)return ''
 if(n!==oldN)return run.preparedFor===n&&n===oldN+1?'':'both'
 return switching&&!oldSwitch&&types[idOf(current(n))]==='bike'?'both':''
}
function draw(part='',direction=1,offset=0){
if(screen!=='work')return
syncResults(elapsed())
let n=slot(),t=elapsed()%cycleSeconds
if(run.preparedFor!=null&&(t<workSeconds||run.preparedFor!==n+1))delete run.preparedFor
if(view!=null&&(lastSlot!==n||lastPhase!==(t>=workSeconds)&&run.preparedFor!==n+1)){
 direction=view<=lastSlot?1:-1;view=null;part='both';offset=0
 if(modal.open&&modal.dataset?.past)closeBox()
}
 if(modal.open&&modal.className==='jumpPanel'&&!run.ready)closeBox()
 if(modal.open&&modal.className==='homePage'){
  const station=modal.querySelector('.homeWorkout small')
  if(station){
   station.textContent=title(current(livePage()))
   modal.querySelector('.homeWorkout img').src=stationPhotos[at(livePage())]
  }
 }
 lastSlot=n;lastPhase=t>=workSeconds

const root=$('work'),sel='.stationPage',old=part&&root.firstElementChild
$('workNav').querySelector('.finishWorkout').hidden=readyOnly()||live()||view!=null
root.innerHTML=panels()
const shown=displayedSlot()
if(autoDraw&&shown!==shownSlot)tapGuard=performance.now()+600
shownSlot=shown
$('backLive').hidden=view==null

scheduleAdvance(n)
if(old&&old.animate&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
const fresh=root.querySelector(sel),width=root.clientWidth
const duration=Math.max(105,290*(1-Math.abs(offset)/width))
const opt={duration,easing:'cubic-bezier(.22,.72,.22,1)',fill:'both'}
old.inert=true;old.setAttribute('aria-hidden','true')
Object.assign(old.style,{position:'absolute',top:fresh.offsetTop+'px',left:'0',width:'100%',height:fresh.offsetHeight+'px',margin:'0',pointerEvents:'none',zIndex:3})
root.append(old)
const slide=(el,from,to)=>el.animate([{transform:'translateX('+from+'px)'},{transform:'translateX('+to+'px)'}],opt)
slide(old,offset,-direction*width).onfinish=()=>old.remove()
slide(fresh,direction*width+offset,0).onfinish=e=>e.target.cancel()
}
$('pause').innerHTML=icon(run.started==null?'play':'pause');$('pause').setAttribute('aria-label',run.ready?'Start clock':run.started==null?'Resume':'Pause')
const track=$('track')
track.tabIndex=0
track.setAttribute('aria-label',live()?'Next station':'Circuit time in seconds')
track.setAttribute('aria-valuemin',live()?1:0)
track.setAttribute('aria-valuemax',live()?circuit().length:86400)
belt();clock()
}
function swipeCommit(dx,dt,width){
return Math.abs(dx)>=Math.min(56,width*.15)||(Math.abs(dx)>=22&&Math.abs(dx)/Math.max(1,dt)>.32)
}
function bindSwipe(root){
let g=null,blockUntil=0
root.ondragstart=e=>e.preventDefault()

root.addEventListener?.('click',e=>{if(performance.now()<Math.max(blockUntil,tapGuard)&&e.detail){e.preventDefault();e.stopImmediatePropagation()}},true)
root.onpointerdown=e=>{
 if(!e.isPrimary||e.button!==0||drag||e.target?.closest?.('input'))return
 // A press released outside the page before capture may have left a pending gesture.
 if(g?.dir)end({pointerId:g.id},true)
 g={id:e.pointerId,x:e.clientX,y:e.clientY,start:e.timeStamp,page:root.firstElementChild,w:root.clientWidth,dx:0}
}
root.onpointermove=e=>{
 if(!g||e.pointerId!==g.id)return

 if(g.page!==root.firstElementChild){end(e,true);return}
 let dx=e.clientX-g.x,dy=e.clientY-g.y
 if(!g.dir){
  if(Math.abs(dy)>12&&Math.abs(dy)>Math.abs(dx)*1.25){g=null;return}
  if(Math.abs(dx)<8||Math.abs(dx)<Math.abs(dy))return
  root.setPointerCapture(e.pointerId)
  root.classList.add('swiping')
  for(const animation of g.page.getAnimations())animation.cancel()

 }
  const dir=dx<0?1:-1
 if(g.dir!==dir){
  g.dir=dir
  g.preview?.remove()
  const tmp=document.createElement('div')
  g.browse=!run.ready
  if(g.browse){
   g.target=adjacent(dir)
   g.blocked=g.target!==null&&(g.target<0||g.target>slot()+circuit().length)
   if(g.blocked){g.preview=null;g.page.style.transform='';return}
   tmp.innerHTML=panels(null,g.target)
  }else{
   let id=circuit()[mod(circuit().indexOf(at(slot()))+dir)]
   tmp.innerHTML=panels(key(id))
  }
  g.preview=tmp.firstElementChild;g.preview.inert=true
  g.preview.classList.add('swipePreview');g.preview.setAttribute('aria-hidden','true')
  root.append(g.preview)
 }
 if(g.blocked)return
 g.dx=clamp(dx,-g.w,g.w)
 g.page.style.transform='translateX('+g.dx+'px)'
 g.preview.style.transform='translateX('+(g.dx+g.dir*g.w)+'px)'
}
function end(e,cancel){
 if(!g||e.pointerId!==g.id)return
 const a=g;g=null
 root.classList.remove('swiping')

 if(!a.dir)return
 blockUntil=performance.now()+300
 a.preview?.remove();if(a.blocked)return
 if(a.page!==root.firstElementChild)return
 a.page.style.transform=''
 if(!cancel&&swipeCommit(a.dx,e.timeStamp-a.start,a.w)){if(a.browse)viewPage(a.target,a.dir,a.dx);else move(a.dir,a.dx);return}
 if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)a.page.animate([{transform:'translateX('+a.dx+'px)'},{transform:'translateX(0)'}],{duration:140,easing:'ease-out'})
}
root.onpointerup=e=>{
 if(g&&g.id===e.pointerId&&g.dir&&Math.sign(e.clientX-g.x)===-g.dir)g.dx=clamp(e.clientX-g.x,-g.w,g.w)
 end(e,false)
}
root.onpointercancel=e=>end(e,true)
// Touch starts with implicit capture on the child. Its loss bubbles up
// when the station takes capture, but the swipe is still in progress.
root.onlostpointercapture=e=>{if(e.target===root)end(e,true)}
}

function swapMode(n,j){
let id=at(n)
if(current(n)===id+':'+j)return
if(run.sets[n]?.value!=null&&!confirm('Replace the entry for this interval?'))return
delete run.sets[n];db.modes[id]=j;save();draw()
}
function setMachineLoad(k,n,v){
 // Preserve today's live set when planning another visit to the same machine.
 if(n>slot()&&current(slot())===k)keepSet(slot(),k)
 run.loads[k]=v
}
function writeLoad(n,k,v){
 const past=view!=null&&n<=slot()
 if(!past)setMachineLoad(k,n,v)
 const r=past?keepSet(n,k):run.sets[n]
 if(r)r.load=v
 save()
}
function typePin(field,n){
 const k=current(n)
 field.value=field.value.replace(/[^0-9]/g,'').slice(0,3)
 const v=Number(field.value)
 if(!loaded(k)||!validLoad(k,v))return
 field.dataset.valid=String(v)
 writeLoad(n,k,v)
 refreshPin(field,k,v)
 refreshEffort(field,n)
 refreshGraph(field,n)
}
function changeLoad(d,n=displayedSlot()){
if(!loaded(current(n)))return
let k=current(n),r=run.sets[n],v=r?r.load:loadFor(k)
if(v==null)v=defaultLoad(k)
v=adjustedPin(k,v,d)
writeLoad(n,k,v);draw()
}
function record(value,n=displayedSlot(),render=true){
if(run.skips)delete run.skips[n];let k=current(n),p=pref(k),r=run.sets[n],target=r?.target??p.target
run.sets[n]={n,key:k,lap:lapAt(n),value,...(types[idOf(k)]==='distance'?{distanceTarget:r?.distanceTarget??bikeGoal(db.unit)}:{}),...(types[idOf(k)]==='breaks'&&value===5?{fivePlus:true}:{}),load:r?r.load:loadFor(k),target,unit:r?.unit??db.unit,manual:!!r?.manual,rating:r?.manual?r.rating:isRep(k)?repEffort(value,target):null}
save();if(render)draw()
}
function rateIt(v,n=displayedSlot()){
 const k=current(n)
 if(types[idOf(k)]==='bike')return
 let r=keepSet(n,k)
 r.rating=r.manual&&r.rating===v?null:v
 r.manual=true
 if(r.autofilled)r.autofilled=false
 if(types[idOf(k)]==='distance'&&r.rating&&r.value==null)r.value=r.distanceTarget??bikeGoal(r.unit)
 save();draw()
 const target=$('work').querySelector('.effortTarget')
 if(target?.animate&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  target.animate([{opacity:0,transform:'translateY(9px)'},{opacity:1,transform:'none'}],{duration:300,easing:'cubic-bezier(.2,.7,.25,1)'})
}
function clearCount(n=displayedSlot()){
 const r=run.sets[n]
 if(!r)return
 r.value=null
 r.visited=true
 r.cleared=true
 delete r.autofilled
 delete r.fivePlus
 if(!r.manual)r.rating=null
 save()
 draw()
}
function bikeStep(unit){return unit==='m'?10:unit==='mi' ? .1 : .01}
function bikeGoal(unit){
 const saved=db.bikeTargets?.[unit]
 if(saved>0)return unit==='mi'?Math.max(.1,Math.round(saved*10)/10):saved
 if(unit==='mi')return .3
 const last=db.sessions.flatMap(x=>x.sets).findLast(x=>types[idOf(x.key)]==='distance'&&x.unit===unit&&x.value>0)
 return last?.value??({km:.4,m:400})[unit]
}
function bikeNumber(v){return Number(v.toFixed(4))}
function bikeAdjust(v,d,unit){return bikeNumber(clamp(v+d*bikeStep(unit),unit==='mi' ? .1 : .0001,99999))}
function bikeField(n,goal,unit,v){
 const label=goal?'Target distance':'Distance ridden'
 const act='bikePress('+n+','+goal+','
 return '<div class="step ride">'+btn(act+'-1)','−','','aria-label="Decrease '+label+'"')+(goal?'<label class="rideGoal"><span class="metricName">Goal</span>':'')+'<input aria-label="'+label+' in '+unit+'" type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done" value="'+(v??'')+'" onfocus="this.select()" onclick="this.select()" oninput="bikeInput(this,'+n+','+goal+')" onblur="this.value=this.dataset.valid??this.defaultValue" onkeydown="if(event.key===&quot;Enter&quot;)this.blur()"><b>'+unit+'</b>'+(goal?'</label>':'')+btn(act+'1)','+','','aria-label="Increase '+label+'"')+'</div>'
}
function bikeWrite(n,goal,v){
 const r=run.sets[n],u=r?.unit??db.unit
 if(goal){
  if(view==null||n>slot())(db.bikeTargets??={})[u]=v
  if(r)r.distanceTarget=v
  save()
 }else record(v,n,false)
}
function bikeInput(field,n,goal){
 const raw=field.value.trim().replace(',','.')
 if(!goal&&raw===''){field.dataset.valid=String(run.sets[n]?.distanceTarget??bikeGoal(run.sets[n]?.unit??db.unit));if(run.sets[n])bikeWrite(n,false,null);refreshGraph(field,n);return}
 if(!/^(?:[0-9]+(?:[.][0-9]{0,4})?|[.][0-9]{1,4})$/.test(raw)||+raw>99999||(goal&&+raw===0))return
 if((run.sets[n]?.unit??db.unit)==='mi'&&!Number.isInteger(+raw*10))return
 field.dataset.valid=String(+raw)
 bikeWrite(n,goal,+raw)
 refreshGraph(field,n)
 if(goal){refreshEffort(field,n);if(n===(displayedSlot())&&run.sets[n]?.value==null){const dist=field.closest('.stationPage')?.querySelector('.entry .ride input');if(dist){dist.defaultValue=dist.value=String(+raw);delete dist.dataset.valid}}}
}
function bikePress(n,goal,d){
 const r=run.sets[n],u=r?.unit??db.unit,t=r?.distanceTarget??bikeGoal(u)
 const v=goal?t:r?.value??t
 bikeWrite(n,goal,goal?bikeAdjust(v,d,u):bikeNumber(clamp(v+d*bikeStep(u),0,99999)))
 draw()
}
function adjustedPin(k,pin,d){
 const stack=poundStack(k)
 if(stack)return clamp(pin+d*pref(k).step,stack.min,stack.max)
 const max=stackLabels[idOf(k)]?.lb?.length
 return clamp(pin+d*pref(k).step,1,max&&pin<=max?max:999)
}
function effortDelta(v){return v==='Easy'?1:v==='Hard'?-1:0}
const autoLabel=r=>r.autofilled?' (auto)':''
function effortLabel(v,separator="<br>"){
 return v==='Good'?v:'<span>Too'+separator+v.toLowerCase()+'</span>'
}
function nextTarget(r){
 const k=r.key,d=effortDelta(r.rating)
 if(loaded(k)&&r.load!=null&&!run?.manualLoads?.[k]){
  return {from:r.load,to:adjustedPin(k,r.load,d),unit:'load'}
 }
 if(types[idOf(k)]==='distance'){
  const from=r.distanceTarget??bikeGoal(r.unit)
  if(db.bikeTargets?.[r.unit]!=null&&db.bikeTargets[r.unit]!==from)return
  return {from,to:bikeAdjust(from,d,r.unit),unit:r.unit}
 }
 if(isRep(k)&&!loaded(k)&&pref(k).target===r.target){
  return {from:r.target,to:clamp(r.target+d,5,40),unit:'reps'}
 }
}
function effortButtons(k,n){
 const r=resultAt(n)??{key:k,load:loadFor(k),target:pref(k).target,unit:db.unit}
 const laterChoice=loggedSets().some(a=>a.key===k&&a.n>n&&a.manual&&a.rating)
 return ['Easy','Good','Hard'].map(v=>{
  const selected=r.rating===v&&(!!r.manual||n<slot())
  const target=selected&&r.manual&&v!=='Good'&&!laterChoice&&nextTarget(r)
  let label=effortLabel(v),attrs='aria-pressed="'+selected+'"'
  if(target){
   const value=escapeText(target.unit==='load'?loadText(k,target.to):target.to+' '+target.unit)
   label='<span class="effortTarget"><small>Next time</small>'+value+'</span>'
   attrs+=' aria-label="Too '+v.toLowerCase()+', next workout '+value+'"'
  }
  return btn("rateIt('"+v+"',"+n+")",label,(v==='Hard'?'hard ':'')+(selected?'on':''),attrs)
 }).join('')
}
function refreshEffort(field,n){
 if(n!==(displayedSlot()))return
 const row=field.closest('.stationPage')?.querySelector('.ratings')
 if(row)row.innerHTML=effortButtons(current(n),n)
}

function toggleClock(){
 if(drag)return
 workoutSound.stopPreview()
 if(run.ready||run.awaitingPlay){
  if(modal.open&&modal.className==='homePage')closeBox()
  firstVisit=false
  if(modal.open)updateHomeButton(true)
  db.lastStart=at(slot())
  if(modal.open&&modal.className==='managePanel')manageStations(modal.querySelector('.pick').scrollTop)
  delete run.awaitingPlay
  run.ready=false
  run.date=Date.now()
  stayAwake()
  // Ask the browser not to clear workout history. It may decline.
  if(!demoMode)navigator.storage?.persist?.().catch(()=>{})
 }
 if(live()){
  run.t=elapsed()
  syncResults(run.t)
  commitDraft()
  run.started=null
  run.heldAt=Date.now()
 }else{
  if(modal.open&&modal.className==='finishPage')closeBox()
  const interrupted=holding()&&run.t%cycleSeconds<workSeconds?slot():null
  alignHold()
  beginAuto(run.t)
  if(interrupted===slot())run.autoNext=slot()+1
  delete run.heldAt
  run.started=Date.now()
 }
 workoutSound.transport(run.t)
 save();draw()
}
function setTime(t,resume=false){if(holding())run.heldAt=Date.now();if(resume)delete run.heldAt;run.ready=false;run.t=Math.max(0,t);beginAuto(run.t);if(resume||run.started!=null)run.started=Date.now();workoutSound.transport(run.t);view=null;save();closeBox();draw()}
const timelineSeconds=180
function scale(){return $('track').clientWidth/timelineSeconds}
// A column belongs to one machine. Only a repeat visit needs another row.
function renderLap(n){
 // Keep disabled machines in their numbered columns, even on a shortened route.
 const order=trackerOrder()
 const size=order.length
 const columns=new Map(order.map((id,index)=>[id,index]))
 const rows=[],counts=Array(size).fill(0)
 function mark(id,tone){
  const col=columns.get(id)
  if(col==null)return
  const row=counts[col]++
  rows[row]??=Array(size).fill('')
  rows[row][col]=tone
 }
 const selected=displayedSlot(),selectedCol=columns.get(idOf(current(selected)))
 let selectedRow
 const visits=[...(run.retained||[]),...Object.values(run.sets)]
 for(const r of visits.sort((a,b)=>a.n-b.n)){
  if(r.n>=n||skipped(r.n)||(!r.visited&&r.value==null))continue
  if(r.n===selected&&r===run.sets[selected])selectedRow=counts[selectedCol]
  mark(idOf(r.key),['Easy','Good','Hard'].includes(r.rating)?r.rating:'done')
 }
 const id=idOf(current(n))
 const active=live()&&!upNext()
 if(selected===n)selectedRow=counts[columns.get(id)]
 const rating=resultAt(n)?.rating
 mark(id,active?'now':live()&&['Easy','Good','Hard'].includes(rating)?rating:'held')
 // A future or skipped visit needs its own empty cell, never a completed one.
 selectedRow??=counts[selectedCol]
 rows[selectedRow]??=Array(size).fill('')
 rows[selectedRow][selectedCol]+=' viewed'
 const [height,gap]=rows.length<=3?[5,3]:rows.length<=6?[4,2]:rows.length<=10?[3,1]:[2,1]
 const capacity=Math.floor((40+gap)/(height+gap))
 // Keep both markers visible even when their visits are many rows apart.
 const activeRow=counts[columns.get(id)]-1
 const first=Math.max(0,Math.min(rows.length-capacity,activeRow,selectedRow))
 const visible=rows.slice(first,first+capacity)
 const last=Math.max(activeRow,selectedRow)
 if(last>=first+capacity)visible[capacity-1]=rows[last]
 const strip=$('lapLabels'),resize=strip.childElementCount!==visible.length
 strip.style.setProperty('--mark-height',height+'px')
 strip.style.setProperty('--row-gap',gap+'px')
 strip.setAttribute('aria-label',stationName(current(n))+', visit '+counts[columns.get(id)])
 strip.innerHTML=visible.map(row=>'<div>'+row.map(tone=>'<i class="'+tone+'"></i>').join('')+'</div>').join('')
 const zone=$('lapJump')
 zone.setAttribute('aria-valuemax',size)
 if(drag?.tracker){
  for(const row of strip.children)row.children[columns.get(drag.station)]?.classList.add('aim')
 }else{
  zone.setAttribute('aria-valuenow',selectedCol+1)
  zone.setAttribute('aria-valuetext',title(current(selected)))
 }
 if(resize&&modal.open)positionPanel()
}

let bandSlot=-1,bandRest=false
function belt(){
 const time=gymTime()
 const n=bandSlot=Math.floor(time/cycleSeconds),s=scale(),transition=bandRest=time%cycleSeconds>=workSeconds,index=circuit().indexOf(at(n+1)),focus=n+Number(transition)

 renderLap(slot())
 $('track').style.setProperty('--station-width',workSeconds*s+'px')
 if(view!=null)$('returnStation').textContent=title(current(livePage()))
 $('track').className=transition?'changing':''
 function segment(k,j,buffer=false){
  const past=!buffer&&j<focus,active=live()&&!transition&&!buffer&&j===focus,rest=!buffer&&j===n&&transition
  const state=past?'past':active?'current':'later'
  const selected=!buffer&&view!=null&&view===j?' inspected':''
  const visible=active&&!transition
  const label=title(k)
  return '<div class="seg '+state+selected+'" style="width:'+cycleSeconds*s+'px"><b '+(visible?'id="liveBar" ':rest?'id="pastBar" ':past&&j===n-1?'id="olderBar" ':'')+'aria-label="'+escapeText(title(k))+'">'+label+'</b><div class="rest '+(rest?'active':'')+'" aria-label="'+transitionSeconds+' second transition"></div></div>'
 }
 let queue=''
 for(let j=-3;j<=5;j++)queue+=segment(j<0?key(circuit()[mod(index+j)]):current(n+1+j),n+1+Math.max(0,j),j<0)
 // At the start, show the circuit predecessor without recording a visit.
 const history=segment(current(n-1),n-1)
 $('belt').innerHTML=history+segment(current(n),n)+'<div class="futureClip" style="width:'+timelineSeconds*s+'px"><div id="future" style="margin-left:'+(-3*cycleSeconds*s)+'px">'+queue+'</div></div>'
 if(drag?.route&&drag.n===n)$('future').style.transform='translateX('+drag.dx+'px)'

 $('ticks').style.background='repeating-linear-gradient(to right,#c2b9b1 0 1px,transparent 1px '+5*s+'px)'
 $('track').setAttribute('aria-valuetext',live()?title(current(n+1)):duration(time))
}

function heightAt(phase){return 41-34*repHeight(phase)}
function clock(){
workoutSound.sync()
let e=elapsed(),t=e%cycleSeconds,n=Math.floor(e/cycleSeconds),tr=t>=workSeconds
if(drag?.route&&drag.n!==n)drag=null
if(holding()){
 const time=gymTime()
 e=time
 t=time%cycleSeconds
 tr=t>=workSeconds
 if(n!==lastSlot){autoPage();return}
 if(bandSlot!==Math.floor(time/cycleSeconds)||bandRest!==tr)belt()
}else if(n!==lastSlot||tr!==lastPhase){
 autoPage(motionFor(lastSlot,lastPhase,n,tr));return
}
let s=scale(),k=current(n),reps=run.sets[n]?.target??pref(k).target
$('belt').style.transform='translate3d('+(-(cycleSeconds+t)*s)+'px,0,0)'
$('ticks').style.backgroundPositionX=(36-t)*s+'px'
$('track').setAttribute('aria-valuenow',live()?circuit().indexOf(at(n+1))+1:Math.floor(e))
const remaining=(tr?cycleSeconds:workSeconds)-t
$('counter').textContent=String(Math.ceil(remaining)).padStart(2,'0')
$('pause').style.setProperty('--remaining',remaining/(tr?transitionSeconds:workSeconds)+'turn')
let wave=live()&&!tr&&isRep(k)&&view==null&&livePage()===n
$('wave').style.display=wave?'block':'none'
let phase=workoutSound.waveTime(t)*reps/workSeconds

if(wave){let d='';for(let x=0;x<=200;x+=2)d+=(x?'L':'M')+x+' '+heightAt(phase+(x-100)/106).toFixed(2);$('curve').setAttribute('d',d);$('dot').setAttribute('cy',heightAt(phase)*100/48+'%')}
}
setInterval(()=>{if(screen==='work'&&!document.hidden)clock()},40)
window.addEventListener('resize',()=>{if(screen==='work')belt();positionPanel()})
function finishSets(remove=0){
 const sets=loggedSets().sort((a,b)=>b.n-a.n)
 let rank=0
 return sets.map(r=>({r,rank:r.autofilled?++rank:0,cut:!!r.autofilled&&rank<=remove}))
}
function previewTrim(value){
 const slider=$('trimCount')
 const count=clamp(Math.round(Number(value)||0),0,+slider.max)
 slider.value=count
 $('trimValue').textContent=count
 $('trimLess').disabled=count===0
 $('trimMore').disabled=count===+slider.max
 const rows=modal.querySelectorAll('.finishSet[data-rank]')
 for(const row of rows){
  const cut=+row.dataset.rank>0&&+row.dataset.rank<=count
  row.classList.toggle('cut',cut)
  if(row.dataset.rank!=='0')row.setAttribute('aria-pressed',cut)
 }
 $('finishCount').textContent=setCount(rows.length-count)
}
function setCount(n){return n+' '+(n===1?'set':'sets')+' to save'}
function finishBox(){
 const rows=finishSets(),count=rows.length,total=rows.filter(x=>x.rank).length
 for(const r of Object.values(run.sets)){
  if(r.visited&&r.value==null&&!skipped(r.n))rows.push({r,rank:0})
 }
 rows.sort((a,b)=>b.r.n-a.r.n)
 const actions=btn('finish()','Save','saveSets')+btn('discard()','Discard','discardSets')+btn('closeBox()','Back','backSets')
 const trim=total?`<div class="trimStepper">
  <label for="trimCount">Remove last <b id="trimValue">0</b> autofilled</label>
  <button id="trimLess" aria-label="Remove one fewer" onclick="previewTrim(+$('trimCount').value-1)">−</button>
  <button id="trimMore" aria-label="Remove one more" onclick="previewTrim(+$('trimCount').value+1)">+</button>
 </div><input type="range" id="trimCount" min="0" max="${total}" value="0" oninput="previewTrim(this.value)">`:''
 let lap
 const list=rows.map(({r,rank})=>{
  const l=r.lap??lapAt(r.n)
  const heading=lap===l?'':'<h3>Lap '+l+'</h3>'
  lap=l
  if(r.value==null)return heading+'<div class="finishSet"><span>'+escapeText(title(r.key))+'</span><span>'+(types[idOf(r.key)]==='bike'?'Timed':'No result')+'</span></div>'
  const load=loaded(r.key)&&r.load!=null?loadText(r.key,r.load)+' × ':''
  const result=isRep(r.key)?load+r.value+(load?'':' reps'):describe(r)
  const effort=r.rating?effortLabel(r.rating,' '):'–'
  const body='<span>'+escapeText(title(r.key))+'</span><span>'+escapeText(result)+'</span><span style="color:'+effortColors[r.rating||'Unrated']+'">'+effort+'</span><small>'+(rank?'Auto':'')+'</small>'
  return heading+(rank?btn("previewTrim(+$('trimCount').value==="+rank+"?"+(rank-1)+":"+rank+")",body,'finishSet','data-rank="'+rank+'" aria-pressed="false"'):'<div class="finishSet" data-rank="0">'+body+'</div>')
 }).join('')
 show('Finish workout','<div class="finishTop"><div class="finishActions">'+actions+'</div><div class="finishSummary"><strong id="finishCount" aria-live="polite">'+setCount(count)+'</strong><span>'+duration(elapsed()+(run.rewound||0))+' elapsed</span></div>'+trim+'</div>'+list,'finishPage')
 if(total)previewTrim(0)
}
function discard(){if(confirm('Discard this workout and its entries?')){run=db.active=null;save();home()}}
function finish(){
const sets=finishSets(Number($('trimCount')?.value||0)).filter(x=>!x.cut).map(x=>x.r).reverse()
for(const r of sets){
 r.lap??=lapAt(r.n)
 r.stationTitle??=title(r.key)
}
// Only an explicit effort tap changes the next workout's target.
const choicesByStation=new Map()
for(const r of sets){
 if(r.manual&&r.rating)choicesByStation.set(r.key,r)
}
for(const [k,r] of choicesByStation){
 const target=nextTarget(r)
 if(!target)continue
 if(target.unit==='load')pref(k).load=target.to
 else if(target.unit==='reps')pref(k).target=target.to
 else (db.bikeTargets??={})[target.unit]=target.to
}
db.sessions.push({date:run.date,seconds:Math.floor(elapsed()+(run.rewound||0)),skips:run.skips||{},bypasses:run.bypasses||[],sets});run=db.active=null;if(!save())return;home();notice(persistent?'Workout saved on this device':'Saved in memory only')
}
function describe(r){
let id=idOf(r.key),v=r.value
return types[id]==='breaks'?(r.fivePlus?'5+':v)+(v===1?' break':' breaks'):types[id]==='distance'?v+' '+r.unit:((loaded(r.key)||id===7)&&r.load!=null?labelLoad(r.key,r.load)+' × ':'')+v+' reps'
}
function dateText(t){return new Date(t).toLocaleDateString(undefined,{month:'short',day:'numeric'})}
function progress(){
 if(!db.sessions.length)return show('Progress','<p>After you save a workout, you can track changes in weight, reps, distance, and breaks for each station.</p>','progressPanel')

let keys=db.order.flatMap(i=>choices[i]?[''+i+':0',''+i+':1']:[key(i)]).filter(k=>types[idOf(k)]!=='bike')
for(const [id] of retiredStations)if(records(key(id)).length)keys.push(key(id))
if(!records(selected).length)selected=keys.find(k=>records(k).length)||selected
show('Progress','<div class="stats"><div><small>Workouts</small><b>'+db.sessions.length+'</b></div><div><small>Sets</small><b>'+db.sessions.reduce((a,x)=>a+x.sets.length,0)+'</b></div><div><small>Minutes</small><b>'+Math.round(db.sessions.reduce((a,x)=>a+x.seconds,0)/60)+'</b></div></div><div id="exerciseList">'+keys.map(k=>btn("showProgress('"+k+"')",'<img src="'+stationPhotos[idOf(k)]+'" alt=""><span class="fill"><b>'+title(k)+'</b><small>'+(records(k).length?describe(records(k).at(-1)):'No sets yet')+'</small></span>'+icon('right',16),'item')).join('')+'</div>','progressPanel')
}
function showProgress(k){
selected=k
show(title(k),'<div id="plots" style="display:grid;gap:14px"></div>','progressPanel','progress()')
plot()
}
function plot(lap){
 const k=selected,all=records(k)
 if(!all.length){$('plots').innerHTML='<div class="card">No sets yet</div>';return}
 const laps=[...new Set(all.map(r=>r.lap??1))].sort((a,b)=>a-b)
 lap=lap??laps[0]
 const tabs=laps.map(j=>btn('plot('+j+')','Lap '+j,j===lap?'on':'soft','aria-pressed="'+(j===lap)+'"')).join('')
 const sets=all.filter(r=>(r.lap??1)===lap).reverse().map(r=>'<div class="item"><small>'+dateText(r.date)+'</small><div class="fill"><b>'+describe(r)+'</b>'+(isRep(k)?'<small>Target '+r.target+'</small>':r.distanceTarget?'<small>Target '+r.distanceTarget+' '+r.unit+'</small>':'')+'</div><small>'+(r.rating||'')+autoLabel(r)+'</small></div>').join('')
 $('plots').innerHTML=(laps.length>1?'<div class="lapTabs">'+tabs+'</div>':'')+lapGraph(k,lap)+'<div>'+sets+'</div>'
 const el=$('plots').querySelector('.plotScroll')
 if(el&&el.clientWidth){
  const series=el.querySelector('svg'),count=db.sessions.length
  const slots=Math.max(1,Math.floor(el.clientWidth/53))
  const w=el.clientWidth*Math.max(1,count/slots)
  series.setAttribute('preserveAspectRatio','none')
  series.style.minWidth=w+'px'
  series.style.width=w+'px'
  el.scrollLeft=el.scrollWidth
 }
}
function saveFile(text,prefix){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([text],{type:'application/json'}))
 a.download=prefix+new Date().toISOString().slice(0,10)+'.json'
 a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}
function downloadData(){
saveFile(JSON.stringify({...db,active:null},null,2),'circuit-')
if(!readyOnly())notice('Export includes finished workouts only')
}
function validate(d){
migrate(d)
const valid=k=>typeof k==='string'&&catalog.some(([i])=>k===i+':0'||(choices[i]&&k===i+':1'))
const num=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max
const load=v=>v===null||num(v,1,999)
if(d.version!==4||!['mi','m','km'].includes(d.unit)||!Array.isArray(d.order)||!d.order.length||new Set(d.order).size!==d.order.length||!d.order.every(v=>Number.isSafeInteger(v)&&Object.hasOwn(machines,v)))throw Error()
if(d.cycleSeconds!=null&&!num(d.cycleSeconds,minCycle,maxCycle))throw Error()
d.cycleSeconds??=defaultCycle
if(d.lastStart!=null&&!d.order.includes(d.lastStart))throw Error()
if(d.excluded!=null&&(!Array.isArray(d.excluded)||d.excluded.length>=d.order.length||new Set(d.excluded).size!==d.excluded.length||!d.excluded.every(id=>d.order.includes(id))))throw Error()
for(let [i,v] of Object.entries(d.modes))if(!valid(i+':'+v)||!num(v,0,1))throw Error()
for(let [k,p] of Object.entries(d.prefs))if(!valid(k)||!num(p.target,5,40)||!num(p.step,1,100)||!load(p.load)||typeof (p.note??'')!=='string')throw Error()
const validGoal=v=>typeof v==='number'&&v>0&&v<=99999
if(d.bikeTargets!=null&&(typeof d.bikeTargets!=='object'||Array.isArray(d.bikeTargets)||Object.entries(d.bikeTargets).some(([u,v])=>!['mi','km','m'].includes(u)||!validGoal(v))))throw Error()
if(!Array.isArray(d.sessions))throw Error()
for(let session of d.sessions){
if(!num(session.date,0,8e15)||!num(session.seconds,0,1e9)||!Array.isArray(session.sets))throw Error()
for(let r of session.sets)if((r.stationTitle!=null&&typeof r.stationTitle!=='string')||!num(r.lap,1,1000000)||(r.distanceTarget!=null&&!validGoal(r.distanceTarget))||!valid(r.key)||!num(r.target,5,40)||!load(r.load)||!['mi','km','m'].includes(r.unit)||![null,'Easy','Good','Hard'].includes(r.rating)||(!(isRep(r.key)&&repRange(r.value))&&(!Number.isFinite(r.value)||r.value<0||r.value>99999)))throw Error()
}
d.active=null;return reconcileStations(d)
}
$('upload').onchange=async e=>{
let file=e.target.files[0];e.target.value='';if(!file)return
if(!readyOnly())return notice('Finish your workout before importing')
try{let d=validate(JSON.parse(await file.text()));if(confirm('Replace saved history and settings with '+d.sessions.length+' workouts from this backup?')){db=d;run=null;firstVisit=false;if(!save())return;home();notice('History imported')}}catch{notice('Could not read this Circuit backup')}
}
if(recovery)showRecovery(recovery.raw)
else try{
 home()
 if(['?settings','?sound'].includes(location.search))workoutSound.panel()
 else if(firstVisit)showHome()
}catch(error){
 console.error(error)
 showRecovery(loadedRaw)
}
// Keep the app on the phone for launches without a signal. Local development
// uses plain HTTP and always loads the files being edited.
if('serviceWorker' in navigator&&location.protocol==='https:')window.addEventListener('load',()=>{
 navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).catch(error=>console.warn('Offline copy unavailable',error))
})
