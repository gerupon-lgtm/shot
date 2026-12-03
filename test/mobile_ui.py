"""Browser regression check. Run from the repo root with Python Playwright and Chromium.
CHROMIUM_PATH can select an existing Chromium executable.
"""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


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
  installed() { return f.lastEquip?.slot; },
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
    initial = None
    for view in ["orbit", "dive", "flank", "cockpit"]:
        for slot, x, z in [(0, -.94, .18), (1, .94, .24), (4, 0, .53)]:
            page.evaluate("args => mobileCheck.select(...args)", [slot, view, x, z])
            box = button.bounding_box()
            assert box is not None
            if initial is None:
                initial = box
            assert box == initial, (view, width, height, box, initial)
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
    touch("touchEnd")
    for slot, tap in [(1, target), (2, spare)]:
        page.evaluate("n => mobileCheck.select(n, 'flank', 0, .25)", slot)
        touch("touchStart", pilot)
        touch("touchStart", pilot, tap)
        touch("touchEnd", tap)
        assert page.evaluate("mobileCheck.installed()") == slot
        assert page.evaluate("mobileCheck.moving()")
        touch("touchEnd")
    context.close()


if __name__ == "__main__":
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Files, directory=ROOT))
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
            for viewport in [(393, 804), (874, 393)]:
                check_controls(browser, f"http://127.0.0.1:{server.server_port}", *viewport)
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
