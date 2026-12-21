'use client';

import { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Bloom, EffectComposer, Noise, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';

export interface LoopState {
    /** 0..1 scroll progress along the loop */
    progress: number;
    reduced: boolean;
}

/* ───────────────────────── The path of the galactic stream ───────────────────────── */

const POINTS = [
    [-6, -4, 0],
    [-6, 4, 2],
    [-2, 6.5, 5],
    [4, 5, 3],
    [7, 1, -2],
    [6, -5, -4],
    [1, -7, -1],
    [-3, -6, 3],
].map(([x, y, z]) => new THREE.Vector3(x, y, z));

const SAMPLES = 1024;
const TWIST = 9.0; // how many radians the spiral arms wind along the whole loop

/* The curve is baked into three float textures (position + frame) so the GPU can
   move every star along it. Zero CPU work per frame, one draw call per layer. */
function bakeCurve(curve: THREE.CatmullRomCurve3) {
    const frames = curve.computeFrenetFrames(SAMPLES, true);
    const make = (get: (i: number) => THREE.Vector3) => {
        const data = new Float32Array(SAMPLES * 4);
        for (let i = 0; i < SAMPLES; i++) {
            const v = get(i);
            data[i * 4] = v.x;
            data[i * 4 + 1] = v.y;
            data[i * 4 + 2] = v.z;
            data[i * 4 + 3] = 1;
        }
        const t = new THREE.DataTexture(data, SAMPLES, 1, THREE.RGBAFormat, THREE.FloatType);
        t.minFilter = t.magFilter = THREE.NearestFilter;
        t.needsUpdate = true;
        return t;
    };
    return {
        pos: make((i) => curve.getPoint(i / SAMPLES)),
        nor: make((i) => frames.normals[i]),
        bin: make((i) => frames.binormals[i]),
    };
}

/* ───────────────────────── Shaders ───────────────────────── */

const VERT = /* glsl */ `
precision highp float;
uniform sampler2D uPos;
uniform sampler2D uNor;
uniform sampler2D uBin;
uniform float uTime;
uniform float uScale;
uniform float uTwist;
uniform float uN;
uniform int uMode;
attribute float aU;
attribute float aR;
attribute float aTheta;
attribute float aSpeed;
attribute float aSeed;
attribute float aSize;
attribute vec3 aColor;
varying vec3 vColor;
varying float vSeed;
varying float vGlow;

float widthAt(float u){
  float s = 0.5 + 0.5 * sin(u * 12.56637 + 1.0);
  return 0.45 + 1.7 * s * s;
}

void main(){
  float u = fract(aU + uTime * 0.006 * aSpeed);
  float fi = u * uN;
  int n = int(uN);
  int i0 = int(floor(fi)) % n;
  int i1 = (i0 + 1) % n;
  float f = fract(fi);

  vec3 P = mix(texelFetch(uPos, ivec2(i0, 0), 0).xyz, texelFetch(uPos, ivec2(i1, 0), 0).xyz, f);
  vec3 N = normalize(mix(texelFetch(uNor, ivec2(i0, 0), 0).xyz, texelFetch(uNor, ivec2(i1, 0), 0).xyz, f));
  vec3 B = normalize(mix(texelFetch(uBin, ivec2(i0, 0), 0).xyz, texelFetch(uBin, ivec2(i1, 0), 0).xyz, f));

  float w = widthAt(u);
  float ang = aTheta + u * uTwist + uTime * 0.05 * (1.0 - aR * 0.5);
  float r = aR * w;
  vec3 off = N * cos(ang) * r + B * sin(ang) * r * 0.55;
  off += N * sin(uTime * 0.3 + aSeed * 40.0 + u * 20.0) * 0.03 * w;

  vec4 mv = modelViewMatrix * vec4(P + off, 1.0);
  gl_Position = projectionMatrix * mv;
  float dist = max(-mv.z, 0.1);
  float maxSize = uMode == 0 ? 11.0 : 240.0;
  gl_PointSize = clamp(aSize * uScale / dist, 1.0, maxSize);

  vColor = aColor;
  vSeed = aSeed;
  vGlow = (1.0 - aR) * (0.55 + 0.75 * w / 2.15);
}
`;

const FRAG = /* glsl */ `
precision highp float;
uniform float uTime;
uniform float uAlpha;
uniform int uMode;
varying vec3 vColor;
varying float vSeed;
varying float vGlow;

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p){
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++){ v += a * noise(p); p *= 2.03; a *= 0.5; }
  return v;
}

void main(){
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c) * 2.0;
  if (d > 1.0) discard;

  if (uMode == 0) {
    float core = exp(-d * d * 9.0);
    float halo = exp(-d * d * 2.2) * 0.22;
    float tw = 0.85 + 0.15 * sin(uTime * 2.5 + vSeed * 60.0);
    vec3 col = vColor * (core * 1.3 + halo) * tw * (0.45 + 0.8 * vGlow);
    gl_FragColor = vec4(col, 1.0);
  } else {
    float n = fbm(c * 3.2 + vSeed * 17.0);
    float m = smoothstep(1.0, 0.15, d) * smoothstep(0.22, 0.78, n);
    if (uMode == 1) gl_FragColor = vec4(vColor, m * uAlpha);
    else gl_FragColor = vec4(vColor * m * uAlpha, 1.0);
  }
}
`;

/* ───────────────────────── Layer factory ───────────────────────── */

const gauss = () => {
    let u = 0;
    let v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};

const hex = (h: string) => new THREE.Color(h);
const pick = (table: [number, THREE.Color][]) => {
    let r = Math.random();
    for (const [w, c] of table) {
        if ((r -= w) <= 0) return c;
    }
    return table[table.length - 1][1];
};

/* Star colour roughly follows real stellar temperatures, graded to the brand palette */
const STAR_COLORS: [number, THREE.Color][] = [
    [0.5, hex('#ffe9cf')],
    [0.2, hex('#b9cfff')],
    [0.12, hex('#ffc24a')],
    [0.1, hex('#a98bff')],
    [0.08, hex('#ff9d63')],
];
const NEBULA_COLORS: [number, THREE.Color][] = [
    [0.4, hex('#5a2fc4')],
    [0.25, hex('#b8912a')],
    [0.2, hex('#a63d78')],
    [0.15, hex('#1f9d7e')],
];

type Baked = ReturnType<typeof bakeCurve>;

function makeLayer(mode: 0 | 1 | 2, count: number, baked: Baked, alpha: number) {
    const aU = new Float32Array(count);
    const aR = new Float32Array(count);
    const aTheta = new Float32Array(count);
    const aSpeed = new Float32Array(count);
    const aSeed = new Float32Array(count);
    const aSize = new Float32Array(count);
    const aColor = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
        aU[i] = Math.random();
        aSpeed[i] = 0.6 + Math.random() * 0.8;
        aSeed[i] = Math.random();
        const arm = Math.random() < 0.5 ? 0 : Math.PI;

        if (mode === 0) {
            const r = Math.min(1, Math.abs(gauss()) * 0.3);
            aR[i] = r;
            aTheta[i] = arm + gauss() * 0.55 + r * 2.2;
            aSize[i] = 0.006 + Math.pow(Math.random(), 6) * 0.05;
            const c = pick(STAR_COLORS);
            const bright = 0.3 + Math.pow(Math.random(), 4) * 2.2;
            aColor[i * 3] = c.r * bright;
            aColor[i * 3 + 1] = c.g * bright;
            aColor[i * 3 + 2] = c.b * bright;
        } else if (mode === 1) {
            // dark dust lanes hugging the inner edge of the arms
            const r = 0.3 + Math.random() * 0.65;
            aR[i] = r;
            aTheta[i] = arm + 0.35 + gauss() * 0.28 + r * 2.2;
            aSize[i] = 0.5 + Math.random() * 1.0;
            aColor[i * 3] = 0.012;
            aColor[i * 3 + 1] = 0.008;
            aColor[i * 3 + 2] = 0.03;
        } else {
            const r = Math.pow(Math.random(), 0.7);
            aR[i] = r;
            aTheta[i] = arm + gauss() * 0.7 + r * 2.2;
            aSize[i] = 1.1 + Math.random() * 2.6;
            const c = pick(NEBULA_COLORS);
            aColor[i * 3] = c.r;
            aColor[i * 3 + 1] = c.g;
            aColor[i * 3 + 2] = c.b;
        }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    geo.setAttribute('aU', new THREE.BufferAttribute(aU, 1));
    geo.setAttribute('aR', new THREE.BufferAttribute(aR, 1));
    geo.setAttribute('aTheta', new THREE.BufferAttribute(aTheta, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(aSpeed, 1));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(aSeed, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(aSize, 1));
    geo.setAttribute('aColor', new THREE.BufferAttribute(aColor, 3));

    const mat = new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms: {
            uPos: { value: baked.pos },
            uNor: { value: baked.nor },
            uBin: { value: baked.bin },
            uTime: { value: 0 },
            uScale: { value: 800 },
            uTwist: { value: TWIST },
            uN: { value: SAMPLES },
            uMode: { value: mode },
            uAlpha: { value: alpha },
        },
        transparent: true,
        depthWrite: false,
        blending: mode === 1 ? THREE.NormalBlending : THREE.AdditiveBlending,
    });

    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    return pts;
}

function glowTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.12, 'rgba(255,235,190,.85)');
    grad.addColorStop(0.4, 'rgba(255,190,80,.18)');
    grad.addColorStop(1, 'rgba(255,190,80,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
}

/* Distant static star field: the far backdrop that sells the scale */
function makeDeepField(count: number) {
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
        const v = new THREE.Vector3(gauss(), gauss(), gauss()).normalize().multiplyScalar(55 + Math.random() * 10);
        pos.set([v.x, v.y, v.z], i * 3);
        const c = pick(STAR_COLORS);
        const b = 0.15 + Math.pow(Math.random(), 5) * 1.6;
        col.set([c.r * b, c.g * b, c.b * b], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({
        size: 1.6,
        sizeAttenuation: false,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
    });
    const p = new THREE.Points(geo, mat);
    p.frustumCulled = false;
    return p;
}

/* ───────────────────────── Scene ───────────────────────── */

const DRAW_FACTOR = [1, 0.6, 0.35, 0.18];

function Galaxy({ state }: { state: LoopState }) {
    const curve = useMemo(() => new THREE.CatmullRomCurve3(POINTS, true, 'catmullrom', 0.5), []);
    const baked = useMemo(() => bakeCurve(curve), [curve]);

    const small = typeof window !== 'undefined' && (window.innerWidth < 820 || (navigator.hardwareConcurrency || 8) <= 4);
    const starCount = small ? 140000 : 480000;

    const layers = useMemo(() => {
        const nebula = makeLayer(2, small ? 320 : 1200, baked, 0.15);
        const stars = makeLayer(0, starCount, baked, 1);
        const dust = makeLayer(1, small ? 700 : 2400, baked, 0.26);
        nebula.renderOrder = 0;
        stars.renderOrder = 1;
        dust.renderOrder = 2;
        return { nebula, stars, dust, deep: makeDeepField(small ? 2500 : 7000) };
    }, [baked, small, starCount]);

    const pulsar = useMemo(() => {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3));
        const mat = new THREE.PointsMaterial({
            map: glowTexture(),
            size: 0.55,
            sizeAttenuation: true,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            toneMapped: false,
        });
        mat.color.setRGB(2.6, 1.9, 0.7);
        const p = new THREE.Points(geo, mat);
        p.frustumCulled = false;
        p.renderOrder = 3;
        return p;
    }, []);

    const camT = useRef(0);
    const look = useRef(new THREE.Vector3());
    const tmp = useMemo(() => new THREE.Vector3(), []);
    const quality = useRef({ acc: 0, frames: 0, tier: small ? 2 : 0 });

    useFrame(({ camera, pointer, clock, gl }, dt) => {
        const time = clock.elapsedTime;
        const cam = camera as THREE.PerspectiveCamera;
        const scale = gl.domElement.height / (2 * Math.tan((cam.fov * Math.PI) / 360));

        for (const l of [layers.nebula, layers.stars, layers.dust]) {
            const u = (l.material as THREE.ShaderMaterial).uniforms;
            u.uTime.value = state.reduced ? 0 : time;
            u.uScale.value = scale;
        }

        // Weighted camera: eases toward the scroll position
        camT.current += (state.progress - camT.current) * Math.min(1, dt * (state.reduced ? 20 : 4));
        const t = ((camT.current % 1) + 1) % 1;
        const pos = curve.getPointAt((t + 0.985) % 1);
        const ahead = curve.getPointAt((t + 0.07) % 1);
        const far = curve.getPointAt((t + 0.09) % 1);

        tmp.copy(pos);
        tmp.y += 0.5;
        if (!state.reduced) {
            tmp.x += pointer.x * 0.5;
            tmp.y += pointer.y * 0.3;
        }
        camera.position.lerp(tmp, Math.min(1, dt * 6));
        look.current.lerp(far, Math.min(1, dt * 6));
        camera.lookAt(look.current);
        pulsar.position.copy(ahead);

        // Adaptive quality: if the GPU struggles, thin out the stars instead of dropping frames
        const q = quality.current;
        q.acc += dt;
        q.frames++;
        if (q.acc > 2 && time > 4) {
            const fps = q.frames / q.acc;
            if (fps < 42 && q.tier < DRAW_FACTOR.length - 1) {
                q.tier++;
                layers.stars.geometry.setDrawRange(0, Math.floor(starCount * DRAW_FACTOR[q.tier]));
            }
            q.acc = 0;
            q.frames = 0;
        } else if (q.acc > 2) {
            q.acc = 0;
            q.frames = 0;
        }
    });

    return (
        <>
            <primitive object={layers.deep} />
            <primitive object={layers.nebula} />
            <primitive object={layers.stars} />
            <primitive object={layers.dust} />
            <primitive object={pulsar} />
        </>
    );
}

export default function LoopScene({ state }: { state: LoopState }) {
    return (
        <Canvas
            dpr={[1, 1.75]}
            camera={{ fov: 55, near: 0.05, far: 140, position: [-6, -3.4, 0] }}
            gl={{
                antialias: false,
                powerPreference: 'high-performance',
                toneMapping: THREE.NoToneMapping,
            }}
        >
            <color attach="background" args={['#020108']} />
            <Galaxy state={state} />
            <EffectComposer multisampling={0} enableNormalPass={false}>
                <Bloom mipmapBlur intensity={0.95} luminanceThreshold={0.75} luminanceSmoothing={0.35} radius={0.78} />
                <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
                <Noise opacity={0.045} />
                <Vignette eskil={false} offset={0.22} darkness={0.85} />
            </EffectComposer>
        </Canvas>
    );
}
