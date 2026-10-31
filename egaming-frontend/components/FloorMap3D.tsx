'use client';

import React, { useMemo, useState , useEffect } from 'react';
import { Canvas, useThree, ThreeEvent } from '@react-three/fiber';
import { OrbitControls, Text, Box, Plane, ContactShadows, Environment, Grid, RoundedBox, useTexture } from '@react-three/drei';
import * as THREE from 'three';

export type PCState = 'available' | 'reserved' | 'in_session' | 'offline' | 'maintenance';
export type PCData = { pc_id: string; name: string; state: PCState; map_position?: { x: number, y: number, z: number }; };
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
  
  // Create a math plane to calculate the mouse intersection
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), []);
  const intersectionPoint = useMemo(() => new THREE.Vector3(), []);

  // 👇 1. Start dragging
  const onPointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (!isEditMode) return;
    e.stopPropagation(); // Stop the camera from rotating
    setIsDragging(true);
    document.body.style.cursor = 'grabbing';
  };

  // 👇 2. Handle mouse move globally (fixes the 1-direction bug)
  useEffect(() => {
    if (!isDragging) return;

    const handleWindowMouseMove = (event: MouseEvent) => {
      // Convert mouse screen position to 3D space
      const rect = gl.domElement.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      const y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      
      const mouse3D = new THREE.Vector2(x, y);
      raycaster.setFromCamera(mouse3D, camera);
      
      // Find where the mouse hits the floor
      if (raycaster.ray.intersectPlane(plane, intersectionPoint)) {
        setPos([intersectionPoint.x, 0, intersectionPoint.z]);
      }
    };

    const handleWindowMouseUp = () => {
      setIsDragging(false);
      document.body.style.cursor = 'default';
      onDragEnd({ x: pos[0], y: 0, z: pos[2] });
    };

    // Attach to window so we don't lose the drag if the mouse moves too fast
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
      // 👇 Add a hover effect to show it's draggable
      onPointerOver={() => { if(isEditMode) document.body.style.cursor = 'grab'; }}
      onPointerOut={() => { if(isEditMode && !isDragging) document.body.style.cursor = 'default'; }}
    >
      {children}
    </group>
  );
}

function PCModel({ pc, isEditMode, onMove }: { pc: PCData, isEditMode: boolean, onMove: (id: string, p: Position) => void }) {
  const color = COLORS[pc.state];
  const pos = pc.map_position || { x: 0, y: 0, z: 0 };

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
      <RoundedBox args={[1.4, 0.8, 0.1]} position={[0, 1.2, -0.3]} radius={0.05} castShadow>
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={pc.state === 'offline' ? 0 : 1.5} />
      </RoundedBox>
      <Box args={[0.2, 0.4, 0.2]} position={[0, 0.95, -0.4]} castShadow><meshStandardMaterial color="#111" /></Box>
      <Text position={[0, 2.2, 0]} fontSize={0.5} color="#fff" anchorX="center" anchorY="middle" outlineWidth={0.05} outlineColor="#000">
        {pc.name}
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
  onMoveObject
}: { 
  pcs: PCData[], 
  isEditMode?: boolean,
  onMovePC?: (pcId: string, pos: Position) => void,
  mapObjects?: MapObject[],
  onAddObject?: (type: 'wall'|'desk'|'plant') => void,
  onMoveObject?: (id: string, pos: Position) => void
}) {
  
  const safePcs = Array.isArray(pcs) ? pcs : [];
  const safeMapObjects = Array.isArray(mapObjects) ? mapObjects : [];

  const pcsWithPositions = useMemo(() => {
    return safePcs.map(pc => {
      if (pc.map_position) return pc;
      const rx = (Math.random() - 0.5) * 15;
      const rz = (Math.random() - 0.5) * 15;
      return { ...pc, map_position: { x: rx, y: 0, z: rz } };
    });
  }, [safePcs]);

  return (
    <div className="w-full h-[700px] bg-[#05050f] rounded-2xl overflow-hidden border border-[#2a2a4a] shadow-2xl relative">
      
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

      <Canvas shadows camera={{ position: [12, 15, 12], fov: 40 }}>
        <ambientLight intensity={0.2} />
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
          <PCModel key={pc.pc_id} pc={pc} isEditMode={isEditMode} onMove={(id, p) => onMovePC?.(id, p)} />
        ))}

        <ContactShadows position={[0, 0, 0]} opacity={0.8} scale={50} blur={2.5} far={5} />
        
        <OrbitControls 
          makeDefault 
          maxPolarAngle={Math.PI / 2.2} 
          minDistance={5} 
          maxDistance={40} 
          enableRotate={!isEditMode} 
        />
      </Canvas>
    </div>
  );
}