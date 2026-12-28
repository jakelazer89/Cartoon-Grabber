const $=id=>document.getElementById(id), tabId=Number(new URLSearchParams(location.search).get('tab'))
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const statusText=s=>$('status').textContent=s
let rows=[],home,busy=false,stopRequested=false
function clean(text){
 return text.replace(/[<>:"/\\|?*\x00-\x1f]/g,' ').replace(/\s+/g,' ').trim().slice(0,70).replace(/[. ]+$/,'').replace(/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i,'_$1$2')
}
function series(override){
 const decode=value=>{try{return decodeURIComponent(value)}catch{return value}}
 const words=value=>decode(value||'').normalize('NFKC').toLowerCase().replace(/pokémon/g,'pokemon').replace(/['’]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim()
  // WCO drops "and" from the category slug. Keep Mike Judge's revival distinct.
  .replace(/^beavis (?:and )?butt ?head\b/,'beavis and butt head')
 const marker=/\b(?:s(\d+)\s*e(\d+)|(?:season\s*(\d+)\s*)?(?:episodes?|ep)\s*(\d+))\b/i
 function key(text){
  const base=words(text).split(marker)[0].trim()
   .replace(/(?:^| )(?:(?:english )?(?:dubbed|subbed|dub|sub|subtitled)|episodes?(?: list)?|season \d+|online)(?:$)/,'').trim()
   .replace(/ (?:english )?(?:dubbed|subbed|dub|sub)$/,'').trim()
  if(/^crayon shin ?chan(?: vitello)?$/.test(base))return base.replace('shinchan','shin chan')
  // The category and episode routes use different apostrophe separators.
  return /^yu ?gi ?oh 5 ?d ?s$/.test(base)?'yu gi oh 5ds':base
 }
 const heading=document.querySelector('main h1, article h1, .entry-title, .cat-eps h1')?.innerText||document.querySelector('h1')?.innerText
 const slug=location.pathname.match(/^\/(?:anime|cartoon|cartoons|series|show|category)\/([^/]+)\/?$/i)?.[1]
 const page=(heading||document.title||'').split(/\s+[|–—-]\s+Watch\b|\s*\|/i)[0].replace(/^Watch (.+) Online$/i,'$1')
 const useSlug=slug&&!/^\d+$/.test(slug)&&key(slug)!==key(page)
 const detected=useSlug?decode(slug).replace(/[-_]/g,' '):page
 const name=override||(key(detected)==='beavis and butt head'?'Beavis and Butt-Head':detected)
 const target=key(name)
 // WCO reuses the older Horizons slug on the Laqua listing.
 // Only allow this mapping in the direction and page where it is needed.
 const laqua='pokemon horizons the search for laqua'
 const onLaqua=target===laqua&&[slug,page].some(v=>v&&key(v)===laqua)
 const vitello='crayon shin chan vitello'
 const shortName='crayon shin chan'
 // WCO's Vitello listing still links to older unqualified episode URLs.
 const onVitello=[vitello,shortName].includes(target)&&
  (key(slug)===vitello||((!slug||key(slug)===shortName)&&key(page)===vitello))
 // WCO's full series headings and shortened episode slugs share a book.
 const elements=['','water','earth','fire']
 function avatarBook(value){
  const text=key(value).replace(/air bender/g,'airbender')
  if(text==='avatar the last airbender')return 0
  const match=text.match(/^avatar(?: the last airbender)? (?:book|season) (0?[123]|one|two|three)(?: (water|earth|fire))?$/)
  if(!match)return null
  const n=Number(match[1])||['','one','two','three'].indexOf(match[1])
  return match[2]&&match[2]!==elements[n]?null:n
 }
 const pageBook=avatarBook(slug||page)
 const wantedBook=avatarBook(name)
 const avatar=pageBook!==null&&wantedBook!==null&&(!pageBook||!wantedBook||pageBook===wantedBook)
 const book=avatar?(pageBook||wantedBook):0
 function avatarSeason(names,lm,rm){
  const books=names.map(avatarBook)
  if(books.includes(null))return -1
  const nums=[book,...books,lm?.[1],lm?.[3],rm?.[1],rm?.[3]].filter(Boolean).map(Number)
  if(nums.some(n=>n!==nums[0]||n<1||n>3))return -1
  return nums[0]||1
 }
 // Korra uses a single listing with book names in labels and season numbers in links.
 function korraInfo(text){
  const prefix=/^(?:avatar )?(?:the )?(?:legend of korra|korra)(?: |$)/
  const named=prefix.test(text)
  let rest=text.replace(prefix,'')
  const seasons=[]
  const books=['','one','two','three','four']
  const titles=['','air','spirits','change','balance']
  while(rest){
   const part=rest.match(/^(?:(?:book|season) (0?[1-4]|one|two|three|four)|(air|spirits|change|balance))(?: |$)/)
   if(!part)return null
   seasons.push(part[2]?titles.indexOf(part[2]):Number(part[1])||books.indexOf(part[1]))
   rest=rest.slice(part[0].length)
  }
  return {named,seasons}
 }
 const kPage=korraInfo(key(slug||page)),kTarget=korraInfo(target)
 const korra=!!(kPage?.named&&kTarget?.named)
 let conflicts=0
 function korraSeason(lm,rm,scoped){
  const parts=[lm,rm].filter(Boolean).map(m=>korraInfo(m.input.slice(0,m.index).trim()))
  if(parts.some(p=>!p)||(!parts.some(p=>p.named)&&!scoped))return -1
  const nums=[...kPage.seasons,...kTarget.seasons,...parts.flatMap(p=>p.seasons),lm?.[1],lm?.[3],rm?.[1],rm?.[3]].filter(Boolean).map(Number)
  if(!nums.length)return -1
  if(nums.some(n=>n!==nums[0]||n<1||n>4)){conflicts++;return -1}
  return nums[0]
 }
 const accepted=new Set([target])
 if(onVitello){accepted.add(vitello);accepted.add(shortName)}
 if(onLaqua)accepted.add('pokemon horizons the series')
 // WCO lists this unnumbered special under Movies, outside the episode guide.
 const atomTitle='Invincible: Atom Eve'
 const atomKey=words(atomTitle)
 const atomRoute=path=>/^(?:watch |movies? )?invincible atom eve(?: 2023)?$/.test(words(path))
 const atomRow=url=>({title:atomTitle,url,episode:null,group:'Specials',season:'Specials',version:'Unclear',labels:atomTitle,atom:true})
 if(atomRoute(location.pathname)&&(!override||[atomKey,'invincible'].includes(target))){
  return {home:location.href,name:'Invincible',standalone:true,inventory:[atomRow(location.href)],items:[atomRow(location.href)],skipped:0,candidates:1}
 }
 const atomListing=target===atomKey||atomRoute(slug)||target==='invincible'
 const excluded=new Set()
 let relatedPage=''
 const adventure=/^adventure time(?: with finn and jake)?$/.test(target)&&key(detected)===target
 if(adventure)accepted.add('adventure time')
 const distant=/^(?:the )?distant ?lands?\b/
 let candidates=0,alternate=0
 const ignore='aside,nav,footer,[role="complementary"],[rel~="sponsored"],[data-ad-slot],.ad,.ads,.advertisement,.sidebar,#sidebar,.related,.recommendations,.recent-posts'
 const list='.episode-list,#episode-list,.episodes,#episodes,.cat-eps,.episodelist,[data-episode-list]'
 // Read the listing before applying the stricter queue parser. Keep unknown
 // title formats inside episode lists so omissions can be reviewed.
 function pageInventory(){
  const links=new Map()
  const containers=list+',.cat-eps-list,.episodeList,.video-list,.specials,.extras,.episodeListItem,.episode-item'
  const selected=!override||target===key(detected)||avatar||korra
  const seriesNames=new Set([...accepted,key(detected),key(page)])
  if(!selected){seriesNames.clear();seriesNames.add(target)}
  if(avatar)seriesNames.add('avatar')
  if(korra){seriesNames.add('korra');seriesNames.add('the legend of korra')}
  const named=t=>[...seriesNames].some(n=>n&&t.startsWith(n+' '))
  for(const a of document.querySelectorAll('a[href]')){
   if(a.closest(ignore+',header,.pagination,[role="navigation"],.comments')||a.matches('[rel~="next"],[rel~="prev"]'))continue
   let u
   try{u=new URL(a.href,location.href)}catch{continue}
   u.hash=''
   if(u.origin!==location.origin||!/^https?:$/.test(u.protocol)||u.username||u.password||
      (u.pathname===location.pathname&&u.search===location.search)||
      /^\/(?:category|tag|series|anime|cartoons?|show|page|search|genre|author|login|register)(?:\/|$)/i.test(u.pathname)||
      /\.(?:jpg|png|gif|webp|css|js)$/i.test(u.pathname))continue
   const title=(a.innerText||a.title||a.getAttribute('aria-label')||a.textContent||'').trim().replace(/\s+/g,' ')
   const label=words(title),route=words(u.pathname.replace(/^\/(?:watch|episodes?)\//i,'/'))
   if(/^(?:next|previous|back|more|load more|show more|expand all|season \d+|all episodes|home|page \d+)$/.test(label))continue
   const inList=selected&&a.closest(containers)
   const relevant=named(label)||named(route)
   const doAmerica=target==='beavis and butt head'&&route==='beavis and butt head do america'
   const videoHint=/\b(?:s\d+e\d+|episodes?|ep|part|chapter|specials?|shorts?|movie|ova|side quests?|distant lands|bonus|extras?|pilot|video|dubbed|subbed)\b|\b(?:ep|episode)\d+\b/
   if(!inList&&!doAmerica&&!(relevant&&(videoHint.test(label+' '+route)||/\d+$/.test(route)))&&!(atomListing&&atomRoute(u.pathname)))continue
   if(!links.has(u.href)||title)links.set(u.href,{url:u.href,title:title||decode(u.pathname)})
  }
  return [...links.values()]
 }
 const inventory=pageInventory()
 const report=[]
 let offsite=0,ignored=0,numbered=0
 const samples=[]

 let skipped=0
 const found=new Map()
 function classify(text){
  const t=text.replace(/[_-]/g,' ')
  const sub=/\b(?:english\s*)?sub(?:s|bed|titled|titles)?\b/i.test(t)
  const dub=/\b(?:english\s*)?dub(?:s|bed)?\b/i.test(t)
  return sub===dub?'Unclear':sub?'Sub':'Dub'
 }
 const extraType=/^(?:the )?(side ?quests?|specials?|shorts?|mini ?sodes?|mini ?episodes?|mini ?series|bonus(?: videos?| episodes?)?|extras?|pilots?|webisodes?|ovas?|oads?|movies?|films?|previews?|trailers?|behind the scenes|clips?|music videos?|unaired|prologues?|epilogues?)\b/
 const groups=t=>/^side ?quests?$/.test(t)?'Side Quests':/^(?:short|mini|webisode)/.test(t)?'Shorts':/^(?:special|ova|oad|pilot)/.test(t)?'Specials':'Other extras'
 function inspect(text){
  const prefix=[...accepted].find(n=>n&&text.startsWith(n+' '))
  const tail=(prefix?text.slice(prefix.length+1):text).replace(/^(?:english )?(?:dubbed|subbed|dub|sub) /,'')
  const shortTail=tail.replace(/^with finn and jake /,'')
  if(adventure&&distant.test(shortTail))return {prefix,tail:shortTail,group:'Distant Lands'}
  const match=tail.match(extraType)
  return {prefix,tail,group:match&&groups(match[1])}
 }
 function extra(a,u,title,label,route,lm,rm){
  if(!target||key(detected)!==target||a.closest(ignore))return false
  if(adventure&&/^(?:adventure time )?distant lands?$/.test(route)&&/^\/(?:anime|category|cartoons?|series|show)\//i.test(u.pathname)){
   relatedPage=u.href
   return false
  }
  if(/^\/(?:category|tag|series|anime|cartoons?|show|page|search)\/[^/]+\/?$/i.test(u.pathname))return false
  if(target==='beavis and butt head'&&route==='beavis and butt head do america'){
   u.hash=''
   found.set(u.href,{url:u.href,title:'Beavis and Butt-Head Do America',group:'Other extras',season:'Other extras',episode:null,version:classify(title),labels:title})
   return true
  }
  const l=inspect(label),r=inspect(route)
  const inList=a.closest(list+',.cat-eps-list,.episodeList,.video-list,.specials,.extras')
  const named=l.group==='Distant Lands'||r.group==='Distant Lands'
  const scopedDistant=named&&inList&&(r.group==='Distant Lands'||/^(?:(?:episode|ep|video|watch) )?\d+$/.test(route))
  if(!scopedDistant&&!l.prefix&&!r.prefix&&!(inList&&((l.group&&r.group)||(l.group&&/^\d+$/.test(route)))))return false
  // A regular season episode can itself be called "Side Quest".
  if((lm&&l.prefix&&l.tail.search(marker)===0&&!r.group)||
     (rm&&r.prefix&&r.tail.search(marker)===0&&!l.group))return false
  if((lm&&!l.prefix&&key(label)&&!l.group)||(rm&&!r.prefix&&key(route)&&!r.group))return false
  if(!r.prefix&&!r.group&&route.includes(' ')&&!/^(?:watch|video|episode|ep) \d+$/.test(route))return false
  let group=named?'Distant Lands':l.group||r.group
  // Keep subtitled entries in the show's own list separate from regular seasons.
  if(!group&&inList&&lm&&rm&&l.prefix&&r.prefix&&key(label)===key(route)&&
     key(label)!==l.prefix&&Number(lm[2]||lm[4])===Number(rm[2]||rm[4]))group='Other extras'
  if(!group){
   if(!(inList||l.prefix&&r.prefix&&l.tail===r.tail)||!r.prefix||lm||rm||label===target||!label||
      /^(?:seasons?|episodes?|watch|online|english|dubbed|subbed|dub|sub|list|page|download|reviews?|comments?|gallery|news|schedule|wiki|characters?|games?)\b/.test(r.tail))return false
   group='Other extras'
  }
  const num=t=>t.match(/^(?:the )?(?:distant ?lands?|side ?quests?|shorts?|specials?|mini ?sodes?|bonus|extras?|ovas?) *(?:(?:episode|ep|part|no) *)?(\d+)\b/)?.[1]
  const n=num(l.tail)||num(r.tail)||lm?.[2]||lm?.[4]||rm?.[2]||rm?.[4]
  u.hash=''
  const prev=found.get(u.href)
  if(prev&&!prev.group)return true
  const labels=[prev?.labels,title,a.title,a.getAttribute('aria-label'),u.pathname,...u.searchParams.values()].join(' ')
  found.set(u.href,{group,season:group,episode:n?Number(n):null,title:prev?.title||title||decode(u.pathname).replace(/[-_/]/g,' ').trim(),labels,version:classify(labels),url:u.href})
  return true
 }
 for(const a of document.querySelectorAll('a[href]')){
  let u
  try{u=new URL(a.href,location.href)}catch{continue}
  if(u.origin!==location.origin){
   if(/^https?:$/.test(u.protocol)&&marker.test(words(u.pathname)))offsite++
   continue
  }
  if(u.username||u.password||u.pathname===location.pathname && u.search===location.search)continue
  const title=(a.innerText||a.title||a.getAttribute('aria-label')||a.textContent||'').trim().replace(/\s+/g,' ')
  const path=u.pathname.replace(/^\/(?:watch|episode|episodes|anime|cartoons?|series|show)\//i,'/')
  const label=words(title), route=words(path)
  if(marker.test(label)||marker.test(route)){
   numbered++
   if(a.closest(ignore))ignored++
   if(samples.length<2&&(/beavis/.test(route+' '+label)||!target.includes('beavis')))
    samples.push('Sample: '+title.slice(0,75)+' → '+u.pathname.slice(0,110))
  }
  if(atomListing&&atomRoute(u.pathname)&&!a.closest(ignore)){
   u.hash=''
   found.set(u.href,atomRow(u.href));candidates++;continue
  }
  if(onVitello&&/\b(?:funimation|funi|phuuz|phuz|subbed|subtitled|english sub|japanese|hindi|spanish)\b/.test(words([title,a.title,a.getAttribute('aria-label'),path,...u.searchParams.values()].join(' ')))){
   skipped++;continue
  }
  const lm=label.match(marker), rm=route.match(marker)
  if(!((onVitello||avatar||korra)&&(lm||rm))&&extra(a,u,title,label,route,lm,rm)){candidates++;continue}
  const m=lm||rm
  if(!m)continue
  if(a.closest(ignore)){skipped++;continue}
  candidates++
  const names=[lm&&key(label),rm&&key(route)].filter(Boolean)
  const container=a.closest?.(list)
  const scoped=container&&key(detected)===target&&document.querySelectorAll(list).length===1
  const season=korra?korraSeason(lm,rm,scoped):avatar?avatarSeason(names,lm,rm):Number(m[1]||m[3]||rm?.[1]||rm?.[3]||1)
  if(!target||((avatar||korra)?season<1:names.some(n=>!accepted.has(n)))||(!names.length&&!scoped)){
   for(const n of names)if(!accepted.has(n))excluded.add(n.slice(0,75))
   skipped++
   continue
  }
  const urlEpisode=rm?Number(rm[2]||rm[4]):null
  const mismatch=!!lm&&!!rm&&Number(lm[2]||lm[4])!==urlEpisode
  // Some dubbed 5D's pages retain the original episode number in the URL.
  if(korra&&mismatch)conflicts++
  if(mismatch&&!(target==='yu gi oh 5ds'&&key(detected)===target&&
     key(label)===target&&key(route)===target&&classify(title+' '+path)==='Dub')){
   skipped++;continue
  }
  u.hash=''
  const evidence=[title,a.title,a.getAttribute?.('aria-label'),u.pathname,...u.searchParams.values()].join(' ')
  const previous=found.get(u.href)
  if(!previous&&onLaqua&&names.some(n=>n!==target))alternate++
  const labels=previous?previous.labels+' '+evidence:evidence
  found.set(u.href,{urlEpisode:mismatch?urlEpisode:null,labels,version:onVitello?'Dub':classify(labels),url:u.href,title:title||u.pathname,season,episode:Number(m[2]||m[4])})
 }
 if(atomListing&&target!=='invincible'&&found.size&&[...found.values()].every(r=>r.atom)){
  return {home:location.href,name:'Invincible',standalone:true,inventory,items:[...found.values()],skipped,candidates}
 }
 // Only on the original show's own listing. A title can start with a
 // quality badge, a row number, or a season/episode code without a name.
 const original='beavis and butt head'
 const originalListing=target===original&&[page,slug].some(t=>key(t)===original)
 const containers=list+',.cat-eps-list,.episodeList,.video-list,.episodeListItem,.episode-item,.ep-list,.episode-grid,[data-episode]'
 function episodeText(t){
  return words(t).replace(/^(?:(?:hd|sd|fhd|dub|sub|english|cartoon|watch|play|\d+p|\d+)\s+)+/,'')
   .replace(/^beavis (?:and |amp )?butt ?head\b/,original)
   .replace(/\b(\d{1,2})x(\d{1,3})\b/,'s$1e$2')
   .replace(/\bs\s*(\d+)\s*e\s*(\d+)\b/,'s$1e$2')
   .replace(/\bseason\s*(\d+)\s+e\s*(\d+)\b/,'s$1e$2')
 }
 function recoverOriginal(){
  if(!originalListing)return
  let recovered=0
  const listed=new Set(inventory.map(i=>i.url))
  for(const a of document.querySelectorAll('a[href],[data-href],[data-url],[data-episode-url]')){
   if(a.closest('footer,[rel~="sponsored"],[data-ad-slot],.ad,.ads,.advertisement,.related,.recommendations,.recent-posts'))continue
   let u
   const routeValue=a.href||a.getAttribute('data-episode-url')||a.getAttribute('data-href')||a.getAttribute('data-url')
   if(typeof routeValue!=='string'||!routeValue)continue
   try{u=new URL(routeValue,location.href)}catch{continue}
   u.hash=''
   if(u.origin!==location.origin||!/^https?:$/.test(u.protocol)||u.username||u.password||u.pathname===location.pathname)continue
   const title=(a.innerText||a.textContent||a.title||a.getAttribute('aria-label')||'').trim().replace(/\s+/g,' ')
   const route=episodeText(u.pathname.replace(/^\/(?:watch|episodes?|video)\//i,'/'))
   const label=episodeText(title)
   const named=route.startsWith(original+' ')
   const scoped=a.closest(containers)
   if(!named&&!(scoped&&/^(?:(?:episode|video|watch|ep) )?\d+$/.test(route)))continue
   if(!scoped&&a.closest(ignore))continue
   if(/\bmike judge/.test(label+' '+route))continue
   const lm=label.match(marker),rm=route.match(marker)
   const m=rm||lm
   if(!m)continue
   const prefix=x=>x.input.slice(0,x.index).trim()
   if(rm&&![original,original+' special',original+' pilot',''].includes(prefix(rm)))continue
   if(lm&&!['',original,'special','pilot',original+' special',original+' pilot'].includes(prefix(lm)))continue
   if(!listed.has(u.href)){
    inventory.push({url:u.href,title:title||u.pathname})
    listed.add(u.href)
   }
   if(found.has(u.href))continue
   const ep=x=>Number(x?.[2]||x?.[4]),sn=x=>Number(x?.[1]||x?.[3])
   if(lm&&rm&&(ep(lm)!==ep(rm)||(sn(lm)&&sn(rm)&&sn(lm)!==sn(rm))))continue
   const group=[lm,rm].some(x=>x&&/\b(?:special|pilot)$/.test(prefix(x)))?'Specials':undefined
   const labels=title+' '+u.pathname
   found.set(u.href,{title:title||u.pathname,url:u.href,labels,version:classify(labels),episode:ep(m),season:group||sn(lm)||sn(rm)||1,group,recovered:true})
   recovered++
  }
  if(recovered)report.push('Additional links to review: '+recovered)
 }
 recoverOriginal()
 report.push('Numbered links: '+numbered+' • In excluded sections: '+ignored+' • Other sites: '+offsite,
  'Listing links: '+inventory.length+' • Queue: '+found.size,
  ...([...excluded].length?['Unrecognized names: '+[...excluded].slice(0,3).join(', ')]:[]),
  ...samples)
 return {home:location.href,report,inventory,relatedPage,name,avatar,book,korra,conflicts,onVitello,skipped,alternate,candidates,excluded:[...excluded].slice(0,2),items:[...found.values()].sort((a,b)=>Number(!!a.group)-Number(!!b.group)||(a.group?a.group.localeCompare(b.group):a.season-b.season)||(a.episode??Infinity)-(b.episode??Infinity)||a.title.localeCompare(b.title,undefined,{numeric:true}))}
}
function media(expected,atom=false){
 if(location.href!==expected)return null
 if(atom&&/this video is for (?:the )?wco premium users only|please login or register as a premium user/i.test(document.body?.innerText||'')){
  return {error:'WCO requires Premium access. Sign in on the video page and rescan.'}
 }
 function read(doc){
  for(const el of doc.querySelectorAll('a[href],video,video source')){
   if(atom&&el.closest?.('aside,nav,footer,.ad,.ads,.advertisement,[data-ad-slot],.related,.sidebar'))continue
   const src=el.href||el.currentSrc||el.src
   if(!src||!/^https?:\/\//i.test(src))continue
   const url=new URL(src)
   if(url.protocol!==location.protocol||url.username||url.password)continue
   const ext=url.pathname.match(/\.(mp4|webm|m4v|mkv)$/i)?.[1]?.toLowerCase()
   if(el.tagName==='A'&&!el.hasAttribute('download')&&!/download/i.test(el.innerText))continue
   if(ext)return {src,ext}
   if(el.tagName==='VIDEO'&&el.videoWidth&&el.canPlayType('video/mp4')&&!/\.m3u8|\.mpd/i.test(src))return {src,ext:'mp4'}
  }
  for(const frame of doc.querySelectorAll('iframe')){
   if(frame.contentDocument){const v=read(frame.contentDocument);if(v)return v}
  }
 }
 return read(document)||null
}
async function run(func,...args){
 const [r]=await chrome.scripting.executeScript({target:{tabId},func,args})
 return r.result
}
function visible(){
 const filter=$('version').value
 return rows.filter(r=>(!filter||r.version===filter)&&(!$('season').value||String(r.season)===$('season').value))
}
function refresh(){
 renderComparison()
 const shown=visible(), n=shown.filter(r=>r.check.checked).length
 const matching=new Set(shown)
 for(const r of rows)r.label.hidden=!matching.has(r)
 $('count').textContent=n+' / '+shown.length
 $('start').textContent='Download selected ('+n+')'
 for(const id of ['all','first','none'])$(id).disabled=busy||!shown.length
 $('start').disabled=busy||!n
 for(const id of ['scan','version','folder','show','season','choose','addFolder','recheck','skip','forget'])$(id).disabled=busy
 for(const r of rows)r.check.disabled=busy||!!r.exists
 $('stop').disabled=!busy||checking||stopRequested
 $('forget').disabled=busy||(!directory&&!extraDirs.length)
}
// Count episode identities independently of queue entries and audio versions.
function episodeNumbers(row){
 const n=row.episode
 const range=row.title?.match(/\b(?:episodes?|ep|s\d+e)\s*(\d+)\s*(?:[-–—&+]|and\b|to\b|(?=e\d))\s*(?:e(?:pisode)?\s*)?(\d+)\b/i)
 if(range&&Number(range[1])===n){
  const last=Number(range[2])
  if(last>n&&last-n<=20)return Array.from({length:last-n+1},(_,i)=>n+i)
 }
 return [n]
}
function episodeCounts(items){
 const groups=new Map()
 for(const row of items){
  if(row.group||!Number.isInteger(row.episode))continue
  if(!groups.has(row.season))groups.set(row.season,new Set())
  for(const n of episodeNumbers(row))groups.get(row.season).add(n)
 }
 return groups
}
function showTotals(data,groups){
 const total=[...groups.values()].reduce((n,set)=>n+set.size,0)
 const extras=data.items.filter(r=>r.group).length
 $('episodesTotal').textContent=total.toLocaleString()
 $('seasonsTotal').textContent=groups.size
 $('extrasTotal').textContent=extras
 $('scope').textContent='All episodes found on this page'
 if(data.book&&groups.has(data.book)){
  // The three book listings are separate. Store only their most recent counts.
  try{
   const key='sq-atla-book-count-'+new URL(data.home).hostname+'-'
   localStorage.setItem(key+data.book,String(groups.get(data.book).size))
   const counts=[1,2,3].map(i=>Number(localStorage.getItem(key+i))).filter(n=>n>0)
   $('scope').textContent=counts.reduce((a,b)=>a+b,0)+' episodes across '+counts.length+' of 3 books scanned • Totals below are for this page'
  }catch{}
 }
 $('totals').hidden=false
}
function seasons(prefer=''){
 const groups=episodeCounts(rows)
 const values=[...new Set(rows.map(r=>String(r.season)))]
 $('season').replaceChildren(new Option('All videos',''),...values.map(v=>new Option(/^\d+$/.test(v)?'Season '+v+(rows.some(r=>r.korra)?' • '+['','Air','Spirits','Change','Balance'][v]:'')+' ('+groups.get(Number(v)).size+')':v+' ('+rows.filter(r=>r.group===v).length+')',v)))
 if(values.includes(prefer))$('season').value=prefer
}
async function scan(){
 guidePanel.reset()
 busy=true;$('comparison').hidden=true;$('totals').hidden=true;$('summary').textContent='';refresh()
 rows=[];$('list').replaceChildren();$('bar').value=0
 try{
  const data=await run(series,String($('show').value||'').trim())
  home=data.home
  $('show').placeholder=data.name||'Enter the exact series name'
  const extras=data.items.filter(i=>i.group).length
  const groups=episodeCounts(data.items)
  showTotals(data,groups)
  $('summary').textContent=data.name+' • '+data.items.length+' video links • '+data.skipped+' links excluded'+(data.alternate?' • '+data.alternate+' matched via The Series':'')
  const review=data.items.filter(i=>i.recovered).length
  if(review)$('summary').textContent+=' • '+review+' additional matches start unchecked. Review before selecting.'
  if(data.korra){
   const counts=[1,2,3,4].map(i=>groups.get(i)?.size||0)
   $('summary').textContent='The Legend of Korra • '+['Air','Spirits','Change','Balance'].map((t,i)=>t+' '+counts[i]).join(' • ')+(data.conflicts?' • '+data.conflicts+' numbering conflicts skipped':'')
  }
  if(data.book){
   const n=groups.get(data.book)?.size||0
   $('summary').textContent='Avatar • Book '+data.book+' / '+['','Water','Earth','Fire'][data.book]+' • '+n+' unique episodes • Season '+data.book+' • Scan each book separately'
  }
  if(data.standalone){
   $('summary').textContent='Invincible: Atom Eve • Standalone special'
   $('version').value=''
   $('comparison').hidden=true;$('totals').hidden=true
  }
  if(data.onVitello)$('summary').textContent+=' • Vitello Dub'
  if(data.relatedPage){
   const link=document.createElement('a')
   link.href=data.relatedPage
   link.target='_blank'
   link.rel='noopener noreferrer'
   link.style.color='inherit'
   link.textContent='Open separate Distant Lands listing and scan there'
   $('summary').append(document.createElement('br'),link)
  }
  $('folder').value=data.korra?'The Legend of Korra':data.avatar?'Avatar The Last Airbender':clean(data.name)
  rows=data.items.map(item=>{
   const label=document.createElement('label'),check=document.createElement('input'),name=document.createElement('span'),state=document.createElement('output')
   check.type='checkbox';check.checked=(!item.group&&!item.recovered)||!!data.standalone;check.onchange=refresh
   name.textContent=item.title;name.title=item.url
   if(item.group){
    const group=document.createElement('small')
    group.style.display='block'
    group.textContent=item.group
    name.append(group)
   }
   if(item.recovered){
    const note=document.createElement('small')
    note.style.display='block'
    note.textContent='Review match • '+(item.group||'Season '+item.season)+' • Episode '+item.episode
    name.append(note)
   }
   if(item.urlEpisode){
    const note=document.createElement('small')
    note.style.display='block'
    note.textContent='Using listed episode '+item.episode+' • link says '+item.urlEpisode
    name.append(note)
   }
   const badge=document.createElement('small')
   badge.textContent=item.version
   label.append(check,badge,name,state);$('list').append(label)
   return {...item,korra:data.korra,check,state,label}
  })
  comparePage(data)
  seasons()
  try{if(!data.standalone)guidePanel.init(data,groups)}catch{ $('guideStatus').textContent='Guide unavailable. You can still use the queue.' }
  await checkFolder()
  if(data.standalone){
   const result=home===rows[0].url?await run(media,home,true).catch(()=>null):null
   statusText(result?.error||(result?.src?'Direct video found. Check your download folder before starting.':'Special found. Start playback if required, then click Download selected.'))
  }else statusText(!rows.length?(!data.candidates?'No episode links loaded. Expand the list, scroll down and click Rescan.':data.excluded.length?'Other titles found: '+data.excluded.join(' / ')+'. Check Selected series and rescan.':'No matching episodes. Check the series name and rescan.'):visible().length?extras?'Extras start unchecked. Choose a group and select the videos you want.':'Review the matching episodes before downloading.':'No matches for this version. Try All versions.')
 }catch(e){statusText('Scan failed. '+(e?.message||'Reopen from the series page.'))}
 busy=false;refresh()
}
async function save(video,filename,row){
 const id=await chrome.downloads.download({url:video.src,filename,conflictAction:'uniquify',saveAs:false})
 while(true){
  const [d]=await chrome.downloads.search({id})
  if(!d||d.state==='interrupted')throw Error(d?.error||'Interrupted')
  if(d.mime&&!/^(video\/|application\/octet-stream)/i.test(d.mime)){
   if(d.state==='in_progress')await chrome.downloads.cancel(id).catch(()=>{})
   throw Error('Unexpected file type. Check Downloads.')
  }
  if(d.state==='complete')return
  row.state.textContent=(d.bytesReceived/1048576).toFixed(1)+' MB'
  await wait(700)
 }
}
async function probeVideo(expected,row){
 for(let i=0;i<24;i++){
  await wait(500)
  const video=await run(media,expected,!!row.atom).catch(()=>null)
  if(video)return video
 }
 return null
}
async function start(){
 const folder=clean($('folder').value)
 if(!folder)return statusText('Enter a series folder name.')
 busy=true;stopRequested=false;refresh()
 const requested=visible().filter(r=>r.check.checked)
 if(!await checkFolder()){
  busy=false;refresh();return statusText('Choose a folder or turn off Skip existing videos to continue.')
 }
 const selected=requested.filter(r=>!r.exists)
 const skipped=requested.length-selected.length
 if(!selected.length){
  busy=false;refresh();return statusText('All selected videos are already saved.')
 }
 $('bar').max=selected.length;$('bar').value=0
 let saved=0,failed=0,expected=home
 try{
  for(const row of selected){
   if(stopRequested)break
   if((await chrome.tabs.get(tabId)).url!==expected)throw Error('Original tab changed. Reopen from the series page.')
   statusText('Video '+($('bar').value+1)+' of '+selected.length+' • '+row.title)
   row.state.textContent='Checking…'
   if(expected!==row.url)await chrome.tabs.update(tabId,{url:row.url})
   expected=row.url
   const video=await probeVideo(expected,row)
   row.direct=!!video?.src
   renderComparison()
   try{
    if(video?.error)throw Error(video.error)
    if(!video)throw Error(row.atom?'No supported direct file. Check playback or use WCO’s download option if available.':'No direct video found')
    await save(video,folder+'/'+videoPath(row)+'.'+video.ext,row)
    saved++;row.check.checked=false;row.state.textContent='Saved'
   }catch(e){failed++;row.state.textContent=e.message}
   $('bar').value++
  }
  if(expected!==home&&(await chrome.tabs.get(tabId)).url===expected)await chrome.tabs.update(tabId,{url:home})
  if($('skip').checked)await checkFolder()
  statusText((stopRequested?'Stopped. ':'Finished. ')+saved+' saved • '+skipped+' skipped this run • '+failed+' failed. Unsaved selections remain checked.')
 }catch(e){statusText(e.message)}
 finally{busy=false;refresh()}
}
$('version').onchange=()=>{
 refresh()
 statusText(visible().length?'Only checked videos shown here will download.':'No matches. Try All versions or check the series page.')
}
$('show').oninput=()=>{
 guidePanel.reset()
 $('comparison').hidden=true;$('totals').hidden=true
 rows=[];$('list').replaceChildren();$('summary').textContent=''
 statusText('Click Rescan to apply the series name.');refresh()
}
$('verify').onclick=verifyDownloads
$('pauseCheck').onclick=()=>{stopRequested=true;refresh()}
$('scan').onclick=scan
$('all').onclick=$('none').onclick=e=>{for(const r of visible())if(!r.exists)r.check.checked=e.target.id==='all';refresh()}
$('first').onclick=()=>{const shown=visible().filter(r=>!r.exists);for(const r of shown)r.check.checked=r===shown[0];refresh()}
$('start').onclick=start
$('stop').onclick=()=>{stopRequested=true;refresh()}

$('season').onchange=()=>{refresh();statusText('Only visible checked videos will be queued.')}
$('addFolder').onclick=()=>folderAction('add')
$('choose').onclick=()=>folderAction('choose')
$('recheck').onclick=()=>folderAction('check')
$('forget').onclick=()=>folderAction('forget')
$('skip').onchange=()=>folderAction('toggle')
$('folder').oninput=()=>{
 renderLocations()
 rows.forEach(r=>markSaved(r,false))
 $('disk').textContent='Folder changed. Click Check folders or start to recheck.'
 refresh()
}
busy=true;checking=true;refresh()
guidePanel.setup()
restoreFolder().then(()=>{checking=false;return scan()})
