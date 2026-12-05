"""Mystery game integration against the running app, using a disposable test host.
Run after creating a sandbox test-host session. No real money or email delivery.
"""
import asyncio, os, uuid, requests
from playwright.async_api import async_playwright
from lovable_playwright_defaults import signed_in_context
BASE='http://localhost:8080'
KEY=os.environ['SUPABASE_SERVICE_ROLE_KEY']
HEADERS={'apikey':KEY,'Content-Type':'application/json','Prefer':'return=representation'}
if not KEY.startswith('sb_'): HEADERS['Authorization']='Bearer '+KEY
DB=os.environ['SUPABASE_URL']+'/rest/v1/'
def db(path,method='GET',body=None):
 r=requests.request(method,DB+path,headers=HEADERS,json=body);r.raise_for_status()
 return r.json() if r.content else None
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True)
  host=await signed_in_context(browser)
  page=await host.new_page()
  page.on('response',lambda r:print('Bad response:',r.status,r.url) if r.status>=400 else None)
  page.on('pageerror',lambda e:print('Browser error:',str(e)))
  page.on('console',lambda m:print('Console:',m.text) if m.type=='error' else None)
  name='Mystery test '+uuid.uuid4().hex[:8]
  await page.goto(BASE+'/create-event?occasion=Birthday&date=2027-01-20&guests=3&budget=2500&currency=INR',wait_until='domcontentloaded')
  await page.wait_for_timeout(2500)
  await page.get_by_label('Event name').fill(name)
  await page.wait_for_timeout(1200)
  await page.get_by_role('button',name='Save event',exact=True).click()
  await page.wait_for_timeout(1500)
  await page.screenshot(path='/tmp/browser/mystery/save-state.png')
  await page.get_by_role('heading',name='Choose gifts',exact=True).wait_for()
  event_id=page.url.split('/')[-1]
  event=db('events?id=eq.'+event_id)[0]; owner=event['user_id']
  assert len(await page.locator('.mystery-gift-card').all())==3
  assert '₹833.33' in await page.locator('.gift-budget-band').inner_text()
  await page.get_by_role('button',name='Swap',exact=True).first.click()
  await page.get_by_role('dialog').get_by_role('button',name='Music streaming gift card',exact=True).click()
  assert 'Music streaming gift card' in await page.locator('.mystery-gift-card').first.inner_text()
  await page.get_by_role('button',name='Surprise me',exact=True).click()
  await page.screenshot(path='/tmp/browser/mystery/choose.png')
  await page.set_viewport_size({'width':390,'height':844})
  assert await page.evaluate('document.documentElement.scrollWidth<=innerWidth')
  await page.screenshot(path='/tmp/browser/mystery/choose-mobile.png')
  await page.set_viewport_size({'width':1280,'height':1800})
  await page.get_by_role('button',name='Continue to Add-ons',exact=True).click()
  await page.get_by_role('button',name='Skip for now',exact=True).click()
  await page.get_by_role('button',name='Confirm event',exact=True).click()
  await page.get_by_role('alert').filter(has_text='Please top up').wait_for()
  assert db('events?id=eq.'+event_id)[0]['status']=='draft'
  assert not db('wallet_transactions?event_id=eq.'+event_id)
  db('wallets','POST',{'user_id':owner,'balance':30,'currency':'USD'})
  await page.get_by_role('button',name='Confirm event',exact=True).click()
  await page.get_by_role('alert').filter(has_text='Please top up').wait_for()
  assert float(db('wallets?user_id=eq.'+owner)[0]['balance'])==30
  assert not db('wallet_transactions?service_fee_event_id=eq.'+event_id)
  db('wallets?user_id=eq.'+owner,'PATCH',{'balance':100})
  await page.get_by_role('button',name='Confirm event',exact=True).click()
  await page.get_by_role('heading',name='Share the surprise').wait_for()
  assert float(db('wallets?user_id=eq.'+owner)[0]['balance'])==68.5
  assert float(db('wallet_transactions?service_fee_event_id=eq.'+event_id)[0]['amount'])==-1.5
  assert float(db('wallet_transactions?event_id=eq.'+event_id)[0]['amount'])==-30
  event=db('events?id=eq.'+event_id)[0]
  assert event['status']=='confirmed'
  token=event['share_token']
  await page.locator('canvas').wait_for()
  await page.wait_for_timeout(800)
  assert await page.locator('canvas').evaluate('(c)=>c.width===200 && c.getContext("2d").getImageData(0,0,200,200).data.some((v,i)=>i%4===0&&v<100)')
  await page.screenshot(path='/tmp/browser/mystery/share.png')
  # Repeat confirmation through authenticated database RPC: must not debit twice.
  again=await page.evaluate('''async (id)=>{const {supabase}=await import('/src/integrations/supabase/client.ts');const r=await supabase.rpc('confirm_mystery_event',{p_event_id:id,p_gift_names:['Coffee shop gift card','E-book gift card','Wellness gift card']});return {data:r.data,error:!!r.error}}''',event_id)
  assert again['data']['confirmed'] and not again['error']
  assert float(db('wallets?user_id=eq.'+owner)[0]['balance'])==68.5
  assert len(db('wallet_transactions?service_fee_event_id=eq.'+event_id))==1
  assert len(db('wallet_transactions?event_id=eq.'+event_id))==1
  guest=await browser.new_context()
  gp=await guest.new_page()
  await gp.goto(BASE+'/gift/'+token,wait_until='domcontentloaded')
  assert await gp.get_by_role('heading',name=name,exact=True).count()==1
  assert not await gp.locator('.mystery-gift-art').count()
  await gp.set_viewport_size({'width':390,'height':844})
  await gp.get_by_label('Your name').fill('Alex')
  await gp.get_by_label('Email',exact=True).fill('invalid')
  await gp.get_by_role('button',name='Choose a gift',exact=True).click()
  await gp.get_by_role('alert').filter(has_text='valid email').wait_for()
  await gp.get_by_label('Email',exact=True).fill('alex@example.com')
  await gp.get_by_role('button',name='Choose a gift',exact=True).click()
  assert await gp.evaluate('document.documentElement.scrollWidth<=innerWidth')
  await gp.screenshot(path='/tmp/browser/mystery/boxes-mobile.png')
  await gp.get_by_role('button',name='Gift box 1',exact=True).click()
  await gp.get_by_role('status').filter(has_text='Your host will send this gift card to your email.').wait_for()
  await gp.locator('.gift-reveal img').evaluate('(img)=>img.decode()')
  await gp.screenshot(path='/tmp/browser/mystery/reveal.png')
  assert '₹833.33' in await gp.locator('.gift-reveal').inner_text()
  await page.locator('.unwrapped-list').get_by_text('alex@example.com',exact=True).wait_for(timeout=12000)
  assert '1 of 3 gifts unwrapped' in await page.locator('.unwrapped-section').inner_text()
  await gp.reload(wait_until='domcontentloaded')
  await gp.get_by_label('Your name').fill('Alex again')
  await gp.get_by_label('Email',exact=True).fill('ALEX@example.com')
  await gp.get_by_role('button',name='Choose a gift',exact=True).click()
  assert await gp.get_by_role('button',name='Gift box 1, taken',exact=True).is_disabled()
  await gp.get_by_role('button',name='Gift box 2',exact=True).click()
  await gp.get_by_role('alert').filter(has_text='already unwrapped').wait_for()
  # Public reads must not expose gift names or guest contact details.
  anon={'apikey':os.environ['SUPABASE_PUBLISHABLE_KEY'],'Content-Type':'application/json'}
  hidden=requests.get(DB+'event_gifts?event_id=eq.'+event_id,headers=anon)
  assert not hidden.ok or hidden.json()==[]
  invalid=requests.post(DB+'rpc/claim_mystery_gift',headers=anon,json={'p_token':token,'p_box':2,'p_name':None,'p_email':None})
  assert not invalid.ok
  # Simultaneous anonymous picks for the same number: only one can succeed.
  anon={'apikey':os.environ['SUPABASE_PUBLISHABLE_KEY'],'Content-Type':'application/json'}
  def claim(email,box):
   r=requests.post(DB+'rpc/claim_mystery_gift',headers=anon,json={'p_token':token,'p_box':box,'p_name':'Guest','p_email':email});r.raise_for_status();return r.json()
  race=await asyncio.gather(asyncio.to_thread(claim,'second@example.com',2),asyncio.to_thread(claim,'third@example.com',2))
  assert sum('gift_name' in r for r in race)==1
  remaining='third@example.com' if 'gift_name' in race[0] else 'second@example.com'
  assert 'gift_name' in claim(remaining,3)
  await gp.reload(wait_until='domcontentloaded')
  await gp.get_by_role('status').filter(has_text='All gifts have been unwrapped. Thanks for joining!').wait_for()
  await page.reload(wait_until='domcontentloaded')
  assert '3 of 3 gifts unwrapped' in await page.locator('.unwrap-progress').inner_text()
  await page.goto(BASE+'/dashboard',wait_until='domcontentloaded')
  assert await page.locator('.wallet-value').inner_text()=='USD 68.50'
  assert 'Service fee: '+name in await page.locator('.history-list').inner_text()
  assert 'Demo exchange rates' in await page.locator('.history-list').inner_text()
  assert '₹2,500.00' in await page.locator('.history-list').inner_text()
  await page.screenshot(path='/tmp/browser/mystery/dashboard.png')
  await gp.set_viewport_size({'width':390,'height':844})
  await gp.reload(wait_until='domcontentloaded')
  assert await gp.evaluate('document.documentElement.scrollWidth<=innerWidth')
  await gp.screenshot(path='/tmp/browser/mystery/mobile.png')
  print('PASS: save → choose/swap/surprise → insufficient balance → INR confirmation → unique debit → QR share → anonymous unwrap → duplicate email rejected → concurrent picks → completion → wallet history')
  # Restore only test-host data.
  db('event_gifts?event_id=eq.'+event_id,'DELETE')
  db('wallet_transactions?event_id=eq.'+event_id,'DELETE')
  db('wallet_transactions?service_fee_event_id=eq.'+event_id,'DELETE')
  db('wallet_transactions?returned_event_id=eq.'+event_id,'DELETE')
  db('events?id=eq.'+event_id,'DELETE')
  db('wallets?user_id=eq.'+owner,'DELETE')
  await browser.close()
asyncio.run(main())
