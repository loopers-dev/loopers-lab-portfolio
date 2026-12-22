'use client';

import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Bloom, EffectComposer, Noise, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CONSTELLATIONS } from './constellations.data';
import { SERVICE_SKY } from './sky';

export interface HomeState {
    /** 0..1 progress along the loop */
    progress: number;
    reduced: boolean;
    /** visibility (0..1) of the sections that own a 3D object */
    stage: { process: number; work: number; step: number; service: number; serviceActive: number; serviceLocal: number; converge: number; morph: number; burst: number; word: number; svS0: number; svS1: number; svApproach: number; workLocal: number };
    onHover: (i: number) => void;
    onOpen: (i: number) => void;
}

/* One mockup tile per project, in the same order as PROJECTS in HomeExperience. */
export const PROJECT_IMAGES = [
    '/showcase/academix/mockup.webp',
    '/showcase/ecofit/mockup.webp',
    '/showcase/nclake/mockup.webp',
    '/showcase/selecttech/mockup.webp',
    '/showcase/selecttech-security/mockup.webp',
    '/showcase/homesley/mockup.webp',
    '/showcase/gialai/mockup.webp',
];

const BRASS = '#F2B91B';

/* ───────────────────────── The stream's path ───────────────────────── */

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

const LOOP = new THREE.CatmullRomCurve3(POINTS, true, 'catmullrom', 0.5);
/* Each service's constellation sits on the loop; the camera stops in front of it. */
/* Stations sit just ahead of where the camera is when Services pins, so it never has to back up. */
const STATION_U = (base: number, i: number) => (((base + 0.09 + i * 0.07) % 1) + 1) % 1;

const SAMPLES = 1024;
const TWIST = 9.0;

/* The curve is baked into float textures so the GPU moves every star along it:
   no per-frame CPU work, one draw call per layer. */
function bakeCurve(curve: THREE.CatmullRomCurve3) {
    const frames = curve.computeFrenetFrames(SAMPLES, true);
    const make = (get: (i: number) => THREE.Vector3) => {
        const data = new Float32Array(SAMPLES * 4);
        for (let i = 0; i < SAMPLES; i++) {
            const v = get(i);
            data.set([v.x, v.y, v.z, 1], i * 4);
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
uniform float uConv;
uniform vec3 uFocus;
uniform float uMorph;
uniform vec3 uInfC;
uniform vec3 uInfR;
uniform vec3 uInfU;
uniform vec2 uHelix;
uniform vec3 uInfF;
uniform float uBurst;
uniform float uWord;
uniform vec3 uGalC;
uniform vec3 uGalD;
uniform vec3 uGalE;
uniform vec3 uGalN;
uniform float uGalR;
uniform vec3 uWordC;
uniform float uWordS;
uniform float uWordN;
uniform sampler2D uWordTex;
uniform vec2 uMouse;
uniform float uAspect;
uniform float uTanHalf;
uniform float uInter;
uniform float uSparkP;
uniform float uPxr;
uniform float uPillar;
uniform vec3 uPilC;
uniform vec3 uPilU;
uniform vec3 uPilA;
uniform vec3 uPilB;
attribute float aU;
attribute float aR;
attribute float aTheta;
attribute float aSpeed;
attribute float aSeed;
attribute vec4 aRnd;
attribute vec4 aRnd2;
attribute vec2 aRnd3;
attribute float aSize;
attribute vec3 aColor;
varying vec3 vColor;
varying float vSeed;
varying float vGlow;
varying float vSpark;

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

  /* Convergence: the stream draws in toward a focus point ahead of the camera. */
  vec3 X = P + off;
  float pull = mix(1.0, 0.38, uConv);
  X = uFocus + (X - uFocus) * pull;
  /* Morph: the stream is drawn into a double helix standing on the right half of the screen.
     Each star joins at its own height, so the column builds from the bottom up. */
  float ht = aU;
  float pick = fract(aSeed * 7.31);
  float isRung = step(0.84, pick);
  float isB = step(0.42, pick) * (1.0 - isRung);
  float turns = 3.0;
  float helixR = uHelix.x;
  float helixH = uHelix.y;
  float spin = uTime * 0.35;
  float ph = ht * turns * 6.2831853 + spin + isB * 3.14159265;
  float hq = floor(ht * 20.0) / 20.0;
  float phr = hq * turns * 6.2831853 + spin;
  float rs = fract(aSeed * 13.7) * 2.0 - 1.0;
  float xx = mix(helixR * cos(ph), helixR * cos(phr) * rs, isRung);
  float zz = mix(helixR * sin(ph), helixR * sin(phr) * rs, isRung);
  float yy = mix((ht - 0.5) * helixH, (hq - 0.5) * helixH, isRung);
  vec3 jit = (uInfR * sin(aSeed * 40.0) + uInfU * cos(aSeed * 33.0) + uInfF * sin(aSeed * 21.0)) * (0.05 + 0.16 * aR);
  vec3 hx = uInfC + uInfR * xx + uInfU * yy + uInfF * zz + jit;
  float m = smoothstep(ht * 0.85, ht * 0.85 + 0.15, uMorph);
  X = mix(X, hx, m);
  vec3 tintMul = vec3(1.0);
  float sizeMul = 1.0;
  float onWord = 0.0;
  float spark = 0.0;
  float pillarW = 0.0;
  float rnG = 1.0;
  float gthG = 0.0;

  /* Burst: the column blows apart and settles into the Milky Way, a bright bulge with two arms
     seen at a slant across the whole screen. Dust sits in the mid-plane as the dark lane. */
  if (uBurst > 0.0 || uWord > 0.0) {
    float g1 = aRnd.x;
    float gs = (aRnd.y + aRnd.z - 1.0) * 1.5;
    float bulge = step(0.8, aRnd2.z);
    float rr = uGalR * pow(g1, 1.9);
    rr = mix(rr, rr * 0.2, bulge);
    float rn = rr / uGalR;
    rnG = rn;
    float arm = step(0.5, aRnd2.x);
    float armTheta = arm * 3.14159265 + rn * 5.0 + (aRnd3.x + aRnd3.y - 1.0) * 1.6;
    float discTheta = aRnd.w * 6.2831853;
    float gth = mix(discTheta, armTheta, step(0.45, aRnd2.y)) + uTime * 0.012;
    gthG = gth;
    float lane = uMode == 1 ? 0.12 : 1.0;
    float discThick = (0.018 + 0.1 * pow(1.0 - rn, 3.0)) * uGalR;
    float thick = mix(min(discThick, rr * 0.35 + 0.15), rr * 0.8, bulge) * lane;
    vec3 gx = uGalC + uGalD * (rr * cos(gth)) + uGalE * (rr * sin(gth) * 0.5) + uGalN * (gs * thick * 1.4);
    float bb = smoothstep(aSeed * 0.45, aSeed * 0.45 + 0.55, uBurst);
    vec3 outward = normalize(hx - uInfC + vec3(0.0001));
    X = mix(X, gx, bb) + outward * sin(bb * 3.14159265) * 5.0;
    float core = smoothstep(0.35, 1.0, 1.0 - rn);
    tintMul = mix(vec3(1.0), mix(vec3(0.72, 0.82, 1.0), vec3(1.0, 0.76, 0.3) * 2.2, core), bb);
    sizeMul = 1.0 + 2.4 * bb * (uMode == 1 ? 0.0 : 1.0);

    /* Word: most of the stars draw in to spell the name; the rest dim out. */
    if (uWord > 0.0 && uWordN > 0.0) {
      float inW = step(aRnd3.y, 0.8);
      float idx = floor(aRnd2.w * uWordN);
      vec4 tw = texelFetch(uWordTex, ivec2(int(mod(idx, 256.0)), int(idx / 256.0)), 0);
      vec3 jw = (uInfR * sin(aSeed * 71.0) + uInfU * cos(aSeed * 59.0) + uInfF * sin(aSeed * 43.0)) * 0.005 * uWordS;
      vec3 wx = uWordC + uInfR * (tw.x * uWordS) + uInfU * (tw.y * uWordS) + jw;
      float ww = smoothstep(aSeed * 0.5, aSeed * 0.5 + 0.5, uWord) * inW;
      X = mix(X, wx, ww);
      onWord = ww;
      vec3 ivory = vec3(1.0, 0.96, 0.88);
      float sp = fract(aRnd.w * 13.0);
      vec3 brass = sp > 0.9 ? vec3(1.0, 0.82, 0.38) : (sp > 0.45 ? vec3(0.98, 0.56, 0.04) : vec3(0.85, 0.38, 0.02));
      tintMul = mix(tintMul, mix(ivory, brass * 0.9, tw.z), ww);
      tintMul *= mix(1.0, 0.3, uWord * (1.0 - inW));
      /* A handful of the word's own stars are diamonds: same position, same pointer push. */
      spark = step(1.0 - uSparkP, aRnd3.x) * step(aRnd3.y, 0.8) * ww;
    }
  }

  /* Work: the galaxy's own core stars lift off the disc and stand up as the column. A star keeps
     its colour, size and angle around the core (the same phase the disc gives it) and its radius
     keeps the disc's concentration, so the column reads as the galaxy rising, not as a second
     system of stars. */
  if (uPillar > 0.0) {
    float inP = step(aRnd3.x, 0.85 * pow(1.0 - rnG, 5.0));
    float yn = fract(fract(aSeed * 91.7) + uTime * 0.03);
    float ps = yn * 2.0 - 1.0;
    float pya = abs(ps);
    float spreadP = clamp(rnG * 5.0, 0.0, 1.0);
    float prad = (0.09 + 1.5 * exp(-pya * 4.5)) * (0.15 + 0.85 * spreadP);
    float pang = gthG + ps * 1.2;
    vec3 pt = uPilC + uPilU * ps
      + uPilA * (cos(pang) * prad + sin(ps * 3.0 + uTime * 0.4 + gthG) * 0.18 * pya)
      + uPilB * (sin(pang) * prad + cos(ps * 2.4 - uTime * 0.3 + gthG) * 0.18 * pya);
    float pw = smoothstep(aSeed * 0.5, aSeed * 0.5 + 0.5, uPillar) * inP * (1.0 - uWord);
    X = mix(X, pt, pw);
    tintMul *= mix(1.0, pow(1.0 - pya, 1.15), pw);
    pillarW = pw;
  }

  /* Pointer: the light parts around the cursor once it has started to gather. */
  if (uInter > 0.0) {
    vec4 cp = projectionMatrix * viewMatrix * vec4(X, 1.0);
    vec2 nd = cp.xy / max(cp.w, 0.001);
    vec2 dv = (nd - uMouse) * vec2(uAspect, 1.0);
    float dd = length(dv);
    float fall = exp(-dd * dd * 14.0);
    vec2 dir = dv / (dd + 0.0005);
    vec2 perp = vec2(-dir.y, dir.x);
    float k = mix(0.2, 0.1, uWord) * uInter * (0.55 + 0.9 * fract(aSeed * 13.1));
    vec2 push = (dir + perp * 0.45) * fall * k;
    X += (uInfR * push.x + uInfU * push.y) * cp.w * uTanHalf;
  }
  vec4 mv = modelViewMatrix * vec4(X, 1.0);
  gl_Position = projectionMatrix * mv;
  float dist = max(-mv.z, 0.1);
  float maxSize = uMode == 0 ? 11.0 : 240.0;
  float twinkle = 0.65 + 0.35 * sin(uTime * (1.2 + aSeed * 2.0) + aSeed * 60.0);
  gl_PointSize = clamp(aSize * sizeMul * uScale / dist, 1.0, maxSize) * twinkle;
  gl_PointSize = mix(gl_PointSize, max(gl_PointSize, 2.2), onWord);
  float sTw = 0.5 + 0.5 * sin(uTime * (1.1 + aSeed * 0.8) + aSeed * 40.0);
  gl_PointSize = mix(gl_PointSize, mix(34.0, 64.0, fract(aSeed * 7.3)) * uPxr * (0.55 + 0.45 * sTw), spark);
  vSpark = spark;

  vColor = aColor * tintMul;
  vSeed = aSeed;
  vGlow = mix((1.0 - aR) * (0.55 + 0.75 * w / 2.15), 1.0, pillarW * 0.6);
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
varying float vSpark;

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

  if (uMode == 0 && vSpark > 0.01) {
    vec2 q = c * 2.0;
    float qa = abs(q.x);
    float qb = abs(q.y);
    float fade = pow(max(1.0 - d, 0.0), 2.0);
    float arms = (exp(-qb * 26.0) + exp(-qa * 26.0)) * fade;
    float core = exp(-d * d * 70.0);
    float tw = 0.4 + 0.6 * pow(0.5 + 0.5 * sin(uTime * 1.3 + vSeed * 40.0), 2.0);
    vec3 col = vec3(0.04, 0.9, 0.46) * (arms * 1.7) + vec3(0.7, 1.0, 0.85) * core * 1.1;
    gl_FragColor = vec4(col * tw * vSpark, 1.0);
  } else if (uMode == 0) {
    float core = exp(-d * d * 9.0);
    float halo = exp(-d * d * 2.2) * 0.22;
    float tw = 0.85 + 0.15 * sin(uTime * 2.5 + vSeed * 60.0);
    vec3 col = vColor * (core * 1.3 + halo) * tw * (0.34 + 0.58 * vGlow);
    gl_FragColor = vec4(col, 1.0);
  } else {
    float n = fbm(c * 3.2 + vSeed * 17.0);
    float m = smoothstep(1.0, 0.15, d) * smoothstep(0.22, 0.78, n);
    if (uMode == 1) gl_FragColor = vec4(vColor, m * uAlpha);
    else gl_FragColor = vec4(vColor * m * uAlpha, 1.0);
  }
}
`;

/* ───────────────────────── Layers ───────────────────────── */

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
    for (const [w, c] of table) if ((r -= w) <= 0) return c;
    return table[table.length - 1][1];
};

/* Real stellar colours: mostly warm white, some pale blue, a few amber. No tint pushed on them. */
const STAR_COLORS: [number, THREE.Color][] = [
    [0.5, hex('#fff1de')],
    [0.22, hex('#cfe0ff')],
    [0.14, hex('#ffd9a0')],
    [0.08, hex('#ffe4e1')],
    [0.06, hex('#ffb27a')],
];
/* Dust and gas stay desaturated: slate, umber, a trace of verdigris */
const NEBULA_COLORS: [number, THREE.Color][] = [
    [0.4, hex('#3a4a63')],
    [0.3, hex('#6b4f3a')],
    [0.2, hex('#2f5a52')],
    [0.1, hex('#7a5a3a')],
];

type Baked = ReturnType<typeof bakeCurve>;

const EMPTY_WORD = new THREE.DataTexture(new Float32Array(4), 1, 1, THREE.RGBAFormat, THREE.FloatType);
EMPTY_WORD.needsUpdate = true;

/* The studio name as a cloud of target points, sampled from the page's own typeface.
   x spans -1..1, y keeps the aspect; z marks the brass part ("Lab"). */
function makeWordTexture(text: string, split: number, family: string) {
    const W = 1800;
    const H = 520;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.font = `700 320px ${family}`;
    const size = 320 * Math.min(1, (W * 0.94) / g.measureText(text).width);
    g.font = `700 ${size}px ${family}`;
    const w = g.measureText(text).width;
    const x0 = (W - w) / 2;
    const asc = g.measureText('L').actualBoundingBoxAscent;
    g.fillStyle = '#fff';
    g.fillText(text, x0, H / 2 + asc / 2);
    const goldFrom = x0 + g.measureText(text.slice(0, split)).width;
    const img = g.getImageData(0, 0, W, H).data;

    const pts: number[] = [];
    for (let y = 0; y < H; y += 2) {
        for (let x = 0; x < W; x += 2) {
            if (img[(y * W + x) * 4 + 3] > 140) pts.push(x, y);
        }
    }
    const n = pts.length / 2;
    const COUNT = 256 * 128;
    const data = new Float32Array(COUNT * 4);
    for (let i = 0; i < COUNT; i++) {
        const k = Math.floor(Math.random() * n);
        const px = pts[k * 2] + (Math.random() - 0.5) * 1.2;
        const py = pts[k * 2 + 1] + (Math.random() - 0.5) * 1.2;
        data[i * 4] = (px - (x0 + w / 2)) / (w / 2);
        data[i * 4 + 1] = -(py - H / 2) / (w / 2);
        data[i * 4 + 2] = px >= goldFrom ? 1 : 0;
        data[i * 4 + 3] = 1;
    }
    const tex = new THREE.DataTexture(data, 256, 128, THREE.RGBAFormat, THREE.FloatType);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.needsUpdate = true;

    return { tex, count: n > 0 ? COUNT : 0 };
}


function makeLayer(mode: 0 | 1 | 2, count: number, baked: Baked, alpha: number) {
    const aU = new Float32Array(count);
    const aR = new Float32Array(count);
    const aTheta = new Float32Array(count);
    const aSpeed = new Float32Array(count);
    const aSeed = new Float32Array(count);
    const aSize = new Float32Array(count);
    const aColor = new Float32Array(count * 3);
    const aRnd = new Float32Array(count * 4);
    const aRnd2 = new Float32Array(count * 4);
    const aRnd3 = new Float32Array(count * 2);

    for (let i = 0; i < count; i++) {
        for (let k = 0; k < 4; k++) {
            aRnd[i * 4 + k] = Math.random();
            aRnd2[i * 4 + k] = Math.random();
        }
        aRnd3[i * 2] = Math.random();
        aRnd3[i * 2 + 1] = Math.random();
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
            const b = 0.3 + Math.pow(Math.random(), 4) * 2.2;
            aColor.set([c.r * b, c.g * b, c.b * b], i * 3);
        } else if (mode === 1) {
            const r = 0.3 + Math.random() * 0.65;
            aR[i] = r;
            aTheta[i] = arm + 0.35 + gauss() * 0.28 + r * 2.2;
            aSize[i] = 0.5 + Math.random() * 1.0;
            aColor.set([0.012, 0.01, 0.014], i * 3);
        } else {
            const r = Math.pow(Math.random(), 0.7);
            aR[i] = r;
            aTheta[i] = arm + gauss() * 0.7 + r * 2.2;
            aSize[i] = 1.1 + Math.random() * 2.6;
            const c = pick(NEBULA_COLORS);
            aColor.set([c.r, c.g, c.b], i * 3);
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
    geo.setAttribute('aRnd', new THREE.BufferAttribute(aRnd, 4));
    geo.setAttribute('aRnd2', new THREE.BufferAttribute(aRnd2, 4));
    geo.setAttribute('aRnd3', new THREE.BufferAttribute(aRnd3, 2));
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
            uConv: { value: 0 },
            uFocus: { value: new THREE.Vector3() },
            uMorph: { value: 0 },
            uInfC: { value: new THREE.Vector3() },
            uInfR: { value: new THREE.Vector3(1, 0, 0) },
            uInfU: { value: new THREE.Vector3(0, 1, 0) },
            uHelix: { value: new THREE.Vector2(1.8, 8.6) },
            uInfF: { value: new THREE.Vector3(0, 0, -1) },
            uBurst: { value: 0 },
            uWord: { value: 0 },
            uGalC: { value: new THREE.Vector3() },
            uGalD: { value: new THREE.Vector3(1, 0, 0) },
            uGalE: { value: new THREE.Vector3(0, 0, -1) },
            uGalN: { value: new THREE.Vector3(0, 1, 0) },
            uGalR: { value: 40 },
            uWordC: { value: new THREE.Vector3() },
            uWordS: { value: 6 },
            uWordN: { value: 0 },
            uWordTex: { value: EMPTY_WORD },
            uSparkP: { value: mode === 0 ? 90 / count : 0 },
            uPxr: { value: 1 },
            uPillar: { value: 0 },
            uPilC: { value: new THREE.Vector3() },
            uPilU: { value: new THREE.Vector3(0, 1, 0) },
            uPilA: { value: new THREE.Vector3(1, 0, 0) },
            uPilB: { value: new THREE.Vector3(0, 0, 1) },
            uMouse: { value: new THREE.Vector2(9, 9) },
            uAspect: { value: 1.6 },
            uTanHalf: { value: 0.52 },
            uInter: { value: 0 },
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
    grad.addColorStop(0.12, 'rgba(255,238,205,.85)');
    grad.addColorStop(0.4, 'rgba(255,205,120,.16)');
    grad.addColorStop(1, 'rgba(255,205,120,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
}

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

/* Soft studio reflections for the metal and glass: real image-based lighting */
function Environment() {
    const { gl, scene } = useThree();
    useEffect(() => {
        const pmrem = new THREE.PMREMGenerator(gl);
        const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        // eslint-disable-next-line react-hooks/immutability -- three.js scenes are meant to be mutated
        scene.environment = env;
        scene.environmentIntensity = 0.45;
        return () => {
            scene.environment = null;
            env.dispose();
            pmrem.dispose();
        };
    }, [gl, scene]);
    return null;
}

/* Put a group in front of the camera, so a 3D object always sits where the section's text leaves room */
const _v = new THREE.Vector3();
function place(g: THREE.Object3D, camera: THREE.Camera, x: number, y: number, d: number) {
    camera.updateMatrixWorld();
    g.position.copy(camera.localToWorld(_v.set(x, y, -d)));
    g.quaternion.copy(camera.quaternion);
}

/* ───────────────────────── Process: a lit orrery ───────────────────────── */

const ORBITS = [
    { r: 1.15, s: 0.16, color: '#d6cfc0', metal: 0.1, rough: 0.85, speed: 0.55 },
    { r: 1.85, s: 0.24, color: '#F2B91B', metal: 1, rough: 0.2, speed: 0.38 },
    { r: 2.6, s: 0.3, color: '#6f8798', metal: 0.2, rough: 0.7, speed: 0.26 },
    { r: 3.35, s: 0.2, color: '#ece5d6', metal: 0.1, rough: 0.8, speed: 0.18 },
];

function Orrery({ state }: { state: HomeState }) {
    const group = useRef<THREE.Group>(null);
    const light = useRef<THREE.PointLight>(null);
    const planets = useRef<(THREE.Mesh | null)[]>([]);

    useFrame(({ camera, clock, size }, dt) => {
        const g = group.current;
        if (!g) return;
        const v = state.stage.process;
        g.visible = v > 0.01;
        if (!g.visible) return;

        const aspect = size.width / size.height;
        const wide = aspect > 1.2;
        place(g, camera, wide ? 2.6 : 0, wide ? 0.1 : -2.5, 7.5);
        g.scale.setScalar((0.5 + 0.4 * v) * Math.min(1, aspect / 1.5));
        if (light.current) light.current.intensity = 70 * v;

        const t = state.reduced ? 0 : clock.elapsedTime;
        ORBITS.forEach((o, i) => {
            const m = planets.current[i];
            if (!m) return;
            const a = t * o.speed + i * 1.7;
            m.position.set(Math.cos(a) * o.r, 0, Math.sin(a) * o.r);
            const active = state.stage.step === i;
            const target = active ? 1.5 : 1;
            m.scale.x += (target - m.scale.x) * Math.min(1, dt * 6);
            m.scale.setScalar(m.scale.x);
            const mat = m.material as THREE.MeshStandardMaterial;
            mat.emissiveIntensity += ((active ? 0.5 : 0) - mat.emissiveIntensity) * Math.min(1, dt * 6);
        });
    });

    return (
        <group ref={group} visible={false}>
            <group rotation={[0.95, 0, 0.14]}>
                <mesh>
                    <sphereGeometry args={[0.34, 40, 40]} />
                    <meshBasicMaterial toneMapped={false} ref={(m) => m?.color.setRGB(5, 3.9, 2.4)} />
                </mesh>
                <pointLight ref={light} color="#ffe2b8" distance={16} decay={2} />
                {ORBITS.map((o, i) => (
                    <group key={o.r}>
                        <mesh rotation={[-Math.PI / 2, 0, 0]}>
                            <ringGeometry args={[o.r - 0.005, o.r + 0.005, 180]} />
                            <meshBasicMaterial color="#F4EFE6" transparent opacity={0.2} side={THREE.DoubleSide} />
                        </mesh>
                        <mesh ref={(m) => { planets.current[i] = m; }}>
                            <sphereGeometry args={[o.s, 48, 48]} />
                            <meshStandardMaterial
                                color={o.color}
                                metalness={o.metal}
                                roughness={o.rough}
                                emissive={BRASS}
                                emissiveIntensity={0}
                            />
                        </mesh>
                    </group>
                ))}
            </group>
        </group>
    );
}

/* ───────────────────────── Work: a column of light at the galaxy's heart ─────────────────────────
   Galaxies throw a jet out of the core, square to the disc. The projects ride that axis: each
   screenshot is a gently curved strip hugging the column, laid out on a rising spiral, and the
   scroll turns the spiral until the next project faces the viewer. */

const PILLAR_R = 5; // radius the strips curve around
const PILLAR_STEP = 1.1; // angle between neighbouring strips
const PILLAR_RISE = 3.1; // how far each strip sits above the one before
const PILLAR_HALF = 9; // half-length of the column
const PILLAR_DEPTH = 26; // the galaxy's own depth, so the column stands on its core
/* Size of each strip in world units at the column's depth, matched to its screenshot's aspect. */
const PANEL_SIZE: [number, number][] = PROJECT_IMAGES.map(() => [6.0, 3.0]);
/* The galaxy's normal (Galaxy: roll 0.32, tilt 0.3) leans the jet 18 degrees; the column keeps
   about half of that lean so the screenshots stay readable. */
const PILLAR_AXIS = (() => {
    const roll = 0.15;
    const tilt = 0.12;
    const n = new THREE.Vector3(-Math.sin(roll) * Math.cos(tilt), Math.cos(roll) * Math.cos(tilt), Math.sin(tilt)).normalize();
    return new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
})();

/* How far the stars have gathered into the column (0..1). The galaxy writes it, the strips read it. */
const PILLAR_STATE = { t: 0 };
const PANEL_REF_DEPTH = 12; // depth the strip sizes above were drawn for
const PIL_C = new THREE.Vector3();
const PIL_U = new THREE.Vector3();
const PIL_A = new THREE.Vector3();
const PIL_B = new THREE.Vector3();
const PIL_Q = new THREE.Quaternion();

/* One frame for the stars and the strips: the column stands on the galaxy's own core (camera
   space, straight ahead at the galaxy's depth) and follows the galaxy's lean. Returns its scale. */
function pillarFrame(cam: THREE.PerspectiveCamera, aspect: number, pos: THREE.Vector3, quat: THREE.Quaternion) {
    const narrow = aspect < 1.1;
    cam.updateMatrixWorld();
    const halfH = PILLAR_DEPTH * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    pos.copy(cam.localToWorld(_v.set(0, narrow ? -halfH * 0.15 : 0, -PILLAR_DEPTH)));
    quat.copy(cam.quaternion).multiply(PILLAR_AXIS);
    return (PILLAR_DEPTH / PANEL_REF_DEPTH) * (narrow ? 0.62 : Math.min(1, aspect / 1.7));
}

function Pillar({ state }: { state: HomeState }) {
    const frame = useRef<THREE.Group>(null);
    const sway = useRef<THREE.Group>(null);
    const screw = useRef<THREE.Group>(null);
    const panels = useRef<(THREE.Mesh | null)[]>([]);
    const hover = useRef(-1);
    const shown = useRef(-2);
    const turn = useRef(0);
    const lean = useRef({ x: 0, z: 0 });

    const textures = useMemo(
        () =>
            PROJECT_IMAGES.map((src) => {
                const t = new THREE.TextureLoader().load(src);
                t.colorSpace = THREE.SRGBColorSpace;
                t.anisotropy = 8;
                return t;
            }),
        [],
    );
    const geos = useMemo(
        () =>
            PANEL_SIZE.map(([w, h]) => {
                const len = w / PILLAR_R;
                return new THREE.CylinderGeometry(PILLAR_R, PILLAR_R, h, 56, 1, true, -len / 2, len);
            }),
        [],
    );
    const mats = useMemo(
        () =>
            textures.map(
                (map) =>
                    new THREE.MeshBasicMaterial({ map, transparent: true, side: THREE.DoubleSide, toneMapped: false }),
            ),
        [textures],
    );
    useEffect(
        () => () => {
            textures.forEach((t) => t.dispose());
            geos.forEach((g) => g.dispose());
            mats.forEach((m) => m.dispose());
        },
        [textures, geos, mats],
    );

    useFrame(({ camera, clock, pointer, size }, dt) => {
        const f = frame.current;
        const sw = sway.current;
        const sc = screw.current;
        if (!f || !sw || !sc) return;
        /* The strips appear once the stars have mostly gathered into the column. */
        const amt = THREE.MathUtils.smoothstep(PILLAR_STATE.t, 0.5, 0.95);
        f.visible = amt > 0.01;
        if (!f.visible) {
            if (hover.current !== -1) {
                hover.current = -1;
                document.body.style.cursor = '';
            }
            shown.current = -2;
            return;
        }
        const cam = camera as THREE.PerspectiveCamera;
        const frameScale = pillarFrame(cam, size.width / size.height, f.position, f.quaternion);
        f.scale.setScalar(frameScale * (0.85 + 0.15 * amt));

        /* Each project holds still for a moment, then the spiral turns to the next. */
        const n = PANEL_SIZE.length;
        const a = THREE.MathUtils.clamp(state.stage.workLocal, 0, 1) * (n - 1);
        const i0 = Math.floor(a);
        const e = THREE.MathUtils.clamp((a - i0 - 0.14) / 0.72, 0, 1);
        const target = i0 + e * e * (3 - 2 * e);
        turn.current += (target - turn.current) * Math.min(1, dt * 5);
        const A = turn.current;
        sc.rotation.y = -A * PILLAR_STEP;
        sc.position.y = -A * PILLAR_RISE;
        const t = state.reduced ? 0 : clock.elapsedTime;
        const k = Math.min(1, dt * 3);
        lean.current.x += (-pointer.y * 0.07 + Math.sin(t * 0.31) * 0.018 - lean.current.x) * k;
        lean.current.z += (pointer.x * 0.07 + Math.cos(t * 0.27) * 0.018 - lean.current.z) * k;
        sw.rotation.x = lean.current.x;
        sw.rotation.z = lean.current.z;

        panels.current.forEach((m, i) => {
            if (!m) return;
            const c = Math.cos((i - A) * PILLAR_STEP);
            m.visible = c > 0.02;
            /* Each strip drifts a little on its own so the spiral is never frozen. */
            m.position.y = i * PILLAR_RISE + Math.sin(t * 0.7 + i * 1.7) * 0.14;
            m.rotation.y = i * PILLAR_STEP + Math.sin(t * 0.5 + i * 2.1) * 0.035;
            const k = THREE.MathUtils.smoothstep(c, 0.1, 0.95);
            const mat = m.material as THREE.MeshBasicMaterial;
            mat.opacity = amt * (0.35 + 0.65 * k);
            mat.color.setScalar(0.36 + 0.44 * k);
        });

        /* The page's text follows whichever project faces the viewer, unless the pointer is on one. */
        const eff = hover.current >= 0 ? hover.current : Math.min(n - 1, Math.max(0, Math.round(A)));
        if (shown.current !== eff) {
            shown.current = eff;
            state.onHover(eff);
        }
    });

    return (
        <group ref={frame} visible={false}>
            <group ref={sway}>
                <group ref={screw}>
                    {PANEL_SIZE.map((_, i) => (
                        <mesh
                            key={i}
                            ref={(el) => {
                                panels.current[i] = el;
                            }}
                            geometry={geos[i]}
                            material={mats[i]}
                            position={[0, i * PILLAR_RISE, 0]}
                            rotation={[0, i * PILLAR_STEP, 0]}
                            onPointerOver={(e) => {
                                e.stopPropagation();
                                hover.current = i;
                                document.body.style.cursor = 'pointer';
                            }}
                            onPointerOut={() => {
                                if (hover.current === i) {
                                    hover.current = -1;
                                    document.body.style.cursor = '';
                                }
                            }}
                            onClick={(e) => {
                                e.stopPropagation();
                                state.onOpen(i);
                            }}
                        />
                    ))}
                </group>
            </group>
        </group>
    );
}


/* ───────────────────────── Services: a real sky chart beside the stream ───────────────────────── */

type SkyLayer = { root: THREE.Group; lines: THREE.LineBasicMaterial; stars: THREE.PointsMaterial; field: THREE.PointsMaterial };
const SKY_SCALE = 0.078;

function buildSky(key: string, glow: THREE.Texture): SkyLayer {
    const c = CONSTELLATIONS[key];
    const map = (x: number, y: number): [number, number, number] => [(x - 50) * SKY_SCALE, (35 - y) * SKY_SCALE, 0];
    const root = new THREE.Group();

    const linePts: number[] = [];
    const starPts: number[] = [];
    for (const seg of c.segs) {
        for (let i = 0; i < seg.length; i++) {
            starPts.push(...map(seg[i][0], seg[i][1]));
            if (i > 0) linePts.push(...map(seg[i - 1][0], seg[i - 1][1]), ...map(seg[i][0], seg[i][1]));
        }
    }
    const fieldPts: number[] = [];
    for (const [x, y] of c.field) fieldPts.push(...map(x, y));

    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(linePts, 3));
    const lineMat = new THREE.LineBasicMaterial({ color: '#F2B91B', transparent: true, opacity: 0, depthWrite: false });
    root.add(new THREE.LineSegments(lineGeo, lineMat));

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPts, 3));
    const starMat = new THREE.PointsMaterial({ map: glow, size: 0.16, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, color: '#fff1d6', toneMapped: false });
    root.add(new THREE.Points(starGeo, starMat));

    const fieldGeo = new THREE.BufferGeometry();
    fieldGeo.setAttribute('position', new THREE.Float32BufferAttribute(fieldPts, 3));
    const fieldMat = new THREE.PointsMaterial({ map: glow, size: 0.05, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, color: '#cfc6b4', toneMapped: false });
    root.add(new THREE.Points(fieldGeo, fieldMat));

    return { root, lines: lineMat, stars: starMat, field: fieldMat };
}

function SkyChart({ state }: { state: HomeState }) {
    const { gl } = useThree();
    const glow = useMemo(() => glowTexture(), []);
    const layers = useMemo(() => SERVICE_SKY.map((k) => buildSky(k, glow)), [glow]);
    const group = useRef<THREE.Group>(null);
    const level = useRef<number[]>(SERVICE_SKY.map(() => 0));

    useEffect(() => () => {
        glow.dispose();
        layers.forEach((l) => {
            l.root.traverse((o) => {
                const m = o as THREE.Points | THREE.LineSegments;
                m.geometry?.dispose();
            });
            l.lines.dispose();
            l.stars.dispose();
            l.field.dispose();
        });
        void gl;
    }, [glow, layers, gl]);

    useFrame(({ camera, size }, dt) => {
        const g = group.current;
        if (!g) return;
        const v = state.stage.service;
        g.visible = v > 0.01;
        if (!g.visible) return;

        const aspect = size.width / size.height;
        const k0 = Math.min(1.3, aspect / 1.2) * (0.9 + 0.1 * v);

        layers.forEach((L, i) => {
            L.root.position.copy(LOOP.getPointAt(STATION_U(state.stage.svS0, i)));
            L.root.position.y += 6;
            L.root.quaternion.copy(camera.quaternion);
            L.root.scale.setScalar(0.5 * k0);
            const d = camera.position.distanceTo(L.root.position);
            const near = Math.min(1, Math.max(0, (22 - d) / 10));
            L.root.userData.near = near;
            const target = v * ((layers[i].root.userData.near as number) ?? 0);
            level.current[i] += (target - level.current[i]) * Math.min(1, dt * 5);
            const k = level.current[i];
            L.root.visible = k > 0.01;
            L.lines.opacity = k;
            L.stars.opacity = k;
            L.field.opacity = k;
        });
    });

    return (
        <group ref={group} visible={false}>
            {layers.map((L, i) => (
                <primitive key={SERVICE_SKY[i]} object={L.root} />
            ))}
        </group>
    );
}

/* ───────────────────────── The galaxy and the camera ───────────────────────── */


function Galaxy({ state }: { state: HomeState }) {
    const curve = LOOP;
    const baked = useMemo(() => bakeCurve(curve), [curve]);

    const small =
        typeof window !== 'undefined' && (window.innerWidth < 820 || (navigator.hardwareConcurrency || 8) <= 4);
    const starCount = small ? 80000 : 220000;

    const layers = useMemo(() => {
        const nebula = makeLayer(2, small ? 320 : 1200, baked, 0.13);
        const stars = makeLayer(0, starCount, baked, 1);
        const dust = makeLayer(1, small ? 500 : 1400, baked, 0.07);
        nebula.renderOrder = 0;
        stars.renderOrder = 1;
        dust.renderOrder = 2;
        return { nebula, stars, dust, deep: makeDeepField(small ? 2500 : 7000) };
    }, [baked, small, starCount]);


    const camT = useRef(0);
    const focusTarget = useRef(new THREE.Vector3());
    const infCentre = useRef(new THREE.Vector3());
    const infRight = useRef(new THREE.Vector3(1, 0, 0));
    const infUp = useRef(new THREE.Vector3(0, 1, 0));
    const infFwd = useRef(new THREE.Vector3(0, 0, -1));
    const look = useRef(new THREE.Vector3());
    const tmp = useRef(new THREE.Vector3());
    const lastDraw = useRef(-1);
    const mouse = useRef({ x: 9, y: 9, tx: 9, ty: 9, seen: false, inter: 0 });
    const burst = useRef(0);
    const word = useRef(0);

    useEffect(() => {
        const onMove = (e: PointerEvent) => {
            const m = mouse.current;
            m.tx = (e.clientX / window.innerWidth) * 2 - 1;
            m.ty = -((e.clientY / window.innerHeight) * 2 - 1);
            if (!m.seen) {
                m.seen = true;
                m.x = m.tx;
                m.y = m.ty;
            }
        };
        window.addEventListener('pointermove', onMove, { passive: true });
        return () => window.removeEventListener('pointermove', onMove);
    }, []);

    useEffect(() => {
        let dead = false;
        let tex: THREE.DataTexture | null = null;
        const build = async () => {
            const family = getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif';
            try {
                await document.fonts.load(`700 120px ${family}`);
            } catch {
                /* the fallback face is fine */
            }
            if (dead) return;
            const made = makeWordTexture('LoopersLab', 7, family);
            tex = made.tex;
            for (const l of [layers.nebula, layers.stars, layers.dust]) {
                const u = (l.material as THREE.ShaderMaterial).uniforms;
                u.uWordTex.value = made.tex;
                u.uWordN.value = made.count;
            }
        };
        void build();
        return () => {
            dead = true;
            tex?.dispose();
        };
    }, [layers]);

    useFrame(({ camera, pointer, clock, gl }, dt) => {
        const time = clock.elapsedTime;
        const cam = camera as THREE.PerspectiveCamera;
        const scale = gl.domElement.height / (2 * Math.tan((cam.fov * Math.PI) / 360));
        /* Morph runs from the top of the page to the end of How We Work. */
        const morphGoal = state.reduced ? 1 : state.stage.morph;
        cam.updateMatrixWorld();
        const halfH = 9 * Math.tan((cam.fov * Math.PI) / 360);
        const halfW = halfH * cam.aspect;
        const wide = cam.aspect > 1.1;
        infCentre.current.copy(cam.localToWorld(new THREE.Vector3(halfW * (wide ? 0.5 : 0.3), 0, -9)));
        const tanHalf = Math.tan((cam.fov * Math.PI) / 360);
        const halfH14 = 14 * tanHalf;
        const wordC = cam.localToWorld(new THREE.Vector3(0, halfH14 * 0.02, -14));
        const galC = cam.localToWorld(new THREE.Vector3(0, 0, -26));
        infRight.current.set(1, 0, 0).applyQuaternion(cam.quaternion);
        infUp.current.set(0, 1, 0).applyQuaternion(cam.quaternion);
        infFwd.current.set(0, 0, -1).applyQuaternion(cam.quaternion);

        const ease = (cur: number, goal: number, k: number) => cur + (goal - cur) * Math.min(1, dt * k);
        burst.current = state.reduced ? state.stage.burst : ease(burst.current, state.stage.burst, 1.6);
        word.current = state.reduced ? state.stage.word : ease(word.current, state.stage.word, 2);
        const ms = mouse.current;
        const lerpK = 1 - Math.exp(-dt * 10);
        ms.x += (ms.tx - ms.x) * lerpK;
        ms.y += (ms.ty - ms.y) * lerpK;
        const interGoal =
            ms.seen && !state.reduced ? THREE.MathUtils.smoothstep(state.stage.morph, 0.03, 0.25) : 0;
        ms.inter = ease(ms.inter, interGoal, 4);
        const roll = 0.32;
        const tilt = 0.3;
        const R = infRight.current;
        const U = infUp.current;
        const F = infFwd.current;
        const galD = new THREE.Vector3().addScaledVector(R, Math.cos(roll)).addScaledVector(U, Math.sin(roll));
        const perp = new THREE.Vector3().addScaledVector(R, -Math.sin(roll)).addScaledVector(U, Math.cos(roll));
        const galE = new THREE.Vector3().addScaledVector(F, Math.cos(tilt)).addScaledVector(perp, Math.sin(tilt));
        const galN = new THREE.Vector3().addScaledVector(perp, Math.cos(tilt)).addScaledVector(F, -Math.sin(tilt));
        const helixH = halfH * 1.7;
        const helixR = Math.min(halfH * 0.4, halfW * 0.22);

        /* The column of light stands on the core: the stars that join it and the strips share one frame. */
        PILLAR_STATE.t += (state.stage.work - PILLAR_STATE.t) * Math.min(1, dt * 1.2);
        const pillarScale = pillarFrame(cam, cam.aspect, PIL_C, PIL_Q);
        PIL_U.set(0, PILLAR_HALF * pillarScale, 0).applyQuaternion(PIL_Q);
        PIL_A.set(pillarScale, 0, 0).applyQuaternion(PIL_Q);
        PIL_B.set(0, 0, pillarScale).applyQuaternion(PIL_Q);

        for (const l of [layers.nebula, layers.stars, layers.dust]) {
            const u = (l.material as THREE.ShaderMaterial).uniforms;
            u.uTime.value = state.reduced ? 0 : time;
            u.uScale.value = scale;
            u.uConv.value += (state.stage.converge - u.uConv.value) * Math.min(1, dt * 3);
            u.uFocus.value.copy(focusTarget.current);
            u.uMorph.value += (morphGoal - u.uMorph.value) * Math.min(1, dt * 2.5);
            u.uInfC.value.copy(infCentre.current);
            u.uInfR.value.copy(infRight.current);
            u.uInfU.value.copy(infUp.current);
            u.uInfF.value.copy(infFwd.current);
            u.uHelix.value.set(helixR, helixH);
            u.uBurst.value = burst.current;
            u.uWord.value = word.current;
            u.uGalC.value.copy(galC);
            u.uGalD.value.copy(galD);
            u.uGalE.value.copy(galE);
            u.uGalN.value.copy(galN);
            u.uWordC.value.copy(wordC);
            u.uWordS.value = halfH14 * cam.aspect * 0.74;
            u.uMouse.value.set(ms.x, ms.y);
            u.uAspect.value = cam.aspect;
            u.uTanHalf.value = tanHalf;
            u.uInter.value = ms.inter;
            u.uPxr.value = gl.getPixelRatio();
            u.uPillar.value = PILLAR_STATE.t;
            u.uPilC.value.copy(PIL_C);
            u.uPilU.value.copy(PIL_U);
            u.uPilA.value.copy(PIL_A);
            u.uPilB.value.copy(PIL_B);
        }
        /* The dust lane darkens as the galaxy opens. */
        (layers.dust.material as THREE.ShaderMaterial).uniforms.uAlpha.value = 0.07 + 0.1 * burst.current * (1 - word.current);

        // Weighted camera: it eases toward the scroll position
        /* One continuous path, never a blend that snaps back: the camera rides the page progress,
           gains a smooth offset as Services approaches, then advances station to station while it is pinned.
           The offset stays after Services, so there is no rewind on the way out. */
        const along = (5 * 0.07 - (state.stage.svS1 - state.stage.svS0)) * state.stage.serviceLocal;
        const goalT = state.progress + along;
        camT.current += (goalT - camT.current) * Math.min(1, dt * (state.reduced ? 20 : 4));
        const t = ((camT.current % 1) + 1) % 1;
        const pos = curve.getPointAt((t + 0.985) % 1);
        const ahead = curve.getPointAt((t + 0.07) % 1);
        const far = curve.getPointAt((t + 0.09) % 1);

        tmp.current.copy(pos);
        tmp.current.y += 0.5;
        if (!state.reduced) {
            tmp.current.x += pointer.x * 0.5;
            tmp.current.y += pointer.y * 0.3;
        }
        camera.position.lerp(tmp.current, Math.min(1, dt * 6));
        focusTarget.current.copy(ahead).add(new THREE.Vector3(7, 1.2, 0));
        look.current.lerp(far, Math.min(1, dt * 6));
        camera.lookAt(look.current);

        // Density follows the scroll: full at the top, thinning gradually as the page goes on.
        const keep = Math.max(1 - 0.45 * THREE.MathUtils.smoothstep(state.progress, 0.1, 0.9), burst.current);
        const drawN = Math.floor(starCount * keep);
        if (drawN !== lastDraw.current) {
            lastDraw.current = drawN;
            layers.stars.geometry.setDrawRange(0, drawN);
            layers.dust.geometry.setDrawRange(0, Math.floor(layers.dust.geometry.attributes.position.count * keep * (1 - 0.7 * burst.current)));
        }
    });

    return (
        <>
            <primitive object={layers.deep} />
            <primitive object={layers.stars} />
            <primitive object={layers.dust} />
            <ambientLight intensity={0.12} />
            <Pillar state={state} />
            <SkyChart state={state} />
        </>
    );
}

export default function HomeScene({ state }: { state: HomeState }) {
    return (
        <Canvas
            dpr={[1, 1.75]}
            camera={{ fov: 55, near: 0.05, far: 140, position: [-6, -3.4, 0] }}
            gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.NoToneMapping }}
            eventSource={typeof document !== 'undefined' ? document.documentElement : undefined}
            eventPrefix="client"
        >
            <color attach="background" args={['#030305']} />
            <Environment />
            <Galaxy state={state} />
            <EffectComposer multisampling={0} enableNormalPass={false}>
                <Bloom mipmapBlur intensity={0.62} luminanceThreshold={0.9} luminanceSmoothing={0.3} radius={0.75} />
                <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
                <Noise opacity={0.04} />
                <Vignette eskil={false} offset={0.22} darkness={0.8} />
            </EffectComposer>
        </Canvas>
    );
}
