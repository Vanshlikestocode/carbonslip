"use client";
import { useEffect, useRef } from "react";

/** A bolt whose glowing length, from the head, is the plant's own share of its emissions. Decorative: the legend says it in text. */
export default function Bolt({ share }: { share: number }) {
  const box = useRef<HTMLDivElement>(null);
  const setShare = useRef<((s: number) => void) | null>(null);
  const latest = useRef(share);

  useEffect(() => {
    latest.current = share;
    setShare.current?.(share);
  }, [share]);

  useEffect(() => {
    const el = box.current!;
    let gone = false;
    let stop = () => {};
    (async () => {
      const [THREE, { RoomEnvironment }, { animate }] = await Promise.all([
        import("three"), import("three/examples/jsm/environments/RoomEnvironment.js"), import("animejs"),
      ]);
      if (gone) return;
      let renderer: InstanceType<typeof THREE.WebGLRenderer>;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      } catch {
        return; // no WebGL: the legend still carries the figures
      }
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      el.append(renderer.domElement);
      const scene = new THREE.Scene();
      const pm = new THREE.PMREMGenerator(renderer);
      scene.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture;
      const key = new THREE.DirectionalLight(0xfff1cf, 2.6);
      key.position.set(-4, 6, 5);
      scene.add(key);
      const camera = new THREE.PerspectiveCamera(22, 1, 0.1, 100);

      const LEN = 9, HEAD = 1.15, R = 0.82, PITCH = 0.2;
      const uHot = { value: 0 };
      const mat = new THREE.MeshStandardMaterial({ color: 0x41586a, metalness: 0.92, roughness: 0.34 });
      mat.onBeforeCompile = (s) => {
        s.uniforms.uHot = uHot;
        s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying float vAxis;").replace("#include <begin_vertex>", `#include <begin_vertex>\nvAxis = position.x + ${(LEN / 2).toFixed(2)};`);
        s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vAxis; uniform float uHot;")
          .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
            float hot = 1.0 - smoothstep(uHot - 0.06, uHot + 0.05, vAxis);
            float straw = (1.0 - smoothstep(uHot, uHot + 0.9, vAxis)) * (1.0 - hot);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.50, 0.30, 0.12), straw * 0.75);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.10, 0.015, 0.0), hot);
            totalEmissiveRadiance += vec3(1.5, 0.16, 0.01) * hot;`);
      };
      const bolt = new THREE.Group();
      const hex = new THREE.Shape();
      for (let i = 0; i < 6; i++) hex[i ? "lineTo" : "moveTo"](1.5 * Math.cos((i * Math.PI) / 3), 1.5 * Math.sin((i * Math.PI) / 3));
      const head = new THREE.ExtrudeGeometry(hex, { depth: HEAD - 0.24, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 4 });
      head.translate(0, 0, 0.12).rotateY(Math.PI / 2).translate(-LEN / 2, 0, 0);
      bolt.add(new THREE.Mesh(head, mat));
      // Shank: plain, then a real helical thread, then a chamfered tip.
      const NX = 620, NA = 72, x0 = -LEN / 2 + HEAD - 0.05, x1 = LEN / 2, thread = x0 + 2.4;
      const pos: number[] = [], idx: number[] = [];
      for (let i = 0; i <= NX; i++) for (let j = 0; j <= NA; j++) {
        const x = x0 + ((x1 - x0) * i) / NX, a = (j / NA) * Math.PI * 2;
        const phase = (((x / PITCH - j / NA) % 1) + 1) % 1;
        const cut = x > thread ? (1 - Math.abs(phase * 2 - 1)) * 0.11 * Math.min(1, (x - thread) / 0.25) : 0;
        const tip = Math.max(0, x - (x1 - 0.22)) * 0.9;
        const r = R - cut - tip;
        pos.push(x, r * Math.cos(a), r * Math.sin(a));
        if (i < NX && j < NA) { const p = i * (NA + 1) + j, q = p + NA + 1; idx.push(p, p + 1, q, q, p + 1, q + 1); }
      }
      const shank = new THREE.BufferGeometry();
      shank.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      shank.setIndex(idx);
      shank.computeVertexNormals();
      mat.side = THREE.DoubleSide;
      bolt.add(new THREE.Mesh(shank, mat));
      const end = new THREE.CircleGeometry(R - 0.2, 48).rotateY(Math.PI / 2).translate(x1, 0, 0);
      bolt.add(new THREE.Mesh(end, mat));
      bolt.rotation.set(0.35, 0.45, 0.08, "ZYX"); // spin about its own axis, head end towards us
      scene.add(bolt);

      const draw = () => renderer.render(scene, camera);
      const size = () => {
        const { clientWidth: w, clientHeight: h } = el;
        if (!w || !h) return;
        renderer.setSize(w, h);
        camera.aspect = w / h;
        camera.position.z = Math.max(9.9 / (2 * Math.tan((11 * Math.PI) / 180) * camera.aspect), 12.5);
        camera.updateProjectionMatrix();
        draw();
      };
      const ro = new ResizeObserver(size);
      ro.observe(el);
      size();
      let heat: { cancel(): unknown } | null = null;
      setShare.current = (s) => {
        heat?.cancel();
        const to = s * LEN;
        if (still) { uHot.value = to; draw(); } else heat = animate(uHot, { value: to, duration: 900, ease: "outQuart", onUpdate: draw });
      };
      setShare.current(latest.current);
      const turn = still ? null : animate(bolt.rotation, { x: [-3.2, 0.35], duration: 2200, ease: "outExpo", onUpdate: draw });
      stop = () => {
        turn?.cancel(); heat?.cancel(); ro.disconnect(); setShare.current = null;
        head.dispose(); shank.dispose(); end.dispose(); mat.dispose(); pm.dispose(); renderer.dispose(); renderer.domElement.remove();
      };
    })().catch(() => {});
    return () => { gone = true; stop(); };
  }, []);

  return <div className="bolt" ref={box} aria-hidden="true" />;
}
