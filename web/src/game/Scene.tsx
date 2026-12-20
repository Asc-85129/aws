import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { Game, Phase } from "./logic";

type V = [number, number, number];

/** A texture drawn in code: wood grain, brick or cloth. */
function painted(draw: (c: CanvasRenderingContext2D) => void, repeat = 1) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  draw(canvas.getContext("2d")!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat, repeat);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
const wood = () => painted((c) => {
  c.fillStyle = "#8a5328"; c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 140; i++) {
    c.strokeStyle = `rgba(${i % 2 ? "60,30,10" : "190,130,70"},.35)`; c.lineWidth = 1 + Math.random() * 3;
    const y = Math.random() * 512; c.beginPath(); c.moveTo(0, y);
    c.bezierCurveTo(170, y + 14, 340, y - 14, 512, y); c.stroke();
  }
});
const brick = () => painted((c) => {
  c.fillStyle = "#e9c9a0"; c.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 8; row++) for (let col = -1; col < 5; col++) {
    c.fillStyle = `hsl(${14 + Math.random() * 8} 62% ${38 + Math.random() * 10}%)`;
    c.fillRect(col * 128 + (row % 2) * 64 + 4, row * 64 + 4, 120, 56);
  }
}, 3);

/** Where the camera stands for each step. */
const SHOTS: Record<Phase, [V, V]> = {
  order: [[0, 2.6, 7.2], [0, 1.6, -1]], grate: [[-3.4, 3.4, 3.4], [-3.4, 0.4, 0.2]],
  ghee: [[0, 3.9, 3.6], [0, 0.4, 0]], carrot: [[-0.8, 4, 4], [-0.6, 0.3, 0]],
  roast: [[0, 3.6, 2.7], [0, 0.4, 0]], sugar: [[0.4, 3.9, 3.6], [0.3, 0.4, 0]],
  mawa: [[0.8, 4, 4], [0.6, 0.3, 0]], simmer: [[0, 3.6, 2.7], [0, 0.4, 0]],
  cardamom: [[0, 3.3, 2.6], [0, 0.4, 0]], serve: [[3, 3.2, 3.6], [2.8, 0.4, 0.4]],
  score: [[0, 2.8, 7], [0, 1.4, -1]],
};

function CameraRig({ phase }: { phase: Phase }) {
  const { camera, pointer } = useThree();
  const look = useRef(new THREE.Vector3(0, 1.5, -1));
  useFrame((_, dt) => {
    const [from, to] = SHOTS[phase];
    const ease = 1 - Math.exp(-dt * 3);
    // Moving the pointer leans the view, like turning your head.
    const stirring = phase === "roast" || phase === "simmer";
    const lean = stirring ? 0.15 : 0.7;
    camera.position.lerp(new THREE.Vector3(from[0] + pointer.x * lean, from[1] + pointer.y * lean * 0.5, from[2]), ease);
    look.current.lerp(new THREE.Vector3(...to), ease);
    camera.lookAt(look.current);
  });
  return null;
}

function Flame({ heat }: { heat: number }) {
  const group = useRef<THREE.Group>(null);
  useFrame(({ clock }) => group.current?.children.forEach((flame, i) => {
    const s = heat * 0.42 * (0.85 + Math.sin(clock.elapsedTime * 14 + i * 2) * 0.2);
    flame.scale.set(1, Math.max(0.01, s), 1);
  }));
  return (
    <group ref={group} position={[0, -0.05, 0]}>
      {Array.from({ length: 16 }, (_, i) => {
        const a = (i / 16) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.cos(a) * 0.75, 0.15, Math.sin(a) * 0.75]}>
            <coneGeometry args={[0.09, 0.4, 8]} />
            <meshBasicMaterial color={i % 2 ? "#ff9f1c" : "#4dabf7"} transparent opacity={0.85} />
          </mesh>
        );
      })}
    </group>
  );
}

const SHREDS = 900;
/** The halwa itself: shreds and lumps that change colour, shine and move as you stir. */
function Food({ game }: { game: Game }) {
  const shreds = useRef<THREE.InstancedMesh>(null);
  const lumps = useRef<THREE.Group>(null);
  const spin = useRef(0);
  const seeds = useMemo(() => Array.from({ length: SHREDS }, () => ({
    r: Math.sqrt(Math.random()) * 0.98, a: Math.random() * Math.PI * 2, h: Math.random(),
    turn: Math.random() * Math.PI, fall: Math.random(), tone: Math.random() })), []);
  const has = (item: string) => game.added.includes(item);
  const stage = ORDER_INDEX[game.phase];
  const depth = stage > ORDER_INDEX.roast ? 1 : game.phase === "roast" ? game.cooked : 0;
  const done = stage > ORDER_INDEX.simmer ? 1 : game.phase === "simmer" ? game.cooked : 0;
  const dropped = useRef(0);

  useFrame((_, dt) => {
    const mesh = shreds.current;
    if (!mesh) return;
    spin.current += (game.stir - spin.current) * Math.min(1, dt * 6);
    dropped.current = has("carrot") ? Math.min(1, dropped.current + dt * 1.2) : 0;
    const colour = new THREE.Color("#ff7a1a").lerp(new THREE.Color("#c2410c"), depth)
      .lerp(new THREE.Color("#8f2d0c"), done).lerp(new THREE.Color("#1c0d05"), game.burn);
    const o = new THREE.Object3D();
    seeds.forEach((s, i) => {
      const a = s.a + spin.current * (1.2 - s.r * 0.5);
      const settle = Math.max(0, Math.min(1, dropped.current * 1.6 - s.fall * 0.6));
      o.position.set(Math.cos(a) * s.r, 0.3 + s.h * 0.2 * (1 - s.r * 0.5) + (1 - settle) * 2.5, Math.sin(a) * s.r);
      o.rotation.set(s.turn, a, s.turn * 2);
      o.scale.setScalar(has("carrot") ? 1 - done * 0.25 : 0);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      mesh.setColorAt(i, colour.clone().offsetHSL(0, 0, (s.tone - 0.5) * 0.12));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    if (lumps.current) lumps.current.rotation.y = -spin.current;
  });

  return (
    <group>
      {has("ghee") && (
        <mesh position={[0, 0.27, 0]} rotation-x={-Math.PI / 2}>
          <circleGeometry args={[1.02, 48]} />
          <meshStandardMaterial color="#ffc93c" roughness={0.08} metalness={0.4} />
        </mesh>
      )}
      <instancedMesh ref={shreds} args={[undefined, undefined, SHREDS]} frustumCulled={false}>
        <boxGeometry args={[0.2, 0.035, 0.035]} />
        <meshStandardMaterial roughness={0.55 - done * 0.3} />
      </instancedMesh>
      <group ref={lumps}>
        {has("mawa") && Array.from({ length: 22 }, (_, i) => (
          <mesh key={i} position={[Math.cos(i * 2.4) * (0.2 + (i % 5) * 0.15), 0.48, Math.sin(i * 2.4) * (0.2 + (i % 5) * 0.15)]}
            scale={1 - done * 0.6}>
            <dodecahedronGeometry args={[0.09]} />
            <meshStandardMaterial color="#f5dfae" roughness={0.9} />
          </mesh>
        ))}
        {has("sugar") && done < 0.5 && Array.from({ length: 120 }, (_, i) => (
          <mesh key={i} position={[Math.cos(i * 2.4) * Math.sqrt(i / 130), 0.54, Math.sin(i * 2.4) * Math.sqrt(i / 130)]}
            scale={1 - done * 2}>
            <boxGeometry args={[0.028, 0.028, 0.028]} />
            <meshStandardMaterial color="#ffffff" roughness={0.15} />
          </mesh>
        ))}
        {game.pinches > 0 && Array.from({ length: game.pinches * 14 }, (_, i) => (
          <mesh key={i} position={[Math.cos(i * 1.7) * ((i % 9) / 10), 0.56, Math.sin(i * 1.7) * ((i % 9) / 10)]}>
            <sphereGeometry args={[0.022, 6, 6]} />
            <meshStandardMaterial color={i % 3 ? "#5c8a3c" : "#f1e3c6"} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
const ORDER_INDEX: Record<Phase, number> = { order: 0, grate: 1, ghee: 2, carrot: 3, roast: 4, sugar: 5, mawa: 6, simmer: 7, cardamom: 8, serve: 9, score: 10 };

/** Soft puffs rising from a hot pan. */
function Steam({ amount, dark }: { amount: number; dark: number }) {
  const group = useRef<THREE.Group>(null);
  useFrame(({ clock }) => group.current?.children.forEach((puff, i) => {
    const t = (clock.elapsedTime * 0.35 + i / 14) % 1;
    puff.position.set(Math.sin(i * 7 + t * 4) * 0.5, 0.6 + t * 2, Math.cos(i * 5 + t * 3) * 0.4);
    puff.scale.setScalar(0.08 + t * 0.28);
    ((puff as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = amount * (1 - t) * 0.22;
  }));
  return (
    <group ref={group}>
      {Array.from({ length: 14 }, (_, i) => (
        <mesh key={i}><sphereGeometry args={[1, 10, 10]} />
          <meshBasicMaterial color={dark > 0.35 ? "#444" : "#fff"} transparent depthWrite={false} /></mesh>
      ))}
    </group>
  );
}

function Snow() {
  const group = useRef<THREE.Group>(null);
  useFrame(({ clock }) => group.current?.children.forEach((flake, i) => {
    flake.position.y = 1.2 - ((clock.elapsedTime * 0.25 + i * 0.137) % 1) * 2.4;
  }));
  return (
    <group ref={group}>
      {Array.from({ length: 40 }, (_, i) => (
        <mesh key={i} position={[((i * 37) % 30) / 10 - 1.5, 0, 0.06]}>
          <circleGeometry args={[0.022, 8]} /><meshBasicMaterial color="#fff" />
        </mesh>
      ))}
    </group>
  );
}

/** A clickable bowl of one ingredient. */
function Bowl({ at, fill, show, onClick }: { at: V; fill: string; show: boolean; onClick?: () => void }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.position.y = at[1] + (onClick ? Math.abs(Math.sin(clock.elapsedTime * 4)) * 0.18 : 0);
  });
  return (
    <group ref={ref} position={at} onClick={onClick}
      onPointerOver={() => onClick && (document.body.style.cursor = "pointer")}
      onPointerOut={() => (document.body.style.cursor = "")}>
      <mesh castShadow><cylinderGeometry args={[0.52, 0.34, 0.36, 32, 1, true]} />
        <meshStandardMaterial color="#c9932b" metalness={0.75} roughness={0.3} side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, -0.17, 0]} rotation-x={-Math.PI / 2}><circleGeometry args={[0.35, 32]} />
        <meshStandardMaterial color="#c9932b" metalness={0.75} roughness={0.3} /></mesh>
      {show && <mesh position={[0, 0.08, 0]} scale={[1, 0.45, 1]}><sphereGeometry args={[0.45, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color={fill} roughness={0.8} /></mesh>}
    </group>
  );
}

/** Our own customer, waiting at the window. */
function Customer({ happy }: { happy: boolean }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.position.y = Math.sin(clock.elapsedTime * (happy ? 8 : 2)) * (happy ? 0.12 : 0.03);
  });
  return (
    <group position={[-2.4, 0, -2.4]}><group ref={ref}>
      <mesh position={[0, 0.8, 0]}><capsuleGeometry args={[0.55, 0.8, 8, 24]} /><meshStandardMaterial color="#2b8a3e" /></mesh>
      <mesh position={[0, 2.05, 0]}><sphereGeometry args={[0.5, 32, 32]} /><meshStandardMaterial color="#c98c65" /></mesh>
      <mesh position={[0, 2.38, -0.02]}><sphereGeometry args={[0.45, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#e03131" /></mesh>
      <mesh position={[0, 2.86, 0]}><sphereGeometry args={[0.13, 12, 12]} /><meshStandardMaterial color="#fff" /></mesh>
      {[-0.17, 0.17].map((x) => <mesh key={x} position={[x, 2.1, 0.46]}><sphereGeometry args={[0.055, 12, 12]} /><meshStandardMaterial color="#1a0d06" /></mesh>)}
      <mesh position={[0, 1.9, 0.45]} rotation-z={happy ? Math.PI : 0}><torusGeometry args={[0.12, 0.025, 8, 24, Math.PI]} /><meshStandardMaterial color="#5c1a0b" /></mesh>
      <mesh position={[0, 1.5, 0]}><torusGeometry args={[0.38, 0.13, 12, 32]} /><meshStandardMaterial color="#ffb703" /></mesh>
    </group></group>
  );
}

export function Scene({ game, onAdd, onPinch }: { game: Game; onAdd: (item: "carrot" | "mawa") => void; onPinch: () => void }) {
  const textures = useMemo(() => ({ wood: wood(), brick: brick() }), []);
  useEffect(() => () => { textures.wood.dispose(); textures.brick.dispose(); document.body.style.cursor = ""; }, [textures]);
  const hot = game.added.includes("ghee");
  const pan = useMemo(() => [[0, 0], [0.55, 0.04], [0.95, 0.22], [1.2, 0.55], [1.28, 0.62]].map(([x, y]) => new THREE.Vector2(x, y)), []);
  const served = game.phase === "serve" || game.phase === "score";
  return (
    <>
      <color attach="background" args={["#2a1409"]} />
      <ambientLight intensity={0.8} color="#ffe8cc" />
      <directionalLight position={[3, 6, 4]} intensity={1.6} color="#fff1d6" />
      <pointLight position={[0, 0.3, 1.2]} intensity={game.heat * 2} color="#ff7b00" distance={6} />
      <pointLight position={[-4, 3, 0]} intensity={12} color="#ffcf8a" />
      <CameraRig phase={game.phase} />

      <mesh position={[0, 2, -3.6]}><planeGeometry args={[18, 10]} /><meshStandardMaterial map={textures.brick} /></mesh>
      <group position={[2.6, 2.6, -3.5]}>
        <mesh><planeGeometry args={[3.4, 2.6]} /><meshBasicMaterial color="#14305c" /></mesh>
        <mesh position={[0.9, 0.7, 0.02]}><circleGeometry args={[0.28, 32]} /><meshBasicMaterial color="#fff3bf" /></mesh>
        <Snow />
        {[[0, 1.35, 3.6, 0.14], [0, -1.35, 3.6, 0.14], [-1.75, 0, 0.14, 2.8], [1.75, 0, 0.14, 2.8], [0, 0, 0.08, 2.6]].map(([x, y, w, h], i) => (
          <mesh key={i} position={[x, y, 0.08]}><boxGeometry args={[w, h, 0.12]} /><meshStandardMaterial map={textures.wood} /></mesh>))}
      </group>
      <mesh position={[0, -0.55, 0]}><boxGeometry args={[11, 0.5, 4.4]} /><meshStandardMaterial map={textures.wood} roughness={0.55} /></mesh>
      <mesh position={[0, -2.6, -0.2]}><boxGeometry args={[10.6, 3.6, 3.6]} /><meshStandardMaterial color="#7c2d12" /></mesh>
      {Array.from({ length: 9 }, (_, i) => (
        <mesh key={i} position={[-4 + i, 4.45 - Math.sin((i / 8) * Math.PI) * 0.35, -3.3]}>
          <sphereGeometry args={[0.09, 12, 12]} /><meshBasicMaterial color={["#ffd43b", "#ff6b6b", "#69db7c"][i % 3]} /></mesh>))}

      <mesh position={[0, -0.18, 0]}><cylinderGeometry args={[1.25, 1.35, 0.22, 48]} /><meshStandardMaterial color="#2f2f33" metalness={0.8} roughness={0.35} /></mesh>
      <Flame heat={game.phase === "order" || game.phase === "grate" || served ? 0 : game.heat} />
      <mesh position={[0, 0.18, 0]}><latheGeometry args={[pan, 64]} /><meshStandardMaterial color="#8d939b" metalness={0.85} roughness={0.28} side={THREE.DoubleSide} /></mesh>
      {[-1.42, 1.42].map((x) => <mesh key={x} position={[x, 0.8, 0]} rotation-x={Math.PI / 2}><torusGeometry args={[0.2, 0.05, 12, 24]} /><meshStandardMaterial color="#8d939b" metalness={0.85} roughness={0.3} /></mesh>)}
      <Food game={game} />
      <Steam amount={hot && !served ? game.heat / 3 + game.burn : 0} dark={game.burn} />
      <group rotation-y={-game.stir} visible={game.phase === "roast" || game.phase === "simmer"}>
        <group position={[0.55, 0.75, 0]} rotation-z={-0.6}>
          <mesh position={[0, 0.6, 0]}><cylinderGeometry args={[0.055, 0.07, 1.5, 12]} /><meshStandardMaterial map={textures.wood} /></mesh>
          <mesh position={[0, -0.22, 0]} scale={[1.4, 1, 0.4]}><sphereGeometry args={[0.16, 16, 16]} /><meshStandardMaterial map={textures.wood} /></mesh>
        </group>
      </group>

      {/* grating board */}
      <group position={[-3.5, -0.2, 0.3]}>
        <mesh><boxGeometry args={[1.8, 0.12, 1.5]} /><meshStandardMaterial map={textures.wood} color="#e8c48f" /></mesh>
        {[0, 1, 2].map((i) => (
          <mesh key={i} position={[-0.3 + i * 0.3, 0.3, -0.2]} rotation-z={Math.PI / 2 + i * 0.1} scale={[1, Math.max(0.05, 1 - game.grated), 1]}>
            <coneGeometry args={[0.16, 1.2, 16]} /><meshStandardMaterial color="#f76707" roughness={0.6} /></mesh>))}
        <mesh position={[0.3, 0.1, 0.35]} scale={[1, 0.6 * game.grated + 0.001, 1]}><coneGeometry args={[0.55, 0.7, 24]} /><meshStandardMaterial color="#ff7a1a" roughness={1} /></mesh>
      </group>
      <Bowl at={[-1.9, -0.1, 1.2]} fill="#ff7a1a" show={game.grated === 1 && !game.added.includes("carrot")}
        onClick={game.phase === "carrot" ? () => onAdd("carrot") : undefined} />
      <Bowl at={[1.9, -0.1, 1.2]} fill="#f5dfae" show={!game.added.includes("mawa")}
        onClick={game.phase === "mawa" ? () => onAdd("mawa") : undefined} />
      <Bowl at={[2, -0.1, -0.3]} fill="#8aa866" show
        onClick={game.phase === "cardamom" ? onPinch : undefined} />

      {served && (
        <group position={[3.2, -0.2, 0.7]}>
          <mesh><cylinderGeometry args={[0.8, 0.6, 0.18, 40]} /><meshStandardMaterial color="#fff4e6" /></mesh>
          <mesh position={[0, 0.09, 0]} scale={[1, 0.55, 1]}><sphereGeometry args={[0.55, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color={game.burn > 0.35 ? "#3b1a0a" : "#a93a0c"} roughness={0.35} /></mesh>
          {Array.from({ length: 10 }, (_, i) => <mesh key={i} position={[Math.cos(i * 2.4) * 0.3, 0.36, Math.sin(i * 2.4) * 0.3]} rotation={[i, i * 2, 0]}>
            <boxGeometry args={[0.13, 0.04, 0.07]} /><meshStandardMaterial color={i % 2 ? "#74b816" : "#f8e3bd"} /></mesh>)}
        </group>
      )}
      <Customer happy={game.phase === "score"} />
    </>
  );
}
