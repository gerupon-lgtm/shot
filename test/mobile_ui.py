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
  contactMasks() {
    this.select(4, 'orbit', 0, .35);
    const {hostile, echoEnd} = f, field = $('game').getBoundingClientRect();
    const centers = gearButtons.map(btn => {
      const r = btn.getBoundingClientRect();
      return [r.left + r.width/2, r.top + r.height/2];
    });
    const origin = project('orbit', 0, 0, 1, 1);
    f.hostile = centers.flatMap(([x, y]) => [-25, 0, 25].map(dx => ({
      ...dragTarget('orbit', 0, 0, (x + dx - field.left)/field.width - origin.x,
        (y - field.top)/field.height - origin.y), life: 1, vx: 0, vz: 0
    })));
    const counts = [0, 5, 0].map(left => {
      f.echoEnd = f.t + left;
      drawFlight();
      return gearButtons.map((btn, i) => {
        const style = getComputedStyle(btn);
        if (!btn.contains(document.elementFromPoint(...centers[i]))) return -1;
        return (style.maskImage.match(/radial-gradient/g) || []).length;
      });
    });
    f.hostile = []; drawFlight();
    const cleared = gearButtons.every(btn => getComputedStyle(btn).maskImage === 'none');
    // Two overlapping contacts on the right windscreen post. Check the actual centre colour.
    this.select(4, 'cockpit', 0, .35);
    const game = $('game'), ctx = game.getContext('2d'), {width:w, height:h} = game;
    const mid = project('cockpit', 0, f.p.z, w, h, f.p);
    const scale = project('cockpit', 1, f.p.z, w, h, f.p).x - mid.x;
    f.hostile = [.92, .94].map(u => ({x:(u*w - mid.x)/scale, z:f.p.z, life:1, vx:0, vz:0}));
    const post = [0, 5].map(left => {
      f.echoEnd = f.t + left;
      drawFlight();
      const [r, g, b] = ctx.getImageData(.94*w, mid.y, 1, 1).data;
      return g > 180 && b > 130 && (left ? r < 150 : r > 180);
    });
    Object.assign(f, {hostile, echoEnd}); drawFlight();
    return {counts, cleared, post};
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
    // Special transmissions share the strip edge. A gap exposes a second frame.
    if (call.matches('.chatterCall, .routeCall') && $('archiveHud').hidden &&
        ['top', 'right', 'bottom', 'left'].some(edge => box[edge] !== strip[edge])) return false;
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
  warningDuringCall() {
    const pursuit = f.pursuit, impact = f.impact;
    f.transmit('輸送班', 'この前はどうも。猫砂は買えたけど銘柄が違うって顔された');
    Object.assign(f.radio, {storyId: 'catSandReply', at: f.t - 1});
    const states = [];
    const rect = id => $(id).getBoundingClientRect().toJSON();
    for (const [armed, hit] of [[false, false], [true, false], [true, true], [false, true], [false, false]]) {
      f.impact = hit ? {at: f.t, shield: false} : null;
      f.pursuit = {armed};
      syncHud();
      const text = $('eventText');
      const range = document.createRange();
      range.selectNodeContents(text);
      states.push({
        card: rect('radioCall'), body: rect('radioLine'),
        icons: [...$('powergauge').children].map(el => el.getBoundingClientRect().toJSON()),
        hit: $('hitLabel').hidden ? null : rect('hitLabel'),
        event: $('eventCard').hidden ? null : rect('eventCard'),
        warning: !$('eventCard').hidden,
        lines: range.getClientRects().length,
        message: text.textContent,
        insideField: $('screen').contains(text),
        pointerEvents: getComputedStyle(text).pointerEvents,
      });
    }
    f.pursuit = pursuit;
    f.impact = impact;
    syncHud();
    return states;
  },
  starsDuringCall(view) {
    this.select(1, view, 0, .3);
    const end = f.echoEnd;
    const steps = [0, 8, 3.01, 3, 1.9, .9, 0].map(left => {
      f.echoEnd = f.t + left;
      syncHud();
      drawFlight();
      const hint = $('cipher');
      const gear = [...$('powergauge').children].map(el => el.getBoundingClientRect().toJSON());
      return {
        gear,
        label: hint.textContent,
        badge: hint.getBoundingClientRect().toJSON(),
        visible: hint.classList.contains('collectStars'),
        warning: hint.classList.contains('starsEnding'),
        radio: this.radioInStrip()
      };
    });
    f.echoEnd = end;
    return steps;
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
    # Transparent spots reveal simultaneous shots and stars but remain tappable.
    assert page.evaluate("mobileCheck.contactMasks()") == {
        "counts": [[3, 3]] * 3, "cleared": True, "post": [True, True]}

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
    states = page.evaluate("mobileCheck.warningDuringCall()")
    before, during, both, hit, after = states
    assert not before["warning"] and during["warning"] and not after["warning"]
    assert during["message"] == "旗艦砲を回避"
    assert during["insideField"] and during["lines"] == 1
    assert during["pointerEvents"] == "none"
    for key in ["card", "body", "icons"]:
        assert all(state[key] == before[key] for state in states), (width, height, key)
    gear = before["icons"][-1]
    assert not during["hit"] and not hit["event"]
    assert during["event"] == both["event"]
    assert both["hit"]["top"] == both["event"]["top"]
    assert both["hit"]["right"] < both["event"]["left"]
    for box in [both["event"], hit["hit"]]:
        assert 0 < box["top"] - gear["bottom"] <= 5
        assert abs(box["right"] - gear["right"]) < 1
    for view in ['orbit', 'dive', 'flank', 'cockpit']:
        steps = page.evaluate("view => mobileCheck.starsDuringCall(view)", view)
        assert [s["visible"] for s in steps] == [False, True, True, True, True, True, False]
        assert [s["warning"] for s in steps] == [False, False, False, True, True, True, False]
        assert [s["label"] for s in steps[2:6]] == [
            '★ 回収OK　1個 +125点', 'あと3秒で敵弾に戻る', 'あと2秒で敵弾に戻る', 'あと1秒で敵弾に戻る']
        assert steps[-1]["label"] == steps[0]["label"]
        for state in steps:
            assert state["radio"]
            assert state["gear"] == steps[0]["gear"], (width, height, view, state)
            assert state["badge"]["bottom"] <= state["gear"][0]["top"]
            assert 0 < state["badge"]["left"] < state["badge"]["right"] <= width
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
