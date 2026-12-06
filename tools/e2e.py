from playwright.sync_api import sync_playwright
import sys
W,H,S,tag=int(sys.argv[1]),int(sys.argv[2]),float(sys.argv[3]),sys.argv[4]
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    pg=b.new_page(viewport={'width':W,'height':H},device_scale_factor=S)
    pg.on('pageerror',lambda e: errs.append(str(e)))
    pg.on('console',lambda m: errs.append('console:'+m.text) if m.type=='error' else None)
    pg.goto('http://localhost:8765/'); pg.wait_for_timeout(1500)
    pg.screenshot(path=f'/tmp/shots/{tag}-0login.png')
    pg.click('#skip'); pg.wait_for_timeout(500)
    pg.screenshot(path=f'/tmp/shots/{tag}-1home.png')
    pg.click('#goLearn'); pg.wait_for_timeout(800)
    pg.screenshot(path=f'/tmp/shots/{tag}-2step1.png')
    pg.click('.dock [data-a=yes]'); pg.wait_for_timeout(500)
    pg.screenshot(path=f'/tmp/shots/{tag}-3card.png', full_page=True)
    # run through the group: always answer yes / pick correct
    for k in range(80):
        if pg.query_selector('.spin'): break
        if pg.query_selector('[data-n=next]'):
            pg.click('[data-n=next]'); pg.wait_for_timeout(120); continue
        if pg.query_selector('.opt'):
            if not __import__("os").path.exists(f"/tmp/shots/{tag}-4step3.png"): pg.screenshot(path=f'/tmp/shots/{tag}-4step3.png')
            ok=pg.evaluate("SESSION.opts.list.findIndex(o=>o.ok)")
            pg.click(f'[data-o="{ok}"]'); pg.wait_for_timeout(600); continue
        if pg.query_selector('.dock [data-a=yes]'):
            if k==3: pg.screenshot(path=f'/tmp/shots/{tag}-4step2.png')
            pg.click('.dock [data-a=yes]'); pg.wait_for_timeout(120); continue
    pg.wait_for_timeout(300)
    pg.screenshot(path=f'/tmp/shots/{tag}-5spell.png')
    w=pg.evaluate("SESSION.words[SESSION.spell.list[0]].w")
    pg.fill('.spin','xx'+w[2:]); pg.keyboard.press('Enter'); pg.wait_for_timeout(300)
    pg.screenshot(path=f'/tmp/shots/{tag}-6spellwrong.png')
    for k in range(40):
        if not pg.query_selector('.spin'): break
        sp=pg.evaluate("SESSION.spell"); 
        w=pg.evaluate("SESSION.words[SESSION.spell.list[SESSION.spell.i]].w")
        pg.fill('.spin',w); pg.keyboard.press('Enter'); pg.wait_for_timeout(900)
    pg.screenshot(path=f'/tmp/shots/{tag}-7done.png')
    pg.click('#fh'); pg.wait_for_timeout(400)
    pg.screenshot(path=f'/tmp/shots/{tag}-8home.png')
    print(pg.evaluate("JSON.stringify(counts())"), pg.evaluate("JSON.stringify(SET.log)"))
    # simulate review tomorrow: set due to today
    pg.evaluate("for (const id in PROG) if (PROG[id].s===2) PROG[id].due=today(); Home.render()")
    pg.click('#goRev'); pg.wait_for_timeout(600)
    pg.screenshot(path=f'/tmp/shots/{tag}-9review.png')
    pg.click('#sb'); pg.wait_for_timeout(300)
    pg.click('[data-nav=lib]'); pg.wait_for_timeout(300); pg.fill('.search','prendre'); pg.wait_for_timeout(300)
    pg.screenshot(path=f'/tmp/shots/{tag}-10lib.png')
    pg.click('[data-open="3665"]'); pg.wait_for_timeout(1000)
    pg.screenshot(path=f'/tmp/shots/{tag}-11word.png', full_page=True)
    b.close()
print('ERRORS', errs[:10])
