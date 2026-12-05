"""Check USD service fees and private polling details with a disposable host session."""
import asyncio, os, uuid, requests
from pathlib import Path
from playwright.async_api import async_playwright
from lovable_playwright_defaults import signed_in_context

BASE = 'http://localhost:8080'
KEY = os.environ['SUPABASE_SERVICE_ROLE_KEY']
HEADERS = {'apikey': KEY, 'Content-Type': 'application/json', 'Prefer': 'return=representation'}
if not KEY.startswith('sb_'):
    HEADERS['Authorization'] = 'Bearer ' + KEY
DB = os.environ['SUPABASE_URL'] + '/rest/v1/'
SHOTS = Path('/tmp/browser/service-fee')
SHOTS.mkdir(parents=True, exist_ok=True)

def db(path, method='GET', body=None):
    response = requests.request(method, DB + path, headers=HEADERS, json=body)
    response.raise_for_status()
    return response.json() if response.content else None

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        host = await signed_in_context(browser)
        page = await host.new_page()
        page.set_default_timeout(30000)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        await page.goto(BASE + '/create-event?occasion=Team%20party&date=2027-01-20&guests=5&budget=200&currency=USD', wait_until='domcontentloaded')
        await page.wait_for_timeout(2500)
        name = 'Team Party test ' + uuid.uuid4().hex[:8]
        await page.get_by_label('Event name').fill(name)
        await page.get_by_role('button', name='Save event', exact=True).click()
        await page.wait_for_timeout(1500)
        await page.get_by_role('heading', name='Choose gifts', exact=True).wait_for()
        event_id = page.url.split('/')[-1]
        event = db('events?id=eq.' + event_id)[0]
        owner = event['user_id']
        await page.get_by_role('button', name='Continue to Add-ons', exact=True).click()
        await page.get_by_role('button', name='Skip for now', exact=True).click()
        assert 'Gifts $200.00 · Mi Amego service fee (5%) $10.00 · Total $210.00' in await page.locator('.confirmation-summary').inner_text()
        await page.set_viewport_size({'width': 390, 'height': 844})
        assert await page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        await page.locator('.mystery-confirm').screenshot(path=str(SHOTS / 'summary-mobile.png'))
        db('wallets', 'POST', {'user_id': owner, 'balance': 200, 'currency': 'USD'})
        await page.get_by_role('button', name='Confirm event', exact=True).click()
        await page.get_by_role('alert').filter(has_text='Please top up').wait_for()
        assert float(db('wallets?user_id=eq.' + owner)[0]['balance']) == 200
        assert db('events?id=eq.' + event_id)[0]['status'] == 'draft'
        assert not db('event_gifts?event_id=eq.' + event_id)
        assert not db('wallet_transactions?user_id=eq.' + owner)
        db('wallets?user_id=eq.' + owner, 'PATCH', {'balance': 300})
        await page.get_by_role('button', name='Confirm event', exact=True).click()
        try:
            await page.wait_for_timeout(1500)
            await page.get_by_role('heading', name='Share the surprise').wait_for()
        except Exception:
            await page.screenshot(path=str(SHOTS / 'confirmation-failure.png'))
            print('Confirmation page:', page.url, await page.locator('main').inner_text(), errors)
            raise
        event = db('events?id=eq.' + event_id)[0]
        assert float(event['spent_usd']) == 200 and float(event['service_fee_usd']) == 10
        assert float(db('wallets?user_id=eq.' + owner)[0]['balance']) == 90
        gift_debit = db('wallet_transactions?event_id=eq.' + event_id)
        fee_debit = db('wallet_transactions?service_fee_event_id=eq.' + event_id)
        assert len(gift_debit) == 1 and float(gift_debit[0]['amount']) == -200
        assert len(fee_debit) == 1 and float(fee_debit[0]['amount']) == -10
        assert fee_debit[0]['event_id'] is None and fee_debit[0]['description'] == 'Service fee: ' + name
        # Both authenticated callers and anonymous guests must be unable to read another owner's details.
        outsider = str(uuid.uuid4())
        private = db('events', 'POST', {'user_id': outsider, 'name': 'Private test event', 'occasion': 'Birthday', 'event_date': '2027-01-20', 'guest_count': 1, 'total_budget': 40, 'currency': 'USD'})[0]
        db('event_gifts', 'POST', {'event_id': private['id'], 'box_number': 1, 'gift_name': 'Coffee shop gift card', 'amount': 40, 'currency': 'USD', 'guest_name': 'Private Guest', 'guest_email': 'private@example.com'})
        hidden = await page.evaluate("""async id => { const {supabase}=await import('/src/integrations/supabase/client.ts'); const r=await supabase.from('event_gifts').select('*').eq('event_id',id); return {rows:r.data,error:!!r.error}; }""", private['id'])
        assert not hidden['error'] and hidden['rows'] == []
        await page.goto(BASE + '/share/' + private['id'], wait_until='domcontentloaded')
        await page.get_by_role('heading', name="This page didn't load", exact=True).wait_for()
        assert 'private@example.com' not in await page.locator('body').inner_text()
        await page.goto(BASE + '/share/' + event_id, wait_until='domcontentloaded')
        await page.get_by_role('heading', name='Unwrapped gifts', exact=True).wait_for()
        assert await page.get_by_text('Not unwrapped yet', exact=True).count() == 5
        guest = await browser.new_context()
        gp = await guest.new_page()
        await gp.goto(BASE + '/gift/' + event['share_token'], wait_until='domcontentloaded')
        await gp.get_by_label('Your name').fill('Alex')
        await gp.get_by_label('Email', exact=True).fill('alex@example.com')
        await gp.get_by_role('button', name='Choose a gift', exact=True).click()
        await gp.get_by_role('button', name='Gift box 1', exact=True).click()
        await gp.get_by_role('status').filter(has_text='Your host will send this gift card to your email.').wait_for()
        await page.locator('.unwrapped-list').get_by_text('alex@example.com', exact=True).wait_for(timeout=12000)
        anon = {'apikey': os.environ['SUPABASE_PUBLISHABLE_KEY'], 'Content-Type': 'application/json'}
        for number in [2, 3]:
            r = requests.post(DB + 'rpc/claim_mystery_gift', headers=anon, json={'p_token': event['share_token'], 'p_box': number, 'p_name': 'Guest ' + str(number), 'p_email': 'guest' + str(number) + '@example.com'})
            r.raise_for_status()
            assert 'gift_name' in r.json()
        await page.get_by_role('status').filter(has_text='3 of 5 gifts unwrapped · $120.00 of $200.00').wait_for(timeout=12000)
        assert await page.get_by_text('Not unwrapped yet', exact=True).count() == 2
        assert await page.locator('.unwrapped-list time').count() == 3
        assert await page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        await page.locator('.unwrapped-section').screenshot(path=str(SHOTS / 'details-mobile.png'))
        await page.get_by_role('link', name='View event', exact=True).click()
        await page.get_by_role('heading', name='Unwrapped gifts', exact=True).wait_for()
        assert 'alex@example.com' in await page.locator('.unwrapped-section').inner_text()
        await page.set_viewport_size({'width': 890, 'height': 674})
        assert await page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        await page.locator('.unwrapped-section').screenshot(path=str(SHOTS / 'details-desktop.png'))
        await page.goto(BASE + '/dashboard', wait_until='domcontentloaded')
        assert await page.locator('.wallet-value').inner_text() == 'USD 90.00'
        assert 'Service fee: ' + name in await page.locator('.history-list').inner_text()
        await page.locator('.history-list').screenshot(path=str(SHOTS / 'history.png'))
        await page.goto(BASE, wait_until='domcontentloaded')
        await page.get_by_text('Digital gift cards today, delivered anywhere in the world. Physical gifts to your door, coming soon.', exact=True).wait_for()
        # No unexpected browser runtime errors.
        assert not errors, errors
        for id in [private['id'], event_id]:
            db('event_gifts?event_id=eq.' + id, 'DELETE')
        db('wallet_transactions?user_id=eq.' + owner, 'DELETE')
        db('events?id=eq.' + private['id'], 'DELETE')
        db('events?id=eq.' + event_id, 'DELETE')
        db('wallets?user_id=eq.' + owner, 'DELETE')
        await browser.close()
        print('PASS: $200 gifts + $10 fee; total-only balance rejection; separate fee debit; 3/5 $120/$200 live owner details; private data isolation; event/share and mobile views; homepage note')

asyncio.run(main())