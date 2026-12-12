"""Run with Python Playwright and Chromium, optionally setting CHROMIUM_PATH."""
import os
from functools import partial
from http.server import ThreadingHTTPServer
from threading import Thread

from playwright.sync_api import sync_playwright

from mobile_ui import Files, ROOT

# Keep real input and timers, stepping the flight on demand so a slow machine
# cannot reach a different enemy wave or move the ship to the edge of the field.
HOOK = """
window.camera = () => f.view;
window.advance = () => {
  for(let i=0;i<4;i++)tick(last+50.00001);
  return [f.p.x,f.p.z,f.firing];
};
window.savedView = () => {saveCheckpoint();return latestCheckpoint().flight.objects[0].values.view};
"""


def launch(browser, url, width, height, touch):
    page = browser.new_page(viewport={"width": width, "height": height},
                            is_mobile=touch, has_touch=touch, service_workers="block")
    source = (ROOT / "src/app.js").read_text().replace("requestAnimationFrame(tick);", "")
    page.route("**/src/app.js*", lambda route: route.fulfill(
        content_type="text/javascript", body=source + HOOK))
    page.goto(url + "/src/index.html")
    for button in ("#launch", "#autoFire"):
        target = page.locator(button)
        target.tap() if touch else target.click()
    assert page.evaluate("camera()") == "orbit"
    assert not page.evaluate("advance()")[2]
    return page


def check_touch(browser, url, width, height, control):
    page = launch(browser, url, width, height, True)
    session = page.context.new_cdp_session(page)

    def touch(event, *points):
        session.send("Input.dispatchTouchEvent", {"type": event, "touchPoints": list(points)})

    def center(name, pid):
        box = page.locator(name).bounding_box()
        return {"id": pid, "x": box["x"] + box["width"] / 2, "y": box["y"] + box["height"] / 2}

    pilot, swap = center(control, 1), center("#swap", 2)
    # A long press when already overhead must not advance the normal cycle.
    touch("touchStart", swap)
    page.wait_for_timeout(420)
    touch("touchEnd")
    assert page.evaluate("camera()") == "orbit"
    right = dict(pilot, x=pilot["x"] + 30)
    touch("touchStart", pilot)
    touch("touchMove", right)
    x, _, firing = page.evaluate("advance()")
    assert x > 0 and firing
    touch("touchStart", right, swap)
    touch("touchEnd", swap)
    assert page.evaluate("camera()") == "dive"
    x, _, firing = page.evaluate("advance()")
    assert firing
    # Deliberately steer back without lifting the first finger.
    for dx in (-10, -24, -32):
        left = dict(pilot, x=pilot["x"] + dx)
        touch("touchMove", left)
    x2, _, firing = page.evaluate("advance()")
    assert x2 < x and firing
    touch("touchStart", left, swap)
    page.wait_for_function("camera()==='orbit'", timeout=2200)
    assert page.evaluate("savedView()") == "dive"
    assert page.evaluate("advance()")[2]
    touch("touchEnd", swap)
    assert page.evaluate("camera()") == "dive"
    assert page.evaluate("advance()")[2]
    touch("touchEnd")
    assert not page.evaluate("advance()")[2]
    # One primary-pointer tap must not trigger both pointerup and click.
    page.locator("#swap").tap()
    assert page.evaluate("camera()") == "flank"
    touch("touchStart", swap)
    touch("touchCancel")
    page.wait_for_timeout(420)
    assert page.evaluate("camera()") == "flank"
    touch("touchStart", swap)
    page.wait_for_function("camera()==='orbit'", timeout=2200)
    touch("touchCancel")
    # Chromium can acknowledge the protocol request before dispatching pointercancel.
    page.wait_for_function("camera()==='flank'", timeout=1000)
    page.close()


def check_desktop(browser, url):
    page = launch(browser, url, 1280, 800, False)
    field = page.locator("#screen").bounding_box()
    x, y = field["x"] + field["width"] / 2, field["y"] + field["height"] / 2
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x + 60, y)
    before, _, firing = page.evaluate("advance()")
    assert before > 0 and firing
    page.keyboard.press("v")
    assert page.evaluate("camera()") == "dive"
    assert page.evaluate("advance()")[0] == before
    page.mouse.move(x - 60, y)
    after, _, firing = page.evaluate("advance()")
    assert after < before and firing
    page.mouse.up()
    page.locator("#swap").click()
    assert page.evaluate("camera()") == "flank"
    # Side's up is world left. A quick look overhead must not steer forward.
    page.keyboard.down("ArrowUp")
    x, z, _ = page.evaluate("advance()")
    page.keyboard.down("v")
    page.keyboard.down("v")
    page.wait_for_function("camera()==='orbit'", timeout=2200)
    x2, z2, _ = page.evaluate("advance()")
    assert x2 < x and z2 == z
    page.keyboard.up("ArrowUp")
    page.keyboard.up("v")
    assert page.evaluate("camera()") == "flank"
    page.keyboard.down("v")
    page.wait_for_function("camera()==='orbit'", timeout=2200)
    page.keyboard.press("p")
    page.keyboard.up("v")
    assert page.evaluate("camera()") == "flank"
    page.keyboard.press("p")
    page.keyboard.down("v")
    page.keyboard.press("p")
    page.keyboard.up("v")
    page.keyboard.press("p")
    assert page.evaluate("camera()") == "flank"
    page.keyboard.press("v")
    assert page.evaluate("camera()") == "cockpit"
    page.close()


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Files, directory=ROOT)) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        url = f"http://127.0.0.1:{server.server_port}"
        try:
            with sync_playwright() as playwright:
                browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
                check_touch(browser, url, 412, 840, "#screen")
                check_touch(browser, url, 840, 412, "#movePad")
                check_desktop(browser, url)
                browser.close()
        finally:
            server.shutdown()
