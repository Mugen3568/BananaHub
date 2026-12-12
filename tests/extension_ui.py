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
tabs:{onActivated:events(),onUpdated:events(),onRemoved:events(),query:async()=>structuredClone(list),create:async({url})=>{creates++;const t={id:creates,windowId:1,url,title:"Test",active:true,audible:false,discarded:false,pinned:false,autoDiscardable:true};list.push(t);return t},update:async(id)=>{focuses++;const t=list.find(t=>t.id===id);if(t){for(const x of list)x.active=false;t.active=true;t.discarded=false;}return t},discard:async id=>{list.find(t=>t.id===id).discarded=true},get:async id=>list.find(t=>t.id===id)},
windows:{update:async()=>{},create:async()=>{}},action:{setBadgeText:async()=>{}},alarms:{onAlarm:events(),create:async()=>{},clear:async()=>true}
};
globalThis.mockCounts=()=>({creates,focuses});
globalThis.mockIdle=async()=>{const t=list.find(x=>x.url.includes("youtube"));t.active=false;await browser.runtime.sendMessage({type:"snapshot"});const r=(await browser.storage.session.get("runtime")).runtime;r.lastActive[t.id]=Date.now()-3600000;await browser.storage.session.set({runtime:r});for(const cb of browser.tabs.onUpdated.handlers)cb(t.id,{})};
globalThis.mockAddTab=()=>{const t={id:100,windowId:1,url:"https://example.org/",title:"Unregistered example",active:false,audible:false,discarded:false,pinned:false,autoDiscardable:true};list.push(t);for(const callback of browser.tabs.onUpdated.handlers)callback(t.id,{url:t.url},t)};
"""
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('BANANAHUB_CHROMIUM'),headless=True,args=['--no-sandbox','--disable-gpu'])
 page=browser.new_page(viewport={'width':1366,'height':900})
 page.add_init_script(stub+'\n'+(root/'background.js').read_text())
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(url+'/dashboard.html')
 expect(page.get_by_role('heading',name='Home')).to_be_visible()
 expect(page.locator('.tile .launch')).to_have_count(5)
 expect(page.locator('.tile .appicon img')).to_have_count(5)
 expect(page.locator('.lane.closed .tile')).to_have_count(5)
 page.get_by_label('Filter apps').fill('spotify')
 expect(page.locator('.tile .launch')).to_have_count(1)
 page.get_by_label('Filter apps').fill('')
 expect(page.locator('.tile .launch')).to_have_count(5)
 page.get_by_label('Collapse sidebar').click()
 expect(page.locator('.shell')).to_have_class(__import__('re').compile('collapsed'))
 page.get_by_label('Expand sidebar').click()
 page.get_by_role('button',name='+ Add app').click()
 page.get_by_role('textbox',name='Name').fill('Debug example')
 page.get_by_label('URL').fill('https://example.com/?token=private')
 page.get_by_role('button',name='Save app').click()
 expect(page.locator('.tile .launch')).to_have_count(6)
 tile=page.locator('.tile').filter(has=page.get_by_text('Debug example',exact=True))
 tile.locator('.launch').click()
 expect(page.locator('.lane.awake .tile').filter(has=page.get_by_text('Debug example',exact=True))).to_have_count(1)
 tile.locator('.launch').click()
 page.wait_for_timeout(100)
 assert page.evaluate('mockCounts()')=={'creates':1,'focuses':1}
 page.get_by_role('button',name='Bunches',exact=True).click()
 page.get_by_role('button',name='+ New bunch').click()
 expect(page.get_by_role('textbox',name='Bunch name')).to_have_count(2)
 new=page.locator('.panel').filter(has=page.get_by_role('textbox',name='Bunch name')).nth(1)
 new.get_by_role('textbox',name='Bunch name').fill('Debug workspace')
 new.get_by_role('textbox',name='Bunch name').press('Tab')
 new.get_by_role('switch',name='Debug example').click()
 new.get_by_role('button',name='Switch').click()
 page.get_by_role('button',name='Home',exact=True).click()
 expect(page.get_by_role('heading',name='Debug workspace')).to_be_visible()
 expect(page.locator('.tile .launch')).to_have_count(1)
 page.get_by_role('button',name='Settings',exact=True).click()
 page.get_by_role('button',name='Ink',exact=True).click()
 expect(page.locator('.shell')).to_have_class(__import__('re').compile('dark'))
 page.get_by_role('button',name='Peel',exact=True).click()
 expect(page.locator('.shell')).to_have_class(__import__('re').compile('light'))
 youtube=page.get_by_role('group',name='Sleep policy for YouTube')
 youtube.get_by_role('button',name='Fast',exact=True).click()
 expect(youtube.get_by_role('button',name='Fast',exact=True)).to_have_attribute('aria-pressed','true')
 page.get_by_role('button',name='Increase YouTube idle minutes').click()
 expect(page.get_by_text('Sleeps after 6m idle, if eligible',exact=True)).to_be_visible()
 page.get_by_role('switch',name='Performance mode').click()
 expect(page.locator('.shell')).to_have_class(__import__('re').compile('solid'))
 with page.expect_download() as d:
  page.get_by_role('button',name='Export JSON').click()
 config=json.loads(Path(d.value.path()).read_text())
 assert config['settings']['performanceMode'] is True
 assert config['settings']['lastExport']>0
 page.locator('input[type=file]').set_input_files({'name':'invalid.json','mimeType':'application/json','buffer':b'{"version":99}'})
 expect(page.get_by_role('alert')).to_be_visible()
 page.goto(url+'/popup.html')
 expect(page.get_by_label('BananaHub',exact=True)).to_be_visible()
 page.set_viewport_size({'width':430,'height':550})
 page.get_by_placeholder('Jump to an app or tab').press('2')
 page.wait_for_timeout(100)
 assert page.evaluate('mockCounts().creates')==1
 page.get_by_placeholder('Jump to an app or tab').fill('')
 page.evaluate('mockAddTab()')
 expect(page.get_by_role('button',name='Register Unregistered example')).to_be_visible()
 page.get_by_role('button',name='Register Unregistered example').click()
 expect(page.get_by_label('URL')).to_have_value('https://example.org/')
 page.get_by_role('button',name='Save app').click()
 expect(page.get_by_role('button',name='Register Unregistered example')).to_have_count(0)
 page.get_by_role('button',name='Add app',exact=True).click()
 expect(page.get_by_role('dialog')).to_be_visible()
 page.keyboard.press('Escape')
 expect(page.get_by_role('dialog')).to_have_count(0)
 page.set_viewport_size({'width':1366,'height':900})
 page.goto(url+'/dashboard.html')
 youtube=page.locator('.lane.closed .tile').filter(has=page.get_by_text('YouTube',exact=True))
 youtube.drag_to(page.locator('.lane.awake'))
 expect(page.locator('.lane.awake .tile').filter(has=page.get_by_text('YouTube',exact=True))).to_have_count(1)
 page.locator('.lane.awake .tile').filter(has=page.get_by_text('YouTube',exact=True)).drag_to(page.locator('.lane.asleep'))
 expect(page.get_by_role('status').filter(has_text='Could not sleep')).to_be_visible()
 page.evaluate('mockIdle()')
 page.wait_for_timeout(300)
 page.locator('.lane.awake .tile').filter(has=page.get_by_text('YouTube',exact=True)).drag_to(page.locator('.lane.asleep'))
 expect(page.locator('.lane.asleep .tile').filter(has=page.get_by_text('YouTube',exact=True))).to_have_count(1)
 page.get_by_role('button',name='Activity',exact=True).click()
 expect(page.get_by_role('heading',name='Today')).to_be_visible()
 expect(page.locator('.day-row')).to_have_count(5)
 assert not errors,errors
 print('PASS: actual Chromium rendering of extension popup/dashboard with simulated browser APIs; app registration, repeat launch, workspace membership/switch, settings, export, import rejection, keyboard launch; no page errors.')
 browser.close()
server.shutdown()
