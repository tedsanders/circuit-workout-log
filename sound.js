const workoutSound=(()=>{
 const profiles=[
  ['Wood','One soft tap per rep'],
  ['Two tones','High to lift, low to return'],
  ['Swell','A soft rise and fall through each rep']
 ]
 const speaker='M3 9H7L12 5V19L7 15H3Z'
 const audible=speaker+' M16 9Q19 12 16 15M19 6Q25 12 19 18'
 const options={mode:0,voice:true,pace:true,version:2}
 try{
  const saved=JSON.parse(localStorage.getItem('circuit.sound.v1'))
  if(saved){
   options.voice=saved.voice??true
   options.pace=saved.pace??true
   if(saved.version===options.version&&profiles[saved.mode])options.mode=saved.mode
  }
 }catch{}
 let enabled=false,preview,frame
 function storeOptions(){
  try{localStorage.setItem('circuit.sound.v1',JSON.stringify(options))}catch{}
 }
 const modes=['Track','Mix','Cues']
 let mode=0,context=null,sample=null
 function button(){
  icons.sound=audible
  return '<div id="soundModes" role="group" aria-label="Workout audio">'+modes.map((name,i)=>
   btn('workoutSound.select('+i+')',icon('sound',17)+name,'soundMode','aria-pressed="'+(enabled&&mode===i)+'"')
  ).join('')+'</div>'
 }
 function select(i){
  if(enabled&&mode===i)return toggle(false)
  release()
  mode=i
  toggle(true)
 }
 function audioSession(type){
  try{
   if(navigator.audioSession){
    navigator.audioSession.type=type
    return navigator.audioSession.type===type
   }
  }catch{}
  return false
 }
 function status(msg){
  if(modal.open&&$('soundStatus'))$('soundStatus').textContent=msg
  else notice(msg)
 }
 // One cycle of the same cue is used in the live loop and the comparison player.
 function rep(mode,seconds,rate){
  const out=new Float32Array(Math.round(seconds*rate))
  function tap(start,hz,decay,level,wood=false){
   const first=Math.round(start*rate)
   for(let i=first;i<Math.min(out.length,first+rate*decay*9);i++){
    const t=(i-first)/rate,p=2*Math.PI*hz*t
    out[i]+=level*Math.min(1,t/.004)*Math.exp(-t/decay)*(Math.sin(p)+(wood ? .36 : .08)*Math.sin(p*2.37)*Math.exp(-35*t))
   }
  }
  if(mode===0)tap(0,510,.045,.32,true)
  if(mode===1){tap(0,660,.078,.21);tap(seconds*.375,440,.095,.18)}
  if(mode===2){
   let phase=0
   for(let i=0;i<out.length;i++){
    const u=i/out.length,x=u<.375?u/.375:(1-u)/.625
    const y=.5-.5*Math.cos(Math.PI*x)
    phase+=2*Math.PI*(310+130*y)/rate
    out[i]=.105*Math.sqrt(y)*(Math.sin(phase)+.13*Math.sin(2*phase))
   }
   tap(0,520,.06,.14)
  }
  return out
 }
 // The workout is a single seekable media resource. No JavaScript callbacks
 // are needed to play beats, start a transition or announce another station.
 const rate=16000,clips=new Map(),rhythms=new Map()
 let player=null,track=null,dirty=false
 function clip(key){
  if(!clips.has(key)){
   const b64=circuitVoice[key]
   if(!b64)return new Int16Array()
   const bytes=Uint8Array.from(atob(b64),ch=>ch.charCodeAt(0))
   clips.set(key,new Int16Array(bytes.buffer))
  }
  return clips.get(key)
 }
 function numberWords(value){
  const [whole,frac]=String(value).split('.')
  function integer(n){
   if(n<=20)return [n]
   const divisor=n>=1000?1000:n>=100?100:10
   const head=divisor===10?[n-n%10]:[...integer(Math.floor(n/divisor)),divisor===100?'hundred':'thousand']
   return n%divisor?[...head,...integer(n%divisor)]:head
  }
  return [...integer(+whole),...(frac?['point',...frac]:[])]
 }
 function setting(k,n){
  const r=run.sets[n],load=r?.load??loadFor(k)
  if(loaded(k))return poundStack(k)?[...numberWords(load),'pounds']:[loadName(k),...numberWords(load)]
  if(types[idOf(k)]==='distance'){
   const u=r?.unit??db.unit
   return ['Goal',...numberWords(r?.distanceTarget??bikeGoal(u)),{mi:'miles',km:'kilometers',m:'meters'}[u]]
  }
  return []
 }
 function plan(n){
  const k=current(n)
  return JSON.stringify([k,options.voice?[stationName(k),...setting(k,n)]:[],
   options.pace&&isRep(k)?run.sets[n]?.target??pref(k).target:0,options.mode])
 }
 function wavHeader(samples){
  const view=new DataView(new ArrayBuffer(44))
  function tag(i,s){for(let j=0;j<s.length;j++)view.setUint8(i+j,s.charCodeAt(j))}
  const word=(i,v)=>view.setUint16(i,v,true),long=(i,v)=>view.setUint32(i,v,true)
  tag(0,'RIFF');long(4,36+samples*2);tag(8,'WAVEfmt ');long(16,16);word(20,1);word(22,1)
  long(24,rate);long(28,rate*2);word(32,2);word(34,16);tag(36,'data');long(40,samples*2)
  return view.buffer
 }
 function rhythm(mode,reps){
  const key=mode+'/'+reps
  if(!rhythms.has(key)){
   const data=rep(mode,workSeconds/reps,rate)
   rhythms.set(key,Int16Array.from(data,v=>v*32767))
  }
  return rhythms.get(key)
 }
 function mix(out,start,pcm){
  for(let i=0;i<pcm.length&&start+i<out.length;i++){
   out[start+i]=Math.max(-32768,Math.min(32767,out[start+i]+pcm[i]))
  }
 }
 function speak(out,seconds,words){
  let cursor=Math.round(seconds*rate)
  for(const word of words){
   const data=clip(word)
   mix(out,cursor,data)
   cursor+=data.length+rate*.055
  }
 }
 // Reuse the identical one-minute beat beds and silent spans as Blob parts.
 // This avoids allocating a second lap-sized array when changing a setting.
 const beds=new Map()
 function bed(mode,reps){
  const key=reps?mode+'/'+reps:'silent'
  if(!beds.has(key)){
   const pcm=new Int16Array(rate*workSeconds)
   for(let j=0;j<reps;j++)mix(pcm,Math.round(j*pcm.length/reps),rhythm(mode,reps))
   if(beds.size>=6)beds.delete(beds.keys().next().value)
   beds.set(key,new Blob([pcm]))
  }
  return beds.get(key)
 }
 function render(plans,intro){
  const parts=[wavHeader(plans.length*cycleSeconds*rate)]
  const rows=plans.map(s=>JSON.parse(s))
  for(let i=0;i<rows.length;i++){
   const [,words,reps,mode]=rows[i]
   const base=bed(mode,reps)
   if(words.length&&(i===0&&intro||!reps)){
    const head=new Int16Array(6*rate)
    if(reps)mix(head,0,rhythm(mode,reps))
    if(reps)for(let j=1;j*workSeconds/reps<6;j++)mix(head,Math.round(j*workSeconds*rate/reps),rhythm(mode,reps))
    speak(head,.08,i===0&&intro?words:['Go'])
    parts.push(head,base.slice(head.byteLength))
   }else parts.push(base)
   const rest=new Int16Array(rate*transitionSeconds)
   const next=rows[(i+1)%rows.length][1]
   if(next.length)speak(rest,.15,['Next up',...next])
   else if(options.pace)mix(rest,0,rhythm(0,40).subarray(0,rate/3))
   parts.push(rest)
  }
  return new Blob(parts,{type:'audio/wav'})
 }
 // Foreground mode schedules individual samples against the gym clock.
 // Discard missed beats on wake instead of playing a backlog.
 const sources=new Set()
 let through=-1
 function stopCues(){
  through=-1
  for(const source of sources)source.stop()
  sources.clear()
 }
 function cue(pcm,delay=0){
  const buffer=context.createBuffer(1,pcm.length,rate)
  buffer.copyToChannel(Float32Array.from(pcm,v=>v/32768),0)
  const source=context.createBufferSource()
  source.buffer=buffer
  source.connect(context.destination)
  sources.add(source)
  source.onended=()=>sources.delete(source)
  source.start(context.currentTime+Math.max(0,delay))
 }
 function schedule(t){
  if(document.hidden||context.state!=='running')return
  const first=Math.max(t-.12,through),end=t+.12
  if(end<=first)return
  for(let n=Math.max(0,Math.floor(first/cycleSeconds));n<=Math.floor(end/cycleSeconds);n++){
   const start=n*cycleSeconds
   const [,words,reps,tone]=JSON.parse(plan(n))
   function event(offset,make){
    const at=start+offset
    if(at>=first&&at<end)cue(make(),at-t)
   }
   function announce(words){
    const pcm=new Int16Array(rate*7)
    speak(pcm,0,words)
    return pcm
   }
   if(words.length&&(n===0||!reps))event(.08,()=>announce(n===0?words:['Go']))
   for(let j=0;j<reps;j++)event(j*workSeconds/reps,()=>rhythm(tone,reps))
   if(options.voice)event(workSeconds+.15,()=>announce(['Next up',...JSON.parse(plan(n+1))[1]]))
   else if(options.pace)event(workSeconds,()=>rhythm(0,40).subarray(0,rate/3))
  }
  through=end
 }
 document.addEventListener('visibilitychange',()=>{
  if(!context)return
  stopCues()
  if(!document.hidden)context.resume().catch(()=>{})
 })
 function stopSample(){
  if(!sample)return
  sample.pause()
  URL.revokeObjectURL(sample.src)
  sample=null
 }
 function release(){
  stopSample()
  stopCues()
  context?.close().catch(()=>{})
  context=null
  audioSession("auto")
  if(!player)return
  const old=player
  player=null
  old.pause()
  old.removeAttribute('src')
  old.load()
  if(track)URL.revokeObjectURL(track.url)
  track=null
  mediaControls(false)
 }
 function mediaControls(on){
  const session=navigator.mediaSession
  if(!session||mode!==0)return
  try{
   session.metadata=on&&window.MediaMetadata?new MediaMetadata({title:'Circuit workout',artist:'Circuit'}):null
   session.setActionHandler('pause',on?()=>toggle(false):null)
   session.setActionHandler('play',null)
   session.setActionHandler('seekto',on?e=>{
    if(track&&Number.isFinite(e.seekTime))setTime(track.base+e.seekTime)
   }:null)
  }catch{}
 }
 function failed(){
  enabled=false
  release()
  save()
  refreshButton()
  status('Audio stopped. Tap a sound mode to retry.')
 }
 function createPlayer(){
  const audio=player=new Audio()
  audio.loop=true
  audio.preload='auto'
  audio.onerror=()=>{if(player===audio&&audio.error)failed()}
  audio.onpause=()=>{
   if(player===audio&&audio.paused&&live()&&!audio.ended)failed()
  }
  if(mode===0)mediaControls(true)
 }
 function transport(t,seek=true){
  if(!enabled)return
  stopSample()
  if(mode===2){
   dirty=false
   if(seek||!live())stopCues()
   if(live())schedule(t)
   return
  }
  if(!live()){
   player?.pause()
   return
  }
  dirty=false
  const n=Math.floor(t/cycleSeconds),size=circuit().length
  const offset=track?Math.floor((t-track.base)/cycleSeconds):0
  const rebuild=!track||offset<0||offset>=size||size!==track.plans.length||
   track.plans.some((_,j)=>track.plans[(offset+j)%size]!==plan(n+j))
  if(rebuild){
   const plans=Array.from({length:size},(_,j)=>plan(n+j))
   const base=n*cycleSeconds
   const url=URL.createObjectURL(render(plans,t-base<.1))
   if(!player)createPlayer()
   const old=track
   track={url,base,plans,duration:size*cycleSeconds}
   player.src=url
   if(old)URL.revokeObjectURL(old.url)
  }
  if(seek||rebuild){
   player.currentTime=t-track.base
  }
  if(player.paused){
   const request=track
   player.play().catch(e=>{if(track===request&&live()&&e.name!=='AbortError')failed()})
  }
 }
 function sync(){
  if(!enabled||!live())return
  const t=elapsed()
  if(dirty)transport(t,false)
  if(mode===2){schedule(t);return}
  if(!track||player.paused||player.seeking||player.readyState<2)return
  const pos=(t-track.base)%track.duration
  const drift=Math.abs(player.currentTime-pos)
  if(Math.min(drift,track.duration-drift)>.35)player.currentTime=pos
 }
 function refreshButton(){
  if($('soundModes'))$('soundModes').outerHTML=button()
  if(modal.open&&$('soundMaster'))panel()
 }
 function toggle(on=!enabled){
  stopPreview()
  enabled=on
  if(!on){release();refreshButton();return}
  if(!options.voice&&!options.pace)options.pace=true
  const supported=audioSession(mode===0?'playback':'ambient')
  if(mode===1&&!supported)notice('Ambient mode unavailable. Mix may interrupt other audio.')
  const tap=rhythm(0,40).slice(0,rate/3)
  if(mode===2){
   try{
    const ctx=context=new AudioContext()
    ctx.resume().then(()=>{
     if(context!==ctx)return
     if(live())schedule(elapsed())
     else cue(tap)
    }).catch(()=>{if(context===ctx)failed()})
   }catch{failed();return}
  }else if(!live()){
   const url=URL.createObjectURL(new Blob([wavHeader(tap.length),tap],{type:'audio/wav'}))
   const chime=sample=new Audio(url)
   chime.onended=()=>{if(sample===chime)stopSample()}
   chime.play().catch(()=>{if(sample===chime)failed()})
  }
  if(live())transport(elapsed())
  refreshButton()
 }
 function configure(key,value){
  options[key]=value
  storeOptions()
  if(!options.voice&&!options.pace){toggle(false);return}
  stopPreview();dirty=true;sync();panel()
 }
 function example(mode){
  const lead=clip('Mid row').length+clip('Pin').length+clip(8).length+clip('Next up').length+rate*.7
  const intro=new Int16Array(lead)
  speak(intro,.1,['Next up','Mid row','Pin',8])
  const blob=new Blob([wavHeader(lead+workSeconds*rate),intro,bed(mode,15)],{type:'audio/wav'})
  return {url:URL.createObjectURL(blob),lead:lead/rate}
 }
 function stopPreview(){
  if(!preview)return
  const {audio,url,button}=preview
  preview=null
  cancelAnimationFrame(frame)
  audio.pause();URL.revokeObjectURL(url)
  button.innerHTML=icon('play',18)
  button.setAttribute('aria-label',button.dataset.label)
  button.closest('.cueRow').style.removeProperty('--played')
  if($('soundStatus'))$('soundStatus').textContent=''
 }
 function play(mode,button){
  const same=preview?.button===button
  stopPreview()
  if(same)return
  if(live()){status('Pause the workout to compare sounds.');return}
  const {url,lead}=example(mode),audio=new Audio(url)
  preview={audio,url,button}
  button.innerHTML=icon('pause',18)
  button.setAttribute('aria-label','Stop preview')
  const row=button.closest('.cueRow')
  function progress(){
   if(preview?.audio!==audio)return
   const t=audio.currentTime-lead
   row.style.setProperty('--played',100*audio.currentTime/(lead+60)+'%')
   const label=t<0?'Mid row · Pin 8':'Rep '+Math.min(15,1+Math.floor(t/4))+' of 15'
   if($('soundStatus').textContent!==label)status(label)
   frame=requestAnimationFrame(progress)
  }
  audio.onended=()=>{if(preview?.audio===audio)stopPreview()}
  audio.play().catch(()=>{if(preview?.audio===audio){stopPreview();status('Unable to play the preview.')}})
  progress()
 }
 function panel(){
  stopPreview()
  const check=(id,name,on,action)=>'<label class="soundCheck">'+name+'<input type="checkbox" id="'+id+'" '+(on?'checked':'')+' onchange="workoutSound.'+action+'"></label>'
  const rows=profiles.map(([name,hint],i)=>{
   const label='Preview '+name
   return '<div class="cueRow"><label><input type="radio" name="cue" '+(options.mode===i?'checked':'')+' onchange="workoutSound.configure(\'mode\','+i+')"><span>'+name+'<small>'+hint+'</small></span></label>'+btn('workoutSound.play('+i+',this)',icon('play',18),'playCue','data-label="'+label+'" aria-label="'+label+'"')+'</div>'
  }).join('')
  show('Settings','<h3>Workout sound</h3><div class="soundGroup">'+check('soundMaster','Sound this workout',enabled,'toggle(this.checked)')+
   check('voiceCue','Station & setting',options.voice,"configure('voice',this.checked)")+
   check('paceCue','Rep rhythm',options.pace,"configure('pace',this.checked)")+'</div>'+
   '<h3>Compare rhythms</h3><small>Mid row · Pin 8 · 15 reps per minute</small><div class="soundGroup">'+rows+
   '</div><div id="soundStatus" role="status"></div><small>Start playback before locking your phone. Track and Mix repeat each lap. Cues works best with the screen on.</small>','soundPanel')
 }
 function reset(){enabled=false;release();stopPreview()}
 return {select,transport,changed(){dirty=true},button,panel,configure,toggle,sync,reset,stopPreview}
})()
