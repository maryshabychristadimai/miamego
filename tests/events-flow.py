# Integration check against the running app; creates two disposable email-only test accounts.
import asyncio,secrets
from pathlib import Path
from playwright.async_api import async_playwright
P=Path('/tmp/browser/accounts')
P.mkdir(parents=True,exist_ok=True)
async def signup(page,email,password):
 await page.get_by_role('button',name='Sign up',exact=True).click()
 await page.get_by_label('Email',exact=True).fill(email)
 await page.get_by_label('Password',exact=True).fill(password)
 await page.get_by_role('button',name='Create account',exact=True).click()
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True)
  context=await browser.new_context(viewport={'width':1068,'height':674})
  page=await context.new_page(); errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  await page.goto('http://localhost:8080',wait_until='networkidle')
  await page.get_by_role('button',name='Birthdays',exact=True).click()
  await page.get_by_label('When',exact=True).click()
  await page.get_by_role('button',name='Go to the Next Month').click()
  await page.locator('[data-slot="calendar"] button[data-day]:not([disabled])').nth(10).click()
  await page.get_by_label('Guests',exact=True).fill('3')
  await page.get_by_label('Budget',exact=True).fill('90')
  await page.get_by_role('button',name='Plan your celebration').click()
  try:
   await page.get_by_role('heading',name='Welcome back').wait_for(timeout=30000)
  except Exception:
   await page.screenshot(path=str(P/'failed-start.png'))
   print('Start URL:',page.url,'Alerts:',await page.get_by_role('alert').all_text_contents())
   raise
  email=f'flow-{secrets.token_hex(6)}@example.com'
  password=secrets.token_urlsafe(18)
  await signup(page,email,password)
  await page.get_by_role('heading',name='Create event',exact=True).wait_for(timeout=30000)
  assert await page.get_by_label('Number of guests').input_value()=='3'
  assert await page.get_by_label('Total budget',exact=True).input_value()=='90'
  assert 'Birthday' in await page.get_by_label('Occasion',exact=True).inner_text()
  await page.get_by_label('Event name').fill('Account flow check')
  await page.get_by_role('button',name='Add guest names (optional)').click()
  await page.get_by_label('Guest 1',exact=True).fill('Alex')
  await page.screenshot(path=str(P/'create-event.png'))
  await page.get_by_role('button',name='Save event',exact=True).click()
  await page.get_by_role('heading',name='Choose gifts',exact=True).wait_for(timeout=30000)
  await page.get_by_role('link',name='← Dashboard',exact=True).click()
  await page.get_by_role('heading',name='Account flow check',exact=True).wait_for()
  print('Signup without confirmation, planner prefill, optional empty fields, and event save passed')
  await page.reload(wait_until='networkidle')
  await page.get_by_role('heading',name='Account flow check',exact=True).wait_for()
  print('Saved event reads back after reload')
  assert await page.get_by_text('Available balance',exact=True).count()==1
  assert await page.get_by_text('Reserved in open events',exact=True).count()==1
  await page.get_by_role('link',name='Top up',exact=True).click()
  await page.get_by_role('heading',name='Top up your wallet',exact=True).wait_for()
  await page.get_by_role('link',name='← Back to dashboard',exact=True).click()
  await page.get_by_role('heading',name='Your celebrations',exact=True).wait_for()
  await page.screenshot(path=str(P/'dashboard.png'))
  await page.set_viewport_size({'width':390,'height':844})
  await page.screenshot(path=str(P/'dashboard-mobile.png'))
  assert not await page.evaluate('document.documentElement.scrollWidth>innerWidth')
  row=await page.evaluate('''async()=>{const {supabase}=await import('/src/integrations/supabase/client.ts');const r=await supabase.from('events').select('id').eq('name','Account flow check').limit(1);return r.data?.[0]?.id;}''')
  assert row
  second=await browser.new_context()
  other=await second.new_page()
  await other.goto('http://localhost:8080/auth',wait_until='networkidle')
  await signup(other,f'isolation-{secrets.token_hex(6)}@example.com',secrets.token_urlsafe(18))
  await other.get_by_role('heading',name='Your celebrations',exact=True).wait_for(timeout=30000)
  assert await other.get_by_role('heading',name='Account flow check',exact=True).count()==0
  access=await other.evaluate('''async(id)=>{const {supabase}=await import('/src/integrations/supabase/client.ts');const read=await supabase.from('events').select('id').eq('id',id);const {data:{user}}=await supabase.auth.getUser();const write=await supabase.from('wallets').insert({user_id:user.id,balance:999});return {count:read.data?.length,error:!!write.error};}''',row)
  assert access['count']==0 and access['error']
  print('Second account cannot view first account event, and cannot set wallet balance')
  await page.get_by_role('button',name='Account menu').click()
  await page.get_by_role('menuitem',name='Log out').click()
  await page.get_by_role('heading',name='Welcome back').wait_for()
  await page.goto('http://localhost:8080/dashboard',wait_until='networkidle')
  await page.get_by_role('heading',name='Welcome back').wait_for()
  await page.get_by_label('Email',exact=True).fill(email)
  await page.get_by_label('Password',exact=True).fill(password)
  await page.locator('form').get_by_role('button',name='Log in',exact=True).click()
  await page.get_by_role('heading',name='Account flow check',exact=True).wait_for(timeout=30000)
  print('Logged out dashboard redirects to login; password login restores saved events. Runtime errors:',errors)
  await browser.close()
asyncio.run(main())
