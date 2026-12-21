'use client';

import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { Bloom, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/* Blackbody colour for a star temperature, linear RGB. Tanner Helland's fit. */
function kelvinLinear(kelvin: number): THREE.Color {
    const t = kelvin / 100;
    const clamp = (v: number) => Math.min(255, Math.max(0, v)) / 255;
    const r = t <= 66 ? 255 : 329.698727446 * Math.pow(t - 60, -0.1332047592);
    const g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * Math.pow(t - 60, -0.0755148492);
    const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
    return new THREE.Color(clamp(r) ** 2.2, clamp(g) ** 2.2, clamp(b) ** 2.2);
}

const STAR_TEMPS = [2800, 3800, 5200, 6800, 9000, 14000];
const STAR_COLORS = STAR_TEMPS.map(kelvinLinear);

/* The stream: a curve through space, stars scattered around it. */
const PATH = new THREE.CatmullRomCurve3(
    [
        new THREE.Vector3(-30, -1.5, -14),
        new THREE.Vector3(-16, -0.5, -7),
        new THREE.Vector3(-4, 0.4, -2),
        new THREE.Vector3(6, 0.2, 3),
        new THREE.Vector3(16, -0.6, 8),
        new THREE.Vector3(28, 0.8, 13),
        new THREE.Vector3(42, 0.2, 18),
        new THREE.Vector3(58, -0.8, 22),
    ],
    false,
    'catmullrom',
    0.5,
);

function buildStream(count: number) {
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const size = new Float32Array(count);
    const alpha = new Float32Array(count);
    const up = new THREE.Vector3(0, 1, 0);
    const p = new THREE.Vector3();
    const tan = new THREE.Vector3();
    const nrm = new THREE.Vector3();
    const bin = new THREE.Vector3();
    const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
    for (let i = 0; i < count; i++) {
        const u = Math.random() ** 0.9;
        PATH.getPointAt(u, p);
        PATH.getTangentAt(u, tan);
        nrm.crossVectors(tan, up).normalize();
        bin.crossVectors(nrm, tan).normalize();
        const width = (1.2 + 3.2 * Math.random()) * (0.6 + 0.4 * Math.sin(u * Math.PI));
        const a = gauss() * width;
        const b = gauss() * width * 0.22;
        pos[i * 3] = p.x + nrm.x * a + bin.x * b;
        pos[i * 3 + 1] = p.y + nrm.y * a + bin.y * b;
        pos[i * 3 + 2] = p.z + nrm.z * a + bin.z * b;
        const c = STAR_COLORS[Math.floor(Math.random() * STAR_COLORS.length)];
        col[i * 3] = c.r;
        col[i * 3 + 1] = c.g;
        col[i * 3 + 2] = c.b;
        const r = Math.random();
        size[i] = r > 0.995 ? 3.2 : 0.4 + r * r * 1.6;
        alpha[i] = 0.25 + Math.random() * 0.75;
    }
    return { pos, col, size, alpha };
}

const streamVert = /* glsl */ `
attribute float aSize;
attribute float aAlpha;
attribute vec3 aColor;
uniform float uPx;
varying vec3 vC;
varying float vA;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = min(aSize * uPx / max(-mv.z, 1.0), 6.0);
  vC = aColor;
  vA = aAlpha;
}`;

const streamFrag = /* glsl */ `
varying vec3 vC;
varying float vA;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c) * 2.0;
  float a = exp(-d * d * 3.5) * vA;
  gl_FragColor = vec4(vC * a, 1.0);
}`;

const skyVert = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const skyFrag = /* glsl */ `
uniform sampler2D uMap;
uniform float uBright;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float lon = atan(d.z, d.x);
  float lat = asin(clamp(d.y, -1.0, 1.0));
  vec2 uv = vec2(lon / 1.8 + 0.5, 0.5 + lat / 1.6);
  float fx = smoothstep(0.0, 0.2, uv.x) * smoothstep(1.0, 0.8, uv.x);
  float fy = smoothstep(0.0, 0.2, uv.y) * smoothstep(1.0, 0.8, uv.y);
  vec3 c = texture2D(uMap, clamp(uv, 0.0, 1.0)).rgb * uBright * fx * fy;
  gl_FragColor = vec4(c, 1.0);
}`;

function Stream({ count }: { count: number }) {
    const { gl } = useThree();
    const data = useMemo(() => buildStream(count), [count]);
    const mat = useMemo(
        () =>
            new THREE.ShaderMaterial({
                vertexShader: streamVert,
                fragmentShader: streamFrag,
                uniforms: { uPx: { value: 30 } },
                transparent: true,
                depthWrite: false,
                blending: THREE.AdditiveBlending,
            }),
        [],
    );
    useFrame(() => {
        mat.uniforms.uPx.value = gl.domElement.height / 90;
    });
    return (
        <points frustumCulled={false}>
            <bufferGeometry>
                <bufferAttribute attach="attributes-position" args={[data.pos, 3]} />
                <bufferAttribute attach="attributes-aColor" args={[data.col, 3]} />
                <bufferAttribute attach="attributes-aSize" args={[data.size, 1]} />
                <bufferAttribute attach="attributes-aAlpha" args={[data.alpha, 1]} />
            </bufferGeometry>
            <primitive object={mat} attach="material" />
        </points>
    );
}

function Sky() {
    const map = useLoader(THREE.TextureLoader, '/home/milkyway-band.jpg');
    useMemo(() => {
        map.colorSpace = THREE.SRGBColorSpace;
    }, [map]);
    const mat = useMemo(
        () =>
            new THREE.ShaderMaterial({
                vertexShader: skyVert,
                fragmentShader: skyFrag,
                uniforms: { uMap: { value: map }, uBright: { value: 1.1 } },
                side: THREE.BackSide,
                depthWrite: false,
            }),
        [map],
    );
    return (
        <mesh renderOrder={-1} frustumCulled={false}>
            <sphereGeometry args={[400, 64, 32]} />
            <primitive object={mat} attach="material" />
        </mesh>
    );
}

/* A brass ring facing the camera. Drag to spin it. */
function BrassRing({ onNode, active }: { onNode: (i: number | null) => void; active: number | null }) {
    const group = useRef<THREE.Group>(null);
    const drag = useRef<{ x: number } | null>(null);
    const spin = useRef(0);
    const { gl } = useThree();
    const pos = useMemo(() => PATH.getPointAt(0.62), []);
    const facing = useMemo(() => PATH.getPointAt(0.5), []);

    useEffect(() => {
        const el = gl.domElement;
        const down = (e: PointerEvent) => {
            if (!group.current) return;
            drag.current = { x: e.clientX };
        };
        const move = (e: PointerEvent) => {
            if (!drag.current) return;
            spin.current += (e.clientX - drag.current.x) * 0.006;
            drag.current.x = e.clientX;
        };
        const up = () => {
            drag.current = null;
        };
        el.addEventListener('pointerdown', down);
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
        return () => {
            el.removeEventListener('pointerdown', down);
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', up);
        };
    }, [gl]);

    useFrame(() => {
        if (!group.current) return;
        group.current.rotation.z += (spin.current - group.current.rotation.z) * 0.12;
    });

    const nodes = [0, 1, 2, 3];
    return (
        <group position={pos} ref={group} onUpdate={(g) => g.lookAt(facing)}>
            <mesh>
                <torusGeometry args={[2.4, 0.035, 24, 220]} />
                <meshStandardMaterial color="#d4a94f" metalness={1} roughness={0.3} envMapIntensity={0.9} />
            </mesh>
            {nodes.map((i) => {
                const a = (i / nodes.length) * Math.PI * 2 + Math.PI / 4;
                const hot = active === i;
                return (
                    <mesh
                        key={i}
                        position={[Math.cos(a) * 2.4, Math.sin(a) * 2.4, 0]}
                        scale={hot ? 1.7 : 1}
                        onPointerOver={() => {
                            document.body.style.cursor = 'pointer';
                            onNode(i);
                        }}
                        onPointerOut={() => {
                            document.body.style.cursor = '';
                            onNode(null);
                        }}
                    >
                        <sphereGeometry args={[0.13, 24, 24]} />
                        <meshStandardMaterial
                            color="#f3ebdd"
                            emissive="#f3ebdd"
                            emissiveIntensity={hot ? 3.2 : 1.2}
                            metalness={0.3}
                            roughness={0.35}
                        />
                    </mesh>
                );
            })}
        </group>
    );
}

/* Three project frames along the path. They lean in when hovered. */
function Frames({ images, onOpen }: { images: string[]; onOpen: (i: number | null) => void }) {
    const textures = useLoader(THREE.TextureLoader, images);
    /* Spaced along the path, alternating sides and clear of the ring's silhouette. */
    const cfg = [
        { u: 0.66, side: -11, up: 3.5 },
        { u: 0.76, side: 11, up: -3.2 },
        { u: 0.86, side: -10, up: -2.0 },
    ];
    return (
        <>
            {textures.map((tex, i) => {
                tex.colorSpace = THREE.SRGBColorSpace;
                const c = cfg[i];
                const p = PATH.getPointAt(c.u).add(new THREE.Vector3(c.side, c.up, 0));
                const face = PATH.getPointAt(Math.max(0, c.u - 0.2));
                return (
                    <mesh
                        key={i}
                        position={p}
                        onUpdate={(m) => m.lookAt(face)}
                        onPointerOver={() => {
                            document.body.style.cursor = 'pointer';
                            onOpen(i);
                        }}
                        onPointerOut={() => {
                            document.body.style.cursor = '';
                            onOpen(null);
                        }}
                    >
                        <planeGeometry args={[4.2, 2.6]} />
                        <meshBasicMaterial map={tex} toneMapped={false} />
                    </mesh>
                );
            })}
        </>
    );
}

/* Camera rides the path with the scroll, and drifts with the pointer. */
function Rig({ progress, pointer }: { progress: { current: number }; pointer: { current: { x: number; y: number } } }) {
    const cam = useRef<THREE.PerspectiveCamera>(null);
    const look = useMemo(() => new THREE.Vector3(), []);
    const smooth = useRef(0);
    const tan = useMemo(() => new THREE.Vector3(), []);
    useFrame(({ camera }) => {
        smooth.current += (progress.current - smooth.current) * 0.08;
        const u = 0.02 + smooth.current * 0.52;
        const p = PATH.getPointAt(u);
        PATH.getTangentAt(u, tan);
        const ahead = p.clone().addScaledVector(tan, 14);
        look.lerp(ahead, 0.2);
        camera.position.set(
            p.x - tan.x * 7 + pointer.current.x * 0.9,
            p.y - tan.y * 7 + 1.4 + pointer.current.y * 0.6,
            p.z - tan.z * 7,
        );
        camera.lookAt(look);
    });
    return <perspectiveCamera ref={cam} fov={50} near={0.1} far={800} />;
}

export interface Scene3DProps {
    progress: { current: number };
    pointer: { current: { x: number; y: number } };
    onRingNode: (i: number | null) => void;
    ringActive: number | null;
    onFrame: (i: number | null) => void;
    images: string[];
}

export default function Scene3D(props: Scene3DProps) {
    return (
        <Canvas
            dpr={[1, 1.75]}
            camera={{ fov: 50, near: 0.1, far: 800, position: [0, 0, 0] }}
            gl={{ antialias: false, powerPreference: 'high-performance' }}
            onCreated={({ gl, scene }) => {
                gl.toneMapping = THREE.NoToneMapping;
                const pm = new THREE.PMREMGenerator(gl);
                scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
            }}
        >
            <color attach="background" args={['#050407']} />
            <Rig progress={props.progress} pointer={props.pointer} />
            <Sky />
            <Stream count={160000} />
            <BrassRing onNode={props.onRingNode} active={props.ringActive} />
            <Frames images={props.images} onOpen={props.onFrame} />
            <EffectComposer>
                <Bloom intensity={0.55} luminanceThreshold={0.8} luminanceSmoothing={0.15} mipmapBlur />
                <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
                <Vignette eskil={false} offset={0.2} darkness={0.7} />
            </EffectComposer>
        </Canvas>
    );
}
