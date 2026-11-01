'use client';

import React, { useMemo, useState, useEffect, useRef } from 'react';
import { Canvas, useThree, ThreeEvent } from '@react-three/fiber';
import { OrbitControls, Text, Box, Plane, ContactShadows, Environment, Grid, RoundedBox, useTexture } from '@react-three/drei';
import * as THREE from 'three';

export type PCState = 'available' | 'reserved' | 'in_session' | 'offline' | 'maintenance';
export type PCData = { pc_id: string; hostname: string; state: PCState; map_position?: { x: number, y: number, z: number }; };
export type Position = { x: number, y: number, z: number };
export type MapObject = { id: string; type: 'wall' | 'desk' | 'plant'; position: Position; rotation: number; scale: [number, number, number]; };

const COLORS: Record<PCState, string> = {
  available: '#22c55e', reserved: '#eab308', in_session: '#ef4444', offline: '#64748b', maintenance: '#a855f7'
};

function Floor() {
  const texture = useTexture('/floor.jpg');
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(10, 10);
  return (
    <Plane args={[50, 50]} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.1, 0]} receiveShadow>
      <meshStandardMaterial map={texture} roughness={0.9} />
    </Plane>
  );
}

function Draggable({
  position,
  onDragEnd,
  isEditMode,
  children
}: {
  position: Position,
  onDragEnd: (pos: Position) => void,
  isEditMode: boolean,
  children: React.ReactNode
}) {
  const [pos, setPos] = useState<[number, number, number]>([position.x, position.y, position.z]);
  const [isDragging, setIsDragging] = useState(false);
  const { camera, raycaster, gl } = useThree();

  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), []);
  const intersectionPoint = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    if (!isDragging) {
      setPos([position.x, position.y, position.z]);
    }
  }, [position, isDragging]);

  const onPointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (!isEditMode) return;
    e.stopPropagation();
    setIsDragging(true);
    document.body.style.cursor = 'grabbing';
  };

  useEffect(() => {
    if (!isDragging) return;

    const handleWindowMouseMove = (event: MouseEvent) => {
      const rect = gl.domElement.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      const y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

      const mouse3D = new THREE.Vector2(x, y);
      raycaster.setFromCamera(mouse3D, camera);

      if (raycaster.ray.intersectPlane(plane, intersectionPoint)) {
        setPos([intersectionPoint.x, 0, intersectionPoint.z]);
      }
    };

    const handleWindowMouseUp = () => {
      setIsDragging(false);
      document.body.style.cursor = 'default';
      onDragEnd({ x: pos[0], y: 0, z: pos[2] });
    };

    window.addEventListener('mousemove', handleWindowMouseMove);
    window.addEventListener('mouseup', handleWindowMouseUp);

    return () => {
      window.removeEventListener('mousemove', handleWindowMouseMove);
      window.removeEventListener('mouseup', handleWindowMouseUp);
    };
  }, [isDragging, camera, raycaster, plane, intersectionPoint, pos, onDragEnd, gl]);

  return (
    <group
      position={pos}
      onPointerDown={onPointerDown}
      onPointerOver={() => { if(isEditMode) document.body.style.cursor = 'grab'; }}
      onPointerOut={() => { if(isEditMode && !isDragging) document.body.style.cursor = 'default'; }}
    >
      {children}
    </group>
  );
}

function PlayerAvatar({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.4, 0]} castShadow>
        <capsuleGeometry args={[0.2, 0.4, 4, 8]} />
        <meshStandardMaterial color="#1e293b" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.85, 0]} castShadow>
        <sphereGeometry args={[0.18, 16, 16]} />
        <meshStandardMaterial color="#fcd34d" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.9, 0]} castShadow>
        <torusGeometry args={[0.2, 0.03, 8, 16, Math.PI]} />
        <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={1} />
      </mesh>
      <mesh position={[0.2, 0.85, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.05, 0.05, 0.05, 16]} />
        <meshStandardMaterial color="#111" />
      </mesh>
      <mesh position={[-0.2, 0.85, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.05, 0.05, 0.05, 16]} />
        <meshStandardMaterial color="#111" />
      </mesh>
      <mesh position={[-0.25, 0.4, 0.15]} rotation={[Math.PI / 2, 0, Math.PI / 4]} castShadow>
        <capsuleGeometry args={[0.06, 0.25, 4, 8]} />
        <meshStandardMaterial color="#1e293b" />
      </mesh>
      <mesh position={[0.25, 0.4, 0.15]} rotation={[Math.PI / 2, 0, -Math.PI / 4]} castShadow>
        <capsuleGeometry args={[0.06, 0.25, 4, 8]} />
        <meshStandardMaterial color="#1e293b" />
      </mesh>
    </group>
  );
}

function PCModel({
  pc,
  isEditMode,
  onMove,
  onSelectPC
}: {
  pc: PCData,
  isEditMode: boolean,
  onMove: (id: string, p: Position) => void,
  onSelectPC?: (id: string) => void
}) {
  const color = COLORS[pc.state];
  const pos = pc.map_position || { x: 0, y: 0, z: 0 };
  const isPlaying = pc.state === 'in_session';

  return (
    <Draggable position={pos} isEditMode={isEditMode} onDragEnd={(newPos) => onMove(pc.pc_id, newPos)}>
      <RoundedBox args={[2.6, 0.15, 1.4]} position={[0, 0.75, 0]} radius={0.05} castShadow receiveShadow>
        <meshStandardMaterial color="#1f1f35" roughness={0.2} metalness={0.8} />
      </RoundedBox>
      <Box args={[0.1, 0.75, 0.1]} position={[-1.2, 0.375, 0.6]} castShadow><meshStandardMaterial color="#111" /></Box>
      <Box args={[0.1, 0.75, 0.1]} position={[1.2, 0.375, 0.6]} castShadow><meshStandardMaterial color="#111" /></Box>

      <RoundedBox args={[0.5, 1.2, 0.9]} position={[1, 0.6, 0]} radius={0.05} castShadow>
        <meshStandardMaterial color="#0a0a1a" metalness={0.9} roughness={0.1} />
      </RoundedBox>
      <Box args={[0.05, 1, 0.05]} position={[1.26, 0.6, 0.3]}>
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={2} />
      </Box>

      <RoundedBox
        args={[1.4, 0.8, 0.1]}
        position={[0, 1.2, -0.3]}
        radius={0.05}
        castShadow
        onClick={(e) => {
          e.stopPropagation();
          if (!isEditMode && onSelectPC) onSelectPC(pc.pc_id);
        }}
        onPointerOver={() => { if (!isEditMode) document.body.style.cursor = 'pointer'; }}
        onPointerOut={() => { if (!isEditMode) document.body.style.cursor = 'default'; }}
      >
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={pc.state === 'offline' ? 0 : 1.5} />
      </RoundedBox>
      <Box args={[0.2, 0.4, 0.2]} position={[0, 0.95, -0.4]} castShadow><meshStandardMaterial color="#111" /></Box>

      <group position={[0, 0, 1]}>
        <Box args={[0.6, 0.1, 0.6]} position={[0, 0.45, 0]} castShadow><meshStandardMaterial color="#111" /></Box>
        <Box args={[0.6, 0.8, 0.1]} position={[0, 0.85, -0.25]} castShadow><meshStandardMaterial color="#111" /></Box>
      </group>

      {isPlaying && <PlayerAvatar position={[0, 0.5, 1]} />}

      <Text position={[0, 2.2, 0]} fontSize={0.5} color="#fff" anchorX="center" anchorY="middle" outlineWidth={0.05} outlineColor="#000">
        {pc.hostname}
      </Text>
    </Draggable>
  );
}

export default function FloorMap3D({
  pcs = [],
  isEditMode = false,
  onMovePC,
  mapObjects = [],
  onAddObject,
  onMoveObject,
  onSelectPC
}: {
  pcs: PCData[],
  isEditMode?: boolean,
  onMovePC?: (pcId: string, pos: Position) => void,
  mapObjects?: MapObject[],
  onAddObject?: (type: 'wall'|'desk'|'plant') => void,
  onMoveObject?: (id: string, pos: Position) => void,
  onSelectPC?: (pcId: string) => void
}) {

  const containerRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen().catch(err => {
        console.error(`Error attempting to enable fullscreen: ${err.message}`);
      });
    } else {
      document.exitFullscreen();
    }
  };

  const safePcs = Array.isArray(pcs) ? pcs : [];
  const safeMapObjects = Array.isArray(mapObjects) ? mapObjects : [];

  const pcsWithPositions = safePcs.map((pc, index) => {
    if (pc.map_position && pc.map_position.x !== 0) return pc;
    // Default grid layout
    const itemsPerRow = 5;
    const row = Math.floor(index / itemsPerRow);
    const col = index % itemsPerRow;
    return { ...pc, map_position: { x: (col - 2) * 4, y: 0, z: (row - 2) * 4 } };
  });

  return (
    <div 
      ref={containerRef}
      className={`w-full bg-[#05050f] overflow-hidden border border-[#2a2a4a] shadow-2xl relative ${
        isFullscreen ? 'h-screen rounded-none border-none' : 'h-[700px] rounded-2xl'
      }`}
    >

      {isEditMode && (
        <div className="absolute top-4 left-4 z-10 bg-[#1a1a2e]/90 p-4 rounded-xl border border-[#2a2a4a] backdrop-blur">
          <h3 className="text-white font-bold mb-3">🛠️ Ajouter au décor</h3>
          <div className="flex gap-2">
            <button onClick={() => onAddObject?.('wall')} className="px-3 py-2 bg-[#0f0f23] text-white rounded hover:bg-[#2a2a4a] border border-[#333]">🧱 Mur</button>
            <button onClick={() => onAddObject?.('desk')} className="px-3 py-2 bg-[#0f0f23] text-white rounded hover:bg-[#2a2a4a] border border-[#333]">🪑 Bureau</button>
            <button onClick={() => onAddObject?.('plant')} className="px-3 py-2 bg-[#0f0f23] text-white rounded hover:bg-[#2a2a4a] border border-[#333]">🪴 Plante</button>
          </div>
        </div>
      )}

      {/* 👇 Fullscreen Toggle Button */}
      <button 
        onClick={toggleFullscreen}
        className="absolute top-4 right-4 z-10 bg-[#1a1a2e]/90 hover:bg-[#2a2a4a] text-white p-2 px-4 rounded-xl border border-[#2a2a4a] backdrop-blur transition flex items-center gap-2 shadow-lg"
        title={isFullscreen ? "Quitter le plein écran" : "Plein écran"}
      >
        {isFullscreen ? '🗗 Quitter' : '⛶ Plein écran'}
      </button>

      <Canvas shadows camera={{ position: [15, 18, 15], fov: 45 }}>
        <ambientLight intensity={0.4} />
        <directionalLight position={[10, 20, 10]} intensity={1.5} castShadow shadow-mapSize={[2048, 2048]} />
        <Environment preset="city" />

        <Floor />

        <Grid
          position={[0, -0.09, 0]}
          args={[50, 50]}
          cellSize={1}
          cellThickness={0.5}
          cellColor="#2a2a4a"
          sectionSize={5}
          sectionThickness={1}
          sectionColor="#1a1a2e"
          fadeDistance={40}
          fadeStrength={1}
          infiniteGrid={false}
        />

        {safeMapObjects.map((obj) => (
          <Draggable key={obj.id} position={obj.position} isEditMode={isEditMode} onDragEnd={(p) => onMoveObject?.(obj.id, p)}>
            {obj.type === 'wall' && (
              <Box args={[10, 3, 0.2]} position={[0, 1.5, 0]} castShadow receiveShadow>
                <meshStandardMaterial color="#333" />
              </Box>
            )}
            {obj.type === 'desk' && (
              <RoundedBox args={[3, 0.8, 2]} position={[0, 0.4, 0]} radius={0.1} castShadow receiveShadow>
                <meshStandardMaterial color="#1f1f35" />
              </RoundedBox>
            )}
            {obj.type === 'plant' && (
              <group>
                <Box args={[0.5, 0.5, 0.5]} position={[0, 0.25, 0]} castShadow><meshStandardMaterial color="#222" /></Box>
                <mesh position={[0, 0.8, 0]} castShadow><sphereGeometry args={[0.4]} /><meshStandardMaterial color="#22c55e" /></mesh>
              </group>
            )}
          </Draggable>
        ))}

        {pcsWithPositions.map((pc) => (
          <PCModel
            key={pc.pc_id}
            pc={pc}
            isEditMode={isEditMode}
            onMove={(id, p) => onMovePC?.(id, p)}
            onSelectPC={onSelectPC}
          />
        ))}

        <ContactShadows position={[0, 0, 0]} opacity={0.8} scale={50} blur={2.5} far={5} />

        <OrbitControls
          makeDefault
          maxPolarAngle={Math.PI / 2.2}
          minDistance={5}
          maxDistance={50}
          enableRotate={!isEditMode}
        />
      </Canvas>
    </div>
  );
}