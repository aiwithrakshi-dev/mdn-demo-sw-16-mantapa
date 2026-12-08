/*! Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { Canvas } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei/core/RoundedBox.js";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

const POSTER_URL =
  "/manus-storage/public/async-images/aEkRBT4G2oDgzY18PeNWJu/image-1.webp";
const POSTER_ALT =
  "Illustrative miniature South Indian convention hall with a mantapa stage, rows of chairs and marigold garlands";

type Point = [number, number, number];
type NavigatorHints = Navigator & {
  deviceMemory?: number;
  connection?: { saveData?: boolean };
};
type MatrixLike = {
  elements: number[];
  makeTranslation: (x: number, y: number, z: number) => MatrixLike;
};
type InstancedMeshLike = {
  setMatrixAt: (index: number, matrix: MatrixLike) => void;
  instanceMatrix: { needsUpdate: boolean };
};

function translationMatrix(): MatrixLike {
  return {
    elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
    makeTranslation(x, y, z) {
      this.elements[12] = x;
      this.elements[13] = y;
      this.elements[14] = z;
      return this;
    },
  };
}

type InstancedBoxesProps = {
  positions: Point[];
  size: [number, number, number];
  color: string;
};

function InstancedBoxes({ positions, size, color }: InstancedBoxesProps) {
  const mesh = useRef<unknown>(null);
  const matrix = useMemo(translationMatrix, []);

  useLayoutEffect(() => {
    const instanced = mesh.current as InstancedMeshLike | null;
    if (!instanced) return;
    positions.forEach(([x, y, z], index) => {
      matrix.makeTranslation(x, y, z);
      instanced.setMatrixAt(index, matrix);
    });
    instanced.instanceMatrix.needsUpdate = true;
  }, [matrix, positions]);

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, positions.length]}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={0.82} />
    </instancedMesh>
  );
}

type InstancedLightsProps = {
  positions: Point[];
  color: string;
};

function InstancedLights({ positions, color }: InstancedLightsProps) {
  const mesh = useRef<unknown>(null);
  const matrix = useMemo(translationMatrix, []);

  useLayoutEffect(() => {
    const instanced = mesh.current as InstancedMeshLike | null;
    if (!instanced) return;
    positions.forEach(([x, y, z], index) => {
      matrix.makeTranslation(x, y, z);
      instanced.setMatrixAt(index, matrix);
    });
    instanced.instanceMatrix.needsUpdate = true;
  }, [matrix, positions]);

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, positions.length]}>
      <sphereGeometry args={[0.055, 6, 4]} />
      <meshStandardMaterial
        color={color}
        emissive={color}
        emissiveIntensity={0.75}
        roughness={0.4}
      />
    </instancedMesh>
  );
}

function token(name: string, fallback: string) {
  if (typeof document === "undefined") return fallback;
  return (
    getComputedStyle(document.documentElement).getPropertyValue(name).trim() ||
    fallback
  );
}

function webglAvailable() {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

function shouldUsePoster() {
  const navigatorHints = navigator as NavigatorHints;
  return (
    !webglAvailable() ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    navigatorHints.connection?.saveData === true ||
    (navigatorHints.deviceMemory !== undefined &&
      navigatorHints.deviceMemory <= 4)
  );
}

function Hall({ tilt }: { tilt: [number, number] }) {
  const colors = useMemo(
    () => ({
      cream: token("--surface-2", "#efe7db"),
      wall: token("--bg", "#f8f4ee"),
      primary: token("--primary", "#8c1d2e"),
      marigold: token("--marigold", "#c77a00"),
      ink: token("--ink", "#1d1713"),
    }),
    []
  );
  const chairs = useMemo<Point[]>(
    () =>
      Array.from({ length: 48 }, (_, index) => {
        const column = index % 8;
        return [
          (column - 3.5) * 0.53 + (column < 4 ? -0.3 : 0.3),
          0.35,
          Math.floor(index / 8) * 0.55 - 1,
        ];
      }),
    []
  );
  const chairBacks = useMemo<Point[]>(
    () => chairs.map(([x, y, z]) => [x, y + 0.18, z + 0.17]),
    [chairs]
  );
  const lights = useMemo<Point[]>(
    () =>
      Array.from({ length: 16 }, (_, index) => [
        -1.5 + index * 0.2,
        1.61,
        -1.27,
      ]),
    []
  );

  return (
    <group rotation={[tilt[0], -0.2 + tilt[1], 0]}>
      <RoundedBox args={[5.8, 0.18, 5.7]} radius={0.06} position={[0, -0.1, 0]}>
        <meshStandardMaterial color={colors.cream} roughness={0.88} />
      </RoundedBox>
      <mesh position={[0, 0.03, -0.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.65, 4.5]} />
        <meshStandardMaterial color={colors.primary} roughness={0.9} />
      </mesh>
      <RoundedBox args={[5.8, 2.1, 0.12]} position={[0, 1, -2.7]} radius={0.04}>
        <meshStandardMaterial color={colors.wall} roughness={0.95} />
      </RoundedBox>
      <RoundedBox args={[0.12, 2.1, 5.7]} position={[-2.8, 1, 0]} radius={0.04}>
        <meshStandardMaterial color={colors.wall} roughness={0.95} />
      </RoundedBox>

      <RoundedBox
        args={[3.4, 0.2, 1.4]}
        position={[0, 0.1, -1.9]}
        radius={0.04}
      >
        <meshStandardMaterial color={colors.cream} roughness={0.86} />
      </RoundedBox>
      {[-1.3, 1.3].flatMap(x =>
        [-2.4, -1.5].map(z => (
          <mesh key={`${x}-${z}`} position={[x, 0.9, z]}>
            <cylinderGeometry args={[0.08, 0.09, 1.6, 8]} />
            <meshStandardMaterial color={colors.primary} roughness={0.82} />
          </mesh>
        ))
      )}
      <RoundedBox
        args={[3.1, 0.18, 1.4]}
        position={[0, 1.75, -1.95]}
        radius={0.08}
      >
        <meshStandardMaterial color={colors.cream} roughness={0.86} />
      </RoundedBox>
      <mesh position={[0, 2.48, -1.95]}>
        <torusGeometry args={[1.48, 0.12, 6, 16, Math.PI]} />
        <meshStandardMaterial color={colors.primary} roughness={0.74} />
      </mesh>
      <mesh position={[0, 2.48, -1.95]}>
        <torusGeometry args={[1.34, 0.055, 6, 16, Math.PI]} />
        <meshStandardMaterial color={colors.marigold} roughness={0.7} />
      </mesh>

      <InstancedBoxes
        positions={chairs}
        size={[0.38, 0.09, 0.35]}
        color={colors.wall}
      />
      <InstancedBoxes
        positions={chairBacks}
        size={[0.38, 0.35, 0.06]}
        color={colors.cream}
      />
      <InstancedLights positions={lights} color={colors.marigold} />
      <mesh position={[0, -0.19, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[2.85, 32]} />
        <meshBasicMaterial
          color={colors.ink}
          transparent
          opacity={0.14}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

function Poster() {
  return (
    <img
      src={POSTER_URL}
      alt={POSTER_ALT}
      width="1200"
      height="800"
      loading="lazy"
      decoding="async"
      style={{
        display: "block",
        width: "100%",
        height: "100%",
        objectFit: "contain",
      }}
    />
  );
}

export default function HallScene() {
  const root = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [posterOnly, setPosterOnly] = useState(true);
  const [tilt, setTilt] = useState<[number, number]>([0, 0]);

  useEffect(() => {
    if (shouldUsePoster()) return;
    setPosterOnly(false);
    if (!root.current || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => setVisible(entry.isIntersecting),
      { rootMargin: "160px" }
    );
    observer.observe(root.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={root}
      onPointerMove={event => {
        if (posterOnly) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        const x = (event.clientX - bounds.left) / bounds.width - 0.5;
        const y = (event.clientY - bounds.top) / bounds.height - 0.5;
        setTilt([
          Math.max(-0.105, Math.min(0.105, y * 0.21)),
          Math.max(-0.105, Math.min(0.105, x * 0.21)),
        ]);
      }}
      onPointerLeave={() => setTilt([0, 0])}
      style={{
        width: "100%",
        height: "100%",
        minHeight: 360,
        position: "relative",
      }}
      role="img"
      aria-label="Interactive miniature of a fictional wedding hall with mantapa stage, chairs, canopy and lights"
    >
      {posterOnly || !visible ? (
        <Poster />
      ) : (
        <Canvas
          dpr={[1, 1.5]}
          frameloop="demand"
          camera={{ position: [6, 6, 8], fov: 36 }}
          gl={{ antialias: false, powerPreference: "low-power" }}
        >
          <ambientLight intensity={1.3} />
          <directionalLight
            position={[4, 8, 5]}
            intensity={2}
            color="#fff4e5"
          />
          <Hall tilt={tilt} />
        </Canvas>
      )}
    </div>
  );
}
