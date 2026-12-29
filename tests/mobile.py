from playwright.sync_api import sync_playwright
import sys,json,time
url=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:3000/'
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 c=b.new_context(viewport=dict(width=360,height=800),is_mobile=True,has_touch=True,device_scale_factor=1)
 p=c.new_page()
 p.on('pageerror',lambda e: print('error',e))
 p.on('console',lambda msg:print(msg.text) if msg.type=='error' else None)
 p.goto(url,wait_until='domcontentloaded')
 print(p.title(),p.url,flush=True)
 p.wait_for_function("document.querySelector('#moves')?.textContent==='16'",timeout=45000)
 p.evaluate("navigator.serviceWorker.ready.then(()=>true)")
 p.wait_for_timeout(300)
 p.screenshot(path='./first.png')
 d=c.new_cdp_session(p)
 def touch(kind,x=0,y=0):
  d.send('Input.dispatchTouchEvent',dict(type='touch'+kind,touchPoints=[] if kind=='End' else [dict(x=x,y=y)]))
 def pos(sel):
  r=p.locator(sel).bounding_box()
  return r['x']+r['width']/2,r['y']+r['height']/2
 def drag(a,b):
  x,y=pos('#stage')
  u=p.locator('#stage').bounding_box()['width']/7.66
  def pc(i):return x+((i%7)-3)*u,y+(i//7-3)*u
  touch('Start',*pc(a));p.wait_for_timeout(70);touch('Move',*pc(b));touch('End')
 def report():
  print(p.locator('main').inner_text(),p.locator('dialog').inner_text(),flush=True)
 def done():
  p.wait_for_selector('dialog[open]',timeout=9500)
  report()
  assert 'Bravo' in p.locator('dialog').inner_text()
 def nxt():
  p.get_by_text('Niveau suivant').tap()
  p.wait_for_timeout(300)
 drag(3,4);p.wait_for_timeout(600);report()
 assert p.locator('#moves').inner_text()=='16'
 p.evaluate('''window.times=[];requestAnimationFrame(function f(t){times.push(t);requestAnimationFrame(f)})''')
 drag(2,9);p.wait_for_timeout(2400);report()
 assert p.locator('#moves').inner_text()=='15'
 p.reload();p.wait_for_timeout(550)
 assert p.locator('#moves').inner_text()=='15'
 drag(24,31);done();nxt()
 p.screenshot(path='./second.png')
 touch('Start',*pos('#right'));p.wait_for_timeout(450)
 p.screenshot(path='./ghost.png')
 touch('Move',50,530);touch('End');p.wait_for_timeout(200)
 assert p.locator('#moves').inner_text()=='14'
 p.locator('#right').tap();p.wait_for_timeout(2500);report()
 p.locator('#left').tap();done();nxt()
 p.screenshot(path='./third.png')
 p.evaluate('''window.times=[];requestAnimationFrame(function f(t){times.push(t);requestAnimationFrame(f)})''')
 drag(30,37);done()
 print('frames,elapsed(ms),fps',p.evaluate('[times.length,times.at(-1)-times[0],1000*(times.length-1)/(times.at(-1)-times[0])]'))
 nxt()
 c.set_offline(True)
 p.reload();p.wait_for_timeout(800);report()
 assert p.locator('#level').inner_text()=='Niveau 4'
 p.screenshot(path='./four.png')
 b.close()
