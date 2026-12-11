"""Check occlusion with the game's canvas renderer and an independently painted cat."""


def check_ground_overlap(browser, url):
    page = browser.new_page(device_scale_factor=1, service_workers="block")
    try:
        page.goto(url + "/release.json")
        results = page.evaluate("""async () => {
          const {Flight} = await import('/src/flight.js');
          const {scene} = await import('/src/render.js');
          const {World, projectPoint} = await import('/src/geometry.js');
          const {groundCatPose} = await import('/src/catwalk.js');
          const {drawWalkingCat} = await import('/src/mooncat.js');
          const width = 360, height = 520;
          function canvas() {
            const el = document.createElement('canvas');
            el.width = width; el.height = height;
            document.body.append(el);
            return el;
          }
          const game = canvas(), foreground = canvas();
          const pixels = el => el.getContext('2d').getImageData(0, 0, width, height).data;
          const f = new Flight(0, 'orbit', 'fan', 1, 577);
          const walk = {at: 0, activity: 'walk', side: 1, lane: 0};
          f.t = 6; f.p.x = 0; f.p.z = .12;
          f.catWalk = walk;
          const pose = groundCatPose(f);
          Object.defineProperty(f, 'surfacePreviewLead', {value: 0});
          // Keep the player's aiming cursor away from the overlap under test.
          Object.defineProperty(f, 'bombSight', {value: {x: -2, z: -1}});
          function frame(cat, sites) {
            f.catWalk = cat; f.ground = sites; scene(game, f);
            return pixels(game);
          }
          function difference(a, b, i) {
            return Math.max(...[0, 1, 2].map(k => Math.abs(a[i+k] - b[i+k])));
          }
          const results = [];
          for (const view of ['orbit', 'flank', 'dive', 'cockpit']) {
            f.view = view;
            const project = (x, z, y) => projectPoint(view, x, z, width, height, f.p, y);
            const c = foreground.getContext('2d');
            c.clearRect(0, 0, width, height);
            drawWalkingCat(new World(c, view, f.p, width, height, project), pose);
            const cat = pixels(foreground);
            const empty = frame(null, []), reference = frame(walk, []);
            for (const [kind, hp, supply = false] of [['fuel', 3], ['fuel', 3, true],
                    ['fuel', 0], ['radar', 2], ['hangar', 2, true], ['relay', 1], ['turret', 2]]) {
              const sites = [{kind, hp, supply, revealed: true,
                              x: pose.x, z: pose.z}];
              const ground = frame(null, sites), combined = frame(walk, sites);
              let overlap = 0, obscured = 0;
              for (let i = 0; i < cat.length; i += 4) {
                // Fully opaque fur, visible in the game, above an actual facility pixel.
                if (cat[i+3] !== 255 || difference(cat, reference, i) > 1 ||
                    difference(ground, empty, i) < 20) continue;
                overlap++;
                if (difference(combined, reference, i) > 2) obscured++;
              }
              results.push({view, kind, hp, supply, overlap, obscured});
            }
          }
          return results;
        }""")
        for result in results:
            assert result["overlap"] >= 20, result
            assert result["obscured"] == 0, result
    finally:
        page.close()
