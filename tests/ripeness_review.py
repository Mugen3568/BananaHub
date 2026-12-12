from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright, expect
import json, os
root=Path(__file__).resolve().parents[1]/'apps/extension/.output/chrome-mv3'
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}'
stub="""
const events=()=>({handlers:[],addListener(fn){this.handlers.push(fn)}});
const area=()=>{const m=new Map();return {get:async key=>({[key]:m.get(key)}),set:async obj=>{for(const [k,v] of Object.entries(obj))m.set(k,structuredClone(v))}}};
const list=[];let creates=0,focuses=0;
globalThis.browser={
runtime:{id:"test",onInstalled:events(),onStartup:events(),onMessage:events(),getURL:p=>location.origin+p,openOptionsPage:async()=>{},sendMessage:m=>new Promise(resolve=>browser.runtime.onMessage.handlers[0](m,{id:"test"},resolve))},
storage:{local:area(),session:area(),sync:area()},
tabs:{onActivated:events(),onUpdated:events(),onRemoved:events(),query:async()=>structuredClone(list),create:async({url})=>{creates++;const t={id:creates,windowId:1,url,title:"Test",active:true,audible:false,discarded:false,pinned:false,autoDiscardable:true};list.push(t);return t},update:async(id)=>{focuses++;return list.find(t=>t.id===id)},discard:async id=>{list.find(t=>t.id===id).discarded=true},get:async id=>list.find(t=>t.id===id)},
windows:{update:async()=>{},create:async()=>{}},action:{setBadgeText:async()=>{}},alarms:{onAlarm:events(),create:async()=>{},clear:async()=>true}
};
globalThis.mockCounts=()=>({creates,focuses});
globalThis.mockAddTab=()=>{const t={id:100,windowId:1,url:"https://example.org/",title:"Unregistered example",active:false,audible:false,discarded:false,pinned:false,autoDiscardable:true};list.push(t);for(const callback of browser.tabs.onUpdated.handlers)callback(t.id,{url:t.url},t)};
"""
import sys
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('BANANAHUB_CHROMIUM'),headless=True,args=['--no-sandbox','--disable-gpu'])
 page=browser.new_page(viewport={'width':1366,'height':900})
 page.add_init_script(stub+'\n'+(root/'background.js').read_text())
 page.goto(url+'/'+('popup.html' if sys.argv[1]=='popup' else 'dashboard.html'))
 page.locator('.shell').wait_for()
 if sys.argv[1] in ('Settings','Activity'): page.get_by_role('button',name=sys.argv[1],exact=True).click()
 if sys.argv[1] in ('lanes','Activity'):
  page.evaluate("""async()=>{await browser.runtime.sendMessage({type:'launch',id:'youtube'});await browser.runtime.sendMessage({type:'launch',id:'spotify'});const ts=await browser.tabs.query({});const youtube=ts.find(t=>t.url.includes('youtube')); const spotify=ts.find(t=>t.url.includes('spotify'));if(youtube)await browser.tabs.discard(youtube.id); if(spotify) await browser.tabs.update(spotify.id,{active:true});for(const cb of browser.tabs.onUpdated.handlers)cb(youtube.id,{discarded:true});}""")
  page.wait_for_timeout(500)
  if sys.argv[1]=='Activity':
   page.evaluate("""async()=>{const r=(await browser.storage.session.get('runtime')).runtime;const now=Date.now(),base=new Date();base.setHours(0,0,0,0);const start=base.getTime(); const t=p=>start+(now-start)*p;r.transitions=[{appId:'youtube',state:'awake',at:t(.15)},{appId:'youtube',state:'asleep',at:t(.52)},{appId:'spotify',state:'awake',at:t(.22)},{appId:'spotify',state:'asleep',at:t(.55)},{appId:'spotify',state:'awake',at:t(.8)},{appId:'discord',state:'closed',at:t(.25)}];await browser.storage.session.set({runtime:r});for(const cb of browser.tabs.onUpdated.handlers)cb(1,{});}""")
   page.wait_for_timeout(500)
 if sys.argv[1]=='popup': page.set_viewport_size({'width':420,'height':650})
 page.screenshot(path=sys.argv[2],full_page=True)
 browser.close()
server.shutdown()
