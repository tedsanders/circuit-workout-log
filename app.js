'use strict'
const $=id=>document.getElementById(id), phone=$('phone'),modal=$('modal')
const machines=['BOSU ball plank','Rear delt','Hip abduction','Crunch bench','Chest press','Stationary bike','Mid row','Ball twist','Shoulder press','Lat pulldown','Reverse crunch','Seated dip','Fan bike','Biceps curl','Seated crunch','Leg extension','Stationary bike','Leg raise','Leg curl','Hip adduction']
photos.push(photos[2])
const types=['breaks','pin','pin','reps','pin','bike','pin','reps','pin','pin','reps','pin','distance','pin','pin','pin','bike','reps','pin','pin']
machines.push('Pec fly');types.push('pin');photos.push(photos[1])
const choices={}
const icons={restart:'M3 4V10H9M3 10A9 9 0 1 1 5 18',skip:'M5 5L15 12L5 19ZM19 5V19',home:'M3 10L12 3L21 10V21H15V14H9V21H3Z',play:'M6 4L20 12 6 20Z',pause:'M8 5V19M16 5V19',chart:'M4 20V14M12 20V5M20 20V10',grid:'M3 3H10V10H3Z M14 3H21V10H14Z M3 14H10V21H3Z M14 14H21V21H14Z',left:'M15 5L8 12 15 19',right:'M9 5L16 12 9 19',close:'M5 5L19 19M5 19L19 5',add:'M12 3V15M6 9H18M4 14V21H20V14',info:'M12 2A10 10 0 1 0 12.01 2M12 11V17M12 7V7.2',down:'M12 3V15M6 9L12 15 18 9M4 16V21H20V16',up:'M12 15V3M6 9L12 3 18 9M4 16V21H20V16',settings:'M3 7H7M11 7H21M3 17H13M17 17H21M7 4H11V10H7ZM13 14H17V20H13Z'}
function icon(k,w=21){return `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="${k=='play'?'currentColor':'none'}" stroke="currentColor" stroke-width="${k=='pause'?3.2:2}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[k]}"/></svg>`}
function btn(act,label,cls='',attrs=''){return `<button class="${cls}" onclick="${act}" ${attrs}>${label}</button>`}
function ib(act,k,title){return btn(act,icon(k),'ico',`aria-label="${title}" title="${title}"`)}
const repRange=v=>typeof v==='string'&&/^[<>](?:[1-9]|[12][0-9]|3[0-9]|40)$/.test(v)
const plotValue=v=>repRange(v)?Number(v.slice(1))+(v[0]==='>'?1:-1):v
const escapeText=v=>String(v).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const mod=(n,l=db.order.length)=>(n%l+l)%l, clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const fresh=()=>({version:4,order:[0,20,2,19,...Array.from({length:16},(_,i)=>i+3)],modes:{},prefs:{},sessions:[],active:null,unit:'mi'})
let persistent=true
const demoMode = typeof examples !== 'undefined'
const storageKey = demoMode ? 'circuit.metro.demo.five.v1' : 'circuit.metro.v1'
const initialData = () => demoMode ? examples : fresh()
const storage={load(){try{return JSON.parse(localStorage.getItem(storageKey))||initialData()}catch{persistent=false;return initialData()}},save(data){try{localStorage.setItem(storageKey,JSON.stringify(data))}catch{persistent=false;notice('Storage unavailable · export before closing')}}}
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
  const n=Math.max(0,Math.floor((active.t+(active.started==null?0:(Date.now()-active.started)/1000))/75))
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
  const n=Math.max(0,Math.floor((active.t+(active.started==null?0:(Date.now()-active.started)/1000))/75))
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
  let r=data.active,n=Math.floor((r.t+(r.started==null?0:(Date.now()-r.started)/1000))/75)
  let anchor=r.anchors.findLast(a=>a.n<=n)
  const here=prev[(anchor.index+n-anchor.n)%19]
  let map=new Map(r.anchors.map(a=>[a.n,prev[a.index]]))
  map.set(n,here)
  for(let row of Object.values(r.sets))map.set(row.n,Number(row.key.split(':')[0]))
  r.anchors=Array.from(map,([n,id])=>({n,index:data.order.indexOf(id)})).sort((a,b)=>a.n-b.n)
 }
 data.version=2;return data
}
let db=migrate(storage.load()),run=db.active,screen='',view=null,drag=null,lastSlot=-1,lastPhase='',noticeTimer,wake,selected='4:0'
const save=()=>storage.save(db)
const key=id=>id+':'+(db.modes[id]||0)
const idOf=k=>Number(k.split(':')[0])
const stationName=k=>choices[idOf(k)]?.[Number(k.split(':')[1])]||machines[idOf(k)]
const stationNumber=k=>db.order.indexOf(idOf(k))+1
const title=k=>!stationNumber(k)?stationName(k):stationNumber(k)+'. '+stationName(k)
const defaultLoad=k=>types[idOf(k)]==='pin'?1:null
function pref(k){
 const p=db.prefs[k]??={target:15,load:null,step:1}
 p.load??=defaultLoad(k)
 return p
}
const loaded=k=>types[idOf(k)]==='pin'
const isRep=k=>!['distance','breaks','bike'].includes(types[idOf(k)])
const labelLoad=(k,v)=>v==null?'Set '+(types[idOf(k)]=='pin'?'pin':'lb'):types[idOf(k)]=='pin'?'Pin '+v+(stackInfo(k,v).weight?' ('+stackInfo(k,v).weight+')':''):v+' lb'
const duration=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0')
const elapsed=()=>Math.max(0,run.t+(run.started==null?0:(Date.now()-run.started)/1000))
const slot=()=>Math.floor(elapsed()/75)
function at(n){let a=run.anchors.findLast(x=>x.n<=n)||run.anchors[0];return db.order[mod(a.index+n-a.n)]}
function skipped(n){return !!run?.skips?.[n]}
function upNext(){return elapsed()%75>=60}
function live(){return run?.started!=null}
function selectingNext(){return live()||upNext()}
function routeNext(index,delta=0){
 const n=slot(),dest=n+1,from=db.order.indexOf(at(n)),old=db.order.indexOf(at(dest))
 if(old===index)return
 const existing=run.anchors.find(x=>x.n===dest)
 const forward=mod(index-from-1)
 const prior=existing?.bypassed||0
 const bypassed=delta?clamp(prior+delta,0,db.order.length-1):forward<db.order.length/2?forward:0
 const missed=Array.from({length:bypassed},(_,j)=>db.order[mod(from+1+j)])
 if(run.sets[dest]?.value!=null)(run.retained??=[]).push(run.sets[dest])
 delete run.sets[dest]
 run.anchors=run.anchors.filter(x=>x.n<dest)
 run.anchors.push({n:dest,index,bypassed,missed})
 for(const row of Object.values(run.sets).filter(r=>r.n>dest).sort((a,b)=>a.n-b.n)){
  if(at(row.n)!==idOf(row.key))run.anchors.push({n:row.n,index:db.order.indexOf(idOf(row.key))})
 }
 run.bypasses=run.anchors.flatMap(x=>(x.missed||[]).map(id=>({n:x.n,key:key(id)})))
 save()
}
function missedStations(n){
 const missed=new Set()
 for(const b of run.bypasses||[]){
  if(b.n>n+1)continue
  const id=idOf(b.key)
  let visited=false
  for(let j=b.n;j<=n;j++)if(at(j)===id){visited=true;break}
  if(!visited)missed.add(id)
 }
 return missed
}
function lapAt(n){
 return 1+Math.floor((n+run.anchors.reduce((s,a)=>s+(a.n<=n?a.bypassed||0:0),0))/db.order.length)
}
function current(n){return run.sets[n]?.key||key(at(n))}
const records=k=>db.sessions.flatMap(s=>s.sets.filter(r=>r.key===k&&r.value!=null&&(idOf(k)!=12||r.unit==db.unit)).map(r=>({...r,date:s.date})))
function notice(msg){$('toast')?.remove();let t=document.createElement('div');t.id='toast';t.textContent=msg;phone.append(t);clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>t.remove(),2600)}
icons.review='M4 5H6M10 5H20M4 12H6M10 12H20M4 19H6M10 19H20'
icons.menu='M3 6H21M3 12H21M3 18H21'
function positionPanel(){
 if(!modal.open)return
 const area=$('work').getBoundingClientRect()
 const small=modal.className==='quickMenu'
 const top=small?$('workNav').getBoundingClientRect().bottom+4:area.top
 Object.assign(modal.style,{left:(area.left+(small?10:0))+'px',top:top+'px',width:(small?Math.min(308,area.width-20):area.width)+'px',height:small?'auto':area.height+'px',maxHeight:(area.bottom-top-(small?6:0))+'px'})
}
function show(h,body,kind='',back='closeBox()'){
 modal.className=kind
 modal.innerHTML='<header><h2>'+h+'</h2>'+ib(back,back==='closeBox()'?'close':'left',back==='closeBox()'?'Back to workout':'Back')+'</header>'+body
 if(!modal.open)modal.show()
 positionPanel()
 modal.scrollTop=0
 $('track').inert=true
 $('work').inert=true
 for(const button of phone.querySelectorAll('#workNav .ico,#workNav .finishWorkout'))button.inert=true
}
function closeBox(){
 if(modal.open)modal.close()
 if($('track'))$('track').inert=false
 if($('work'))$('work').inert=false
 for(const button of phone.querySelectorAll('#workNav .ico,#workNav .finishWorkout'))button.inert=false
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&modal.open)closeBox()})
document.addEventListener('pointerdown',e=>{if(modal.open&&modal.className==='quickMenu'&&!modal.contains(e.target))closeBox()})
function readyOnly(){return run.ready&&!Object.keys(run.sets).length&&!run.retained?.length}
function home(){
 view=null;drag=null
 if(!run){wake?.release().catch(()=>{});wake=null}
 if(!run)startBox(0);else work()
 if(!persistent)notice('Temporary session · storage unavailable')
}
function quickMenu(){
 const items=[
  ['grid','All stations','overview()'],
  ['review','Review this workout','review()'],
  ['chart','Progress','progress()']
 ]
 if(!readyOnly())items.push(['finish','Finish workout','finishBox()'],['restart','Start over','discard()'])
 else items.push(['grid','Reorder stations','overview(true)'])
 items.push(['add','Add to home screen','help(1)'],['info','About','help(0)'],['down','Export history','closeBox();downloadData()'],['up','Import history',"closeBox();$('upload').click()"])
 show(demoMode ? 'Circuit Workout Log · Demo' : 'Circuit Workout Log',items.map(([name,label,act])=>btn(act,icon(name,19)+'<span class="fill">'+label+'</span>','item')).join(''),'quickMenu')
}
icons.finish='M5 21V3M5 4Q9 1 13 4T21 4V14Q17 17 13 14T5 14'
function help(install){show(install?'Add to home screen':'About Circuit Workout Log',install?`<p>${location.protocol=='file:'?'This is the offline file. For a mobile home-screen shortcut, open a hosted copy over HTTPS first.':'On iPhone, open in Safari and choose Share → Add to Home Screen. On Android, open Chrome’s menu and choose Add to Home screen.'}</p><p>History stays in this browser. Export it before switching devices or moving to a new address.</p>`:`<p>Choose a station, then press play when exercise begins. Swipe right on the station to review earlier sets or left to preview. The next bell brings you back to live. Swipe the timeline to change the upcoming machine, or pause to adjust the clock.</p><p>Open the menu to finish your workout. Adjust goals and weights directly on the station. The dot guides your pace. You can log reps during the switch or edit a previous station later.</p><p>Easy adds one increment next workout. Hard subtracts one. Good or no rating keeps the load. Your first logged visit to each exercise sets the next suggestion.</p><p>This prototype stores data in this browser only. Export a backup before clearing browser data.</p>`)}
function startBox(index=0){
if(run){if(readyOnly()&&index!==run.anchors[0].index){run.anchors=[{n:0,index}];save()}return work()}
run=db.active={date:Date.now(),started:null,ready:true,t:0,anchors:[{n:0,index}],sets:{},loads:{}}
save();view=null;work()
}
async function stayAwake(){if(screen==='work'&&run&&!run.ready&&navigator.wakeLock&&(!wake||wake.released))try{wake=await navigator.wakeLock.request('screen')}catch{}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)stayAwake()})
function overview(edit=false){
let n=run?slot():0,missed=run?missedStations(n):new Set()
show(edit?'Reorder stations':'All stations',`<p class="sub">${run&&!run.ready?(selectingNext()?'Choose your next station.':'Choose the current station.'):'Choose your starting station.'}</p><div class="pick">${db.order.map((id,j)=>{
let k=key(id),here=run&&at(n+(selectingNext()?1:0))==id
return `<div class="row">${btn(run?'jump('+j+')':'startBox('+j+')',`<img src="${photos[id]}" alt=""><b class="fill">${title(k)}</b>${here?'<small class="link">'+(selectingNext()?'Next':'Current')+'</small>':run&&at(n)===id?'<small>Current</small>':missed.has(id)?'<small class="missed">Skipped</small>':isRep(k)?'<small>'+pref(k).target+' reps</small>':''}`,'item fill')}${edit?ib('reorder('+j+',-1)','up','Move up')+ib('reorder('+j+',1)','down','Move down'):(isRep(k)||id===12?ib('inlineSettings(this,'+id+')','settings','Settings'):'')}</div>`
}).join('')}</div>${edit?btn('overview(false)','Done','secondary'):btn('review()','Review this workout','secondary')}`)
}
function reorder(j,d){if(!readyOnly()||j+d<0||j+d>=db.order.length)return;let station=at(0),y=modal.querySelector('.pick').scrollTop;db.order.splice(j+d,0,db.order.splice(j,1)[0]);run.anchors=[{n:0,index:db.order.indexOf(station)}];save();draw();overview(true);modal.querySelector('.pick').scrollTop=y}
function inlineSettings(button,id){
 const existing=modal.querySelector('.stationOptions'),row=button.parentElement
 if(existing){const open=existing.previousElementSibling===row;existing.remove();if(open)return}
 const box=document.createElement('div')
 box.className='stationOptions'
 row.after(box)
 settings(id,true,null,run?slot()+(selectingNext()?1:0):null,box)
 box.scrollIntoView({block:'nearest'})
}
function configRow(k,id,name,value,min,max,unit){
 const pin=id==='load', info=stackInfo(k,value)
 const input='<input id="'+id+'" type="text" inputmode="numeric" aria-label="'+name+'" maxlength="'+String(max).length+'" data-min="'+min+'" data-max="'+max+'" data-key="'+k+'" value="'+value+'" onfocus="this.select()" oninput="adjustConfig(this,0)">'
 const val=pin?'<span class="pinBadge"><span>Pin</span>'+input+'</span><small class="pinWeight">'+info.weight+'</small>':input+' '+unit
 const button=d=>btn('adjustConfig(document.getElementById(&quot;'+id+'&quot;),'+d+')',d<0?'−':'+','adjustButton','aria-label="'+(d<0?'Decrease ':'Increase ')+name+'"')
 return '<div class="configRow"><label class="'+(pin?'pinField':'')+'" data-band="'+info.band+'"><span class="metricName">'+name+'</span><span class="configValue">'+val+'</span></label>'+button(-1)+button(1)+'</div>'
}
function adjustConfig(field,delta){
 const {min,max,key}=field.dataset
 field.value=field.value.replace(/[^0-9]/g,'')
 if(delta)field.value=clamp((+field.value||+min)+delta,+min,+max)
 if(field.id==='load')refreshPin(field,key,+field.value)
 if(field.id==='step')field.nextSibling.textContent=+field.value===1?' pin':' pins'
}

function settings(id,back=false,variant=null,editing=run?(view??slot()):null,box=null){
let k=variant??(run&&at(editing)===id?current(editing):key(id)),p=pref(k)
const form=`
${choices[id]?'<div class="pair">'+choices[id].map((v,i)=>btn("settings("+id+","+back+",'"+id+":"+i+"',"+editing+")",v,k===id+':'+i?'on':'soft')).join('')+'</div>':''}
${isRep(k)?configRow(k,'target','Goal',p.target,5,40,'reps'):''}
${loaded(k)?configRow(k,'load','Weight',(run?.sets[editing]?.key===k?run.sets[editing].load:run?loadFor(k):p.load)??1,1,999,'')+configRow(k,'step','Weight increment',p.step,1,100,p.step===1?'pin':'pins'):''}${id===12?'<label>Distance unit</label><div class="pair" id="units">'+['mi','km','m'].map(u=>btn("pickUnit(this)",u,u===db.unit?'on':'soft')).join('')+'</div>':''}
<p id="err" class="danger"></p>
${btn("applySettings('"+k+"',"+back+","+editing+")",'Save settings','primary')}`
if(box)box.innerHTML=form;else show(title(k),form)
}
function pickUnit(b){for(let v of b.parentNode.children)v.className=v===b?'on':'soft'}
function applySettings(k,back,editing=run?(view??slot()):null){
let id=idOf(k),t=+$('target')?.value,l=$('load')?.value,step=+$('step')?.value
if((isRep(k)&&(!Number.isInteger(t)||t<5||t>40))||(loaded(k)&&((l!==''&&(+l<1||+l>999||!Number.isInteger(+l)))||!Number.isInteger(step)||step<1||step>100))){$('err').textContent='Use 5–40 reps and positive whole numbers for load and increment.';return}
let p=pref(k);if(isRep(k))p.target=t
if(loaded(k)){p.step=step;if(run)setMachineLoad(k,editing,l===''?defaultLoad(k):+l);else p.load=l===''?defaultLoad(k):+l}
if(id===12){
 db.unit=$('units').querySelector('.on').textContent
 const entry=run?.sets[editing]
 if(entry?.key===k&&entry.value==null&&entry.unit!==db.unit){
  entry.unit=db.unit;entry.distanceTarget=bikeGoal(db.unit)
 }
}
db.modes[id]=+k.split(':')[1]
if(run){let n=editing,r=run.sets[n];if(at(n)==id&&r){if(k!==r.key){if(confirm('Replace this interval’s entry with the other exercise?'))delete run.sets[n];else db.modes[id]=+r.key.split(':')[1]}else{r.load=loadFor(k);r.target=p.target}}}
save()
if(back&&modal.querySelector('.stationOptions')){
 const scroll=modal.querySelector('.pick').scrollTop
 if(screen==='work')draw()
 overview();modal.querySelector('.pick').scrollTop=scroll
}else{closeBox();if(screen==='work')draw();if(back)overview()}
}
function jump(index,direction=0,offset=0){
if(selectingNext()){
 routeNext(index,direction)
 view=null;closeBox()
 if(screen!=='work')work()
 else draw(upNext()?'top':'',direction||1)
 return
}
const following=false
const n=slot()+(following?1:0)
if(at(n)!==db.order[index]){
if(run.sets[n]?.value!=null&&!confirm('Replace the logged set in this interval? Use Review to edit earlier sets.')){draw();return}
if(run.skips)delete run.skips[n];delete run.sets[n];run.anchors=run.anchors.filter(a=>a.n<n);run.anchors.push({n,index});for(let row of Object.values(run.sets).filter(r=>r.n>n).sort((a,b)=>a.n-b.n)){if(at(row.n)!==idOf(row.key))run.anchors.push({n:row.n,index:db.order.indexOf(idOf(row.key))})}save()
}
view=null
if(direction){draw('both',direction,offset)}else work()
}
function move(d,offset=0){jump(mod(db.order.indexOf(at(slot()+(selectingNext()?1:0)))+d),d,offset)}
function loggedSets(){
 return [...(run.retained||[]),...Object.values(run.sets)].filter(r=>r.value!=null)
}
function review(){
 if(readyOnly())return show('This workout','<p>Start the clock to review your stations here.</p>','reviewPanel')
 const n=slot(),rows=[]
 let missed=0,lastLap
 function addRow(j,k,r,lap,archived=false){
  if(lap!==lastLap)rows.push('<h3>Lap '+lap+'</h3>')
  lastLap=lap
  const bike=types[idOf(k)]==='bike'
  const missing=!archived&&j<n&&!skipped(j)&&!bike&&r?.value==null
  if(missing)missed++
  const result=r?.value!=null?describe(r):skipped(j)?'Skipped':missing?'Missing entry':j===n?'Now':'Timed station'
  const rating=r?.rating
  const effort=rating?'<span class="reviewEffort '+rating+'">'+effortLabel(rating,' ')+'</span>':''
  const content='<small>'+duration(j*75)+'</small><span class="reviewDetails"><b>'+escapeText(title(k))+'</b><span>'+escapeText(result)+'</span></span>'+effort
  rows.push(archived?'<div class="reviewRow">'+content+'</div>':btn('inspect('+j+')',content,'reviewRow'+(missing?' missing':'')))
 }
 const retained=new Map()
 for(const r of run.retained||[]){
  if(!retained.has(r.n))retained.set(r.n,[])
  retained.get(r.n).push(r)
 }
 for(let j=n;j>=0;j--){
  addRow(j,current(j),run.sets[j],run.sets[j]?.lap??lapAt(j))
  for(const r of retained.get(j)||[])addRow(j,r.key,r,r.lap??lapAt(j),true)
 }
 const stats='<div class="reviewStats"><span><b id="reviewTime">'+duration(elapsed()+(run.rewound||0))+'</b>Elapsed</span><span><b>'+loggedSets().length+'</b>Sets logged</span><span><b>'+missed+'</b>Missing</span></div>'
 show('This workout',stats+'<div class="reviewList">'+rows.join('')+'</div>'+btn('finishBox()',icon('finish',18)+' Finish workout','primary'),'reviewPanel')
}
function inspect(n){view=n===slot()?null:n;work()}
function adjacent(d){
 const shown=slot()+(upNext()?1:0)
 const next=(view??shown)+d
 return next===shown?null:next
}
function viewPage(target,d=1,offset=0){
 view=target
 draw('both',d,offset)
}
function keepSet(n,k=current(n)){
 return run.sets[n]??={n,key:k,...(idOf(k)===12?{distanceTarget:bikeGoal(db.unit)}:{}),load:loadFor(k),target:pref(k).target,unit:db.unit,rating:null,value:null}
}
function rememberFinished(n){
 if(n<0||run.sets[n]||run.ready)return
 keepSet(n);save()
}
function loadFor(k){if(!loaded(k))return null;return (Object.hasOwn(run.loads,k)?run.loads[k]:pref(k).load)??defaultLoad(k)}
if(run)for(const r of Object.values(run.sets))r.load??=loadFor(r.key)
const effortColors={Easy:'#2864b8',Good:'#107858',Hard:'#c6343e',Unrated:'#858583'}
function lapSeries(k,lap,n=null,unit=db.unit){
 const compact=n!=null,rows=compact?db.sessions.slice(-7):db.sessions
 function point(sets,date,today=false){
  const matches=sets.filter(r=>r.key===k&&r.value!=null&&(r.lap??1)===lap&&(idOf(k)!==12||r.unit===unit))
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
   const value=loaded(k)?draft?.load??loadFor(k):idOf(k)===12?draft?.distanceTarget??bikeGoal(unit):idOf(k)===0?0:draft?.target??pref(k).target
   now.r={key:k,value:null,rating:draft?.rating??null}
   now.value=value
   now.planned=true
  }
  series.push(now)
 }
 return series
}
function missedGoal(value,goal){
 if(value==null||goal==null)return false
 if(repRange(value))return value[0]==='<'&&Number(value.slice(1))<=goal
 return value<goal
}
function lapGraph(k,lap,n=null){
 const compact=n!=null,id=idOf(k),unit=(compact&&run.sets[n]?.unit)||db.unit
 const rows=lapSeries(k,lap,n,unit)
 const currentGoal=isRep(k)?pref(k).target:id===12?bikeGoal(unit):null
 const values=rows.filter(a=>a.value!=null).map(a=>a.value)
 const lbs=!!stackLabels[id]?.lb&&values.every(v=>stackInfo(k,v).weight)
 const metric=loaded(k)?'Weight':id===0?'Breaks':id===12?'Distance':'Reps'
 const convert=v=>lbs?stackInfo(k,v).weight:loaded(k)?'Pin '+v:id===12?(unit==='m'?v:v.toFixed(2))+' '+unit:v
 const top=compact?19:32,bottom=compact?83:106
 const height=compact?100:160
 const width=compact?346:Math.max(244,rows.length*56),left=compact?(id===0?66:id===12?62:loaded(k)?52:32):0
 const lo=values.reduce((a,b)=>Math.min(a,b),Infinity),hi=values.reduce((a,b)=>Math.max(a,b),-Infinity)
 let parts=[],links=[],labels=[],prior=null
 const text=(x,y,v,size=12,color='#685f5a',anchor='middle',weight=500)=>'<text x="'+x+'" y="'+y+'" fill="'+color+'" font-size="'+size+'" text-anchor="'+anchor+'" font-weight="'+weight+'">'+escapeText(v)+'</text>'
 const slots=compact?Math.max(4,rows.length):Math.max(1,rows.length)
 const step=(width-left)/slots
 let low=lo,high=hi
 function yFor(value){
  if(high===low)return (top+bottom)/2
  const fraction=(value-low)/(high-low)
  return id===0?top+(bottom-top)*fraction:bottom-(bottom-top)*fraction
 }
 if(compact){
  const quantum=id===12?bikeStep(unit):1
  const floor=loaded(k)?1:0
  const ceiling=lbs?stackLabels[id].lb.length:id===0&&(!values.length||hi<=5)?5:Infinity
  const center=id===12?bikeGoal(unit):isRep(k)&&!loaded(k)?pref(k).target:floor+2
  const first=values.length?Math.floor(bikeNumber(lo/quantum)):Math.round(center/quantum)
  const last=values.length?Math.ceil(bikeNumber(hi/quantum)):first
  const stride=id===0&&ceiling===5?1:Math.max(1,Math.ceil((last-first)/3))
  const count=Math.min(ceiling-floor,Math.max(4,Math.ceil((last-first)/stride)+2))
  const span=Math.min(count*stride,ceiling-floor)
  const start=Math.max(floor,Math.min(ceiling-span,Math.floor((first+last-span)/2)))
  low=bikeNumber(start*quantum)
  high=bikeNumber((start+span)*quantum)
  const ticks=Array.from({length:count+1},(_,i)=>bikeNumber((start+Math.round(i*span/count))*quantum))
  for(const tick of ticks){
   const y=yFor(tick)
   const tickLabel=id===0?(tick===5&&rows.some(a=>a.r?.fivePlus)?'5+':tick)+(tick===1?' break':' breaks'):convert(tick)
   parts.push(text(left-7,y+4,tickLabel,id!==0&&String(tickLabel).length>7?10:12,'#70675e','end'))
   links.push('<path d="M'+left+' '+y+'H'+width+'" stroke="#e2dbd3" stroke-width="1"/>')
  }
 }
 for(let j=0;j<rows.length;j++){
  const {date,today,r,value,planned}=rows[j],x=left+step*(slots-rows.length+j+.5)
  if(today)parts.push('<rect x="'+(x-step*.48)+'" y="8" width="'+step*.96+'" height="'+(height-13)+'" fill="#ffac57" fill-opacity=".18"/>')
  if(!compact)parts.push(text(x,height-5,dateText(date),11))
  if(value==null){
   prior=null;continue
  }
  const y=yFor(value)
  const rate=r.rating||'Unrated',color=effortColors[rate]||effortColors.Unrated
  let v=!loaded(k)&&repRange(r.value)?r.value:r.fivePlus?'5+':convert(value)
  if(compact&&typeof v==='number'&&String(v).length>5)v=+v.toPrecision(3)
  const hollow=today&&!r.rating
  const caption=planned?'Today, '+(loaded(k)?'selected weight ':'goal ')+v+' '+(loaded(k)?'':metric)+', '+rate:(today?'Today':dateText(date))+', '+describe(r)+(isRep(k)?' of '+r.target+' reps':'')+', '+rate
  labels.push(caption)
  if(prior)links.push('<path d="M'+prior.x+' '+prior.y+'L'+x+' '+y+'" stroke="#aaa097" stroke-width="1.8" ' + (planned?'stroke-dasharray="3 3"':'') + ' fill="none"/>')
  const goal=isRep(k)?r.target:id===12?r.distanceTarget:null
  const missed=!planned&&missedGoal(r.value,goal)
  const size=compact?4:5
  const mark=missed
   ?'<path class="missedGoal" transform="translate('+x+' '+y+')" d="M-'+size+' -'+size+'L'+size+' '+size+'M-'+size+' '+size+'L'+size+' -'+size+'" fill="none" stroke="#921d26" stroke-width="3" stroke-linecap="round"/>'
   :'<circle cx="'+x+'" cy="'+y+'" r="'+(compact?5:6)+'" stroke="'+(hollow?'#808185':'none')+'" stroke-width="'+(hollow?2:0)+'" fill="'+(hollow?'#ffeedb':color)+'"/>'
  parts.push('<g><title>'+escapeText(caption+(missed?', goal missed':''))+'</title>'+mark+(compact||id===17?'':text(x,y-9,v,String(v).length>4?11:13,'#322b27','middle',650))+'</g>')
  if(id!==17&&!planned&&!today&&goal!=null&&goal!==currentGoal){
   const note=String(goal)
   const noteY=y+(compact?16:18)
   parts.push(text(x,noteY,note,compact?(note.length>5?9:11):12,'#665748').replace('<text ','<text paint-order="stroke" stroke="#fffcf8" stroke-width="3" '))
  }
  prior={x,y}
 }
 const svg='<svg role="img" aria-label="'+escapeText('Lap '+lap+', '+metric+'. '+labels.join('. '))+'" viewBox="0 0 '+width+' '+height+'" style="min-width:'+(compact?'0':width)+'px">'+links.join('')+parts.join('')+'</svg>'
 if(compact)return '<div class="lapGraph"><span class="historyLabel">History</span>'+svg+'</div>'
 return '<div class="plotWrap"><b>'+metric+'</b><div class="plotScroll">'+svg+'</div></div>'
}
function refreshGraph(field,n){
 const box=field.closest('.stationPage')?.querySelector('.lapGraph')
 if(box&&(n===(view??slot())||field.closest(".stationPage")?.querySelector(".resultPanel")&&n===slot()+1))box.outerHTML=lapGraph(current(n),lapAt(n),n)
}

function work(){
drag=null;closeBox();screen='work'
phone.innerHTML=`<div class="timerBar"><header class="row" id="workNav">
 ${ib('quickMenu()','menu','Menu')}
 <div class="clockReadout"><b id="counter"></b><strong id="lapContext" hidden></strong></div>
 <div id="pace"><svg id="wave" style="overflow:visible"><svg width="100%" height="100%" viewBox="0 0 200 48" preserveAspectRatio="none"><path id="curve" stroke="#ffc593" stroke-width="2.6" fill="none"/><path d="M100 1V47" stroke="#ffffff55"/></svg><circle id="dot" cx="50%" r="6" fill="#ff893d"/></svg> ${btn('finishBox()',icon('finish',18)+'Finish','finishWorkout','aria-label="Finish workout"')}<button id="backLive" class="returnLive" onclick="closeBox();viewPage(null,view<=slot()?1:-1)" hidden>Return to <strong id="returnStation"></strong></button></div><button id="pause" onclick="toggleClock()"></button>

</header>
<div id="track" role="slider" aria-label="Circuit time in seconds" tabindex="0" aria-valuemin="0" aria-valuemax="86400"><div id="belt"></div><div id="ticks"></div><div id="lapLabels"></div></div>
</div><main id="work"></main>`
draw();bindSwipe($('work'));stayAwake()
let tr=$('track')
tr.onpointerdown=e=>{
 if(modal.open||drag||e.button>0)return
 tr.setPointerCapture(e.pointerId)
 if(live()){beginRoute(e);return}
 drag={x:e.clientX,t:elapsed(),id:e.pointerId,offset:run.rewound||0}
}
tr.onpointermove=e=>{
 if(!drag||e.pointerId!==drag.id)return
 if(drag.route){moveRoute(e);return}
 run.ready=false
 run.t=clamp(drag.t+(drag.x-e.clientX)/scale(),0,86399)
 run.rewound=drag.offset+drag.t-run.t
}
tr.onpointerup=e=>finishDrag(e,false)
tr.onpointercancel=e=>finishDrag(e,true)
tr.onlostpointercapture=e=>finishDrag(e,false)
tr.onkeydown=e=>{
 if(modal.open||drag||!['ArrowRight','ArrowLeft'].includes(e.key))return
 e.preventDefault()
 let d=e.key==='ArrowRight'?1:-1
 if(live()){commitRoute(d,0);return}
 const time=elapsed(),target=clamp(time+d,0,86399)
 run.rewound=(run.rewound||0)+time-target;run.ready=false;run.t=target;draw()
}
}
function beginRoute(e){
 drag={route:true,n:slot(),x:e.clientX,dx:0,id:e.pointerId,start:e.timeStamp}
}
function moveRoute(e){
 if(!drag?.route||drag.id!==e.pointerId)return
 drag.dx=clamp(e.clientX-drag.x,-3*75*scale(),3*75*scale())
 let strip=$('future')
 if(strip)strip.style.transform='translateX('+drag.dx+'px)'
}
function finishDrag(e,cancel){
 if(!drag||(e&&e.pointerId!==drag.id))return
 let g=drag;drag=null
 if(!g.route){save();draw();return}
 if(g.n!==slot()||!live()){belt();return}
 let step=75*scale(),amount=Math.abs(g.dx)
 let d=cancel||amount<Math.min(34,step*.28)?0:-Math.sign(g.dx)*Math.max(1,Math.round(amount/step))
 commitRoute(d,g.dx)
}
function commitRoute(d,dx){
 const index=db.order.indexOf(at(slot()+1))
 if(d){
  const now=slot()
  const previewKey=view!=null&&view>now?current(view):null
  routeNext(mod(index+d),d)
  if(previewKey!==null){
   // A timeline edit changes interval numbers. Follow the machine across lap boundaries.
   view=null
   for(let i=now+1;i<=now+db.order.length;i++){
    if(current(i)!==previewKey)continue
    if(i!==now+1||!upNext())view=i
    break
   }
   draw()
  }else if(upNext()&&view==null)draw('top',Math.sign(d))
  else belt()
 }
 const strip=$('future')
 if(!strip)return
 strip.style.transform=''
 if(strip.animate&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  strip.animate([{transform:'translateX('+(dx+d*75*scale())+'px)'},{transform:'translateX(0)'}],{duration:240,easing:'cubic-bezier(.2,.68,.25,1)'})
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
 if(r)r.target=v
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
 if(n!==(view??slot()))return
 const tmp=document.createElement('div')
 tmp.innerHTML=panels()
 field.closest('.stationPage').querySelector('.entry').innerHTML=tmp.querySelector('.entry').innerHTML
}
// Photo 6266 labels positions in pounds, counted from the top.
// The HOIST placard in 6274 has fewer rows than the actual stack.
const stackLabels={
 20:{lb:[10,25,40,55,70,85,100,115,130,145,160,175,190,205,220,235,250,265,280,295]},
 ...Object.fromEntries([4,6,8,9,11,13,15,18].map(id=>[id,{bands:['red','white','blue']}]))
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
let pin=type==='pin'?'<label class="pinField" data-band="'+infoPin.band+'"><span class="pinBadge"><input type="text" aria-label="Pin number" inputmode="numeric" enterkeyhint="done" maxlength="3" autocomplete="off" value="'+(l??1)+'" onfocus="this.select()" onclick="this.select()" oninput="typePin(this,'+i+')" onkeydown="if(event.key===&quot;Enter&quot;)this.blur()" onblur="this.value=this.dataset.valid??this.defaultValue"><span>Pin</span></span><span class="metricName">Weight</span><small class="pinWeight">'+infoPin.weight+'</small></label>':''
let controls=loaded(k)?`<div class="step">${btn('changeLoad(-1,'+i+')','−','','aria-label="Lower load"')} ${pin} ${btn('changeLoad(1,'+i+')','+','','aria-label="Raise load"')}</div>`:''

let head='<div class="station"><div class="photo"><img alt="'+title(k)+'" src="'+photos[id]+'"></div><div class="details"><h2>'+numberedTitle(k)+'</h2><div class="goalRow">'+target+'</div>'+controls+'</div></div>'
if(choices[id]&&browsing==null){
const options='<div class="pair"><b class="number">'+stationNumber(k)+'.</b>'+choices[id].map((name,j)=>btn('swapMode('+i+','+j+')',name,k===id+':'+j?'on':'soft')).join('')+'</div>'
head=head.replace('<h2>'+numberedTitle(k)+'</h2>','').replace('<div class="details">','<div class="details dual">'+options)
}

return '<section class="machine" aria-label="'+(switching?'Upcoming':'Current')+' station">'+head+'</section>'
}
function previousPanel(k,l,i){
let id=idOf(k)
return '<div class="previous"><img alt="" src="'+photos[id]+'"><div class="fill"><small>Last</small><h3>'+numberedTitle(k)+'</h3></div>'+'</div>'
}
function bikeSmile(id){
 const shades=id===16
 const eyes=shades?
 '<path d="M60 99Q98 94 137 102Q150 106 163 102Q202 94 240 99L240 111Q234 112 233 122C227 177 171 170 164 132Q150 109 136 132C129 170 73 177 67 122Q66 112 60 111Z"/><path d="M85 129L101 112M101 134L115 119M183 129L199 112M199 134L213 119" stroke="#fff5e5" stroke-width="5" opacity=".82"/>':
 '<ellipse cx="119" cy="116" rx="12" ry="28"/><ellipse cx="181" cy="116" rx="12" ry="28"/>'
 return '<svg class="bikeSmile" viewBox="0 0 300 300" aria-hidden="true" fill="#30251f" stroke-linecap="round"><g transform="rotate('+(shades?8:-9)+' 150 150)"><circle cx="150" cy="150" r="123" fill="#ff8b36"/>'+eyes+'<path d="M85 171C105 240 195 240 215 171M76 176L94 166M206 166L224 176" stroke="#30251f" stroke-width="10" fill="none"/></g><path fill="#f76a19" d="M50 14Q52 36 72 38Q52 40 50 62Q48 40 28 38Q48 36 50 14M264 221Q266 248 289 250Q266 252 264 279Q262 252 239 250Q262 248 264 221"/><path fill="#ffb951" d="M25 60Q26 72 37 73Q26 74 25 86Q24 74 13 73Q24 72 25 60"/></svg>'
}
let resultState=null,advanceTimer=0,slideState=null
function resultOpen(n){
 return resultState?.session===run&&resultState.index===n&&resultState.shown
}
function resultPanel(head,k,i,r,body){
 const next=current(i+1)
 const graph=types[idOf(next)]==='bike'?'<div class="nextSmile">'+bikeSmile(idOf(next))+'</div>':lapGraph(next,lapAt(i+1),i+1)
 const effort=body.slice(body.lastIndexOf('<div class="row label">'))
 const amount=idOf(k)===0?describe(r):r.value+' reps'
 const titleRow='<span class="resultName"><small>Last</small><strong>'+numberedTitle(k)+'</strong></span>'
 const edit='<button class="editLast" onclick="restoreEntry()" aria-label="Edit '+escapeText(title(k)+' '+amount)+'"><img alt="" src="'+photos[idOf(k)]+'">'+titleRow+'<span class="resultAmount">'+escapeText(amount)+icon('left',18)+'</span></button>'
 return '<div class="stationPage">'+head+'<section class="activeEntry resultPanel">'+graph+'<div class="completed resultSummary">'+edit+'<div class="entry">'+effort+'</div></div></section></div>'
}
function canAdvance(n){
 return run&&view==null&&n===slot()&&upNext()&&run.sets[n]?.value!=null&&(isRep(current(n))||idOf(current(n))===0)
}
function advanceEntry(n){
 if(!canAdvance(n))return
 resultState={session:run,index:n,shown:true}
 draw('bottom',1)
}
function restoreEntry(){
 if(!upNext()||!resultOpen(slot())||view!=null)return
 const panel=$('work').querySelector('.resultPanel')
 if(!panel)return
 const offset=slideState?.panel===panel?Math.max(0,slideState.moving.getBoundingClientRect().left-$('work').getBoundingClientRect().left):0
 resultState.shown=false
 draw('bottom',-1,offset)
}
function movingTitle(root){
 const page=root.firstElementChild
 if(!page?.querySelector||!page.animate||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return null
 const photo=page.querySelector('.station .photo img'),name=page.querySelector('.station h2'),graph=page.querySelector('.lapGraph')
 if(!name||!photo)return null
 return {oldStation:page.querySelector('.station'),photo:photo.getBoundingClientRect(),name:name.getBoundingClientRect(),graph,box:graph?.getBoundingClientRect()}
}
function animateTitle(root,from){
 const page=root.firstElementChild,header=page.querySelector('.previous'),station=page.querySelector('.machine .station')
 if(!header)return
 const opts={duration:400,easing:'cubic-bezier(.24,.7,.27,1)',fill:'backwards'}
 const fly=(node,box,photo)=>{
  const end=node.getBoundingClientRect(),ratio=box.height/end.height
  const sx=photo?box.width/end.width:1
  const sy=photo?ratio:1
  const dy=photo?box.top-end.top:box.top+box.height/2-end.top-end.height/2
  node.animate([{transformOrigin:'0 0',transform:'translate('+(box.left-end.left)+'px,'+dy+'px) scale('+sx+','+sy+')'},{transformOrigin:'0 0',transform:'none'}],opts)
 }
 const area=header.parentElement
 area.classList.add('receiving')
 fly(header.querySelector('img'),from.photo,true)
 fly(header.querySelector('h3'),from.name,false)
 header.querySelector('small').animate([{opacity:0},{opacity:1}],{...opts,delay:180,duration:230})
 if(from.graph){
  const frame=document.createElement('div')
  const rect=root.getBoundingClientRect()
  frame.className='graphExit';frame.inert=true;frame.setAttribute('aria-hidden','true')
  Object.assign(frame.style,{top:from.box.top-rect.top+'px',height:from.box.height+'px'})
  frame.append(from.graph);root.append(frame)
  from.graph.animate([{transform:'none',opacity:1},{transform:'translateY(105%)',opacity:.1}],{...opts,duration:330,fill:'forwards'}).onfinish=()=>frame.remove()
 }
 const old=from.oldStation
 old.inert=true;old.setAttribute('aria-hidden','true')
 old.querySelector('h2').style.visibility='hidden'
 old.querySelector('.photo').style.visibility='hidden'
 Object.assign(old.style,{position:'absolute',top:station.offsetTop+'px',left:'0',width:'100%',pointerEvents:'none',zIndex:0})
 station.after(old)
 station.style.position='relative';station.style.zIndex='1'
 old.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateY(28px)'}],{...opts,duration:230,fill:'forwards'}).onfinish=()=>old.remove()
 const slide=station.animate([{transform:'translateX(100%)'},{transform:'translateX(0)'}],{...opts,delay:45})
 slide.onfinish=()=>area.classList.remove('receiving')
}
function interceptSlide(root,e){
 const state=slideState
 if(state?.outgoing?.isConnected&&state.previous>=0&&view==null){
  const box=state.outgoing.getBoundingClientRect()
  if(e.clientX>=box.left&&e.clientX<=box.right&&e.clientY>=box.top&&e.clientY<=box.bottom){
   e.preventDefault()
   viewPage(state.previous,-1)
   return true
  }
 }
 if(!state||state.panel!==root.querySelector('.resultPanel')||!resultOpen(slot()))return false
 if(e.clientY<state.panel.getBoundingClientRect().top||e.target?.closest?.('.ratings button'))return false
 e.preventDefault();restoreEntry();return true
}

function panels(preview=null,browsing=view){
let n=slot(),i=browsing??n,k=(!upNext()?preview:null)??current(i),id=idOf(k),p=pref(k),r=preview&&!upNext()?null:run.sets[i],l=r?r.load:loadFor(k),type=types[id],t=elapsed()%75
let switching=browsing==null&&(t>=60)
let head=machinePanel(switching?n+1:i,switching,preview,browsing)
let body='',value=r?.value
if(isRep(k)){
let a=r?.target??p.target,low=Math.max(1,a-5),other=value!=null&&(repRange(value)?value!=='<'+low&&value!=='>'+a:value<low||value>a)
body=`<div class="row label"><span>How many?${other?' · '+escapeText(value):''}</span>${value!=null?btn('clearSet()','Clear','link'):''}</div><div class="grid">${[btn('otherReps(0)','&lt;'+low,value==='<'+low?'on':''),
...Array.from({length:a-low+1},(_,j)=>btn('record('+(low+j)+')',low+j,value===low+j?'on':'')),btn('otherReps(1)','&gt;'+a,value==='>'+a?'on':'')].join('')}</div>`
}else if(type==='breaks'){
body='<div class="row label"><span>Breaks</span>'+(value!=null?btn('clearSet()','Clear','link'):'')+'</div><div class="grid plank">'+[0,1,2,3,4,5].map(v=>{const chosen=value!=null&&Math.min(5,value)===v;return btn('record('+v+')',v===5?'5+':v,chosen?'on':'','aria-pressed="'+chosen+'"')}).join('')+'</div>'
}else if(type==='distance'){
const u=r?.unit??db.unit
body='<div class="row label"><span>How far?</span>'+(switching?'<small>Target '+(r?.distanceTarget??bikeGoal(u))+' '+u+'</small>':'')+'</div>'+bikeField(i,false,u,value??r?.distanceTarget??bikeGoal(u))
}
if(type!=='bike'){
 const controls=effortButtons(k,i)
 body+='<div class="row label"><span>How hard?</span></div><div class="grid ratings">'+controls+'</div>'
}


if(browsing!=null&&i>n)body=''
if(type==='bike'&&!switching)body=bikeSmile(id)

if(switching&&resultOpen(n)&&r?.value!=null)return resultPanel(head,k,i,r,body)
const info=switching?previousPanel(k,l,i):type!=='bike'?lapGraph(k,lapAt(i),i):''
const tail=switching?'<section class="completed" aria-label="Previous station entry">':'<section class="activeEntry">'
return '<div class="stationPage'+(browsing==null?'':i<=n?' historyPage':' previewPage')+'">'+head+tail+info+'<div class="entry">'+body+'</div></section></div>'
}
function motionFor(oldN,oldSwitch,n,switching){
 if(view!=null||drag||oldN<0)return ''
 if(n===oldN&&!oldSwitch&&switching)return 'top'
 if(n===oldN+1&&oldSwitch&&!switching)return 'bottom'
 return ''
}
function draw(part='',direction=1,offset=0){
if(screen!=='work')return
let n=slot(),t=elapsed()%75
if(view!=null&&(lastSlot!==n||lastPhase!==(t>=60))){
 direction=view<=lastSlot?1:-1;view=null;part='both';offset=0
 if(modal.open&&modal.dataset?.past)closeBox()
}
const arriving=part==='top'&&!lastPhase&&t>=60&&view==null
 const arrived=part==='bottom'&&resultOpen(lastSlot)&&lastSlot!==n&&view==null
 if(t<60||resultState?.index!==n)resultState=null
 if(advanceTimer){clearTimeout(advanceTimer);advanceTimer=0}
 if(slideState){slideState=null}
 if(modal.open&&modal.className==='reviewPanel'&&(n!==lastSlot||!$('reviewTime')&&!readyOnly())){
  const list=modal.querySelector('.reviewList'),offset=list?.scrollTop,height=list?.scrollHeight
  review()
  if(offset){
   const updated=modal.querySelector('.reviewList')
   updated.scrollTop=offset+updated.scrollHeight-height
  }
 }
 lastSlot=n;lastPhase=t>=60

const root=$('work'),sel=part==='top'?'.machine .station':part==='bottom'?'.stationPage > section:last-child':'.stationPage'
const origin=arriving?movingTitle(root):null
 const old=part&&root.firstElementChild&&root.querySelector(sel)
$('lapContext').hidden=view==null
if(view!=null)$('lapContext').textContent=(view<=n?'Past':'Preview')+' \u00b7 Lap '+lapAt(view)
$('workNav').querySelector('.finishWorkout').hidden=readyOnly()||live()||view!=null
root.innerHTML=panels()
$('backLive').hidden=view==null

if(arriving&&canAdvance(n)&&typeof setTimeout==='function'){
  const session=run
  advanceTimer=setTimeout(()=>{advanceTimer=0;if(session===run&&!modal.open&&!drag&&canAdvance(n))advanceEntry(n)},900)
 }
 if(origin)animateTitle(root,origin)
 else if(old&&old.animate&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
const fresh=root.querySelector(sel),width=root.clientWidth
const duration=part==='bottom'?Math.max(95,390*(1-Math.abs(offset)/width)):part==='both'?Math.max(105,290*(1-Math.abs(offset)/width)):350
const opt={duration,easing:'cubic-bezier(.22,.72,.22,1)',fill:'both'}
old.inert=true;old.setAttribute('aria-hidden','true')
Object.assign(old.style,{position:'absolute',top:fresh.offsetTop+'px',left:'0',width:'100%',height:fresh.offsetHeight+'px',margin:'0',pointerEvents:'none',zIndex:3})
if(part==='top')fresh.parentElement.append(old);else root.append(old)
const slide=(el,from,to)=>el.animate([{transform:'translateX('+from+'px)'},{transform:'translateX('+to+'px)'}],opt)
// History belongs to the station above. Only the entry controls travel sideways.
const graph=part==='bottom'&&fresh.querySelector('.lapGraph')
const reversing=part==='bottom'&&direction<0&&old.querySelector('.lapGraph')
function slideHistory(chart,reverse=false){
 const hidden={transform:'translateY(-100%)',clipPath:'inset(100% 0 0 0)',zIndex:4}
 const start=reverse?Math.min(100,offset/width*100):0
 const visible={transform:'translateY(-'+start+'%)',clipPath:'inset('+start+'% 0 0 0)',zIndex:4}
 chart.animate(reverse?[visible,hidden]:[hidden,visible],{...opt,fill:reverse?'forwards':'none'})
}
if(arrived&&old.querySelector?.('.resultSummary')&&fresh.querySelector?.('.entry')){
   const entry=old.querySelector('.resultSummary'),newEntry=fresh.querySelector('.entry')
   old.style.background='transparent';old.querySelector('.lapGraph,.nextSmile')?.style.setProperty('visibility','hidden')
   slideState={outgoing:entry,previous:n-1};slide(entry,0,-width).onfinish=()=>{if(slideState?.outgoing===entry)slideState=null;old.remove()}
   slide(newEntry,width,0).onfinish=e=>e.target.cancel()
  }else{
   if(part==='bottom'&&direction===1&&!upNext()&&n>0)slideState={outgoing:old,previous:n-1}
   let outgoing=old,moving=fresh
   if(graph){
    slideHistory(graph)
    moving=fresh.querySelector('.resultSummary')||fresh.querySelector('.entry')
   }else if(reversing){
    old.style.background='transparent'
    outgoing=old.querySelector('.resultSummary')
    slideHistory(reversing,true)
   }
   slide(outgoing,offset,-direction*width).onfinish=()=>{if(slideState?.outgoing===old)slideState=null;old.remove()}
   const incoming=slide(moving,direction*width+offset,0)
   if(part==='bottom'&&direction===1&&resultOpen(n))slideState={panel:fresh,moving}
  incoming.onfinish=()=>{if(slideState?.panel===fresh)slideState=null;incoming.cancel()}
  }
}
$('pause').innerHTML=icon(run.started==null?'play':'pause');$('pause').setAttribute('aria-label',run.ready?'Start clock':run.started==null?'Resume':'Pause')
const track=$('track')
track.tabIndex=0
track.setAttribute('aria-label',live()?'Next station':'Circuit time in seconds')
track.setAttribute('aria-valuemin',live()?1:0)
track.setAttribute('aria-valuemax',live()?db.order.length:86400)
belt();clock()
}
function swipeCommit(dx,dt,width){
return Math.abs(dx)>=Math.min(80,width*.20)||(Math.abs(dx)>=30&&Math.abs(dx)/Math.max(1,dt)>.48)
}
function bindSwipe(root){
let g=null,blockUntil=0
root.ondragstart=e=>e.preventDefault()

root.addEventListener?.('click',e=>{if(performance.now()<blockUntil&&e.detail){e.preventDefault();e.stopImmediatePropagation()}},true)
root.onpointerdown=e=>{
  if(e.isPrimary&&e.button===0&&interceptSlide(root,e)){blockUntil=0;g=null;return}
 if(!e.isPrimary||e.button!==0||drag||g||e.target?.closest?.('input'))return
 g={result:!!e.target?.closest?.('.resultPanel'),id:e.pointerId,x:e.clientX,y:e.clientY,start:e.timeStamp,page:root.firstElementChild,w:root.clientWidth,dx:0}
}
root.onpointermove=e=>{
 if(!g||e.pointerId!==g.id)return

 if(g.page!==root.firstElementChild){g=null;return}
 let dx=e.clientX-g.x,dy=e.clientY-g.y
 if(!g.dir){
  if(Math.hypot(dx,dy)<9)return
  if(Math.abs(dx)<Math.abs(dy)*1.2){g=null;return}
  root.setPointerCapture(e.pointerId)

 }
 if(g.result&&dx>0&&resultOpen(slot())&&dx>=26){
   blockUntil=0;g=null;restoreEntry();return
  }
  if(g.result&&dx>0)return
  const dir=dx<0?1:-1
 if(g.dir!==dir){
  g.dir=dir
  g.preview?.remove()
  const tmp=document.createElement('div')
  g.browse=!run.ready
  if(g.browse){
   g.target=adjacent(dir)
   g.blocked=g.target!==null&&(g.target<0||g.target>slot()+db.order.length)
   if(g.blocked){g.preview=null;g.page.style.transform='';return}
   tmp.innerHTML=panels(null,g.target)
  }else{
   let id=db.order[mod(db.order.indexOf(at(slot()))+dir)]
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

 if(!a.dir)return
 blockUntil=performance.now()+300
 a.preview?.remove();if(a.blocked)return
 if(a.page!==root.firstElementChild)return
 a.page.style.transform=''
 if(!cancel&&swipeCommit(a.dx,e.timeStamp-a.start,a.w)){if(a.browse)viewPage(a.target,a.dir,a.dx);else move(a.dir,a.dx);return}
 if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)a.page.animate([{transform:'translateX('+a.dx+'px)'},{transform:'translateX(0)'}],{duration:140,easing:'ease-out'})
}
root.onpointerup=e=>end(e,false)
root.onpointercancel=root.onlostpointercapture=e=>end(e,true)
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
 if(!v||types[idOf(k)]!=='pin')return
 field.dataset.valid=String(v)
 writeLoad(n,k,v)
 refreshPin(field,k,v)
 refreshEffort(field,n)
 refreshGraph(field,n)
}
function changeLoad(d,n=view??slot()){
if(!loaded(current(n)))return
let k=current(n),r=run.sets[n],v=r?r.load:loadFor(k)
if(v==null)v=1
v=clamp(v+d*pref(k).step,1,999)
writeLoad(n,k,v);draw()
}
function record(value,n=view??slot(),render=true){
if(run.skips)delete run.skips[n];let k=current(n),p=pref(k),r=run.sets[n],target=r?.target??p.target
run.sets[n]={n,key:k,lap:lapAt(n),value,...(idOf(k)===12?{distanceTarget:r?.distanceTarget??bikeGoal(db.unit)}:{}),...(idOf(k)===0&&value===5?{fivePlus:true}:{}),load:r?r.load:loadFor(k),target,unit:r?.unit??db.unit,manual:!!r?.manual,rating:r?.manual?r.rating:loaded(k)&&(repRange(value)?value[0]==="<"&&+value.slice(1)<=10:value<10)?'Hard':null}
save();if(render){
  if(canAdvance(n)){
   draw()
   advanceEntry(n)
  }else draw()
 }
}
function rateIt(v){
 const n=view??slot(),k=current(n)
 if(types[idOf(k)]==='bike')return
 let r=keepSet(n,k)
 r.rating=r.rating===v?null:v;r.manual=true; if(idOf(k)===12&&r.rating&&r.value==null)r.value=r.distanceTarget??bikeGoal(r.unit)
 save();draw()
}
function clearSet(){let r=run.sets[view??slot()];if(r){r.value=null;r.manual=false;r.rating=null;delete r.fivePlus}save();draw()}
function otherReps(high){
 if(!isRep(current(view??slot())))return
 const n=view??slot(),t=run.sets[n]?.target??pref(current(n)).target
 record(high?'>'+t:'<'+Math.max(1,t-5),n)
}
function bikeStep(unit){return unit==='m'?10:.01}
function bikeGoal(unit){
 const saved=db.bikeTargets?.[unit]
 if(saved>0)return saved
 const last=db.sessions.flatMap(x=>x.sets).findLast(x=>x.key==='12:0'&&x.unit===unit&&x.value>0)
 return last?.value??({mi:.25,km:.4,m:400})[unit]
}
function bikeNumber(v){return Number(v.toFixed(4))}
function bikeAdjust(v,d,unit){return bikeNumber(clamp(v+d*bikeStep(unit),.0001,99999))}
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
 field.dataset.valid=String(+raw)
 bikeWrite(n,goal,+raw)
 refreshGraph(field,n)
 if(goal){refreshEffort(field,n);if(n===(view??slot())&&run.sets[n]?.value==null){const dist=field.closest('.stationPage')?.querySelector('.entry .ride input');if(dist){dist.defaultValue=dist.value=String(+raw);delete dist.dataset.valid}}}
}
function bikePress(n,goal,d){
 const r=run.sets[n],u=r?.unit??db.unit,t=r?.distanceTarget??bikeGoal(u)
 const v=goal?t:r?.value??t
 bikeWrite(n,goal,goal?bikeAdjust(v,d,u):bikeNumber(clamp(v+d*bikeStep(u),0,99999)))
 draw()
}
function adjustedPin(k,pin,d){
 const max=stackLabels[idOf(k)]?.lb?.length
 return clamp(pin+d*pref(k).step,1,max&&pin<=max?max:999)
}
function effortDelta(v){return v==='Easy'?1:v==='Hard'?-1:0}
function effortLabel(v,separator="<br>"){
 return v==='Good'?v:'<span>Too'+separator+v.toLowerCase()+'</span>'
}
function nextTarget(r){
 const k=r.key,d=effortDelta(r.rating)
 if(loaded(k)&&r.load!=null){
  return {from:r.load,to:adjustedPin(k,r.load,d),unit:'pin'}
 }
 if(idOf(k)===12){
  const from=r.distanceTarget??bikeGoal(r.unit)
  if(db.bikeTargets?.[r.unit]!=null&&db.bikeTargets[r.unit]!==from)return
  return {from,to:bikeAdjust(from,d,r.unit),unit:r.unit}
 }
 if(isRep(k)&&!loaded(k)&&pref(k).target===r.target){
  return {from:r.target,to:clamp(r.target+d,5,40),unit:'reps'}
 }
}
function effortButtons(k,n){
 const r=run.sets[n]??{key:k,load:loadFor(k),target:pref(k).target,unit:db.unit}
 const earlier=loggedSets().some(a=>a.key===k&&a.n<n)
 return ['Easy','Good','Hard'].map(v=>{
  const target=!earlier&&nextTarget({...r,rating:v})
  const selected=r.rating===v
  let label=effortLabel(v),attrs='aria-pressed="'+selected+'"'
  if(target){
   const direction=Math.sign(target.to-target.from)
   label+='<svg class="effortArrow" aria-hidden="true" viewBox="0 0 24 24"><path transform="rotate('+(-45*direction)+' 12 12)" d="M3 12H21M14 5L21 12L14 19"/></svg>'
   attrs+=' aria-label="'+(v==='Good'?v:'Too '+v.toLowerCase())+', next workout '+['decrease','maintain','increase'][direction+1]+'"'
  }
  return btn("rateIt('"+v+"')",label,(v==='Hard'?'hard ':'')+(selected?'on':''),attrs)
 }).join('')
}
function refreshEffort(field,n){
 if(n!==(view??slot()))return
 const row=field.closest('.stationPage')?.querySelector('.ratings')
 if(row)row.innerHTML=effortButtons(current(n),n)
}

function toggleClock(){if(drag)return;rememberPaint();if(run.ready){run.ready=false;run.date=Date.now();stayAwake()}run.t=elapsed();run.inkCursor=run.t;run.started=run.started==null?Date.now():null;save();draw()}
function setTime(t,resume=false){run.inkCursor=t;run.ready=false;run.t=Math.max(0,t);if(resume||run.started!=null)run.started=Date.now();view=null;save();closeBox();draw()}
function scale(){return $('track').clientWidth/180}
// Keep one visit per timer interval, keyed by station even after a route change.
function rememberPaint(){
 if(!live())return
 const now=elapsed(),end=Math.floor(now/75),ink=run.ink??={}
 // Resume from the last sampled running interval, never from a manual seek.
 const start=Math.max(0,end-1152,Math.floor(Math.max(run.t,run.inkCursor??0)/75))
 for(let i=start;i<=end;i++){
  if(skipped(i))continue
  const id=at(i),key=i+'-'+id
  ink[key]={id,i}
 }
 run.inkCursor=now
}
function visitLines(){
 rememberPaint()
 const visits=new Map(Object.entries(run.ink||{}))
 // Include explicit results, including those from sessions started before the update.
 for(const r of [...run.retained||[],...Object.values(run.sets)]){
  if(skipped(r.n))continue
  const id=idOf(r.key)
  const tag=r.n+'-'+id
  if(visits.has(tag)||((r.value!=null||r.rating)&&r.n*75<=elapsed()))visits.set(tag,{id,i:r.n,rating:r.rating,lap:r.lap})
 }
 return [...visits.values()].sort((a,b)=>a.i-b.i)
}
function strokes(visits,id,n,locked,laps){
 const lines=visits.filter(v=>v.id===id)
 const active=locked&&!skipped(n)&&(live()||lines.some(v=>v.i===n))
 if(active&&!lines.some(v=>v.i===n))lines.push({i:n,lap:lapAt(n),rating:run.sets[n]?.rating})
 const marks=laps.map(lap=>{
  const bars=lines.filter(v=>v.lap===lap).map(v=>{
   const tone=['Easy','Good','Hard'].includes(v.rating)?v.rating:'Unrated'
   return '<i class="'+tone+'"'+(active&&v.i===n?' id="wetInk"':'')+'></i>'
  }).join('')
  return '<span>'+bars+'</span>'
 }).join('')
 return '<div class="strokes" aria-hidden="true" data-station="'+id+'">'+marks+'</div>'
}

function numberedTitle(k){
 return '<span class="stationId">'+stationNumber(k)+'</span><span class="stationText">'+stationName(k)+'</span>'
}
function belt(){
 const n=slot(),s=scale(),transition=upNext(),index=db.order.indexOf(at(n+1)),focus=n+Number(transition)


 const lap=lapAt(n)
 const laps=Array.from({length:Math.min(lap,6)},(_,i)=>Math.max(1,lap-5)+i)
 const visits=visitLines()
 for(const v of visits)v.lap??=lapAt(v.i)
 $('lapLabels').innerHTML=laps.map(j=>'<span'+(j===lap?' aria-current="true"':'')+'>Lap '+j+'</span>').join('')
 $('track').style.setProperty('--laps',laps.length)
 if(view!=null)$('returnStation').textContent=title(current(focus))
 $('track').className=transition?'changing':''
 function segment(k,j,buffer=false){
  const past=!buffer&&j<focus,active=!buffer&&j===focus,rest=!buffer&&j===n&&transition
  const state=past?'past':active?'current':'later'
  const selected=!buffer&&view!=null&&view===j?' inspected':''
  const visible=active&&!transition
  const label=visible?'<span id="runningTitle">'+title(k)+'</span>':past?'<span class="pastId">'+stationNumber(k)+'</span>':title(k)
  return '<div class="seg '+state+selected+(j<0?" beforeStart":"")+'" style="width:'+75*s+'px"><b '+(visible?'id="liveBar" ':rest?'id="pastBar" ':past?'id="olderBar" ':'')+'aria-label="'+escapeText(title(k))+'">'+label+'</b><div class="rest '+(rest?'active':'')+'">15 s</div>'+strokes(visits,idOf(k),n,!buffer&&j===n,laps)+'</div>'
 }
 let queue=''
 for(let j=-3;j<=5;j++)queue+=segment(j<0?key(db.order[mod(index+j)]):current(n+1+j),n+1+Math.max(0,j),j<0)
 $('belt').innerHTML=segment(current(n-1),n-1)+segment(current(n),n)+'<div class="futureClip" style="width:'+180*s+'px"><div id="future" style="margin-left:'+(-225*s)+'px">'+queue+'</div></div>'
 if(drag?.route&&drag.n===n)$('future').style.transform='translateX('+drag.dx+'px)'

 $('ticks').style.background='repeating-linear-gradient(to right,#c2b9b1 0 1px,transparent 1px '+5*s+'px)'
 $('track').setAttribute('aria-valuetext',live()?title(current(n+1)):duration(elapsed()))
}


function heightAt(phase){let u=(phase%1+1)%1;return 41-34*(1-Math.cos(Math.PI*(u<.375?u/.375:(1-u)/.625)))/2}
function clock(){
let e=elapsed(),t=e%75,n=Math.floor(e/75),tr=t>=60
if(modal.open&&$('reviewTime')){
 const time=duration(e+(run.rewound||0))
 if($('reviewTime').textContent!==time)$('reviewTime').textContent=time
}
if(drag?.route&&drag.n!==n)drag=null
if(n!==lastSlot||tr!==lastPhase){
 if(n>lastSlot&&lastSlot>=0)rememberFinished(lastSlot)
 if(tr)rememberFinished(n)
 draw(motionFor(lastSlot,lastPhase,n,tr));return
}
let s=scale(),k=current(n),reps=run.sets[n]?.target??pref(k).target
$('belt').style.transform='translate3d('+(-(75+t)*s)+'px,0,0)'
$('ticks').style.backgroundPositionX=(36-t)*s+'px'
$('track').setAttribute('aria-valuenow',live()?db.order.indexOf(at(n+1))+1:Math.floor(e))
const remaining=(tr?75:60)-t
$('counter').textContent=duration(Math.ceil(remaining))
$('pause').style.setProperty('--remaining',(run.ready?1:remaining/(tr?15:60))+'turn')

$('counter').className=run.ready?'ready':'';if(run.ready){$('counter').textContent='Ready';$('wave').style.display='none';return}
let wave=live()&&!tr&&isRep(k)&&view==null
$('wave').style.display=wave?'block':'none'
let phase=t*reps/60

if(wave){let d='';for(let x=0;x<=200;x+=2)d+=(x?'L':'M')+x+' '+heightAt(phase+(x-100)/106).toFixed(2);$('curve').setAttribute('d',d);$('dot').setAttribute('cy',heightAt(phase)*100/48+'%')}
}
setInterval(()=>{if(screen==='work'&&!document.hidden)clock()},40)
window.addEventListener('resize',()=>{if(screen==='work')belt();positionPanel()})
function finishBox(){
let count=loggedSets().length
show('Finish workout?', '<div class="card">'+duration(elapsed()+(run.rewound||0))+' elapsed · '+count+(count===1?' set':' sets')+' logged</div>'+btn('finish()','Save workout','primary')+btn('closeBox()','Keep going','secondary'),'quickMenu')
}
function discard(){if(confirm('Discard this workout and its entries?')){run=db.active=null;save();home()}}
function finish(){
let sets=loggedSets().sort((a,b)=>a.n-b.n)
for(const r of sets)r.lap??=lapAt(r.n)
let seen=new Set()
for(let r of sets){let k=r.key;if(seen.has(k))continue;seen.add(k)
 const target=nextTarget(r)
 if(!target)continue
 if(target.unit==='pin')pref(k).load=target.to
 else if(target.unit==='reps')pref(k).target=target.to
 else (db.bikeTargets??={})[target.unit]=target.to
}
db.sessions.push({date:run.date,seconds:Math.floor(elapsed()+(run.rewound||0)),skips:run.skips||{},bypasses:run.bypasses||[],sets});run=db.active=null;save();home();notice(persistent?'Workout saved on this device':'Saved in memory only')
}
function describe(r){
let id=idOf(r.key),v=r.value
return id===0?(r.fivePlus?'5+':v)+(v===1?' break':' breaks'):id===12?v+' '+r.unit:((loaded(r.key)||id===7)&&r.load!=null?labelLoad(r.key,r.load)+' × ':'')+v+' reps'
}
function dateText(t){return new Date(t).toLocaleDateString(undefined,{month:'short',day:'numeric'})}
function progress(){

let keys=db.order.flatMap(i=>choices[i]?[''+i+':0',''+i+':1']:[key(i)]).filter(k=>types[idOf(k)]!=='bike')
if(records('1:0').length)keys.push('1:0')
if(!records(selected).length)selected=keys.find(k=>records(k).length)||selected
show('Progress','<div class="stats"><div><small>Workouts</small><b>'+db.sessions.length+'</b></div><div><small>Sets</small><b>'+db.sessions.reduce((a,x)=>a+x.sets.length,0)+'</b></div><div><small>Minutes</small><b>'+Math.round(db.sessions.reduce((a,x)=>a+x.seconds,0)/60)+'</b></div></div><div id="exerciseList">'+keys.map(k=>btn("showProgress('"+k+"')",'<img src="'+photos[idOf(k)]+'" alt=""><span class="fill"><b>'+title(k)+'</b><small>'+(records(k).length?describe(records(k).at(-1)):'No sets yet')+'</small></span>'+icon('right',16),'item')).join('')+'</div>','progressPanel')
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
 const sets=all.filter(r=>(r.lap??1)===lap).reverse().map(r=>'<div class="item"><small>'+dateText(r.date)+'</small><div class="fill"><b>'+describe(r)+'</b>'+(isRep(k)?'<small>Target '+r.target+'</small>':r.distanceTarget?'<small>Target '+r.distanceTarget+' '+r.unit+'</small>':'')+'</div><small>'+(r.rating||'')+'</small></div>').join('')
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
function downloadData(){
const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({...db,active:null},null,2)],{type:'application/json'}));a.download='circuit-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
if(!readyOnly())notice('Export includes finished workouts only')
}
function validate(d){
migrate(d)
const valid=k=>typeof k==='string'&&machines.some((_,i)=>k===i+':0'||(choices[i]&&k===i+':1'))
const num=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max
const load=v=>v===null||num(v,1,999)
if(d.version!==4||!['mi','m','km'].includes(d.unit)||!Array.isArray(d.order)||d.order.includes(1)||d.order.length!==20||new Set(d.order).size!==20||!d.order.every(v=>num(v,0,machines.length-1)))throw Error()
for(let [i,v] of Object.entries(d.modes))if(!valid(i+':'+v)||!num(v,0,1))throw Error()
for(let [k,p] of Object.entries(d.prefs))if(!valid(k)||!num(p.target,5,40)||!num(p.step,1,100)||!load(p.load)||typeof (p.note??'')!=='string')throw Error()
const validGoal=v=>typeof v==='number'&&v>0&&v<=99999
if(d.bikeTargets!=null&&(typeof d.bikeTargets!=='object'||Array.isArray(d.bikeTargets)||Object.entries(d.bikeTargets).some(([u,v])=>!['mi','km','m'].includes(u)||!validGoal(v))))throw Error()
if(!Array.isArray(d.sessions))throw Error()
for(let session of d.sessions){
if(!num(session.date,0,8e15)||!num(session.seconds,0,1e9)||!Array.isArray(session.sets))throw Error()
for(let r of session.sets)if(!num(r.lap,1,1000000)||(r.distanceTarget!=null&&!validGoal(r.distanceTarget))||!valid(r.key)||!num(r.target,5,40)||!load(r.load)||!['mi','km','m'].includes(r.unit)||![null,'Easy','Good','Hard'].includes(r.rating)||(!(isRep(r.key)&&repRange(r.value))&&(!Number.isFinite(r.value)||r.value<0||r.value>99999)))throw Error()
}
d.active=null;return d
}
$('upload').onchange=async e=>{
let file=e.target.files[0];e.target.value='';if(!file)return
if(!readyOnly())return notice('Finish your workout before importing')
try{let d=validate(JSON.parse(await file.text()));if(confirm('Replace saved history and settings with '+d.sessions.length+' workouts from this backup?')){db=d;run=null;save();home();notice('History imported')}}catch{notice('Could not read this Circuit backup')}
}
home()
