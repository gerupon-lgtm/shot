// Procedural sky, distant terrain and the aircraft used in profile views.
const vistas = new Map()
const ships = []
const cap = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x))
const mix = (a, b, f) => a + (b - a) * f
const smooth = x => x * x * (3 - 2 * x)

function surface(w, h) {
  const c = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(w, h) : document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

function randomSeed(seed) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}

const noiseTable = new Float32Array(128 * 128)
const noiseRandom = randomSeed(724559)
for (let i = 0; i < noiseTable.length; i++) noiseTable[i] = noiseRandom()

function noise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y)
  const ax = smooth(x - ix), ay = smooth(y - iy)
  const row = (iy & 127) * 128, next = ((iy + 1) & 127) * 128
  const a = ix & 127, b = (ix + 1) & 127
  return mix(mix(noiseTable[row + a], noiseTable[row + b], ax), mix(noiseTable[next + a], noiseTable[next + b], ax), ay)
}

function tint(buffer, idx, palette, value) {
  const z = cap(value) * (palette.length - 1)
  const n = Math.floor(z), a = palette[n], b = palette[Math.min(n+1,palette.length-1)]
  buffer[idx] = mix(a[0],b[0],z-n)
  buffer[idx + 1] = mix(a[1],b[1],z-n)
  buffer[idx + 2] = mix(a[2],b[2],z-n)
  buffer[idx + 3] = 255
}

const sky = [[4,9,23],[5,13,30],[6,18,37],[7,24,45],[9,31,51],[9,42,59],[13,54,69],[21,66,79],[29,79,91],[48,92,104]]
const planet = [[18,24,49],[29,32,57],[43,41,70],[59,46,82],[80,57,101],[99,66,114],[123,82,128],[146,99,144],[165,117,153],[186,139,168],[211,162,177],[224,183,182]]
const emberSky = [[15,8,22],[24,11,27],[36,16,30],[52,20,31],[68,25,32],[88,33,34],[109,43,38],[133,55,40],[159,68,43],[188,86,52]]
const iceSky = [[3,10,25],[5,16,36],[5,23,46],[5,31,56],[6,43,67],[8,57,76],[12,74,89],[18,91,101],[32,110,115],[50,134,135]]
const basalt = [[36,19,32],[51,23,33],[63,29,36],[79,35,37],[100,45,40],[126,60,43],[151,75,47],[179,95,53],[205,122,60],[233,154,77],[250,189,96],[255,219,137]]
const eclipse = [[4,13,29],[5,18,36],[7,25,42],[8,32,48],[10,39,55],[13,47,61],[16,55,69],[21,63,74]]
const ringBands = [[49,49,77],[68,58,85],[89,75,103],[111,90,113],[135,110,131],[160,133,148],[191,161,166],[214,187,181]]
const rocks = [
  [[13,33,55],[17,40,61],[23,47,70],[29,56,78],[36,65,83],[47,76,91],[58,88,99],[69,100,109]],
  [[8,24,47],[12,32,56],[14,39,65],[16,48,73],[24,57,80],[32,67,86],[42,79,96],[59,94,103]],
  [[5,16,35],[6,22,44],[8,28,51],[9,35,57],[11,43,64],[17,54,74],[25,65,84],[42,78,89]],
  [[3,9,23],[4,15,31],[5,20,39],[6,25,45],[8,32,51],[11,40,58],[17,50,66],[30,62,77]]
]
const fireRocks = rocks.map(row => row.map(([r,g,b]) => [Math.round(b*.99), Math.round(g*.64), Math.round(r*.72+15)]))
const glassRocks = rocks.map(row => row.map(([r,g,b]) => [Math.round(r*.93+1),Math.round(g*1.28),Math.round(b*1.27)]))

function backdrop(w, h, sector) {
  const c = surface(w, h), g = c.getContext('2d')
  const pixels = g.createImageData(w, h), data = pixels.data
  const rnd = randomSeed(40719 + sector * 419), seed = sector * 7
  const family = sector % 3
  const cx = [.758,.73,.68][family] * w
  const cy = h * [.268,.355,.29][family]
  const r = Math.min(w * [.122,.13,.097][family], h * [.235,.31,.232][family])
  const tilt = -.28, cs = Math.cos(tilt), sn = Math.sin(tilt), squash = .244
  const skyInk = [sky, emberSky, iceSky][family]
  const groundInk = [rocks, fireRocks, glassRocks][family]
  const horizon = .81 * h
  // Each ridge has a separate skyline, lit folds, scree and broken rock strata.
  const chains = groundInk.map((_, layer) => {
    const points = new Float32Array(w)
    const depth = [0, .082, .17, .265][layer]
    for (let x = 0; x < w; x++) {
      const u = x / w
      const a = 2.5 + 1.47 * layer
      const peak = 1 - Math.abs(Math.sin(u * 7.6 + a))
      const stepped = (1 - Math.abs(((u * (15 + layer * 2) + a) % 2 + 2) % 2 - 1))
      const spire = Math.pow(stepped, 3.3) * (.09 + .03 * layer)
      const rough = (.042 * noise(24 * u, 42 + a + seed) + .035 * noise(67 * u, 63 + a) + .019 * noise(185 * u, a))
      const tall = .06 * peak + .065 * noise(7 * u, a + seed) + spire + rough
      points[x] = Math.round(h * (.774 + depth - tall + .035 * Math.sin(u * 9 + a)))
    }
    return points
  })
  for (let y = 0; y < h; y++) {
    const v = y / h
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4, u = x / w
      const wave = .51 - .32 * u + .08 * Math.sin(u * 5.8 + seed)
      const offset = (v - wave) * 4.6
      const cloud = Math.exp(-offset * offset) * (.29 + .71 * noise(x / 57 + seed, y / 33))
      const feather = cloud * (.44 * noise(x / 22, y / 19 + seed) + .22 * noise(x / 10.2, y / 7.3) + .36)
      const glow = .23 * Math.exp(-Math.abs(y - horizon) / (.16 * h))
      let skyValue = .027 + .16 * v + .50 * feather + glow
      if (family === 1) skyValue += .27 * v + .15 * Math.pow(noise(x / 79, y / 14 + 4), 3)
      if (family === 2) skyValue += .2 * feather + .2 * v
      tint(data, idx, skyInk, skyValue)

      const dx = (x - cx) / r, dy = (y - cy) / r
      const ex = cs * dx + sn * dy, ey = (-sn * dx + cs * dy) / squash
      const rr = Math.sqrt(ex * ex + ey * ey), p2 = dx * dx + dy * dy
      if (family === 0 && p2 <= 1) {
        const nz = Math.sqrt(1 - p2)
        const lat = dy + dx * .18 - nz * .24
        const feat = noise(dx * 2.8 + seed, lat * 17 + 24)
        const band = Math.sin(lat * 34 + feat * 1.15) * .057 + Math.sin(lat * 86 + feat) * .029 + Math.sin(lat * 11 + .8) * .052
        const light = cap(-dx * .52 - dy * .49 + nz * .52)
        const ringShadow = ey > 0 && rr > 1.17 && rr < 1.83 && ey < 1.25 ? .07 : 0
        let color = .18 + .65 * light + band - ringShadow + (feat - .5) * .052
        if (p2 > .974 && dx + dy < -.14) color += .15
        tint(data, idx, planet, color)
      }
      if (family === 0 && rr > 1.13 && rr < 1.98 && (p2 > 1 || ey > 0)) {
        const division = rr > 1.70 && rr < 1.751
        if (!division) {
          const major = rr > 1.27 && rr < 1.51 ? .21 : 0
          const fine = Math.sin(rr * 490) * .06 + Math.sin(rr * 178) * .085
          const grain = noise(x * .31, y * .23 + seed) * .13
          const cast = ex > .26 && ex < .98 && ey < 0 ? -.23 : 0
          const opacity = rr < 1.22 ? .56 : (rr > 1.91 ? .66 : 1)
          tint(data, idx, ringBands, (.43 + major + fine + grain - .10 * dx + cast) * opacity)
        }
      }
      if (family === 1 && p2 <= 1) {
        const nz = Math.sqrt(1 - p2)
        const a = noise(dx * 3.9 + .8*nz,dy * 5.1 + seed), b = noise(dx * 13 + nz,dy * 14)
        const seam = Math.abs(noise(dx * 5.4 + a*.9, dy * 6.5 + b*.27+14)-.54)
        let z = .10 + .52 * cap(.64*nz-.7*dx-.33*dy) + a*.12 + b*.08
        if (seam < .065 && a > .32) z += (.065-seam)*5.4
        if (p2 > .976 && dx + dy < -.2) z = .95
        tint(data,idx,basalt,z)
      }
      if (family === 2 && p2 <= 2.0) {
        const dist = Math.sqrt(p2)
        if (dist <= 1) {
          tint(data, idx, eclipse, .10+.19*(1-dx)+.19*noise(dx*4,dy*5+2))
        } else {
          const angle = Math.atan2(dy,dx)
          const ray = .07*noise(angle*9+41,1)+.046*noise(angle*24,2)
          const intensity = Math.exp(-(dist-1)* (18-ray*73))
          const corona = cap(intensity*(.82+.2*noise(angle*31,2)))
          data[idx] = mix(data[idx],151,corona)
          data[idx+1] = mix(data[idx+1],243,corona)
          data[idx+2] = mix(data[idx+2],220,corona)
        }
      }
      let layer = -1
      for (let l = 3; l >= 0; l--) if (y >= chains[l][x]) { layer = l; break }
      if (layer >= 0) {
        const ridge = chains[layer], dyRock = y - ridge[x]
        const line = ridge[cap(x + 3, 0, w - 1)] - ridge[cap(x - 3, 0, w - 1)]
        const f = .28 + layer * .11
        const fracture = x + dyRock * f + 3 * Math.sin(y / 12 + layer)
        const facet = noise(fracture / 12, y / 35 + layer * 11)
        const fissure = noise(fracture / 2.7 + seed, y / 19)
        const ledge = Math.sin((y + x * .135) * .62 + 8 * noise(x / 51, y / 27))
        const daylight = cap(.40 - line * .058 + .24 * (facet - .5))
        let color = .08 + daylight * .56 + .23 * facet + .19 * fissure
        if (ledge > .82) color += .14 * daylight
        if (dyRock < 2 && line < 1) color += .20
        color -= cap(dyRock / (h * .28)) * .26
        tint(data, idx, groundInk[layer], color)
        if (family === 1 && layer > 0 && dyRock > 4) {
          const crack = Math.abs(noise(x/24 + .22*noise(x/8,y/12),y/63 + layer*3)-.52)
          if (crack < .017 && facet > .47) tint(data,idx,basalt,.74+ .21*(1-crack/.017))
        }
      }
    }
  }
  g.putImageData(pixels, 0, 0)
  // Star density follows the dust arm. Keep the planet's silhouette optically solid.
  for (let i = 0; i < w * h / 205; i++) {
    const x = Math.floor(rnd() * w), y = Math.floor(rnd() * h * .80)
    if (y >= chains[0][x] - 1) continue
    const vx = (x - cx) / r, vy = (y - cy) / r
    const rr = Math.hypot(vx * cs + vy * sn, (-sn * vx + cs * vy) / squash)
    if (vx * vx + vy * vy < 1.035 || (family === 0 && rr > 1.10 && rr < 2.01)) continue
    const s = rnd()
    g.fillStyle = s > .985 ? '#cce4dc' : s > .93 ? '#9dadaa' : s > .60 ? '#657b91' : '#345064'
    g.fillRect(x, y, 1, 1)
    if (s > .995) {
      g.fillStyle = '#66858d'
      g.fillRect(x - 2, y, 2, 1); g.fillRect(x + 1, y, 2, 1)
      g.fillRect(x, y - 2, 1, 2); g.fillRect(x, y + 1, 1, 2)
    }
  }
  if (family === 2) {
    // Crystal clusters grow from the same folds as the underlying rock.
    for (let i = 0; i < 19; i++) {
      const x = Math.floor(rnd()*w), layer = 1 + Math.floor(rnd()*3)
      const y = Math.min(chains[layer][x] + Math.round(rnd()*6),h+3)
      const a = Math.max(4,Math.floor(h*(.025 + .072*rnd())))
      const b = Math.max(2,Math.round(a*.19)), lean = Math.floor(a*(rnd()-.34)*.39)
      polygon(g,'#1e687c',[x-b,y,x+lean-2,y-a+3,x+lean,y-a,x+lean+3,y-a+5,x+b,y,x,y+2])
      polygon(g,'#368b9b',[x-b,y,x+lean-2,y-a+3,x+lean,y-a,x+1,y-1])
      polygon(g,'#85c7c3',[x+lean-2,y-a+3,x+lean,y-a,x+lean+1,y-a+2,x-b+1,y-2])
      g.fillStyle='#78b6b5';g.fillRect(x+lean,y-a,1,1)
    }
  }
  // One small rocky satellite and its shadowed limb.
  const mx = Math.round(w * .492), my = Math.round(h * .133), mr = Math.max(2, Math.round(r * .075))
  for (let y = -mr; y <= mr; y++) for (let x = -mr; x <= mr; x++) {
    const ds = (x * x + y * y) / (mr * mr)
    if (ds > 1) continue
    const lit = (-x - y) / mr * .42 + Math.sqrt(1 - ds) * .40 + rnd() * .27
    g.fillStyle = ['#192238','#343449','#515367','#818692'][Math.min(3, Math.floor(cap(lit) * 4))]
    g.fillRect(mx + x, my + y, 1, 1)
  }
  // Low isolated amber windows etched into the dark escarpments.
  for (const u of [.14, .28, .55, .67, .88, .96]) {
    const center = Math.floor(w * u), n = 17 + Math.floor(rnd() * 25)
    const base = Math.floor(chains[2][center] + h * .035)
    for (let i = 0; i < n; i++) {
      const dx = (rnd() + rnd() - 1) * w * .038
      const x = Math.floor(center + dx), y = base + Math.floor((rnd() + rnd()) * 3 + Math.abs(dx) * .11)
      if (y < chains[1][x]) continue
      g.fillStyle = ['#755a4e','#90684a','#b78452','#e6b56f'][Math.floor(rnd() * 4)]
      g.fillRect(x, y, rnd() > .83 ? 2 : 1, 1)
    }
  }
  return c
}

export function drawVista(ctx, w, h, t = 0, sector = 0) {
  if (w <= 0 || h <= 0) return
  const cw = Math.max(112, Math.min(672, Math.round(w), Math.round(400 * w / h)))
  const ch = Math.max(52, Math.min(690, Math.round(cw * h / w)))
  const k = Math.max(0, Math.floor(Number(sector) || 0)) % 12
  const key = cw + '/' + ch + '/' + k
  if (!vistas.has(key)) {
    if (vistas.size > 5) vistas.delete(vistas.keys().next().value)
    vistas.set(key, backdrop(cw, ch, k))
  }
  ctx.save()
  ctx.imageSmoothingEnabled = true
  ctx.drawImage(vistas.get(key), 0, 0, w, h)
  if(sector===3){
    ctx.fillStyle='#093b3f66';ctx.fillRect(0,0,w,h)
    for(let i=0;i<6;i++){
      const x=w*(i/5+.03),y=h*(.46+.12*Math.sin(i*2.9)),r=w*(.055+i%2*.02)
      const tip=y-h*.13,body=ctx.createLinearGradient(x-r*.8,tip,x+r*.55,h)
      body.addColorStop(0,'#619298');body.addColorStop(.26,'#335a70');body.addColorStop(1,'#142e45')
      polygon(ctx,body,[x-r*.5,h,x-r*.75,y+h*.10,x,tip,x+r*.44,y+h*.09,x+r*.62,h])
      const reflection=ctx.createLinearGradient(0,tip,0,h)
      reflection.addColorStop(0,'#b9e4db');reflection.addColorStop(.30,'#63918e');reflection.addColorStop(1,'#20475a')
      polygon(ctx,reflection,[x-r*.75,y+h*.10,x,tip,x-r*.08,h])
      for(let j=1;j<=4;j++){
        const u=j/5
        ctx.strokeStyle=j%2?'#bde9db39':'#21445750';ctx.lineWidth=Math.max(.7,r*.025)
        ctx.beginPath();ctx.moveTo(x-r*.68*u,tip+(y+h*.10-tip)*u)
        ctx.lineTo(x-r*(.06+.20*u),h*(.74+u*.24));ctx.stroke()
      }
    }
  }else if(sector===4){
    const halo=ctx.createRadialGradient(w*.84,h*.10,0,w*.84,h*.10,w*.44)
    halo.addColorStop(0,'#ecc6a526');halo.addColorStop(1,'#9b817000')
    ctx.fillStyle=halo;ctx.fillRect(0,0,w,h)
  }
  ctx.restore()
}

function polygon(g, fill, pts) {
  g.fillStyle = fill
  g.beginPath()
  g.moveTo(pts[0], pts[1])
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1])
  g.closePath()
  g.fill()
}

function jet(frame) {
  const c = surface(510, 198), g = c.getContext('2d')
  g.scale(3,3)
  g.translate(59, 32)
  const shape = (color, p) => polygon(g, color, p)
  const flick = [0, 4, 1, 7][frame]
  const exhaust = (x, y, size) => {
    g.save(); g.translate(x, y); g.scale(size, size)
    shape('#174175', [0,-4,-15,-4,-30,-2,-47-flick,0,-37,1,-23,2,-11,4,0,4])
    shape('#2671ac', [0,-3,-12,-3,-23,-1,-40+flick,0,-18,2,0,3])
    shape('#23adc9', [0,-2,-13,-2,-30-flick/2,0,-17,1,0,2])
    shape('#87ebef', [0,-2,-9,-1,-22+flick,0,-9,1,0,2])
    g.fillStyle='#e2fff1';g.fillRect(-7,-1,7,2)
    g.restore()
  }
  exhaust(5,-6,.72);exhaust(2,8,1.2)
  // Far swept wing, fin, and armored engine cover.
  shape('#111d33', [3,-4,-3,-17,-8,-23,2,-22,20,-16,47,-6,66,-3,51,1,15,2])
  shape('#366b80', [-6,-21,3,-20,21,-15,48,-5,28,-7,8,-13])
  shape('#7aa3ab', [-5,-21,3,-20,19,-15,10,-15,2,-18])
  shape('#d38b51', [0,-20,7,-18,14,-15,5,-17])
  shape('#182c47', [1,-14,9,-12,17,-7,10,-6])
  shape('#315164', [2,-9,12,-10,26,-6,28,-3,4,-2])
  shape('#99bab8', [3,-10,13,-10,26,-6,13,-7,4,-7])
  // Center fuselage, long armored nose, recessed lower hull.
  shape('#0b1e32', [-2,-4,8,-10,28,-10,43,-6,61,-5,70,-2,91,1,101,4,95,6,72,8,59,11,38,14,9,14,-3,10])
  shape('#32677a', [0,-3,12,-8,27,-8,44,-4,64,-3,73,0,90,2,98,4,78,6,64,8,43,12,12,11,1,8])
  shape('#a8c6c2', [8,-5,18,-8,32,-7,46,-3,64,-3,71,0,88,2,96,4,74,4,62,5,39,5,22,2,5,3])
  shape('#cdd3c2', [38,-5,47,-3,60,-3,72,0,89,2,74,2,64,1,51,0])
  shape('#648d97', [6,-5,17,-7,30,-6,41,-4,35,-2,19,-1,9,-2])
  shape('#f3d6a9', [38,-5,47,-4,53,-2,46,-2])
  shape('#234856', [37,7,58,6,76,5,89,5,77,7,60,10,42,11])
  // Bubble canopy, split glazing and amber escape rails.
  shape('#233347', [38,-4,45,-8,51,-9,59,-8,68,-3,72,0,64,1,52,0])
  shape('#237f9b', [42,-4,47,-7,53,-8,59,-6,66,-3,64,-1,52,-1])
  shape('#68d8df', [44,-5,49,-7,54,-7,58,-6,55,-4,48,-4])
  shape('#bff8ec', [48,-7,54,-7,52,-6,47,-6])
  shape('#3a9fab', [56,-3,59,-6,62,-4,65,-3,63,-2])
  shape('#e6a35d', [41,-3,52,-1,66,0,70,1,56,1,45,-1])
  // Near wing, almost vertical to the camera, with bright squadron stripes.
  shape('#102638', [28,1,53,4,60,6,46,10,32,14,5,26,-7,25,0,20,7,11,13,5])
  shape('#447780', [27,3,51,5,43,9,28,15,2,24,-4,24,7,15,11,8])
  shape('#9db7ae', [24,4,44,5,37,8,22,10,10,17,14,9])
  shape('#c4cabe', [14,8,25,4,39,5,25,6,18,8])
  shape('#c47640', [14,12,22,9,29,8,27,10,17,14,5,21])
  shape('#efb669', [9,16,17,11,20,10,17,13,9,17])
  shape('#294759', [3,23,17,17,30,13,35,11,27,16,8,24])
  // Nacelle with turbine vents, forward gun, rudder and fuselage panel lines.
  shape('#122b3c', [-4,4,2,2,16,2,26,4,29,6,21,10,7,12,-4,10])
  shape('#6a9599', [-2,4,6,3,17,3,23,5,15,6,3,7,-2,7])
  shape('#b1c5b9', [1,4,8,3,16,3,19,4,5,5])
  shape('#3c6270', [-2,8,11,7,22,6,18,9,4,10,-2,10])
  g.fillStyle='#d7a265'; g.fillRect(-3,4,2,6)
  g.fillStyle='#72e5e4'; g.fillRect(-4,5,1,4)
  g.fillStyle='#28475b'
  for(let i=0;i<4;i++) g.fillRect(7+i*3,5,1,2)
  shape('#305568', [19,-6,12,-13,12,-16,22,-14,35,-5,30,-3])
  shape('#86a7a7', [14,-15,21,-13,31,-6,26,-7,20,-11])
  shape('#df9251', [15,-15,20,-14,25,-10,22,-11])
  g.fillStyle='#dbb278';g.fillRect(62,3,6,1);g.fillRect(83,4,8,1)
  g.fillStyle='#568595';g.fillRect(70,2,8,1);g.fillRect(32,0,4,1)
  g.fillStyle='#edc98b';g.fillRect(6,21,2,1)
  return c
}

export function drawJetTrails(c,length) {
  // The two exhausts stay attached to the nozzles on the profile sprite.
  for(const offset of [-6,8]){
    const trail=c.createLinearGradient(-length,0,-39,0);
    trail.addColorStop(0,'#53adff00');trail.addColorStop(.7,'#5bcaff5c');trail.addColorStop(1,'#b8ffff');
    c.fillStyle=trail;c.beginPath();c.moveTo(-length,offset-1);c.lineTo(-38,offset-1.6);
    c.lineTo(-38,offset+1.6);c.lineTo(-length,offset+1);c.fill();
  }
}

export function drawHero(ctx, x, y, scale = 1, t = 0) {
  const frame = Math.floor(Math.abs(t) * 12) % 4
  if (!ships[frame]) ships[frame] = jet(frame)
  ctx.save()
  ctx.imageSmoothingEnabled = true
  ctx.drawImage(ships[frame], x - 101 * scale, y - 32 * scale, 170 * scale, 66 * scale)
  ctx.restore()
}
