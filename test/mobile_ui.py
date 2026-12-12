"""Browser regression check. Run from the repo root with Python Playwright and Chromium.
CHROMIUM_PATH can select an existing Chromium executable.
"""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

from cat_ground import check_ground_overlap


ROOT = Path(__file__).resolve().parents[1]
HOOK = """
window.mobileCheck = {
  select(slot, view, x, z) {
    f.slot = slot;
    f.setView(view);
    f.oldView = null;
    f.p.x = x;
    f.p.z = z;
    syncHud();
    drawFlight();
  },
  receive(flags) {
    f.briefingRemaining = 0;
    f.transmit('偵察班', '受信テスト');
    Object.assign(f.radio, flags, {at: f.t - 1});
    syncHud();
    const targets = ['flightInfo', 'radioCall', 'radioBeacon'];
    return targets.filter(id => $(id).getAnimations().length > 0);
  },
  radioInStrip() {
    const call = $('radioCall'), box = call.getBoundingClientRect();
    const strip = $('flightInfo').getBoundingClientRect();
    return !call.hidden && call.parentElement.classList.contains('flightMessages') &&
      box.top >= strip.top && box.bottom <= strip.bottom &&
      box.bottom <= $('screen').getBoundingClientRect().top;
  },
  radioDuringFlyby() {
    const before = this.radioInStrip();
    const enemy = f.spawn('wing', .2, .78);
    syncHud();
    const during = this.radioInStrip();
    enemy.dead = true;
    syncHud();
    return before && during && this.radioInStrip();
  },
  installed() { return f.lastEquip?.slot; },
  level(slot) { return f.equipmentLevel(slot); },
  moving() { return drag !== null || stick !== null; }
};
"""


class Files(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check_controls(browser, url, width, height):
    context = browser.new_context(viewport={"width": width, "height": height},
                                  is_mobile=True, has_touch=True, service_workers="block")
    page = context.new_page()
    # Supply deterministic equipment to the live app without changing production code.
    page.route("**/src/app.js*", lambda route: route.fulfill(
        content_type="text/javascript", body=(ROOT / "src/app.js").read_text() + HOOK))
    page.goto(url + "/src/index.html")
    page.locator("#launch").tap()
    field = page.locator("#screen").bounding_box()
    button = page.locator("#activate")
    nearby = page.locator("#nearEquip")
    initial = None
    for view in ["orbit", "dive", "flank", "cockpit"]:
        for slot, x, z in [(0, -.94, .18), (1, .94, .24), (4, 0, .53)]:
            page.evaluate("args => mobileCheck.select(...args)", [slot, view, x, z])
            box = button.bounding_box()
            assert box is not None
            if initial is None:
                initial = box
            assert box == initial, (view, width, height, box, initial)
            near = nearby.bounding_box()
            assert near and near["width"] >= 48 and near["height"] >= 48
            assert field["x"] <= near["x"] <= field["x"] + field["width"] - near["width"]
            assert field["y"] <= near["y"] and near["y"] + near["height"] < box["y"]
            assert nearby.inner_text() == button.inner_text()
    assert initial["width"] >= 48 and initial["height"] >= 48
    assert initial["x"] > field["x"] + field["width"] / 2
    assert initial["y"] > field["y"] + field["height"] / 2

    cdp = context.new_cdp_session(page)
    def touch(event, *points):
        cdp.send("Input.dispatchTouchEvent", {"type": event, "touchPoints": list(points)})
    def point(pid, rect, x, y):
        return {"id": pid, "x": rect["x"] + rect["width"] * x,
                "y": rect["y"] + rect["height"] * y}
    target = point(2, initial, .5, .5)
    pilot = point(1, field, .44, .4)
    spare = point(2, field, .60, .60)

    touch("touchStart", target)
    assert page.evaluate("mobileCheck.installed()") == 4
    assert nearby.is_disabled() and button.is_disabled()
    touch("touchEnd")
    for slot, tap in [(1, target), (2, spare)]:
        page.evaluate("n => mobileCheck.select(n, 'flank', 0, .25)", slot)
        touch("touchStart", pilot)
        touch("touchStart", pilot, tap)
        touch("touchEnd", tap)
        assert page.evaluate("mobileCheck.installed()") == slot
        assert page.evaluate("mobileCheck.moving()")
        touch("touchEnd")

    # Holding the lower-right area does not make the second target change sides.
    page.evaluate("mobileCheck.select(3, 'orbit', 0, .45)")
    near = nearby.bounding_box()
    assert near["x"] + near["width"] <= field["x"] + field["width"] / 2
    grip = point(1, page.locator("#screen").bounding_box(), .88, .65)
    touch("touchStart", grip)
    after = nearby.bounding_box()
    assert page.evaluate("mobileCheck.moving()")
    assert abs(after["x"] - near["x"]) < 1, (width, near, after)
    touch("touchStart", grip, point(2, after, .5, .5))
    assert page.evaluate("mobileCheck.installed()") == 3
    assert page.evaluate("mobileCheck.moving()")
    touch("touchEnd")

    # Two touch points on the two copies consume only one equipment selection.
    page.evaluate("mobileCheck.select(0, 'orbit', 0, .45)")
    touch("touchStart", point(1, nearby.bounding_box(), .5, .5), target)
    assert page.evaluate("mobileCheck.level(0)") == 1
    assert nearby.is_disabled() and button.is_disabled()
    touch("touchEnd")
    page.evaluate("mobileCheck.select(4, 'orbit', 0, .45)")
    assert not nearby.is_visible() and not button.is_visible()
    # Successive transmissions must also cancel any highlight at the previous location.
    for flags, targets in [({}, ["flightInfo", "radioBeacon"]),
                           ({"storyId": "catSand"}, ["radioCall"]),
                           ({"incident": True}, ["radioCall"]),
                           ({}, ["flightInfo", "radioBeacon"])]:
        assert page.evaluate("flags => mobileCheck.receive(flags)", flags) == targets
        assert page.evaluate("mobileCheck.radioDuringFlyby()"), (width, height, flags)
    context.close()


if __name__ == "__main__":
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Files, directory=ROOT))
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
            for viewport in [(393, 804), (874, 393)]:
                check_controls(browser, f"http://127.0.0.1:{server.server_port}", *viewport)
            check_ground_overlap(browser, f"http://127.0.0.1:{server.server_port}")
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
