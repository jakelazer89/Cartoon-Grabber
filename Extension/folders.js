// Read-only directory access. Keep the handle in this extension's origin.
let directory=null,remembered=false,checking=false,showOnly=false
const fold=s=>s.normalize('NFC').toLowerCase()
function videoPath(row){
 const pad=n=>String(n).padStart(2,'0')
 const prefix=row.group?row.group+'/'+(row.episode!=null?pad(row.episode)+' - ':''):'Season '+pad(row.season)+'/S'+pad(row.season)+'E'+pad(row.episode)+' - '
 return prefix+(clean(row.title)||'Video')
}
function handleStore(value){
 return new Promise((resolve,reject)=>{
  const open=indexedDB.open('seriesqueue-folders',1)
  open.onupgradeneeded=()=>open.result.createObjectStore('folders')
  open.onerror=()=>reject(open.error)
  open.onsuccess=()=>{
   const db=open.result
   try{
    const tx=db.transaction('folders',value===undefined?'readonly':'readwrite')
    const store=tx.objectStore('folders')
    const req=value===undefined?store.get('base'):value===null?store.delete('base'):store.put(value,'base')
    tx.oncomplete=()=>{db.close();resolve(req.result)}
    tx.onabort=()=>{db.close();reject(tx.error)}
   }catch(e){db.close();reject(e)}
  }
 })
}
let extraDirs=[]
function forShow(folder){
 return extraDirs.filter(x=>x.show===fold(folder))
}
async function restoreFolder(){
 try{
  const saved=await handleStore()
  directory=saved?.handle;showOnly=!!saved?.showOnly;extraDirs=saved?.extras||[]
  remembered=!!directory||!!extraDirs.length
 }catch{}
}
async function persist(){
 remembered=false
 try{
  await handleStore(directory||extraDirs.length?{handle:directory,showOnly,extras:extraDirs}:null)
  remembered=true
 }catch{}
}
function renderLocations(){
 const list=$('locations')
 list.replaceChildren()
 const folder=clean($('folder').value)
 for(const item of forShow(folder)){
  const line=document.createElement('div'),name=document.createElement('span')
  name.textContent=folder+' / '+item.handle.name
  line.append(name)
  for(const [title,action] of [['Allow','allow'],['Remove','remove']]){
   const b=document.createElement('button')
   b.textContent=title;b.onclick=()=>folderAction(action,item)
   line.append(b)
  }
  list.append(line)
 }
}
function seasonName(name){
 const m=fold(name).match(/(?:^|[ ._-])(?:season|s)[ ._-]*(\d{1,3})(?:$|[^0-9])/)
 return m?'season '+m[1].replace(/^0+(?=\d)/,'').padStart(2,'0'):null
}
async function fileIndex(base,folder,items,direct=false,files=new Set(),stats={dirs:0}){
 let show=base
 if(!direct&&fold(base.name)!==fold(folder)){
  try{show=await base.getDirectoryHandle(folder)}
  catch(e){if(e.name==='NotFoundError')return files;throw e}
 }
 const groups=new Set(items.map(r=>fold(videoPath(r).split('/')[0])))
 const wanted=new Set(items.map(r=>fold(videoPath(r).split('/')[1])))
 const prefixOf=name=>seasonName(name)||(groups.has(fold(name))?fold(name):'')
 async function read(dir,prefix){
  stats.dirs++
  for await(const h of dir.values()){
   if(h.kind==='directory'){
    await read(h,prefixOf(h.name)||prefix)
    continue
   }
   if(h.kind!=='file'||!/[.](mp4|mkv|webm|m4v)$/i.test(h.name))continue
   const stem=fold(h.name.replace(/[.][^.]+$/,''))
   const plain=stem.replace(/ \(\d+\)$/,'')
   if(!wanted.has(stem)&&!wanted.has(plain))continue
   try{if(!(await h.getFile()).size)continue}
   catch(e){if(e.name==='NotFoundError')continue;throw e}
   for(const key of [stem,plain])files.add((prefix?prefix+'/':'')+key)
  }
 }
 await read(show,direct?prefixOf(show.name):'')
 return files
}
function markSaved(r,exists){
 if(exists){
  if(!r.exists)r.previousCheck=r.check.checked
  r.check.checked=false
  r.state.textContent='Already saved'
 }else if(r.exists){
  r.check.checked=!!r.previousCheck
  r.state.textContent=''
 }
 r.exists=exists
}
async function checkFolder(){
 const folder=clean($('folder').value)
 renderLocations()
 const extras=forShow(folder)
 const primary=directory&&(!showOnly||fold(directory.name)===fold(folder))
 const info=$('disk')
 if(!$('skip').checked){
  rows.forEach(r=>markSaved(r,false))
  info.textContent='Folder check off. Duplicate copies are possible.'
  return true
 }
 if((!primary&&!extras.length)||!folder){
  info.textContent=!folder?'Enter a series folder name.':'Choose Downloads or add a folder for '+folder+'.'
  return false
 }
 try{
  if(primary&&await directory.queryPermission({mode:'read'})!=='granted'){
   info.textContent='Click Check folders to renew read access to '+directory.name+'.'
   return false
  }
  const files=new Set(),stats={dirs:0}
  info.textContent='Checking '+folder+'…'
  for(const x of extras){
   if(await x.handle.queryPermission({mode:'read'})!=='granted'){
    info.textContent='Click Allow for '+x.handle.name+' or remove it before continuing.'
    return false
   }
   await fileIndex(x.handle,folder,rows,true,files,stats)
  }
  if(primary)await fileIndex(directory,folder,rows,false,files,stats)
  const counts=new Map()
  for(const row of rows){
   const path=fold(videoPath(row))
   counts.set(path,(counts.get(path)||0)+1)
  }
  let skipped=0,ambiguous=0
  for(const row of rows){
   const path=fold(videoPath(row))
   const hit=files.has(path)||files.has(path.split('/')[1])
   const collision=hit&&counts.get(path)>1
   markSaved(row,hit&&!collision)
   if(row.state.textContent==='Review match')row.state.textContent=''
   if(collision){row.state.textContent='Review match';ambiguous++}
   if(row.exists)skipped++
  }
  const path=(primary&&!showOnly?directory.name+' / ':'')+folder+' • '+stats.dirs+' folders checked'
  info.textContent=path+' • '+skipped+' already saved • '+(rows.length-skipped-ambiguous)+' not found'+(ambiguous?' • '+ambiguous+' ambiguous names to review':'')+(remembered?'':' • This window only')
  return true
 }catch(e){
  info.textContent='Folder check failed ('+e.name+'). Choose the download folder again.'
  return false
 }
}
async function folderAction(action,item){
 if(busy)return
 busy=true;checking=true;refresh()
 const folder=clean($('folder').value)
 try{
  if(action==='forget'){
   extraDirs=extraDirs.filter(x=>x.show!==fold(folder))
   directory=null;showOnly=false
   await persist()
   rows.forEach(r=>markSaved(r,false))
  }else if(action==='remove'){
   extraDirs=extraDirs.filter(x=>x!==item)
   await persist()
   rows.forEach(r=>markSaved(r,false))
  }else if(action==='allow'){
   await item.handle.requestPermission({mode:'read'})
  }else if(action==='choose'||action==='add'||(action==='check'&&!directory&&!forShow(folder).length)){
   if(!globalThis.showDirectoryPicker)throw Error('Folder access is unavailable in this browser.')
   if(action==='add'&&!folder)throw Error('Enter the series folder name first.')
   const handle=await showDirectoryPicker({mode:'read',startIn:'downloads',id:'seriesqueue'})
   if(action==='add'){
    if(fold(handle.name)==='downloads'||(directory&&!showOnly&&await handle.isSameEntry(directory)))
     throw Error('Use Choose Downloads for the parent folder. Add only one show or season here.')
    let duplicate=false
    for(const x of forShow(folder))if(await handle.isSameEntry(x.handle))duplicate=true
    if(!duplicate)extraDirs.push({handle,show:fold(folder)})
   }else{
    directory=handle
    showOnly=fold(handle.name)===fold(folder)
   }
   await persist()
   $('skip').checked=true
  }else if(action==='check'){
   $('skip').checked=true
   if(directory&&(!showOnly||fold(directory.name)===fold(folder)))await directory.requestPermission({mode:'read'})
  }
  await checkFolder()
 }catch(e){$('disk').textContent=e.name==='AbortError'?'Folder selection canceled. Click Check folders to retry.':e.message}
 finally{busy=false;checking=false;refresh()}
}
