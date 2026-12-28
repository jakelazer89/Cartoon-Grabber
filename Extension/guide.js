// Airing order is compared with the entire scan, independent of local downloads.
function guideComparison(episodes,groups,now=Date.now()){
 const expected=new Map(),future=new Set(),unknown=new Set(),missing=[],extra=[],seasons=new Map()
 let unnumbered=0
 const code=(s,n)=>'S'+String(s).padStart(2,'0')+'E'+String(n).padStart(2,'0')
 for(const e of episodes){
  if(!Number.isInteger(e?.season)||e.season<1||!Number.isInteger(e.number)||e.number<1||e.type==='significant_special'||e.type==='insignificant_special'){unnumbered++;continue}
  const id=code(e.season,e.number)
  const date=Date.parse(e.airstamp||e.airdate||'')
  if(!Number.isFinite(date)){unknown.add(id);continue}
  if(date>now){future.add(id);continue}
  expected.set(id,e)
 }
 for(const [id,e] of expected){
  const row=seasons.get(e.season)||{total:0,found:0,gaps:[]}
  row.total++
  if(groups.get(e.season)?.has(e.number))row.found++
  else{
   const line=id+'  '+(e.name||'Untitled')
   missing.push(line);row.gaps.push(line)
  }
  seasons.set(e.season,row)
 }
 for(const [s,nums] of groups)for(const n of nums){
  const id=code(s,n)
  if(!expected.has(id)&&!future.has(id)&&!unknown.has(id))extra.push(id)
 }
 return {total:expected.size,found:expected.size-missing.length,missing,extra,seasons,future:future.size,unknown:unknown.size+unnumbered}
}
function guideTitle(data){
 if(data.avatar)return 'Avatar: The Last Airbender'
 if(data.korra)return 'The Legend of Korra'
 if(data.onVitello)return 'Crayon Shin-chan'
 return data.name.replace(/[-_]+/g,' ').replace(/\s*\(?(?:english )?(?:dubbed|subbed|dub|sub)\)?$/i,'').trim()
}
function guideKey(name){
 return name.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')
}
function guideGroups(data,groups,storage){
 const result=new Map(groups),previous=[]
 if(data.avatar&&data.book&&storage){
  try{
   const prefix='sq-guide-atla-'+new URL(data.home).hostname+'-'
   const nums=groups.get(data.book)
   if(nums?.size)storage.setItem(prefix+data.book,JSON.stringify([...nums]))
   for(const b of [1,2,3]){
    if(b===data.book||result.has(b))continue
    const saved=JSON.parse(storage.getItem(prefix+b)||'[]')
    if(Array.isArray(saved)&&saved.length&&saved.every(Number.isInteger)){result.set(b,new Set(saved));previous.push(b)}
   }
  }catch{}
 }
 return {groups:result,previous}
}
const guidePanel=(()=>{
 let scan=null,options=[],request=null,token=0
 const el=id=>document.getElementById(id)
 const node=(type,text)=>{const n=document.createElement(type);n.textContent=text;return n}
 function clear(){
  token++;request?.abort();request=null
  el('guideDetails').replaceChildren();el('guideDetails').hidden=true
  el('guideStatus').textContent=''
  el('guideSource').href='https://www.tvmaze.com/'
 }
 function reset(){
  clear();scan=null;options=[];el('guideChoice').hidden=true;el('guide').hidden=true
 }
 async function api(path,id){
  const ctrl=new AbortController()
  request=ctrl
  const timeout=setTimeout(()=>ctrl.abort(),15000)
  try{
   const response=await fetch('https://api.tvmaze.com'+path,{signal:ctrl.signal,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'})
   if(!response.ok)throw Error(response.status===429?'TVmaze is busy. Try again in a minute.':'TVmaze returned HTTP '+response.status+'. Try again.')
   const data=await response.json()
   if(!Array.isArray(data))throw Error('Invalid episode guide response.')
   return data
  }catch(e){
   if(id===token)el('guideStatus').textContent=e.message.startsWith('TVmaze')?e.message:'Guide unavailable. Check your connection and TVmaze permission, then try again.'
   return null
  }finally{clearTimeout(timeout)}
 }
 function display(show,episodes){
  const report=guideComparison(episodes,scan.groups)
  const status=el('guideStatus'),details=el('guideDetails')
  const link='https://www.tvmaze.com/shows/'+show.id
  el('guideSource').href=link
  const title=show.name+' • '+report.found+' / '+report.total+' aired episodes matched'
  if(!report.total){status.textContent='No dated, numbered episodes found for '+show.name+'. Check the selected show.';return}
  const absent=[...report.seasons].filter(([s])=>!scan.groups.has(s)).map(([s])=>s)
  const warning=report.extra.length||scan.conflicts||report.unknown
  status.textContent=title+' • '+(report.missing.length?report.missing.length+' not found in scan':warning?'Review numbering':'All aired episode numbers found')
  details.hidden=false
  details.append(node('summary','Season breakdown and episode list'))
  const body=node('div','');details.append(body)
  if(scan.previous.length)body.append(node('p','Includes earlier scans of Avatar books '+scan.previous.join(', ')+'. Rescan each book to update.'))
  if(absent.length)body.append(node('p','No links scanned for season '+absent.join(', ')+'. Check for separate pages or collapsed seasons.'))
  if(report.extra.length)body.append(node('p','WCO numbers outside this guide • '+report.extra.join(', ')+'. Check for combined episodes or different numbering.'))
  if(scan.conflicts)body.append(node('p',scan.conflicts+' conflicting links were skipped during scanning.'))
  if(report.future||report.unknown)body.append(node('p',report.future+' upcoming and '+report.unknown+' undated or unnumbered entries excluded.'))
  for(const [season,row] of [...report.seasons].sort((a,b)=>a[0]-b[0])){
   body.append(node('b','Season '+season+'   •   '+row.found+' / '+row.total+' matched'))
   for(const gap of row.gaps)body.append(node('div',gap))
  }
  body.append(node('p','Compares season and episode numbers across all versions. Extras are separate. A gap can mean a different episode order or an unloaded link.'))
  details.open=!!(report.missing.length||warning)
 }
 async function choose(){
  clear()
  const show=options.find(s=>String(s.id)===el('guideChoice').value)
  if(!show){el('guideStatus').textContent='Choose a matching series to compare episodes.';return}
  const id=token
  el('guideStatus').textContent='Checking '+show.name+'…'
  const episodes=await api('/shows/'+show.id+'/episodes',id)
  if(id===token&&episodes)display(show,episodes)
 }
 async function search(){
  clear();options=[];el('guideChoice').hidden=true
  const q=el('guideTitle').value.trim()
  if(!scan||!q){el('guideStatus').textContent='Enter the show name to search TVmaze.';return}
  const id=token
  el('guideStatus').textContent='Finding the series on TVmaze…'
  const data=await api('/search/shows?q='+encodeURIComponent(q),id)
  if(id!==token||!data)return
  options=data.map(d=>d?.show).filter(s=>Number.isInteger(s?.id)&&typeof s.name==='string')
  if(!options.length){el('guideStatus').textContent='No guide found. Try the original series title without the dub or year.';return}
  const select=el('guideChoice')
  select.replaceChildren(new Option('Choose the matching show',''),...options.map(s=>new Option([s.name,s.premiered?.slice(0,4),s.type,s.language,s.network?.name||s.webChannel?.name].filter(Boolean).join(' • '),String(s.id))))
  select.hidden=false
  const exact=options.filter(s=>guideKey(s.name)===guideKey(q))
  select.value=exact.length===1?String(exact[0].id):''
  await choose()
 }
 function init(data,groups){
  reset()
  let store
  try{store=localStorage}catch{}
  scan={...guideGroups(data,groups,store),conflicts:data.conflicts}
  el('guide').hidden=false
  el('guideTitle').value=guideTitle(data)
  if(!groups.size){el('guideStatus').textContent='No numbered episodes scanned. Expand the list or check the selected series.';return}
  if(el('guideAuto').checked)search()
  else el('guideStatus').textContent='Click Check guide to compare aired episodes.'
 }
 function setup(){
  const auto=el('guideAuto')
  try{auto.checked=localStorage.getItem('sq-auto-guide')!=='off'}catch{}
  auto.onchange=()=>{
   try{localStorage.setItem('sq-auto-guide',auto.checked?'on':'off')}catch{}
   if(auto.checked)search()
   else{clear();el('guideChoice').hidden=true;el('guideStatus').textContent='Automatic checks off.'}
  }
  el('guideSearch').onclick=search
  el('guideChoice').onchange=choose
  el('guideTitle').oninput=()=>{clear();el('guideChoice').hidden=true;el('guideStatus').textContent='Click Check guide to search this title.'}
  el('guideTitle').onkeydown=e=>{if(e.key==='Enter')search()}
 }
 return {setup,init,reset}
})()
