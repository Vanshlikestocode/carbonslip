import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Part } from "@/lib/trial";

export type Show = { part: Part; gap: number; own: number; guess: number; real: number; field: string; weigh: Weigh | null };
/** The answer: a verifier's bill on one pan, what proof saves on the other. */
export type Weigh = { saving: number; cost: number };
export type Scene = { show(x: Show): void; scroll(q: number): void; hit(): void; dispose(): void };

const N = 150; // parts in the two piles
const TORCH = 10; // recent spots the pointer has heated
export const EUR_EACH = 12; // one part in a pile stands for this much of the fee on a tonne
const FIELDS = ["#eab531", "#a8481a", "#5c1b4c", "#33206b", "#05697a"]; // straw, bronze, plum, violet, peacock: steel's own order
const smooth = THREE.MathUtils.smoothstep;
const lerp = THREE.MathUtils.lerp;

/** Oxide film in nm for a gap in EUR per tonne: straw when proving it loses, peacock when it saves. */
const oxide = (gap: number) => lerp(27, 69, smooth(gap, -70, 90));

/* ---- the parts ---- */
function polygon(sides: number, r: number, turn = 0) {
  const s = new THREE.Shape();
  for (let i = 0; i < sides; i++) s[i ? "lineTo" : "moveTo"](r * Math.cos((i / sides) * 2 * Math.PI + turn), r * Math.sin((i / sides) * 2 * Math.PI + turn));
  return s;
}
function disc(r: number) {
  const s = new THREE.Shape();
  s.absarc(0, 0, r, 0, Math.PI * 2, false);
  return s;
}
function hole(x: number, y: number, r: number) {
  const p = new THREE.Path();
  p.absarc(x, y, r, 0, Math.PI * 2, true);
  return p;
}
function block(shape: THREE.Shape, depth: number, x: number, fine: boolean, bevel = 0.14) {
  return new THREE.ExtrudeGeometry(shape, { depth: depth - bevel * 2, bevelSize: bevel, bevelThickness: bevel, bevelSegments: fine ? 6 : 2, curveSegments: fine ? 48 : 18 })
    .translate(0, 0, bevel).rotateY(Math.PI / 2).translate(x, 0, 0);
}
/** A turned shaft with a real helical thread. */
function shaft(x0: number, x1: number, radius: (x: number) => number, thread: number, pitch: number, depth: number, fine: boolean) {
  const NX = fine ? 560 : 60, NA = fine ? 80 : 14;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= NX; i++) for (let j = 0; j <= NA; j++) {
    const x = x0 + ((x1 - x0) * i) / NX, a = (j / NA) * Math.PI * 2;
    const phase = (((x / pitch - j / NA) % 1) + 1) % 1;
    const cut = fine && x > thread ? (1 - Math.abs(phase * 2 - 1)) * depth * Math.min(1, (x - thread) / 0.25) : 0;
    const r = Math.max(0.001, radius(x) - cut);
    pos.push(x, r * Math.cos(a), r * Math.sin(a));
    uv.push(0, 0);
    if (i < NX && j < NA) { const p = i * (NA + 1) + j, q = p + NA + 1; idx.push(p, p + 1, q, q, p + 1, q + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
function build(part: Part, fine: boolean) {
  let bits: THREE.BufferGeometry[];
  if (part === "bolt") bits = [block(polygon(6, 1.55), 1.2, -4.5, fine), shaft(-3.4, 4.5, (x) => 0.84 - Math.max(0, x - 4.25) * 0.9, -0.9, 0.2, 0.11, fine), new THREE.CircleGeometry(0.62, 32).rotateY(Math.PI / 2).translate(4.5, 0, 0)];
  else if (part === "screw") bits = [block(polygon(4, 1.75, Math.PI / 4), 0.9, -4.5, fine), shaft(-3.7, 4.6, (x) => (x > 2.9 ? 0.8 * (1 - (x - 2.9) / 1.72) : 0.8), -1.4, 0.46, 0.22, fine)];
  else if (part === "nut") {
    const s = polygon(6, 3.5);
    s.holes.push(hole(0, 0, 1.75));
    bits = [block(s, 2.9, -1.45, fine, 0.26)];
    if (fine) for (let i = 0; i < 9; i++) bits.push(new THREE.TorusGeometry(1.6, 0.13, 8, 64).rotateY(Math.PI / 2).translate(-1.15 + i * 0.29, 0, 0));
  } else {
    const plate = disc(3.5), hub = disc(1.8);
    plate.holes.push(hole(0, 0, 1.15), ...[0, 1, 2, 3, 4, 5].map((i) => hole(2.65 * Math.cos((i * Math.PI) / 3), 2.65 * Math.sin((i * Math.PI) / 3), 0.4)));
    hub.holes.push(hole(0, 0, 1.15));
    bits = [block(plate, 1, 0.2, fine, 0.16), block(hub, 2.4, -1.7, fine, 0.2)];
  }
  const g = mergeGeometries(bits.map((b) => (b.index ? b.toNonIndexed() : b)))!;
  g.clearGroups();
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!;
  const p = g.attributes.position;
  g.setAttribute("along", new THREE.Float32BufferAttribute(Array.from({ length: p.count }, (_, i) => (p.getX(i) - min.x) / (max.x - min.x)), 1));
  return g;
}

/* ---- the metal: thin-film interference, so the colours come in the order hot steel really shows them ---- */
const NOISE = /* glsl */ `
float h3(vec3 p){ p = fract(p*.3183+.1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ return .5*n3(p)+.25*n3(p*2.1)+.125*n3(p*4.3)+.0625*n3(p*8.7); }
vec3 temper(float nm){ vec3 c = .5+.5*cos(12.566*2.6*nm/vec3(650.,540.,450.)); return max(vec3(0.), mix(vec3(dot(c,vec3(.3,.5,.2))),c,1.25)); }`;

function metal(uniforms: Record<string, { value: unknown }>, swarm: boolean) {
  const m = new THREE.MeshPhysicalMaterial({ metalness: 1, roughness: 0.27, side: THREE.DoubleSide, clearcoat: 0.35, clearcoatRoughness: 0.25 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\nattribute float along; varying float vA; varying vec3 vP; ${swarm ? "attribute vec2 look; varying vec2 vLook;" : ""}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\nvA = along; vP = position; ${swarm ? "vLook = look;" : ""}`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying float vA; varying vec3 vP; uniform float uOxide, uHot, uGlow, uTime; uniform vec4 uTorch[${TORCH}]; ${swarm ? "varying vec2 vLook;" : ""}\n${NOISE}`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        float grain = n3(vec3(vP.x*3., vP.y*26., vP.z*26.));
        roughnessFactor = clamp(roughnessFactor + (grain-.5)*.16 + (fbm(vP*1.7)-.4)*.2, .12, .7);`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float cloud = fbm(vP*.75+3.) - .45;
        ${swarm ? "float nm = vLook.x + cloud*16. - vA*8.; float heat = 0.; float hot = vLook.y;" : `
        float heat = 0.;
        for (int i=0;i<${TORCH};i++) { vec3 d = vP - uTorch[i].xyz; heat += uTorch[i].w*exp(-dot(d,d)*.9); }
        heat = min(heat, 1.25);
        float nm = uOxide + cloud*17. + (.5-vA)*13. + heat*34.;
        float edge = vA + (fbm(vP*2.2)-.45)*.05;
        float hot = (1.-smoothstep(uHot-.025, uHot+.02, edge))*uGlow;
        nm += exp(-max(0., edge-uHot)*9.)*26.*uGlow;`}
        float cosT = abs(dot(normalize(vViewPosition), normalize(vNormal)));
        vec3 film = temper(nm*mix(.86, 1., cosT));
        diffuseColor.rgb = film*.84 + .13;
        float burn = max(hot, smoothstep(.55, 1.25, heat)*.8);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.06,.008,0.), burn);
        float crawl = .72 + .56*fbm(vP*1.5 + vec3(uTime*.35, 0., uTime*.2));
        totalEmissiveRadiance += mix(vec3(.75,.05,.0), vec3(1.5,.36,.02), smoothstep(.75,1.15,crawl))*burn*crawl;`);
  };
  m.customProgramCacheKey = () => (swarm ? "swarm" : "hero");
  return m;
}

/** Studio lights, for the metal to reflect. */
function studio() {
  const s = new THREE.Scene();
  s.background = new THREE.Color("#2a1830");
  const box = (w: number, h: number, x: number, y: number, z: number, c: string, power: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  box(14, 4, 0, 9, 4, "#fff6e2", 9);
  box(2.2, 14, -10, 1, 5, "#ffe3b0", 7);
  box(1.6, 12, 10, 2, 2, "#bfefff", 6);
  box(10, 1.2, 3, -8, 5, "#ffb43c", 4);
  box(11, 6, 0, 2, 13, "#fff4e0", 3);
  return s;
}

/* ---- where the big part is at each stage ---- */
type Pose = { p: [number, number, number]; r: [number, number, number]; s: number };
const POSES: Record<"wide" | "tall", Pose[]> = {
  wide: [
    { p: [5.6, 1.5, 0], r: [0.2, 2.6, 0.42], s: 1.42 },
    { p: [1.6, -2.1, 3], r: [1.4, 2.16, 0.18], s: 2.35 },
    { p: [0, 22, -10], r: [4, 1.6, 0.6], s: 1.2 },
    { p: [6.4, 1.4, 0], r: [0.2, 2.6, 0.5], s: 1.2 },
  ],
  tall: [
    { p: [0.1, 0.45, 0], r: [0.2, 2.6, 0.42], s: 0.56 },
    { p: [-0.9, 2.4, 2], r: [1.4, 2.2, 0.4], s: 1.35 },
    { p: [0, 22, -10], r: [4, 1.6, 0.6], s: 0.8 },
    { p: [0, 4.3, 0], r: [0.2, 2.6, 0.3], s: 0.5 },
  ],
};

/** A shop-floor balance. The beam swings on its own; the pans hang level from it. */
const ARM = 3.7, HANG = 4.4, PAN = 2.5;
function balance() {
  const steel = new THREE.MeshPhysicalMaterial({ color: "#cdbfd0", metalness: 1, roughness: 0.28, clearcoat: 0.4, side: THREE.DoubleSide });
  const brass = new THREE.MeshPhysicalMaterial({ color: "#e0a63a", metalness: 1, roughness: 0.3, clearcoat: 0.4 });
  const turned = (pts: [number, number][], m: THREE.Material) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 72), m);
  const group = new THREE.Group(), beam = new THREE.Group();
  group.add(turned([[0, -4.9], [2.6, -4.9], [2.7, -4.7], [2.6, -4.45], [1.2, -4.2], [0.42, -3.7], [0.28, -2.8], [0.24, 2.4], [0.4, 2.6], [0.28, 2.8], [0.2, 3.5], [0.34, 3.7], [0.28, 3.95], [0, 4.05]], steel));
  const arm = new THREE.Shape();
  arm.moveTo(-ARM - 0.2, -0.1);
  arm.lineTo(-ARM - 0.2, 0.12);
  arm.quadraticCurveTo(-1.6, 0.16, 0, 0.62);
  arm.quadraticCurveTo(1.6, 0.16, ARM + 0.2, 0.12);
  arm.lineTo(ARM + 0.2, -0.1);
  arm.quadraticCurveTo(0, -0.42, -ARM - 0.2, -0.1);
  for (const x of [-1.3, 1.3]) arm.holes.push(hole(x, 0.02, 0.16));
  const needle = new THREE.Mesh(new THREE.ConeGeometry(0.09, 2.6, 12).rotateX(Math.PI).translate(0, -1.4, 0.5), brass);
  beam.add(new THREE.Mesh(new THREE.ExtrudeGeometry(arm, { depth: 0.26, bevelSize: 0.05, bevelThickness: 0.05, curveSegments: 24 }).translate(0, 0, 0.24), steel), new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.5, 6).rotateX(Math.PI / 2).translate(0, 0.12, 0.5), brass), needle);
  beam.position.y = 3.1;
  group.add(beam);
  const pans = [-1, 1].map(() => {
    const pan = new THREE.Group();
    pan.add(turned([[0, 0], [1.7, 0.03], [PAN, 0.42], [PAN + 0.06, 0.5], [PAN - 0.06, 0.5], [1.68, 0.12], [0, 0.09]], steel));
    for (let i = 0; i < 3; i++) {
      const th = (i * 2 * Math.PI) / 3 + 0.5, foot = new THREE.Vector3(Math.cos(th) * PAN, 0.46, Math.sin(th) * PAN), top = new THREE.Vector3(0, HANG, 0);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, foot.distanceTo(top), 8), steel);
      rod.position.copy(foot).lerp(top, 0.5);
      rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), top.clone().sub(foot).normalize());
      pan.add(rod);
    }
    group.add(pan);
    return pan;
  });
  const bill = turned([[0, 0], [1.15, 0], [1.22, 0.08], [1.22, 1.35], [1.1, 1.5], [0.42, 1.62], [0.3, 1.85], [0.52, 2.08], [0.5, 2.35], [0, 2.5]], brass);
  bill.position.y = 0.1;
  pans[0].add(bill);
  group.visible = false;
  return { group, beam, pans, mats: [steel, brass] };
}

export function createScene(el: HTMLElement, still: boolean): Scene {
  const renderer = new THREE.WebGLRenderer({ powerPreference: "high-performance" });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  el.append(renderer.domElement);
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  const room = pm.fromScene(studio(), 0.02);
  scene.environment = room.texture;
  const key = new THREE.DirectionalLight("#fff0d0", 1.6);
  key.position.set(-5, 8, 9);
  scene.add(key);
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 200);

  // The page itself is a sheet of brushed, tinted steel.
  const bg = { uField: { value: new THREE.Color(FIELDS[0]) }, uTime: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uBloom: { value: 0 }, uMouse: { value: new THREE.Vector2() } };
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: bg, depthTest: false, depthWrite: false,
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 1., 1.); }",
    fragmentShader: `varying vec2 vUv; uniform vec3 uField; uniform float uTime, uBloom; uniform vec2 uRes, uMouse; ${NOISE}
      void main(){ float asp = uRes.x/uRes.y; vec2 p = (vUv-.5)*vec2(asp, 1.);
        float brush = n3(vec3(p.x*3., p.y*520., 1.))*.6 + n3(vec3(p.x*9., p.y*1100., 4.))*.4;
        vec3 w = vec3(p*1.3, uTime*.03); float f = fbm(w + 1.6*fbm(w*1.2 + 4.));
        float s = dot(p - uMouse*vec2(asp,1.)*.5, vec2(.55,.83));
        vec3 c = uField*(.86 + .22*f + .05*(brush-.5) + .12*exp(-s*s*5.));
        float r = length(p); vec3 t = temper(24. + 62.*(1.-smoothstep(.1, 1.15, r + (f-.45)*.55)));
        c = mix(c, c*.35 + t*.42, uBloom*smoothstep(.1,.55,r)*(.55+.45*f));
        gl_FragColor = vec4(c, 1.); }`,
  }));
  sheet.frustumCulled = false;
  sheet.renderOrder = -1;
  scene.add(sheet);

  const uniforms = { uOxide: { value: 66 }, uHot: { value: 0 }, uGlow: { value: 0 }, uTime: bg.uTime, uTorch: { value: Array.from({ length: TORCH }, () => new THREE.Vector4(99, 99, 99, 0)) } };
  const heroMat = metal(uniforms, false), swarmMat = metal(uniforms, true), proxyMat = new THREE.MeshBasicMaterial();
  const look = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2);
  const fine: Partial<Record<Part, THREE.BufferGeometry>> = {}, rough: Partial<Record<Part, THREE.BufferGeometry>> = {};
  const shape = (p: Part) => {
    fine[p] ??= build(p, true);
    rough[p] ??= build(p, false).setAttribute("look", look);
    return [fine[p], rough[p]] as const;
  };
  const [f0, r0] = shape("bolt");
  const rig = new THREE.Group(), hero = new THREE.Mesh(f0, heroMat), proxy = new THREE.Mesh(r0, proxyMat); // the proxy is only for hit-testing
  rig.rotation.order = "ZYX"; // so x is a spin about the part's own axis
  proxy.visible = false;
  rig.add(hero, proxy);
  const swarm = new THREE.InstancedMesh(r0, swarmMat, N);
  swarm.frustumCulled = false;
  const scale = balance();
  scene.add(rig, swarm, scale.group);

  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.32, 0.7, 1.1);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  let now: Show = { part: "bolt", gap: 90, own: 0.04, guess: 400, real: 320, field: FIELDS[4], weigh: null };
  let q = 0, qTo = 0, spin = 0, spinV = still ? 0 : 5, swap = 0, shake = 0;
  let next: Part | null = null, drag: number | null = null;
  let tall = false, dead = false, visible = true, raf = 0, last = 0, torchAt = 0, torchI = 0;
  let nm0 = 66, pileL = 51, pileR = 40, handUntil = 0, handOn = 0, struck = -9;
  let up1 = 0, load = 0, heap = 0, tilt = 0, tiltV = 0; // the balance: risen, seconds loading, pieces on it, its swing
  const hand = new THREE.Vector3(), handTo = new THREE.Vector3(), blow = new THREE.Vector3(), there = new Float32Array(N);
  const mouse = new THREE.Vector2(), eased = new THREE.Vector2();
  const rand = Array.from({ length: N * 4 }, (_, i) => { const x = Math.sin(i * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); });

  const dummy = new THREE.Object3D(), B = new THREE.Vector3();
  const qb = new THREE.Quaternion(), euler = new THREE.Euler();
  function placeSwarm(t: number, settle: number) {
    const cols = tall ? 5 : 6, unit = tall ? 0.47 : 0.9, pitch = 1.1 * unit;
    const stay = 1 - smooth(q, 4.1, 4.8); // at the form they drift off again
    const toPile = smooth(q, 1.25, 1.95) * stay, toLift = smooth(q, 2.3, 2.95), toRing = smooth(q, 3.2, 3.95) * stay;
    const nL = Math.min(N / 2, Math.round(pileL)), nR = Math.min(N / 2, Math.round(pileR));
    const size = unit * (now.part === "bolt" || now.part === "screw" ? 0.37 : 0.165);
    for (let i = 0; i < N; i++) {
      const left = i < N / 2, k = left ? i : i - N / 2, used = k < (left ? nL : nR);
      const a0 = rand[i * 4], a1 = rand[i * 4 + 1], a2 = rand[i * 4 + 2], a3 = rand[i * 4 + 3];
      // At first: drifting far behind the hero.
      const a = a0 * 6.283 + t * 0.03 * (0.5 + a1);
      const back = -14 - a3 * 22, edge = (camera.position.z - back) * 0.249; // how far up the screen reaches at that depth
      dummy.position.set(tall ? Math.cos(a) * 12 : a0 * 24 - 4 + Math.cos(a) * 1.5, (tall ? a2 * 1.1 - 0.3 : a2 * 1.65 - 0.9) * edge + Math.sin(t * 0.3 + a3 * 6) * 0.4, back);
      dummy.quaternion.setFromEuler(euler.set(a0 * 6 + t * 0.12 * (a1 - 0.3), a1 * 6 + t * 0.1, a2 * 6, "XYZ"));
      let s = i % 4 === 0 ? size * (tall ? 1.4 * smooth(q, 0.3, 0.8) : 1) : 0, nm = 30 + a1 * 45, hot = 0;
      // Then: two piles, heads towards us. The pieces one pile has over the other lift off.
      const w = smooth(toPile, a0 * 0.35, 0.65 + a0 * 0.35);
      const extra = used && k >= Math.min(nL, nR);
      if (w > 0) {
        const row = Math.floor(k / cols), c = k % cols;
        const x0 = tall ? (left ? -1.6 : 1.6) : left ? 1.2 : 8.7;
        B.set(x0 + (c - (cols - 1) / 2 + (row % 2 ? 0.25 : -0.25)) * pitch, (tall ? lerp(1.5, -1.2, toLift) : -5.6) + row * pitch * 0.88, 0);
        if (extra) B.add({ x: tall ? 0 : (left ? -0.5 : 0.5) * toLift, y: toLift * ((tall ? 0.8 : 1.5) + Math.sin(t * 1.4 + a0 * 6) * 0.25), z: toLift * 2.6 });
        const u = (there[i] = lerp(there[i], used ? 1 : 0, settle)); // pieces drop on and fly off as the bill changes
        const dx = B.x - hand.x, dy = B.y - hand.y, push = Math.exp(-(dx * dx + dy * dy) / (extra ? 5 : 1.8)) * handOn;
        const age = t - struck, d = Math.hypot(B.x - blow.x, B.y - blow.y) - age * 11;
        const wave = Math.exp(-d * d * 0.9 - age * 1.5) * (extra ? 2 : 1);
        B.z += push * 2.6 + wave * 3 + Math.sin(t * 1.3 + c * 0.7 + row * 0.5) * 0.14;
        B.y += (1 - u) * 7 + wave * (extra ? 2.5 : 0.4);
        hot = Math.max(push * 0.75, Math.min(1, wave * 1.2));
        dummy.position.lerp(B, w);
        dummy.quaternion.slerp(qb.setFromEuler(euler.set(Math.PI / 6 + (extra ? toLift * t * 0.9 : 0) + (push + wave) * 2, Math.PI / 2 + 0.22, 0, "XYZ")), w);
        s = lerp(s, size * u, w);
        nm = lerp(nm, extra ? (left ? lerp(58, 74, toLift) : 30) : left ? 36 : 66, w);
        if (extra && !left) hot = Math.max(hot, toLift * 0.8); // the real number costs more, so it burns
      }
      // Last: an iris of everything, in heat order.
      const z = smooth(toRing, a1 * 0.3, 0.7 + a1 * 0.3);
      if (z > 0) {
        const ring = i % 5, th = (Math.floor(i / 5) / (N / 5)) * 6.283 + (t * 0.06 + toRing * 1.4) * (ring % 2 ? -1 : 1) + ring * 0.12;
        const rad = (tall ? 4 : 7.2) + ring * (tall ? 1.1 : 2);
        dummy.position.lerp(B.set(Math.cos(th) * rad, Math.sin(th) * rad, -ring * 0.9), z);
        dummy.quaternion.slerp(qb.setFromEuler(euler.set(t * 0.4 + a0 * 6, 0, th, "ZYX")), z);
        s = lerp(s, tall ? size * 1.2 : size, z);
        nm = lerp(nm, 28 + ring * 12 + a2 * 5, z);
        hot *= 1 - z;
      }
      // The answer: the visitor's own parts, tipped on to the pan.
      if (up1 > 0.01) {
        const h = Math.min(heap, N), n = Math.floor(Math.sqrt(i)), k0 = smooth(h, i, i + 1) * smooth(load, 0.5 + i * 0.018, 0.95 + i * 0.018);
        const layer = i % 60 < 24 ? 0 : i % 60 < 42 ? 1 : i % 60 < 53 ? 2 : 3, high = layer + Math.floor(i / 60) * 2.2, wide = Math.max(0.35, 1.75 - high * 0.3) * Math.sqrt(a0);
        B.set(Math.cos(i * 2.4) * wide, 0.42 + high * 0.36 + (1 - k0) * 9, Math.sin(i * 2.4) * wide).add(scale.pans[1].position).multiplyScalar(scale.group.scale.x).add(scale.group.position);
        dummy.position.lerp(B, up1);
        dummy.quaternion.slerp(qb.setFromEuler(euler.set(n + a1 * 6, a2 * 6.28, (a3 - 0.5) * 0.9 + (1 - k0) * 5, "YXZ")), up1);
        s = lerp(s, scale.group.scale.x * (now.part === "bolt" || now.part === "screw" ? 0.15 : 0.12) * Math.min(1, k0 * 4), up1);
        nm = lerp(nm, nm0 + (a1 - 0.5) * 30, up1);
        hot = (k0 > 0 ? 1 - smooth(k0, 0.3, 1) : 0) * up1;
      }
      dummy.scale.setScalar(Math.max(s, 0.0001));
      dummy.updateMatrix();
      swarm.setMatrixAt(i, dummy.matrix);
      look.setXY(i, nm, hot);
    }
    swarm.instanceMatrix.needsUpdate = true;
    look.needsUpdate = true;
  }

  const fieldB = new THREE.Color(), bench = new THREE.Color(FIELDS[4]);
  function frame(ms: number) {
    const dt = Math.min(0.05, (ms - last) / 1000 || 0.016);
    last = ms;
    if (!still) bg.uTime.value += dt;
    const t = bg.uTime.value;
    const ease = (rate: number) => (still ? 1 : 1 - Math.exp(-dt * rate));
    q = lerp(q, qTo, ease(7));
    eased.lerp(mouse, ease(5));
    spinV *= Math.exp(-dt * 2.2);
    if (!still) spin += (spinV + 0.14) * dt;
    shake *= Math.exp(-dt * 8);
    nm0 = lerp(nm0, oxide(now.gap), ease(3));
    pileL = lerp(pileL, now.guess / EUR_EACH, ease(7));
    pileR = lerp(pileR, now.real / EUR_EACH, ease(7));
    uniforms.uOxide.value = nm0;
    uniforms.uGlow.value = smooth(q, 0.35, 0.85) * (1 - smooth(q, 1.4, 1.8));
    uniforms.uHot.value = now.own * smooth(q, 0.4, 1) * 1.15 + 0.005;
    for (const v of uniforms.uTorch.value) v.w *= Math.exp(-dt * 1.15);

    if (next) {
      swap = Math.min(1, swap + dt * 5);
      if (still || swap === 1) { const [f, r] = shape(next); hero.geometry = f; proxy.geometry = swarm.geometry = r; next = null; }
    } else swap = Math.max(0, swap - dt * 3.5);
    const poses = POSES[tall ? "tall" : "wide"], at = q > 4 ? 2 + smooth(q, 4.05, 4.95) * 0.999 : Math.min(1.999, Math.max(0, q)), i = Math.floor(at), f = smooth(at - i, 0, 1);
    const a = poses[i], b = poses[i + 1];
    rig.position.set(lerp(a.p[0], b.p[0], f) + eased.x * 0.35, lerp(a.p[1], b.p[1], f) + eased.y * 0.25 + Math.sin(t * 0.8) * 0.12 - shake * 0.5, lerp(a.p[2], b.p[2], f));
    rig.rotation.set(lerp(a.r[0], b.r[0], f) + spin, lerp(a.r[1], b.r[1], f) + eased.x * 0.13, lerp(a.r[2], b.r[2], f) - eased.y * 0.08 + shake * 0.06);
    rig.scale.setScalar(lerp(a.s, b.s, f) * Math.max(0.001, still ? 1 : 1 - swap * swap) * (hero.geometry === fine.nut || hero.geometry === fine.forging ? 0.72 : 1) * (tall ? 1 + 0.5 * smooth(camera.aspect, 0.5, 0.75) * (1 - smooth(q, 0, 1)) : 1));
    hero.visible = q < 2.1 || q > 4;

    hand.lerp(handTo, ease(12));
    handOn = lerp(handOn, performance.now() < handUntil ? 1 : 0, ease(4));
    const w = q > 4.5 ? now.weigh : null;
    up1 = lerp(up1, w ? 1 : 0, ease(w ? 5 : 8));
    if (!w) { load = 0; tilt = tiltV = 0; }
    else {
      load = still ? 99 : load + dt;
      heap = lerp(heap, Math.max(0, Math.min(N, Math.round((w.saving / Math.max(w.cost, 1)) * 24))), ease(8)); // 24 parts balance the bill
      // Until the parts land, the bill has the pan to itself.
      const on = smooth(load, 0.7, 1.6), to = Math.tanh(1.3 * Math.log((w.saving * on + 1) / (w.cost + 1))) * 0.3;
      if (still) tilt = to;
      else for (let k = 0; k < 4; k++) { tiltV += ((to - tilt) * 30 - tiltV * 2.6) * dt / 4; tilt += tiltV * dt / 4; }
    }
    scale.group.visible = up1 > 0.01;
    scale.group.scale.setScalar(tall ? 0.5 : 0.94);
    scale.group.position.set(tall ? 0 : 6.4 + eased.x * 0.3, (tall ? 3.75 : 1.15) - (1 - up1) * 16, tall ? 0 : -1);
    scale.beam.rotation.z = -tilt;
    [-1, 1].forEach((side, k) => scale.pans[k].position.set(side * ARM * Math.cos(tilt), 3.1 - side * ARM * Math.sin(tilt) - HANG, 0.4));
    rig.scale.multiplyScalar(Math.max(0.001, 1 - up1));
    hero.visible &&= up1 < 0.97;
    placeSwarm(t, ease(5));
    const fi = Math.min(4.999, Math.max(0, q)), fa = Math.floor(fi);
    bench.lerp(fieldB.set(now.field), ease(3));
    bg.uField.value.set(FIELDS[fa]).lerp(fa === 4 ? bench : fieldB.set(FIELDS[fa + 1]), smooth(fi - fa, 0.15, 0.85));
    bg.uBloom.value = smooth(q, 3.3, 4) * (1 - smooth(q, 4.1, 4.7)) + (w && w.saving > w.cost ? smooth(load, 1.1, 2) * up1 * 0.5 : 0);
    bg.uMouse.value.copy(eased);
    camera.position.x = eased.x * (0.8 + 6 * smooth(q, 1.5, 2) * (1 - smooth(q, 3.1, 3.5)));
    camera.position.y = eased.y * 0.5;
    camera.lookAt(0, 0, 0);
    composer.render(dt);
  }
  const loop = (ms: number) => {
    raf = 0;
    if (dead || !visible || document.hidden) return;
    frame(ms);
    if (!still) raf = requestAnimationFrame(loop);
  };
  const wake = () => { if (!raf && !dead) { last = performance.now(); raf = requestAnimationFrame(loop); } };

  /* ---- the pointer is a torch; dragging spins the part ---- */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const point = (ev: PointerEvent) => {
    if (still) return;
    const b = el.getBoundingClientRect();
    ndc.set(((ev.clientX - b.left) / b.width) * 2 - 1, 1 - ((ev.clientY - b.top) / b.height) * 2);
    mouse.copy(ndc).clampScalar(-1, 1);
    if (drag !== null) { spinV = THREE.MathUtils.clamp(spinV + (ev.clientY - drag) * 0.035, -14, 14); drag = ev.clientY; }
    if (q > 1.5 && q < 3.6) {
      ray.setFromCamera(ndc, camera);
      ray.ray.at(-ray.ray.origin.z / ray.ray.direction.z, handTo);
      handUntil = performance.now() + 900;
    }
    if (ev.timeStamp - torchAt < 40 || (q > 1.8 && q < 4.4)) return;
    torchAt = ev.timeStamp;
    ray.setFromCamera(ndc, camera);
    proxy.visible = true;
    const at = ray.intersectObject(proxy)[0];
    proxy.visible = false;
    if (!at) return;
    const l = hero.worldToLocal(at.point);
    torchI = (torchI + 1) % TORCH;
    uniforms.uTorch.value[torchI].set(l.x, l.y, l.z, 0.95);
  };
  const down = (ev: PointerEvent) => { drag = ev.clientY; point(ev); if (q > 1.5 && q < 3.6) { blow.copy(handTo); struck = bg.uTime.value; } if (up1 > 0.5 && !still) tiltV += ndc.x > 0.45 ? 1.6 : -1.6; };
  const up = () => { drag = null; };
  const resize = () => {
    const w = el.clientWidth, h = el.clientHeight;
    if (!w || !h) return;
    tall = w / h < 0.9;
    const dpr = Math.min(devicePixelRatio, w > 1600 ? 1.5 : 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h);
    composer.setPixelRatio(dpr);
    composer.setSize(w, h);
    bg.uRes.value.set(w, h);
    camera.aspect = w / h;
    camera.position.z = tall ? 28 : 33 * Math.max(1, 1.5 / camera.aspect);
    camera.updateProjectionMatrix();
    wake();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(el);
  const io = new IntersectionObserver(([x]) => { visible = x.isIntersecting; if (visible) wake(); });
  io.observe(el);
  addEventListener("pointermove", point, { passive: true });
  addEventListener("pointerup", up);
  addEventListener("pointercancel", up);
  el.addEventListener("pointerdown", down);
  document.addEventListener("visibilitychange", wake);
  resize();

  return {
    show(x) { if (x.part !== now.part) next = x.part; now = x; wake(); },
    scroll(x) { qTo = x; wake(); },
    hit() { if (!still) { shake = 1; spinV += 5; } },
    dispose() {
      dead = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      removeEventListener("pointermove", point);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", up);
      el.removeEventListener("pointerdown", down);
      document.removeEventListener("visibilitychange", wake);
      for (const g of [...Object.values(fine), ...Object.values(rough)]) g.dispose();
      for (const m of [heroMat, swarmMat, proxyMat]) m.dispose();
      sheet.geometry.dispose();
      sheet.material.dispose();
      scale.group.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
      for (const m of scale.mats) m.dispose();
      swarm.dispose();
      room.dispose();
      pm.dispose();
      bloom.dispose();
      composer.dispose();
      target.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
