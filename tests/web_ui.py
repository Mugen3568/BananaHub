from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright, expect
import json, os
root=Path(__file__).resolve().parents[1]/'apps/web/dist'
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('BANANAHUB_CHROMIUM'),headless=True,args=['--no-sandbox','--disable-gpu'])
 page=browser.new_page(viewport={'width':1366,'height':900})
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(url)
 expect(page.get_by_role('heading',name='Your app collection')).to_be_visible()
 expect(page.get_by_text('5 apps',exact=True)).to_be_visible()
 page.get_by_role('textbox',name='App name').fill('Debug example')
 page.get_by_role('textbox',name='App URL').fill('https://example.com/?token=private')
 page.get_by_role('button',name='Add app').click()
 expect(page.get_by_role('heading',name='Debug example')).to_be_visible()
 page.reload()
 expect(page.get_by_role('heading',name='Debug example')).to_be_visible()
 card=page.locator('article').filter(has=page.get_by_role('heading',name='Debug example'))
 card.get_by_role('combobox').select_option('smart')
 page.wait_for_timeout(100)
 with page.expect_download() as d:
  page.get_by_role('button',name='Export JSON').click()
 config=json.loads(Path(d.value.path()).read_text())
 app=next(x for x in config['apps'] if x['name']=='Debug example')
 assert app['policy']=='smart' and app['url']=='https://example.com/'
 card.get_by_role('button',name='Remove registration').click()
 expect(page.get_by_role('heading',name='Debug example')).to_have_count(0)
 page.locator('input[type=file]').set_input_files({'name':'config.json','mimeType':'application/json','buffer':json.dumps(config).encode()})
 expect(page.get_by_text('Preview: 6 apps, 1 workspaces.')).to_be_visible()
 page.get_by_role('button',name='Merge').click()
 expect(page.get_by_role('heading',name='Debug example')).to_be_visible()
 page.locator('input[type=file]').set_input_files({'name':'invalid.json','mimeType':'application/json','buffer':b'{"version":99}'})
 expect(page.get_by_role('alert')).to_be_visible()
 expect(page.get_by_role('heading',name='Debug example')).to_be_visible()
 page.set_viewport_size({'width':375,'height':812})
 page.reload()
 expect(page.get_by_role('heading',name='Debug example')).to_be_visible()
 print('Mobile viewport:',page.evaluate('({width:innerWidth,scroll:document.documentElement.scrollWidth})'))
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 assert not errors,errors
 print('PASS: browser-rendered companion web demo; add, persistence after reload, policy edits, sanitized export, removal, merge, invalid import protection, mobile width, no page errors.')
 browser.close()
server.shutdown()
