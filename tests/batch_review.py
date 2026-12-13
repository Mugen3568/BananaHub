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
const list=globalThis.testTabs=[];let creates=0,focuses=0;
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
 browser=p.chromium.launch(executable_path=os.environ.get('BANANAHUB_CHROMIUM'),headless=True,ignore_default_args=['--hide-scrollbars'],args=['--no-sandbox','--disable-gpu'])
 page=browser.new_page(viewport={'width':1366,'height':900})
 page.add_init_script(stub+'\n'+(root/'background.js').read_text())
 step=sys.argv[1]
 popup=step in ('focus','gmail','ink','rows') or step.endswith('-popup')
 page.set_viewport_size({'width':420,'height':580} if popup else {'width':1150,'height':710})
 page.goto(url+('/popup.html' if popup else '/dashboard.html'))
 page.locator('.shell').wait_for(timeout=4000)
 if step.startswith('ink-') and step!='ink-now':
  page.evaluate("""async()=>{const {config}=await browser.runtime.sendMessage({type:"snapshot"});config.settings.theme="dark";await browser.runtime.sendMessage({type:"save",config});window.dispatchEvent(new Event("focus"))}""")
  expect(page.locator(".shell.dark")).to_be_visible()
 if step.endswith(('-popup','-now')):
  expect(page.locator(".banana-logo")).to_have_attribute("src","/icons/banana-128.png")
  expect(page.locator(".banana-logo")).to_have_css("filter","none")
 if step=='bunches':
  page.get_by_role('button',name='Bunches',exact=True).click()
  expect(page.locator('.primary')).to_have_count(1)
  expect(page.locator('.current-bunch')).to_have_text('Current')
  expect(page.get_by_role('button',name='Switch',exact=True)).to_have_count(0)
  chip=page.locator('.member').filter(has_text='Spotify')
  chip.click()
  expect(chip).to_have_attribute('aria-pressed','false')
  expect(page.locator('.fan img')).to_have_count(3)
  expect(page.locator('.fan img[src*="spotify"]')).to_have_count(0)
 if step=="focus":
  page.locator(".search input").focus()
  expect(page.locator(".search")).to_have_css("outline-width","2px")
 if step in ('gmail','ink','rows') or step.endswith('-popup'):
  page.evaluate("""()=>{testTabs.push({id:86,windowId:1,url:'https://mail.google.com/mail/u/0/',title:'Inbox (12) - sample@example.invalid - Gmail',discarded:false,active:true});for(const cb of browser.tabs.onUpdated.handlers)cb(86,{})}""")
  expect(page.locator('.resulttext').first).to_contain_text('12 unread')
  assert 'sample@' not in page.content()
  expect(page.locator('.resulttext strong').first).to_have_text('Gmail')
 if step=="ink":
  page.evaluate("""async()=>{const {config}=await browser.runtime.sendMessage({type:"snapshot"});config.settings.theme="dark";await browser.runtime.sendMessage({type:"save",config});window.dispatchEvent(new Event("focus"))}""")
  expect(page.locator(".popup.dark")).to_be_visible()
 if step=="ink" or step.endswith("-popup"):
  assert page.locator(".results").evaluate("""e=>getComputedStyle(e).scrollbarWidth==="thin" || getComputedStyle(e,"::-webkit-scrollbar").width==="5px" """)
  expect(page.locator(".resultrow").first.locator(".registertab")).to_be_visible()
  assert page.locator(".resultrow").first.evaluate("e=>getComputedStyle(e).backgroundColor!=='rgba(0, 0, 0, 0)'")
 if step=="icons" or step.endswith("-icons"):
  icons=json.loads((root/'manifest.json').read_text())['icons']
  page.set_viewport_size({'width':480,'height':220})
  colors=page.locator('.shell').evaluate('(e)=>[getComputedStyle(e).backgroundColor,getComputedStyle(e).color]')
  page.set_content(f'<body style="background:{colors[0]};color:{colors[1]};display:flex;align-items:center;justify-content:space-evenly;font:14px system-ui">'+''.join(f'<div style="text-align:center"><img width="{n}" src="{url}/{icons[n]}"><p>{n}px</p></div>' for n in ['16','32','48','128']))
  assert page.evaluate("Array.from(document.images).every(i=>i.width===i.naturalWidth)")
 if step in ('ink','rows'):
  page.evaluate("""()=>{testTabs.push({id:87,windowId:1,url:'https://web.whatsapp.com/',title:'(99999) WhatsApp',discarded:false,active:false,audible:false,pinned:false,autoDiscardable:true});for(const cb of browser.tabs.onUpdated.handlers)cb(87,{})}""")
  expect(page.locator('.resulttext').filter(has_text='WhatsApp')).to_contain_text('99+ unread')
  assert 'idle unknown' not in page.locator('.results').inner_text()
  expect(page.locator('.result.selected kbd')).to_be_visible()
  assert page.locator('.result kbd').evaluate_all("a=>new Set(a.map(x=>x.getBoundingClientRect().right)).size===1")
  assert page.locator('.resultrow').evaluate_all("a=>new Set(a.map(x=>x.offsetHeight)).size===1")
 if step in ("settings","home","apps","activity"):
  page.evaluate("""async()=>{
   await browser.runtime.sendMessage({type:'launch',id:'youtube'});
   testTabs[0].active=false;
   const {runtime}=await browser.runtime.sendMessage({type:'snapshot'});
   runtime.lastActive[testTabs[0].id]=Date.now()-360000;
   await browser.storage.session.set({runtime});
   window.dispatchEvent(new Event('focus'));
  }""")
  expect(page.locator('.soon-row')).to_contain_text('sleeps in 14m')
  if step!='home':page.get_by_role('button',name=step.title(),exact=True).click()
  assert not page.locator('.overview').count()
  if step=='settings':
   expect(page.locator('.policy-row').first).to_contain_text('sleeps in 14m')
   assert page.locator('.ring-fill').count()==1
 if step.endswith('-templates'):
  page.get_by_role('button',name='Bunches',exact=True).click()
  expect(page.locator('.starters button')).to_have_count(3)
  page.evaluate('document.fonts.ready')
  page.screenshot(path=sys.argv[2],full_page=True)
  for name,expected in [('Work',['WhatsApp','GitHub']),('Gaming',['Spotify','Discord']),('Study',['YouTube'])]:
   page.get_by_role('button',name='Create '+name+' bunch').click()
   panel=page.locator('.bunch-panel').last
   expect(panel.locator('input')).to_have_value(name)
   actual=panel.locator('.member[aria-pressed=true]>span:nth-child(2)').all_text_contents()
   assert actual==expected,(actual,expected)
   expect(page.get_by_role('button',name='Create '+name+' bunch')).to_have_count(0)
  expect(page.locator('.current-bunch')).to_have_count(1)
 elif step in ('peel-now','ink-now'):
  expect(page.locator('.home-now p')).to_have_count(3)
  expect(page.locator('.home-now .lane, .overview')).to_have_count(0)
  expect(page.get_by_role('button',name='+ Add app')).to_have_count(1)
  page.evaluate("""async dark=>{
   const send=browser.runtime.sendMessage;
   const {config}=await send({type:'snapshot'});
   if(dark)config.settings.theme='dark';

   await send({type:'save',config});
   for(const id of ['youtube','spotify','discord','whatsapp'])await send({type:'launch',id});
   testTabs.forEach(t=>t.active=false);
   testTabs[2].title='(7) Discord';testTabs[3].title='(4) WhatsApp';
   const {runtime}=await send({type:'snapshot'});
   runtime.lastActive[1]=Date.now()-6*60000;
   runtime.lastActive[2]=Date.now()-17*60000;
   await browser.storage.session.set({runtime});
   window.dispatchEvent(new Event('focus'));
  }""",step=='ink-now')
  expect(page.locator('.soon-row')).to_have_count(2)
  expect(page.locator('.soon-row').first).to_contain_text('Spotify')
  expect(page.locator('.soon-row').first).to_contain_text('3m')
  expect(page.locator('.unread-strip button')).to_have_count(2)
  expect(page.locator('.launch-strip button')).to_have_count(5)
  for selector in ('.launch-strip','.unread-strip'):
   expect(page.locator(selector)).to_contain_text('Discord')
  assert page.evaluate("['html','body'].every(s=>getComputedStyle(document.querySelector(s)).backgroundColor===getComputedStyle(document.querySelector('.shell')).backgroundColor)")
  expect(page.get_by_title('Keep awake 1h').first).to_be_visible()
  expect(page.locator('.home-event')).to_have_count(3)
  page.evaluate('document.fonts.ready')
  page.screenshot(path=sys.argv[2],full_page=True)
  page.locator('.unread-strip button').first.click()
  expect(page.locator('.sr')).to_have_count(0)
  assert page.evaluate('mockCounts().focuses')==1
  page.get_by_role('button',name='Keep awake 1h').first.click()
  expect(page.locator('.soon-row')).to_have_count(1)
  expect(page.locator('.soon-row')).to_contain_text('YouTube')
  page.get_by_text('Sleep now',exact=True).click()
  expect(page.locator('.soon-row')).to_have_count(0)
  assert page.evaluate('testTabs[0].discarded && !testTabs[1].discarded')
  page.set_viewport_size({'width':375,'height':800})
  assert page.evaluate("document.documentElement.scrollWidth<=375")
 else:page.screenshot(path=sys.argv[2])
 browser.close()
server.shutdown()
