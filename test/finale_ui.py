"""Drive the real final battle from a test-only checkpoint in mobile Chromium."""
import os
from functools import partial
from http.server import ThreadingHTTPServer
from threading import Thread

from playwright.sync_api import sync_playwright

from mobile_ui import Files, ROOT

HOOK = """
window.finishFlight=(mode,successes,view,result='clear',sector=4)=>{
  launchMode=mode==='normal'?'normal':'free';
  selected=sector;
  createSortie(latestCheckpoint());
  if(mode==='retry')sortie.mode='retry';
  const demo=makeDemo(sector,view,'fan');
  f=demo.f;f.attract=false;
  if(mode!=='free'&&sector===4){
    Object.assign(f.run,{visited:[0,1,2,3,6,7,5],successes:successes-1});
    f.previousScore=93048;
  }
  if(sector===7&&result==='clear'){
    // Longest operation report in a narrow landscape viewport.
    f.run.visited=[2,3,6];f.run.successes=3;
    sortie.phases=f.run.visited.map((sector,i)=>({id:i,phase:'2-'+(i+1),sector,lap:1,won:true}));
    f.finish(true,'機関車停止　装甲列車を捕捉');
  }
  if(result==='clear'){
    for(let frame=0;frame<60*40&&f.state==='flying';frame++)flyDemo(demo,1/60);
    if(!f.recovering||f.state!=='clear')throw Error('Missing recovery after the boss');
    if(Math.abs(f.recoveryEnd-f.clearAt-3.2)>.001)throw Error('Recovery shortened');
    while(f.controllable)f.step(1/60);
  }else f.finish(false,'離脱',result==='withdrawn');
  end();
  return numeric(f.previousScore+f.score);
};
window.flightCheck=()=>({stage:f?.sector,lap:f?.lap,arm:f?.arm,anim:finale?.time,full:finale?.full,exitTime:pilotExitTime,
  save:latestCheckpoint()?.chooseArm,live:live(),muted});
// Delay the real clip until the test releases it. Sample the audio clock and
// animation in the same frame, before the next callback can change either one.
window.holdJingle=async()=>{
  changeMute(false);
  if(!await sound.unlock())throw Error('Audio unavailable');
  const key=sound.cueKey('clear'),clip=await sound.loadClip(key);
  const gate=new Promise(resolve=>{window.playJingle=()=>resolve(clip);});
  const load=sound.loadClip.bind(sound);
  sound.loadClip=k=>k===key?gate:load(k);
};
window.jingleCheck=()=>({boost:flyby?.boost,scheduled:flyby?.audioEnd,
  left:sound.cueEnd-sound.ctx.currentTime});
window.skyPixels=()=>{
  const c=$('game').getContext('2d'),data=c.getImageData(0,0,c.canvas.width,c.canvas.height).data;
  let sum=0;for(let i=0;i<data.length;i+=212)sum=(sum*31+data[i])|0;
  return sum;
};
"""


def check_finale(browser, url):
    errors = []
    page = browser.new_page(viewport={"width": 412, "height": 840}, is_mobile=True,
                            has_touch=True, service_workers="block")
    page.on("pageerror", lambda error: errors.append(error))
    page.set_default_timeout(7000)
    page.route("**/src/app.js*", lambda route: route.fulfill(
        content_type="text/javascript", body=(ROOT / "src/app.js").read_text() + HOOK))
    page.add_init_script("localStorage.setItem('arcade-flight-progress',JSON.stringify({muted:true}))")
    page.goto(url + "/src/index.html")
    heading = page.locator("#clearTitle")
    score = page.locator("#resultStats strong")
    sky = page.locator("#clearSky")
    total = page.evaluate("finishFlight('normal',8,'orbit')")
    assert heading.inner_text() == "ALL CLEAR" and page.evaluate("flightCheck().full")
    assert page.locator("#clearEmblem").text_content() == '★' * 8
    assert score.inner_text() == total
    assert page.evaluate("flightCheck().save")
    page.wait_for_function("flightCheck().anim>.25")
    pixels = page.evaluate("skyPixels()")
    page.wait_for_function("flightCheck().anim>.75")
    assert page.evaluate("skyPixels()") != pixels
    # Rotating the phone must keep the full result, including the mission name.
    def result_text():
        return ''.join(page.locator("#mask").inner_text().split())
    labels = result_text()
    assert "ECLIPSECROWN" in labels
    # The selection must not cover the ship, even while rotating the phone.
    for width, height in [(320, 568), (390, 844), (844, 390), (568, 320), (480, 310), (1280, 810)]:
        page.set_viewport_size({"width": width, "height": height})
        page.wait_for_function("() => Math.abs(innerWidth-visualViewport.width)<1")
        assert result_text() == labels
        area = sky.bounding_box()
        assert area["width"] > 200 and area["height"] > 180
        assert not page.locator("#inHud").is_visible()
        assert page.locator("#soundToggle").is_visible()
        buttons = page.locator("#resultActions button").all()
        assert len(buttons) == 4
        for button in buttons:
            box = button.bounding_box()
            assert box["x"] >= area["x"]+area["width"]-1 or box["y"] >= area["y"]+area["height"]-1
            assert box["y"]+box["height"] <= height and box["x"]+box["width"] <= width
    page.locator(".lapWeapons button").nth(1).tap()
    page.wait_for_function("flightCheck().live")
    assert page.evaluate("flightCheck().lap===2 && flightCheck().stage===0 && flightCheck().arm==='lance'")
    assert not sky.is_visible() and page.locator("#inHud").is_visible()

    page.reload()
    page.emulate_media(reduced_motion="reduce")
    page.evaluate("finishFlight('normal',6,'flank')")
    assert heading.inner_text() == 'STAGE CLEAR' and not page.evaluate("flightCheck().full")
    assert page.locator("#clearEmblem").text_content() == '★★★★★★☆☆'
    still = page.evaluate("skyPixels()")
    page.evaluate("new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))")
    assert still == page.evaluate("skyPixels()") and page.evaluate("flightCheck().anim") == 0
    page.locator("#resultActions .ghost").tap()
    assert page.locator("#launch").is_visible() and not page.evaluate("flightCheck().save")
    page.emulate_media(reduced_motion="no-preference")
    for mode, view in [('free', 'dive'), ('retry', 'cockpit')]:
        page.evaluate("args=>finishFlight(...args)", [mode, 8, view])
        # Retry inherits seven previous successes but must not award a lap.
        assert not sky.is_visible() and not page.evaluate("flightCheck().save")
        assert page.locator("#resultTitle").inner_text() == '環蝕決戦　作戦終了'
        assert page.locator("#resultActions button").count() == 1
        assert page.locator("#resultActions button").inner_text() == 'デッキに戻る'
        labels = result_text()
        assert '8/8' not in labels and '全8任務達成' not in labels
        page.wait_for_function("flightCheck().exitTime > .2")
        for width, height in [(390, 844), (844, 390), (480, 310)]:
            page.set_viewport_size({"width": width, "height": height})
            assert result_text() == labels
        if mode == 'retry':
            assert '記録外' in labels and 'REPLAY' in labels
        else:
            assert 'OPERATIONLOG' in labels
            # The ship has left, but the starfield must keep moving after three seconds.
            page.wait_for_function("flightCheck().exitTime > 3.1")
            pixels = page.evaluate("skyPixels()")
            page.wait_for_function("n=>skyPixels()!==n", arg=pixels)
            page.set_viewport_size({"width": 412, "height": 840})
            assert page.evaluate("flightCheck().exitTime > 3.1")
        page.locator("#resultActions button").tap()
        assert page.locator("#launch").is_visible() and not sky.is_visible()
    page.set_viewport_size({"width": 480, "height": 310})
    page.evaluate("finishFlight('normal',4,'orbit','clear',7)")
    page.wait_for_function("flightCheck().exitTime > .3")
    report = page.locator("#mask .resultbox")
    assert report.evaluate("box=>box.offsetTop >= 48 && box.scrollHeight <= box.clientHeight")
    assert page.locator("#resultActions button").count() == 2
    page.locator("#resultActions .primary").tap()
    page.wait_for_function("flightCheck().live")
    assert page.evaluate("flightCheck().stage===5 && flightCheck().exitTime===0")
    assert page.locator("#inHud").is_visible()
    page.reload()
    page.emulate_media(reduced_motion="reduce")
    page.evaluate("finishFlight('free',4,'orbit','clear',7)")
    page.evaluate("new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))")
    assert page.evaluate("flightCheck().exitTime===0")
    page.emulate_media(reduced_motion="no-preference")
    page.wait_for_function("flightCheck().exitTime > .1")
    # A slow load must not consume any of the final acceleration.
    page.reload()
    page.evaluate("holdJingle()")
    page.evaluate("finishFlight('free',4,'orbit','clear',7)")
    page.wait_for_function("flightCheck().exitTime > 1.3")
    assert page.evaluate("jingleCheck().scheduled===null && jingleCheck().boost===0")
    page.evaluate("playJingle()")
    page.wait_for_function("jingleCheck().left > 7")
    page.wait_for_function("jingleCheck().left < 3")
    assert page.evaluate("jingleCheck().boost===0")
    page.set_viewport_size({"width": 390, "height": 844})
    page.wait_for_function("jingleCheck().left < 1.2")
    cue = page.evaluate("jingleCheck()")
    assert abs(cue["boost"] - (1-cue["left"]/2.22)) < .06
    page.wait_for_function("jingleCheck().boost===1")
    assert page.evaluate("jingleCheck().left <= 0 && flightCheck().stage===7")
    for result, sector in [('lost', 4), ('withdrawn', 4), ('clear', 0)]:
        page.reload()
        page.evaluate("args=>finishFlight(...args)", ['free', 1, 'orbit', result, sector])
        assert not sky.is_visible()
    assert not errors, errors
    page.close()


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Files, directory=ROOT)) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
                check_finale(browser, f"http://127.0.0.1:{server.server_port}")
                browser.close()
        finally:
            server.shutdown()
