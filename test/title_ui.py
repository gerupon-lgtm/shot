"""Exercise the opening music and title monitor with a real browser audio graph.
Run with Python Playwright and Chromium. CHROMIUM_PATH can select an executable.
"""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
HOOK = """
window.titleCheck = {
  sound,
  get demo(){return demo},
  hidden(value){
    Object.defineProperty(document,'hidden',{value,configurable:true});
    document.dispatchEvent(new Event('visibilitychange'));
  },
  idle(){
    lastDeckInput=performance.now()-13000;
    drawDemo(0);
    return demoActive;
  },
  clearOfCaption(){
    const rect=$('game').getBoundingClientRect(),f=demo.f;
    const ship=project(f.view,f.p.x,f.p.z,rect.width,rect.height,f.p);
    return rect.y+ship.y+12<$('demoCaption').getBoundingClientRect().top;
  },
  audible(){
    return sound.opening && sound.playing && sound.musicSignal().level>.001;
  }
};
"""


class Files(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check_title(browser, url):
    errors = []
    page = browser.new_page(viewport={"width": 412, "height": 840}, is_mobile=True,
                            has_touch=True, service_workers="block")
    page.on("pageerror", lambda error: errors.append(error))
    page.set_default_timeout(5000)
    page.route("**/src/app.js*", lambda route: route.fulfill(
        content_type="text/javascript", body=(ROOT / "src/app.js").read_text() + HOOK))
    page.goto(url + "/src/index.html")
    button = page.locator("#standby")

    def check_playing():
        page.wait_for_function("titleCheck.audible()")
        assert "停止" in button.inner_text()
        assert button.get_attribute("aria-pressed") == "true"

    # The silent monitor moves immediately, independent of the opening toggle.
    age = page.evaluate("titleCheck.demo.age")
    page.wait_for_function("age => titleCheck.demo.age > age + .2", arg=age)
    assert page.evaluate("!titleCheck.sound.playing")
    button.tap()
    check_playing()
    assert page.evaluate("!!titleCheck.sound.track")
    button.tap()
    assert page.evaluate("!titleCheck.sound.playing && !titleCheck.sound.track")
    button.tap()
    check_playing()

    # Return while the device audio output is suspended.
    page.evaluate("titleCheck.hidden(true)")
    page.evaluate("titleCheck.sound.ctx.suspend()")
    page.evaluate("titleCheck.hidden(false)")
    check_playing()

    # Simulate a browser that requires a fresh gesture to resume.
    page.evaluate("titleCheck.hidden(true)")
    page.evaluate("titleCheck.sound.ctx.suspend()")
    page.evaluate("""() => {
      titleCheck.sound.ctx.resume=async()=>{throw new DOMException('Gesture required','NotAllowedError')};
      titleCheck.hidden(false);
    }""")
    page.wait_for_function("titleCheck.sound.failed")
    assert "再開" in button.inner_text() and button.get_attribute("aria-pressed") == "false"
    assert not page.evaluate("titleCheck.idle()")
    page.evaluate("delete titleCheck.sound.ctx.resume")
    button.tap()
    check_playing()
    assert not page.evaluate("titleCheck.idle()")
    check_playing()

    # Side view puts the ship at the left edge, underneath a stacked caption.
    for width, height in [(412, 840), (375, 667), (844, 390), (568, 320)]:
        page.set_viewport_size({"width": width, "height": height})
        page.locator('#views [data-view="flank"]').tap()
        page.locator("#demoLaunch").wait_for()
        assert page.evaluate("titleCheck.clearOfCaption()"), (width, height)
        check_playing()
    page.set_viewport_size({"width": 412, "height": 840})

    # The settings preview should yield to the opening when closed.
    page.locator('[data-open="volume"]').tap()
    page.locator("#previewBgm").tap()
    page.wait_for_function("!titleCheck.sound.opening && titleCheck.sound.playing")
    page.locator("#close").tap()
    check_playing()
    button.tap()
    page.evaluate("titleCheck.hidden(true);titleCheck.hidden(false)")
    assert page.evaluate("!titleCheck.sound.playing")
    assert page.evaluate("titleCheck.idle()")
    page.locator("#attractScreen").tap()

    # Respect a stored zero volume, and retry the original recording after a network failure.
    page.evaluate("localStorage.setItem('arcade-flight-progress',JSON.stringify({musicVol:0,muted:true}))")
    page.emulate_media(reduced_motion="reduce")
    page.route("**/soundtrack/00.mp3*", lambda route: route.abort())
    page.reload()
    assert page.evaluate("titleCheck.demo.f.shots.length && titleCheck.demo.f.hostile.length")
    age = page.evaluate("titleCheck.demo.age")
    page.evaluate("new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))")
    assert page.evaluate("titleCheck.demo.age") == age
    assert "音量 0" in button.inner_text()
    button.tap()
    assert page.locator("#musicMix").is_visible()
    page.locator("#musicMix").fill("76")
    page.locator("#close").tap()
    button.tap()
    page.wait_for_function("titleCheck.sound.trackRetry !== null")
    assert page.evaluate("!titleCheck.sound.track && titleCheck.sound.timer === null")
    page.unroute("**/soundtrack/00.mp3*")
    page.evaluate("window.dispatchEvent(new Event('online'))")
    check_playing()
    assert page.evaluate("!!titleCheck.sound.track")
    assert not errors, errors
    page.close()


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Files, directory=ROOT)) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"),
                                             args=["--autoplay-policy=user-gesture-required"])
                check_title(browser, f"http://127.0.0.1:{server.server_port}")
                browser.close()
        finally:
            server.shutdown()
