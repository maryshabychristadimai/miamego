"""Real Checkout creation plus signed webhook fixtures for a disposable test host.
Run after creating a test-host session with the sandbox sign-in command.
No real funds; removes only fixture rows created by this check.
"""
import asyncio, hashlib, hmac, json, os, time
import requests
from playwright.async_api import async_playwright
from lovable_playwright_defaults import signed_in_context
BASE='http://localhost:8080'
DB=os.environ['SUPABASE_URL']+'/rest/v1/'
KEY=os.environ['SUPABASE_SERVICE_ROLE_KEY']
HEADERS={'apikey':KEY,'Authorization':'Bearer '+KEY,'Content-Type':'application/json'}
if KEY.startswith('sb_'): HEADERS.pop('Authorization')
def db(path,method='GET',body=None):
 r=requests.request(method,DB+path,headers=HEADERS,json=body)
 r.raise_for_status()
 return r.json() if r.content else None

def deliver(session, event_type='checkout.session.completed', valid=True):
 payload=json.dumps({'id':'evt_wallet_fixture','object':'event','type':event_type,'livemode':False,'data':{'object':session}},separators=(',',':'))
 timestamp=int(time.time())
 signature=hmac.new(os.environ['STRIPE_WEBHOOK_SECRET'].encode(),f'{timestamp}.{payload}'.encode(),hashlib.sha256).hexdigest() if valid else '0'*64
 return requests.post(BASE+'/api/public/stripe-webhook',data=payload,headers={'Content-Type':'application/json','Stripe-Signature':f't={timestamp},v1={signature}'})

async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True)
  context=await signed_in_context(browser)
  page=await context.new_page()
  await page.goto(BASE+'/dashboard',wait_until='networkidle')
  await page.get_by_role('heading',name='Your celebrations').wait_for()
  assert await page.locator('.wallet-value').inner_text()=='USD 0.00'
  await page.get_by_role('link',name='Top up',exact=True).click()
  await page.get_by_role('button',name='Custom',exact=True).click()
  await page.get_by_label('Amount (USD)').fill('4.99')
  await page.get_by_role('button',name='Pay with Stripe').click()
  await page.get_by_role('alert').filter(has_text='minimum').wait_for()
  await page.get_by_label('Amount (USD)').fill('5.00')
  await page.get_by_role('button',name='Pay with Stripe').click()
  await page.wait_for_url('https://checkout.stripe.com/**',timeout=30000)
  session_id=page.url.split('/pay/')[1].split('#')[0]
  top_up=db('wallet_top_ups?stripe_session_id=eq.'+session_id)[0]
  owner=top_up['user_id']
  session={'id':session_id,'object':'checkout.session','mode':'payment','status':'complete','payment_status':'paid','livemode':False,'currency':'usd','amount_total':500,'metadata':{'top_up_id':top_up['id'],'user_id':owner}}
  assert deliver(session,valid=False).status_code==400
  assert deliver({**session,'payment_status':'unpaid'}).status_code==200
  assert deliver({**session,'status':'expired'}).status_code==200
  assert deliver(session,event_type='checkout.session.expired').status_code==200
  assert not db('wallets?user_id=eq.'+owner)
  await page.goto(BASE+'/dashboard?payment=cancelled',wait_until='networkidle')
  await page.get_by_role('status').filter(has_text='cancelled').wait_for()
  assert await page.locator('.wallet-value').inner_text()=='USD 0.00'
  assert deliver(session).status_code==200
  assert deliver({**session,'amount_total':1000}).status_code==500
  assert deliver(session).status_code==200
  assert float(db('wallets?user_id=eq.'+owner)[0]['balance'])==5
  assert len(db('wallet_transactions?stripe_session_id=eq.'+session_id))==1
  await page.goto(BASE+'/dashboard?payment=success&session_id='+session_id,wait_until='networkidle')
  await page.get_by_role('status').filter(has_text='Top-up successful').wait_for()
  await page.wait_for_function("document.querySelector('.wallet-value')?.textContent === 'USD 5.00'")
  assert 'Top up via Stripe' in await page.locator('.history-list').inner_text()
  assert '+USD 5.00' in await page.locator('.history-list').inner_text()
  await page.screenshot(path='/tmp/browser/top-up/confirmed-fixture.png')
  await page.reload(wait_until='networkidle')
  assert await page.locator('.wallet-value').inner_text()=='USD 5.00'
  await page.set_viewport_size({'width':390,'height':844})
  await page.get_by_role('link',name='Top up',exact=True).click()
  await page.get_by_role('heading',name='Top up your wallet').wait_for()
  assert await page.evaluate('document.documentElement.scrollWidth <= innerWidth')
  await page.screenshot(path='/tmp/browser/top-up/mobile.png')
  print('PASS: real test Checkout, $5 minimum, cancellation, unpaid, signature rejection, atomic duplicate-safe credit, dashboard history, reload and mobile')
  print('Credit checks used signed test fixtures, not a completed Stripe card payment.')
  db('wallet_transactions?stripe_session_id=eq.'+session_id,'DELETE')
  db('wallet_top_ups?id=eq.'+top_up['id'],'DELETE')
  db('wallets?user_id=eq.'+owner,'DELETE')
  await browser.close()
asyncio.run(main())
