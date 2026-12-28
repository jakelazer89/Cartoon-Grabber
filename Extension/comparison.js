// Compare the page inventory by URL. Queue filters and folder checks never
// change the baseline. Only remember results, never temporary media URLs.
function renderComparison(){
 const matched=rows.filter(r=>r.listed)
 const direct=matched.filter(r=>r.direct===true).length
 const failed=matched.filter(r=>r.direct===false)
 const pending=matched.length-direct-failed.length
 $('matched').textContent=matched.length
 $('direct').textContent=direct
 $('pauseCheck').disabled=stopRequested
 $('verify').disabled=busy||!rows.length
 $('verify').textContent=rows.some(r=>r.direct!==undefined)&&rows.some(r=>r.direct===undefined)?'Resume check':'Check downloads'
 $('verifyState').textContent=[
  pending+' unchecked',failed.length+' without a direct file',
  rows.length>matched.length?(rows.length-matched.length)+' queue links outside the page count':''
 ].filter(Boolean).join(' · ')
 if(!busy){
  $('failedList').replaceChildren(...failed.map(r=>reviewLink(r)))
  $('failedDetails').hidden=!failed.length
 }
}
function reviewLink(item){
 const a=document.createElement('a')
 a.href=item.url;a.textContent=item.title||item.url
 a.target='_blank';a.rel='noopener noreferrer'
 return a
}
function comparePage(data){
 const inventory=new Map(data.inventory.map(i=>[i.url,i]))
 for(const row of rows)row.listed=inventory.delete(row.url)
 $('listed').textContent=data.inventory.length
 $('missed').textContent=inventory.size
 $('missedDetails').hidden=!inventory.size
 $('missedList').replaceChildren(...Array.from(inventory.values(),reviewLink))
 $('comparisonNote').textContent=!data.inventory.length?'No listing detected. Expand all seasons and rescan.':
  inventory.size?'Review unmatched listings below. Expand all seasons before rescanning.':'All detected page listings matched.'
 $('scanReport').textContent=[
  'SeriesQueue 3.17 • '+new URL(data.home).hostname,
  'Series detected: '+data.name,
  ...(data.report||[]),
  ...Array.from(inventory.values()).slice(0,3).map(item=>'Unmatched: '+item.title.slice(0,90)+' → '+new URL(item.url).pathname.slice(0,110))
 ].join('\n')
 $('scanDetails').open=!rows.length
 $('comparison').hidden=false
 for(const id of ['missedDetails','failedDetails'])$(id).open=false
 renderComparison()
}
async function verifyDownloads(){
 if(busy||!rows.length)return
 const pending=rows.filter(r=>r.direct===undefined)
 if(!pending.length)for(const r of rows)delete r.direct
 const targets=pending.length?pending:rows
 busy=true;stopRequested=false;refresh()
 let expected=home,problem=''
 $('pauseCheck').hidden=false
 $('bar').max=rows.length;$('bar').value=rows.length-targets.length
 try{
  for(const row of targets){
   if(stopRequested)break
   if((await chrome.tabs.get(tabId)).url!==expected)throw Error('Tab changed. Reopen from the series page.')
   statusText('Checking '+($('bar').value+1)+' of '+rows.length+' • '+row.title)
   if(expected!==row.url)await chrome.tabs.update(tabId,{url:row.url})
   expected=row.url
   const video=await probeVideo(expected,row)
   if((await chrome.tabs.get(tabId)).url!==expected)throw Error('Tab changed. Reopen from the series page.')
   row.direct=!!video?.src
   $('bar').value++
   renderComparison()
  }
 }catch(e){problem=e.message}
 finally{
  try{
   if(expected!==home&&(await chrome.tabs.get(tabId)).url===expected)await chrome.tabs.update(tabId,{url:home})
  }catch{problem='Reopen SeriesQueue from the series page.'}
  $('pauseCheck').hidden=true
  busy=false;refresh()
  statusText(problem||((stopRequested?'Stopped. ':'Check complete. ')+rows.filter(r=>r.direct).length+' direct files found across '+rows.length+' queue links. No files saved.'))
 }
}
