"""Actual Stripe test payments/refunds and disposable-host wallet/event checks.
The Checkout-completed deliveries are signed fixtures linked to real paid test intents.
"""
import asyncio, os, uuid, requests, json, hmac, hashlib, time
from pathlib import Path
from playwright.async_api import async_playwright
from lovable_playwright_defaults import signed_in_context

BASE='http://localhost:8080'
DB=os.environ['SUPABASE_URL']+'/rest/v1/'
KEY=os.environ['SUPABASE_SERVICE_ROLE_KEY']
HEADERS={'apikey':KEY,'Content-Type':'application/json','Prefer':'return=representation'}
if not KEY.startswith('sb_'): HEADERS['Authorization']='Bearer '+KEY
SHOTS=Path('/tmp/browser/wallet-refunds');SHOTS.mkdir(parents=True,exist_ok=True)

def db(path,method='GET',body=None):
 r=requests.request(method,DB+path,headers=HEADERS,json=body);r.raise_for_status();return r.json() if r.content else None
def stripe(path,method='GET',body=None):
 r=requests.request(method,'https://api.stripe.com/v1/'+path,auth=(os.environ['STRIPE_SECRET_KEY'],''),headers={'Stripe-Version':'2025-06-30.basil'},data=body);r.raise_for_status();return r.json()
def deliver(event_type,obj,valid=True):
 payload=json.dumps({'id':'evt_test_'+uuid.uuid4().hex,'object':'event','type':event_type,'livemode':False,'data':{'object':obj}},separators=(',',':'))
 ts=str(int(time.time()));digest=hmac.new(os.environ['STRIPE_WEBHOOK_SECRET'].encode(),(ts+'.'+payload).encode(),hashlib.sha256).hexdigest()
 return requests.post(BASE+'/api/public/stripe-webhook',data=payload,headers={'Content-Type':'application/json','stripe-signature':f't={ts},v1={digest if valid else "invalid"}'})

async def rpc(page,name,args):
 return await page.evaluate('''async ({name,args})=>{const {supabase}=await import('/src/integrations/supabase/client.ts');const r=await supabase.rpc(name,args);return {data:r.data,error:r.error?.message??null};}''',{'name':name,'args':args})

async def main():
 customer=None;owner=None;payments=[];topups=[];events=[];private_id=None
 try:
  async with async_playwright() as p:
   browser=await p.chromium.launch(headless=True);host=await signed_in_context(browser);page=await host.new_page();page.set_default_timeout(30000);errors=[]
   page.on('pageerror',lambda e:errors.append(str(e)))
   await page.goto(BASE+'/dashboard',wait_until='domcontentloaded');await page.wait_for_timeout(2500)
   await page.get_by_role('heading',name='Your celebrations').wait_for()
   owner=await page.evaluate("async()=>{const {supabase}=await import('/src/integrations/supabase/client.ts');return (await supabase.auth.getUser()).data.user.id}")
   assert await page.locator('.wallet-value').inner_text()=='USD 0.00'
   forged=await page.evaluate("""async owner=>{const {supabase}=await import('/src/integrations/supabase/client.ts');const r=await supabase.from('events').insert({user_id:owner,name:'Forged funding test',occasion:'Birthday',event_date:'2027-01-20',guest_count:1,total_budget:200,currency:'USD',status:'confirmed',spent_usd:200});return !!r.error;}""",owner)
   assert forged
   customer=stripe('customers','POST',{'name':'Mi Amego Test Host','address[line1]':'123 Example Street','address[city]':'New York','address[state]':'NY','address[postal_code]':'10001','address[country]':'US','metadata[test_purpose]':'wallet refund verification'})['id']
   for amount in [10000,5000]:
    topup=str(uuid.uuid4());session='cs_test_'+uuid.uuid4().hex;topups.append(topup)
    payment=stripe('payment_intents','POST',{'amount':amount,'currency':'usd','payment_method':'pm_card_visa','confirm':'true','off_session':'true','payment_method_types[]':'card','customer':customer,'description':'Mi Amego test wallet top-up','metadata[top_up_id]':topup,'metadata[user_id]':owner})
    assert payment['status']=='succeeded' and not payment['livemode'];payments.append(payment['id'])
    db('wallet_top_ups','POST',{'id':topup,'user_id':owner,'amount_cents':amount,'stripe_session_id':session})
    checkout={'id':session,'object':'checkout.session','mode':'payment','status':'complete','payment_status':'paid','livemode':False,'currency':'usd','amount_total':amount,'payment_intent':payment['id'],'metadata':{'top_up_id':topup,'user_id':owner}}
    assert deliver('checkout.session.completed',checkout).status_code==200
    time.sleep(0.05)
   await page.reload(wait_until='domcontentloaded');await page.locator('.wallet-value').filter(has_text='USD 150.00').wait_for()
   assert await page.locator('.wallet-reserved-value').inner_text()=='USD 0.00'
   name='INR close test '+uuid.uuid4().hex[:8]
   await page.goto(BASE+'/create-event?occasion=Birthday&date=2027-01-20&guests=5&budget=200&currency=INR',wait_until='domcontentloaded');await page.wait_for_timeout(1200)
   await page.get_by_label('Event name').fill(name);await page.get_by_role('button',name='Save event',exact=True).click();await page.wait_for_timeout(1500)
   await page.get_by_role('heading',name='Choose gifts',exact=True).wait_for();event_id=page.url.split('/')[-1];events.append(event_id)
   await page.get_by_role('button',name='Continue to Add-ons',exact=True).click();await page.get_by_role('button',name='Skip for now',exact=True).click()
   await page.get_by_role('button',name='Confirm event',exact=True).click();await page.wait_for_timeout(1500);await page.get_by_role('heading',name='Share the surprise').wait_for()
   event=db('events?id=eq.'+event_id)[0];token=event['share_token']
   assert float(db('wallets?user_id=eq.'+owner)[0]['balance'])==147.48
   # Reserved credits decrease as gifts are picked, but available credits do not.
   anon={'apikey':os.environ['SUPABASE_PUBLISHABLE_KEY'],'Content-Type':'application/json'}
   for number in [1,2,3]:
    r=requests.post(DB+'rpc/claim_mystery_gift',headers=anon,json={'p_token':token,'p_box':number,'p_name':'Guest '+str(number),'p_email':'guest'+str(number)+'@example.com'});r.raise_for_status();assert 'gift_name' in r.json()
   await page.goto(BASE+'/dashboard',wait_until='domcontentloaded');await page.locator('.wallet-reserved-value').filter(has_text='USD 0.96').wait_for()
   assert await page.locator('.wallet-value').inner_text()=='USD 147.48'
   # Insufficient available money is rejected without reserving credits.
   blocked=await rpc(page,'begin_wallet_refund_ordered',{'p_request_id':str(uuid.uuid4()),'p_amount_cents':14800});assert blocked['error']
   assert float(db('wallets?user_id=eq.'+owner)[0]['refund_hold'])==0
   await page.set_viewport_size({'width':390,'height':844});assert await page.evaluate('document.documentElement.scrollWidth<=innerWidth');await page.locator('.wallet-band').screenshot(path=str(SHOTS/'wallet-open-mobile.png'))
   await page.goto(BASE+'/choose-gifts/'+event_id,wait_until='domcontentloaded');await page.get_by_role('button',name='Close event',exact=True).click()
   assert '$0.96' in await page.get_by_role('dialog').inner_text()
   await page.get_by_role('button',name='Confirm close',exact=True).click();await page.get_by_role('status').filter(has_text='Event closed').wait_for()
   assert await page.get_by_text('Not unwrapped · credit returned to your wallet',exact=True).count()==2
   await page.locator('.unwrapped-section').screenshot(path=str(SHOTS/'closed-gifts-mobile.png'))
   closed=db('events?id=eq.'+event_id)[0];assert closed['closed_at'] and float(closed['returned_usd'])==0.96
   assert float(db('wallets?user_id=eq.'+owner)[0]['balance'])==148.44
   returned=db('wallet_transactions?returned_event_id=eq.'+event_id);assert len(returned)==1 and float(returned[0]['original_amount'])==80 and float(returned[0]['amount'])==0.96
   await rpc(page,'close_owner_event',{'p_event_id':event_id});assert len(db('wallet_transactions?returned_event_id=eq.'+event_id))==1
   reject=requests.post(DB+'rpc/claim_mystery_gift',headers=anon,json={'p_token':token,'p_box':4,'p_name':'Too late','p_email':'late@example.com'});assert 'closed' in reject.json()['error']
   guest=await browser.new_context();gp=await guest.new_page();await gp.goto(BASE+'/gift/'+token,wait_until='domcontentloaded');await gp.get_by_role('status').filter(has_text='This event is closed.').wait_for()
   # Automatic closure after the last gift also leaves the service fee spent.
   auto=db('events','POST',{'user_id':owner,'name':'Auto close test','occasion':'Birthday','event_date':'2027-01-20','guest_count':1,'total_budget':1,'currency':'USD'})[0];events.append(auto['id'])
   confirm=await rpc(page,'confirm_mystery_event',{'p_event_id':auto['id'],'p_gift_names':['Coffee shop gift card']});assert confirm['data']['confirmed']
   r=requests.post(DB+'rpc/claim_mystery_gift',headers=anon,json={'p_token':auto['share_token'],'p_box':1,'p_name':'Final guest','p_email':'final@example.com'});assert 'gift_name' in r.json()
   assert db('events?id=eq.'+auto['id'])[0]['closed_at']
   assert float(db('wallets?user_id=eq.'+owner)[0]['balance'])==147.39
   # Refund $60 against the newer $50 payment first, then $10 from the older payment.
   await page.goto(BASE+'/dashboard',wait_until='domcontentloaded');await page.get_by_role('button',name='Refund to card',exact=True).click();await page.get_by_label('Refund amount (USD)').fill('60')
   await page.get_by_role('button',name='Confirm refund',exact=True).click()
   await page.get_by_role('status').filter(has_text='Refunded to card: $60.00').wait_for(timeout=60000)
   assert float(db('wallets?user_id=eq.'+owner)[0]['balance'])==87.39
   first=db('wallet_refund_requests?user_id=eq.'+owner+'&order=created_at.desc')[0]
   items=db('wallet_refund_items?refund_request_id=eq.'+first['id']+'&order=allocation_order.asc');assert [i['top_up_id'] for i in items]==[topups[1],topups[0]] and [i['amount_cents'] for i in items]==[5000,1000]
   for item in items:
    refund=stripe('refunds/'+item['stripe_refund_id']);assert refund['status']=='succeeded'
    matching=[r for r in stripe('refunds?payment_intent='+refund['payment_intent'])['data'] if r['metadata'].get('wallet_refund_item_id')==item['id']];assert len(matching)==1
    assert deliver('refund.updated',refund,False).status_code==400
    assert deliver('refund.updated',refund).status_code==200
    assert deliver('refund.updated',refund).status_code==200
   assert float(db('wallets?user_id=eq.'+owner)[0]['balance'])==87.39
   duplicate=await rpc(page,'begin_wallet_refund_ordered',{'p_request_id':first['id'],'p_amount_cents':6000});assert duplicate['data']==first['id']
   assert len(db('wallet_transactions?refund_request_id=eq.'+first['id']))==1
   # Original-card limits are independent of available credits and cannot be bypassed.
   db('wallets?user_id=eq.'+owner,'PATCH',{'balance':200})
   excessive=await rpc(page,'begin_wallet_refund_ordered',{'p_request_id':str(uuid.uuid4()),'p_amount_cents':9001});assert excessive['error']
   db('wallets?user_id=eq.'+owner,'PATCH',{'balance':87.39})
   # A pending refund holds credits so concurrent event spending cannot consume them.
   hold_id=str(uuid.uuid4());held=await rpc(page,'begin_wallet_refund_ordered',{'p_request_id':hold_id,'p_amount_cents':8000});assert held['data']==hold_id
   blocked_event=db('events','POST',{'user_id':owner,'name':'Held funds test','occasion':'Birthday','event_date':'2027-01-20','guest_count':1,'total_budget':10,'currency':'USD'})[0];events.append(blocked_event['id'])
   not_confirmed=await rpc(page,'confirm_mystery_event',{'p_event_id':blocked_event['id'],'p_gift_names':['Coffee shop gift card']});assert not_confirmed['data']['confirmed'] is False
   second_hold=await rpc(page,'begin_wallet_refund_ordered',{'p_request_id':str(uuid.uuid4()),'p_amount_cents':100});assert second_hold['error']
   hold_item=db('wallet_refund_items?refund_request_id=eq.'+hold_id)[0]
   db('rpc/reject_wallet_refund_item','POST',{'p_item_id':hold_item['id'],'p_amount_cents':8000});assert float(db('wallets?user_id=eq.'+owner)[0]['refund_hold'])==0
   await page.reload(wait_until='domcontentloaded');await page.get_by_role('button',name='Refund to card',exact=True).click();await page.get_by_role('button',name='Refund all',exact=True).click();assert await page.get_by_label('Refund amount (USD)').input_value()=='87.39'
   await page.get_by_role('dialog').screenshot(path=str(SHOTS/'refund-all-mobile.png'));await page.get_by_role('button',name='Confirm refund',exact=True).click()
   await page.get_by_role('status').filter(has_text='Refunded to card: $87.39').wait_for(timeout=60000)
   assert float(db('wallets?user_id=eq.'+owner)[0]['balance'])==0
   assert float(db('wallets?user_id=eq.'+owner)[0]['refund_hold'])==0
   rows=db('wallet_top_ups?user_id=eq.'+owner);assert sum(t['refunded_cents'] for t in rows)==14739
   assert all(t['refunded_cents']<=t['amount_cents'] for t in rows)
   assert sum(t['amount_cents']-t['refunded_cents'] for t in rows)==261 # picked gifts USD 2.44 + fees USD 0.17
   assert '₹80.00' in await page.locator('.history-list').inner_text() and '(≈ $0.96)' in await page.locator('.history-list').inner_text()
   assert await page.evaluate('document.documentElement.scrollWidth<=innerWidth')
   await page.locator('.wallet-band').screenshot(path=str(SHOTS/'wallet-refunded-mobile.png'))
   await page.set_viewport_size({'width':890,'height':674});await page.locator('.wallet-band').screenshot(path=str(SHOTS/'wallet-desktop.png'))
   await page.locator('.history-list').screenshot(path=str(SHOTS/'history.png'))
   # Other owner records and private settlement endpoints remain inaccessible.
   private_id=str(uuid.uuid4());db('wallet_refund_requests','POST',{'id':private_id,'user_id':str(uuid.uuid4()),'amount_cents':100,'status':'failed'})
   private=await page.evaluate("""async id=>{const {supabase}=await import('/src/integrations/supabase/client.ts');return (await supabase.from('wallet_refund_requests').select('*').eq('id',id)).data;}""",private_id);assert private==[]
   unauthorized=await rpc(page,'settle_wallet_refund_item',{'p_item_id':items[0]['id'],'p_stripe_refund_id':items[0]['stripe_refund_id'],'p_status':'succeeded','p_amount_cents':5000,'p_payment_intent_id':payments[1]});assert unauthorized['error']
   assert not errors,errors
   await browser.close()
   print('PASS: actual Stripe test partial/all newest-first refunds; original-payment caps; duplicate webhook/request safety; pending holds; INR 80/$0.96 return; manual/automatic closure; no fee returns/refunds; owner isolation; mobile/desktop')
 finally:
  if owner:
   db('wallet_transactions?user_id=eq.'+owner,'DELETE')
   reqs=db('wallet_refund_requests?user_id=eq.'+owner)
   for r in reqs: db('wallet_refund_items?refund_request_id=eq.'+r['id'],'DELETE')
   db('wallet_refund_requests?user_id=eq.'+owner,'DELETE')
   for id in events: db('event_gifts?event_id=eq.'+id,'DELETE');db('events?id=eq.'+id,'DELETE')
   db('wallet_top_ups?user_id=eq.'+owner,'DELETE');db('wallets?user_id=eq.'+owner,'DELETE')
  if private_id: db('wallet_refund_requests?id=eq.'+private_id,'DELETE')
  if customer: stripe('customers/'+customer,'DELETE')

asyncio.run(main())