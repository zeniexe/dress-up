// Two real 3D mannequins, one 3D garment per clothing type, and a piece's own flat photos wrapped on it.
// A piece is {name, kind, front, back}. front and back are pictures of the garment laid out the way masks/ shows.
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
export const SLOT = {
  tee: 'top',
  tank: 'top',
  long: 'top',
  hoodie: 'top',
  zip: 'top',
  comp: 'under',
  shorts: 'bottom',
  sweats: 'bottom',
  socks: 'socks',
  beanie: 'hat',
  duffel: 'bag',
};
export const kindOf = (p) => p.kind;
const pick = (p, v) => p[v] && { u: p[v] };
export const canWear = (p) => {
  const k = kindOf(p);
  return k && p.front ? k : null;
};
let files;
const getFit = () =>
  files ||
  (files = (async () => {
    const J = (u) => fetch(u).then((r) => r.json()),
      B = (u) => fetch(u).then((r) => r.arrayBuffer());
    const [man, bin, wman, wbin] = await Promise.all([
      J('data/fit.json'),
      B('data/fit.bin'),
      J('data/fitf.json'),
      B('data/fitf.bin'),
    ]);
    return { man, bin, wman, wbin };
  })().catch((e) => {
    files = null;
    throw e;
  }));
const geo = (pos, idx, uv) => {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3));
  if (uv) g.setAttribute('uv', new T.BufferAttribute(uv, 2));
  g.setIndex(new T.BufferAttribute(idx, 1));
  g.computeVertexNormals();
  return g;
};
export async function bodyGeo(her) {
  const { man, bin, wman, wbin } = await getFit(),
    b = man.body,
    p = her ? new Float32Array(wbin, wman.body[0], wman.body[1]) : new Float32Array(bin, b.pos[0], b.pos[1]);
  return geo(p.slice(), new Uint16Array(bin, b.idx[0], b.idx[1]).slice());
}
const tex = new Map(),
  pic = (u) =>
    new Promise((y, n) => {
      const i = new Image();
      i.onload = () => y(i);
      i.onerror = () => n(Error('picture'));
      i.crossOrigin = 'anonymous';
      i.src = u;
    });
// cut the backdrop out of the photo and let the cloth colour run past its own edge, so no backdrop ever shows
const load = (u, m) => {
  const k = u + m;
  if (!tex.has(k))
    tex.set(
      k,
      (async () => {
        const [i, a] = await Promise.all([pic(u), pic('masks/' + m + '.png')]),
          N = 1024,
          mk = () => {
            const c = document.createElement('canvas');
            c.width = c.height = N;
            return c.getContext('2d');
          },
          A = mk(),
          B = mk();
        A.drawImage(i, 0, 0, N, N);
        A.globalCompositeOperation = 'destination-in';
        A.drawImage(a, 0, 0, N, N);
        B.drawImage(A.canvas, 0, 0);
        B.globalCompositeOperation = 'destination-over';
        for (const f of [3, 8, 20, 50]) {
          B.filter = `blur(${f}px)`;
          for (let q = 0; q < 5; q++) B.drawImage(A.canvas, 0, 0);
        }
        B.filter = 'none';
        B.fillStyle = '#19191b';
        B.fillRect(0, 0, N, N);
        const t = new T.CanvasTexture(B.canvas);
        t.colorSpace = T.SRGBColorSpace;
        t.flipY = false;
        t.anisotropy = 8;
        return t;
      })().catch((e) => {
        tex.delete(k);
        throw e;
      }),
    );
  return tex.get(k);
};
// the photos already carry their folds and shading, so light only shapes them
const cloth = (t, o = {}) => {
  const m = new T.MeshStandardMaterial({
    map: t,
    roughness: 0.92,
    metalness: 0,
    side: T.DoubleSide,
    envMapIntensity: 0.5,
  });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vZ;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvZ=abs(normal.z);');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vZ;')
      .replace(
        '#include <map_fragment>',
        'vec4 tx=texture2D(map,vMapUv,4.5*(1.-smoothstep(.08,.5,vZ)));diffuseColor*=tx;',
      )
      .replace(
        '#include <opaque_fragment>',
        `float up=.5+.5*dot(normal,normalize(vec3(.35,.55,.75)));vec3 ph=diffuseColor.rgb*(${o.gain || '1.0'}*(.62+.75*up));outgoingLight=mix(ph,outgoingLight*1.1,.2);if(!gl_FrontFacing)outgoingLight=diffuseColor.rgb*.34;\n#include <opaque_fragment>`,
      );
  };
  return m;
};
// One figure: him or her. Her clothes are the same pieces, shaped to her body.
export async function makeFigure(her) {
  const { man, bin, wman, wbin } = await getFit(),
    F = (a) => new Float32Array(bin, a[0], a[1]),
    I = (a) => new Uint16Array(bin, a[0], a[1]),
    W = (a) => new Float32Array(wbin, a[0], a[1]);
  const G = new T.Group(),
    NECK = her ? 1.574 : 1.532,
    CY = her ? 1.53 : 1.47,
    CZ = her ? 0.094 : 0.106,
    U = { cut: { value: 9 } },
    b = man.body,
    bp = her ? W(wman.body) : F(b.pos),
    bg = geo(bp, I(b.idx)),
    bits = F(b.bits),
    hide = new Float32Array(bits.length);
  bg.setAttribute('hide', new T.BufferAttribute(hide, 1));
  // The body hides only where cloth covers it, so nothing pokes through
  const skin = new T.MeshPhysicalMaterial({
    color: 0x0b0b0c,
    roughness: 0.3,
    metalness: 0.25,
    clearcoat: 0.55,
    clearcoatRoughness: 0.24,
    side: T.DoubleSide,
  });
  skin.onBeforeCompile = (s) => {
    s.uniforms.cut = U.cut;
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float hide;varying float vH;varying vec3 vO;',
      )
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvH=hide;vO=position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vH;varying vec3 vO;uniform float cut;')
      .replace(
        'void main() {',
        `void main() {\nif(vH>.98||vO.y>cut||(cut<5.&&vO.y>${CY.toFixed(3)}&&vO.z>${CZ.toFixed(3)}))discard;`,
      );
  };
  skin.customProgramCacheKey = () => 'skin' + her;
  const body = new T.Mesh(bg, skin);
  body.castShadow = body.receiveShadow = true;
  G.add(body);
  // flat cap where the neck ends
  const ring = [];
  for (let i = 0; i < bp.length; i += 3)
    if (Math.abs(bp[i + 1] - NECK) < 0.012 && Math.abs(bp[i]) < 0.075 && bp[i + 2] < CZ)
      ring.push([bp[i], bp[i + 2]]);
  const mx = Math.max(...ring.map((r) => Math.abs(r[0]))),
    z0 = Math.min(...ring.map((r) => r[1])),
    z1 = Math.max(...ring.map((r) => r[1]));
  const cap = new T.Mesh(
    new T.CircleGeometry(1, 64),
    new T.MeshPhysicalMaterial({ color: 0x17171a, roughness: 0.35, metalness: 0.5 }),
  );
  cap.rotation.x = -Math.PI / 2;
  cap.scale.set(mx * 0.985, ((z1 - z0) / 2) * 0.985, 1);
  cap.position.set(0, NECK - 0.0008, (z0 + z1) / 2);
  G.add(cap);
  const GE = {},
    shape = (k) => {
      if (!GE[k]) {
        GE[k] = {};
        for (const q in man.types[k].parts) {
          const p = man.types[k].parts[q];
          GE[k][q] = geo(her && wman.types[k] ? W(wman.types[k][q]) : F(p.pos), I(p.idx), F(p.uv));
        }
      }
      return GE[k];
    };
  const on = {};
  let head = false,
    tick = 0;
  function cover() {
    let bit = 0;
    for (const s in on) {
      const t = man.types[on[s].kind];
      if (t) bit |= 1 << t.bit;
    }
    for (let i = 0; i < bits.length; i++) hide[i] = bits[i] & bit ? 1 : 0;
    bg.attributes.hide.needsUpdate = true;
    const h = head || !!on.hat;
    U.cut.value = h ? 9 : NECK;
    cap.visible = !h;
  }
  function off(slot) {
    const o = on[slot];
    if (!o) return;
    G.remove(o.g);
    o.g.traverse((m) => m.material?.dispose?.());
    delete on[slot];
    cover();
  }
  async function wear(p) {
    const k = canWear(p);
    if (!k) return null;
    const slot = SLOT[k],
      id = ++tick,
      f = pick(p, 'front'),
      bk = pick(p, 'back') || f;
    const [tf, tb] = await Promise.all([
      load(f.u, k + (k === 'socks' ? '-side' : '-front')),
      load(bk.u, k + (k === 'socks' ? '-side' : bk === f ? '-front' : '-back')),
    ]);
    if (on[slot] && on[slot].id > id) return k;
    off(slot);
    const g = new T.Group(),
      S = shape(k);
    for (const q in S) {
      const m = new T.Mesh(
        S[q],
        cloth(q === 'back' && slot !== 'hat' && slot !== 'bag' ? tb : tf, q === 'in' ? { gain: '.8' } : {}),
      );
      m.castShadow = q !== 'in';
      m.receiveShadow = true;
      g.add(m);
    }
    if (slot === 'bag') {
      g.position.set(0.6, 0, 0.16);
      g.rotation.y = -0.5;
    }
    G.add(g);
    on[slot] = { g, kind: k, p, id };
    cover();
    return k;
  }
  cover();
  return {
    G,
    on,
    wear,
    off,
    head: (v) => {
      head = v;
      cover();
      return head;
    },
    hasHead: () => head,
    strip() {
      for (const s of Object.keys(on)) off(s);
    },
  };
}
const stand = () => {
  const g = new T.Group(),
    st = new T.Mesh(
      new T.CylinderGeometry(0.78, 0.82, 0.07, 96),
      new T.MeshPhysicalMaterial({ color: 0x120c0d, roughness: 0.86, metalness: 0.1 }),
    );
  st.position.y = -0.036;
  st.receiveShadow = true;
  const rg = new T.Mesh(
    new T.TorusGeometry(0.79, 0.006, 10, 128),
    new T.MeshBasicMaterial({ color: 0xa9ddf6 }),
  );
  rg.rotation.x = Math.PI / 2;
  rg.position.y = -0.004;
  g.add(st, rg);
  return g;
};
export async function makeRoom(canvas, { shadow = true } = {}) {
  const R = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  let pr = Math.min(2, devicePixelRatio);
  R.setPixelRatio(pr);
  R.toneMapping = T.ACESFilmicToneMapping;
  R.toneMappingExposure = 1.05;
  R.shadowMap.enabled = shadow;
  R.shadowMap.type = T.PCFSoftShadowMap;
  const S = new T.Scene(),
    C = new T.PerspectiveCamera(27, 1, 0.05, 30);
  C.position.set(0.9, 1.2, 5);
  const O = new OrbitControls(C, canvas);
  O.target.set(0, 0.8, 0);
  O.enableDamping = true;
  O.dampingFactor = 0.07;
  O.minDistance = 0.7;
  O.maxDistance = 8;
  O.maxPolarAngle = 1.72;
  O.enablePan = false;
  const pm = new T.PMREMGenerator(R);
  S.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  S.environmentIntensity = 0.42;
  const L = (c, i, x, y, z) => {
    const l = new T.DirectionalLight(c, i);
    l.position.set(x, y, z);
    S.add(l);
    return l;
  };
  const key = L(0xf1f8ff, 1.9, 1.8, 3.2, 2.6);
  L(0x4fb0ea, 2.2, -2.6, 1.7, -2.2);
  L(0xbfd0ff, 1.3, 2.5, 2, -2.6);
  if (shadow) {
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -1.3, right: 1.3, top: 2, bottom: -1.2, near: 0.5, far: 8 });
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.012;
  }
  const st = stand(),
    st2 = stand();
  S.add(st, st2);
  const fig = {};
  let who = 'him',
    act = 'him';
  const get = async (k) => {
    if (!fig[k]) {
      fig[k] = await makeFigure(k === 'her');
      S.add(fig[k].G);
      lay();
    }
    return fig[k];
  };
  function lay() {
    const two = who === 'both';
    for (const k of ['him', 'her']) {
      const f = fig[k];
      if (!f) continue;
      f.G.visible = two || who === k;
      f.G.position.x = two ? (k === 'him' ? -0.62 : 0.62) : 0;
    }
    st.position.x = two ? -0.62 : 0;
    st.scale.setScalar(two ? 0.76 : 1);
    st2.visible = two;
    st2.position.x = 0.62;
    st2.scale.setScalar(0.76);
  }
  await get('him');
  lay();
  const A = () => fig[act] || fig.him;
  let turn = true;
  const view = { front: [0.25, 1.15, 5], back: [-0.25, 1.15, -5], side: [5, 1.15, 0.2] };
  let to = null;
  function look(v) {
    to = new T.Vector3(...view[v]);
    turn = false;
  }
  function size() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    R.setSize(w, h, false);
    C.aspect = w / h;
    C.updateProjectionMatrix();
  }
  let run = false,
    last = 0;
  function frame(t) {
    if (!run) return;
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    if (to) {
      const k = 1 - Math.exp(-dt * 6),
        a = new T.Spherical().setFromVector3(C.position.clone().sub(O.target)),
        b = new T.Spherical().setFromVector3(to.clone().sub(O.target));
      let d = b.theta - a.theta;
      d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
      a.theta += d * k;
      a.phi += (b.phi - a.phi) * k;
      a.radius += (b.radius - a.radius) * k;
      C.position.setFromSpherical(a).add(O.target);
      if (Math.abs(d) < 0.01 && Math.abs(b.radius - a.radius) < 0.02) to = null;
    }
    O.autoRotate = turn;
    O.autoRotateSpeed = 1.6;
    O.update();
    R.render(S, C);
  }
  O.addEventListener('start', () => {
    turn = false;
    to = null;
  });
  return {
    wear: (p) => A().wear(p),
    off: (k) => A().off(k),
    get on() {
      return A().on;
    },
    look,
    size,
    scene: S,
    figure: get,
    who: () => who,
    act: () => act,
    async show(w, a) {
      who = w;
      act = w === 'both' ? a || act : w;
      await get(act);
      if (w === 'both') {
        await get('him');
        await get('her');
      }
      lay();
      const r = w === 'both' ? 6.9 : 5,
        v = C.position.clone().sub(O.target);
      C.position.copy(v.setLength(r).add(O.target));
    },
    res(z) {
      const v = Math.max(0.5, Math.min(2, Math.round(devicePixelRatio * z * 4) / 4));
      if (v !== pr) {
        pr = v;
        R.setPixelRatio(v);
        size();
      }
    },
    start() {
      if (!run) {
        run = true;
        last = performance.now();
        size();
        requestAnimationFrame(frame);
      }
    },
    stop() {
      run = false;
    },
    spin: (v) => {
      if (v != null) turn = v;
      return turn;
    },
    head: (v) => {
      for (const k in fig) fig[k].head(v);
      return v;
    },
    hasHead: () => A().hasHead(),
    shot() {
      R.render(S, C);
      return canvas.toDataURL('image/png');
    },
    once() {
      size();
      R.render(S, C);
    },
    cam: C,
    ctl: O,
    strip() {
      A().strip();
    },
  };
}
