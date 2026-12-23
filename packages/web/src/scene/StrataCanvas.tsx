import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useStrataStore } from '../store/useStrataStore';
import { buildStrataTextures } from './buildStrataTextures';
import { StrataBlock } from './StrataBlock';
import { CoreSampleCylinder } from './CoreSampleCylinder';
import { DrillingReticle, SurveyBaseplate } from './SurveyBaseplate';

function SceneController() {
  const { camera, gl } = useThree();
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const isPlaying = useStrataStore((s) => s.isPlaying);
  const timeProgress = useStrataStore((s) => s.timeProgress);
  const setTimeProgress = useStrataStore((s) => s.setTimeProgress);
  const setIsPlaying = useStrataStore((s) => s.setIsPlaying);
  const turntableRequest = useStrataStore((s) => s.turntableRequest);
  const setIsExportingClip = useStrataStore((s) => s.setIsExportingClip);
  const dataset = useStrataStore((s) => s.dataset);

  const recordingRef = useRef<{
    active: boolean;
    elapsed: number;
    duration: number;
    startAngle: number;
    radius: number;
    y: number;
    recorder: MediaRecorder | null;
    chunks: Blob[];
  }>({
    active: false,
    elapsed: 0,
    duration: 5.5,
    startAngle: 0,
    radius: 15,
    y: 9,
    recorder: null,
    chunks: [],
  });

  useEffect(() => {
    if (turntableRequest === 0) return;
    if (typeof MediaRecorder === 'undefined') return;

    const dx = camera.position.x;
    const dz = camera.position.z;
    const radius = Math.hypot(dx, dz) || 14;
    const startAngle = Math.atan2(dz, dx);

    const stream = gl.domElement.captureStream(30);
    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm';
    const recorder = new MediaRecorder(stream, { mimeType });
    const chunks: Blob[] = [];

    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `strata-${dataset.repoName.replace(/[^a-z0-9-_]/gi, '_')}.webm`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      setIsExportingClip(false);
    };

    recorder.start();
    setIsExportingClip(true);
    recordingRef.current = {
      active: true,
      elapsed: 0,
      duration: 5.5,
      startAngle,
      radius,
      y: camera.position.y,
      recorder,
      chunks,
    };
  }, [turntableRequest, camera, gl, dataset.repoName, setIsExportingClip]);

  useFrame((_, delta) => {
    // Time-lapse deposition playback
    if (isPlaying) {
      const next = timeProgress + delta * 0.14;
      if (next >= 1) {
        setTimeProgress(1);
        setIsPlaying(false);
      } else {
        setTimeProgress(next);
      }
    }

    // Turntable clip capture
    const rec = recordingRef.current;
    if (rec.active) {
      rec.elapsed += delta;
      const t = Math.min(1, rec.elapsed / rec.duration);
      const angle = rec.startAngle + t * Math.PI * 2;
      camera.position.set(Math.cos(angle) * rec.radius, rec.y, Math.sin(angle) * rec.radius);
      camera.lookAt(0, 1.8, 0);
      controlsRef.current?.update();
      if (t >= 1) {
        rec.active = false;
        rec.recorder?.stop();
      }
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.06}
      target={[0, 1.8, 0]}
      minDistance={5.5}
      maxDistance={32}
      maxPolarAngle={Math.PI * 0.48}
    />
  );
}

function StrataSceneContent() {
  const dataset = useStrataStore((s) => s.dataset);
  const textures = useMemo(() => buildStrataTextures(dataset), [dataset]);

  useEffect(() => {
    return () => {
      textures.dispose();
    };
  }, [textures]);

  return (
    <>
      <color attach="background" args={['#0b0e12']} />
      <fog attach="fog" args={['#0b0e12', 22, 48]} />

      <ambientLight intensity={0.55} color="#cbd5e1" />
      <directionalLight position={[10, 16, 10]} intensity={1.35} color="#fff1dc" />
      <directionalLight position={[-12, 8, -10]} intensity={0.45} color="#8ba6c9" />

      <StrataBlock textures={textures} />
      <CoreSampleCylinder textures={textures} />
      <DrillingReticle />
      <SurveyBaseplate />
      <SceneController />
    </>
  );
}

export function StrataCanvas({ canvasRef }: { canvasRef: React.RefObject<HTMLCanvasElement | null> }) {
  return (
    <Canvas
      className="h-full w-full"
      camera={{ position: [12.5, 9.2, 12.5], fov: 36, near: 0.1, far: 120 }}
      gl={{ preserveDrawingBuffer: true, antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        canvasRef.current = gl.domElement;
      }}
      onPointerMissed={() => {
        useStrataStore.getState().setHoveredParcelId(null);
      }}
    >
      <StrataSceneContent />
    </Canvas>
  );
}
