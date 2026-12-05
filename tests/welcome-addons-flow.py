"""Signed-in Add-ons, real AI greetings, daily/status deduplication and owner isolation."""
import asyncio, os, uuid, requests
from datetime import datetime, timedelta, timezone
from pathlib import Path
from playwright.async_api import async_playwright
from lovable_playwright_defaults import signed_in_context
BASE='http://localhost:8080'
DB=os.environ['SUPABASE_URL']+'/rest/v1/'
KEY=os.environ['SUPABASE_SERVICE_ROLE_KEY']
HEADERS={'apikey':KEY,'Content-Type':'application/json','Prefer':'return=representation'}
if not KEY.startswith('sb_'): HEADERS['Authorization']='Bearer '+KEY
SHOTS=Path('/tmp/browser/welcome-addons');SHOTS.mkdir(parents=True,exist_ok=True)
def db(path,method='GET',body=None):
 r=requests.request(method,DB+path,headers=HEADERS,json=body);r.raise_for_status();return r.json() if r.content else None
async def main():
 owner=None;event_id=None;probe=str(uuid.uuid4())
 try:
  # Database concurrency must authorize only one generation; progress is not a status change.
  def reserve():return db('rpc/reserve_welcome_message','POST',{'p_user_id':probe,'p_timezone':'UTC'})
  results=await asyncio.gather(*[asyncio.to_thread(reserve) for _ in range(4)])
  assert sum(r['generate'] for r in results)==1
  assert len(db('welcome_messages?user_id=eq.'+probe))==1
  yesterday=(datetime.now(timezone.utc)-timedelta(days=1)).date().isoformat()
  db('welcome_messages?user_id=eq.'+probe,'PATCH',{'generation_day':yesterday,'state':'failed'})
  assert reserve()['generate'] is True # Yesterday does not suppress today's greeting.
  assert reserve()['generate'] is False
  async with async_playwright() as p:
   browser=await p.chromium.launch(headless=True);host=await signed_in_context(browser);page=await host.new_page();page.set_default_timeout(60000);errors=[]
   page.on('pageerror',lambda e:errors.append(str(e)))
   await page.goto(BASE+'/dashboard',wait_until='domcontentloaded');await page.get_by_role('heading',name='Your celebrations',exact=True).wait_for()
   owner=await page.evaluate("async()=>{const {supabase}=await import('/src/integrations/supabase/client.ts');return (await supabase.auth.getUser()).data.user.id}")
   db('welcome_messages?user_id=eq.'+owner,'DELETE')
   async def welcome(kind,expected=None):
    await page.goto(BASE,wait_until='domcontentloaded');await page.locator('.welcome-greeting').wait_for()
    expected_rows={'none':1,'draft':2,'confirmed':3,'all_unwrapped':4}[kind]
    for _ in range(100):
     rows=db('welcome_messages?user_id=eq.'+owner+'&order=created_at.desc')
     if len(rows)==expected_rows and rows[0]['state']!='generating':break
     await page.wait_for_timeout(1000)
    assert len(rows)==expected_rows and rows[0]['state']=='complete', 'AI generation did not complete successfully: '+str(rows[0]['state'] if rows else 'no row')
    text=rows[0]['message'];await page.locator('.welcome-greeting').filter(has_text=text).wait_for()
    assert len(text.split())<=20
    if expected:assert expected in text
    print('Verified real AI greeting state:',kind,'words:',len(text.split()))
    return rows
   rows=await welcome('none');assert len(rows)==1
   await page.set_viewport_size({'width':890,'height':674});await page.screenshot(path=str(SHOTS/'welcome-desktop.png'));assert await page.evaluate('document.documentElement.scrollWidth<=innerWidth')
   await page.reload(wait_until='domcontentloaded');await page.wait_for_timeout(2000);assert len(db('welcome_messages?user_id=eq.'+owner))==1
   hidden=await page.evaluate("""async id=>{const {supabase}=await import('/src/integrations/supabase/client.ts');return (await supabase.from('welcome_messages').select('*').eq('user_id',id)).data;}""",probe);assert hidden==[]
   denied=await page.evaluate("""async id=>{const {supabase}=await import('/src/integrations/supabase/client.ts');return !!(await supabase.rpc('reserve_welcome_message',{p_user_id:id,p_timezone:'UTC'})).error;}""",owner);assert denied
   await page.goto(BASE+'/create-event?occasion=Birthday&date=2027-01-20&guests=3&budget=200&currency=USD',wait_until='domcontentloaded')
   await page.get_by_label('Event name').fill('Welcome and Add-ons test');await page.get_by_role('button',name='Save event',exact=True).click();await page.get_by_role('heading',name='Choose gifts',exact=True).wait_for();event_id=page.url.split('/')[-1]
   await page.get_by_role('button',name='Swap',exact=True).first.click();await page.get_by_role('dialog').get_by_role('button',name='Wellness gift card',exact=True).click()
   db('wallets','POST',{'user_id':owner,'balance':300,'currency':'USD'})
   before=db('wallets?user_id=eq.'+owner)[0]
   await page.get_by_role('button',name='Continue to Add-ons',exact=True).click();await page.get_by_role('heading',name='Make it a full celebration',exact=True).wait_for()
   assert await page.locator('.addon-card').count()==3 and await page.locator('.addon-card .coming-soon').count()==3
   assert await page.get_by_role('checkbox').count()==0
   for card in await page.locator('.addon-card').all():await card.get_by_role('button').click()
   assert await page.get_by_role('status').filter(has_text="Thanks! We'll let you know.").count()==3
   assert db('wallets?user_id=eq.'+owner)[0]==before and not db('wallet_transactions?user_id=eq.'+owner)
   assert db('events?id=eq.'+event_id)[0]['total_budget']==200
   await page.set_viewport_size({'width':390,'height':844});assert await page.evaluate('document.documentElement.scrollWidth<=innerWidth');await page.screenshot(path=str(SHOTS/'addons-mobile.png'))
   await page.set_viewport_size({'width':890,'height':674});await page.screenshot(path=str(SHOTS/'addons-desktop.png'))
   await page.get_by_role('button',name='Skip for now',exact=True).click();await page.get_by_role('heading',name='Confirm event',exact=True).wait_for()
   assert 'Guest 1 · Wellness gift card' in await page.locator('.confirmation-gifts').inner_text()
   assert 'Total $210.00' in await page.locator('.confirmation-summary').inner_text()
   assert db('wallets?user_id=eq.'+owner)[0]==before
   await welcome('draft');assert len(db('welcome_messages?user_id=eq.'+owner))==2
   await page.goto(BASE+'/choose-gifts/'+event_id,wait_until='domcontentloaded');await page.get_by_role('button',name='Continue to Add-ons',exact=True).click();await page.get_by_role('button',name='Skip for now',exact=True).click()
   await page.get_by_role('button',name='Confirm event',exact=True).click();await page.get_by_role('heading',name='Share the surprise',exact=True).wait_for()
   assert db('wallets?user_id=eq.'+owner)[0]['balance']==90
   event=db('events?id=eq.'+event_id)[0]
   await welcome('confirmed','0 of 3 gifts unwrapped');assert len(db('welcome_messages?user_id=eq.'+owner))==3
   anon={'apikey':os.environ['SUPABASE_PUBLISHABLE_KEY'],'Content-Type':'application/json'}
   def claim(n):
    r=requests.post(DB+'rpc/claim_mystery_gift',headers=anon,json={'p_token':event['share_token'],'p_box':n,'p_name':'Guest','p_email':f'guest{n}@example.com'});r.raise_for_status();assert 'gift_name' in r.json()
   claim(1);claim(2)
   await page.reload(wait_until='domcontentloaded');await page.locator('.welcome-greeting').filter(has_text='2 of 3 gifts unwrapped').wait_for();assert len(db('welcome_messages?user_id=eq.'+owner))==3
   claim(3);await welcome('all_unwrapped');assert len(db('welcome_messages?user_id=eq.'+owner))==4
   # A cached failed generation keeps the exact fallback and is never regenerated automatically.
   latest=db('welcome_messages?user_id=eq.'+owner+'&order=created_at.desc')[0]
   fallback='Welcome back! Ready to plan your next celebration?'
   db('welcome_messages?id=eq.'+latest['id'],'PATCH',{'state':'failed','message':fallback})
   await page.reload(wait_until='domcontentloaded');await page.locator('.welcome-greeting').filter(has_text=fallback).wait_for();assert len(db('welcome_messages?user_id=eq.'+owner))==4
   await page.set_viewport_size({'width':390,'height':844});assert await page.evaluate('document.documentElement.scrollWidth<=innerWidth');await page.screenshot(path=str(SHOTS/'welcome-mobile.png'))
   guest=await browser.new_context();gp=await guest.new_page();await gp.goto(BASE,wait_until='domcontentloaded');assert await gp.locator('.welcome-greeting').count()==0
   assert not errors,errors
   await browser.close()
   print('PASS: unchargeable Add-ons; saved gift choice and $210 total; four real AI states; 20 words; same-day/status deduplication; live progress without inference; fallback; owner isolation; mobile/desktop')
 finally:
  db('welcome_messages?user_id=eq.'+probe,'DELETE')
  if owner:
   db('welcome_messages?user_id=eq.'+owner,'DELETE');db('wallet_transactions?user_id=eq.'+owner,'DELETE')
   if event_id:db('event_gifts?event_id=eq.'+event_id,'DELETE');db('events?id=eq.'+event_id,'DELETE')
   db('wallets?user_id=eq.'+owner,'DELETE')
asyncio.run(main())
