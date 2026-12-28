chrome.action.onClicked.addListener(tab=>{
 chrome.windows.create({type:'popup',width:760,height:850,url:chrome.runtime.getURL('queue.html?tab='+tab.id)})
})
