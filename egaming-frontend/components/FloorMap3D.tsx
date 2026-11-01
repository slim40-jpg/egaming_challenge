
'use client';

import React, { useMemo, useState, useEffect, useRef } from 'react';
import { Canvas, useThree, ThreeEvent } from '@react-three/fiber';
import {
  OrbitControls,
  Text,
  Box,
  Plane,
  ContactShadows,
  Environment,
  Grid,
  RoundedBox,
} from '@react-three/drei';
import * as THREE from 'three';

// ============================================================
// TYPES
// ============================================================

export type PCState =
  | 'available'
  | 'reserved'
  | 'in_session'
  | 'offline'
  | 'maintenance';

export type PCData = {
  pc_id: string;
  hostname: string;
  state: PCState;
  map_position?: {
    x: number;
    y: number;
    z: number;
  };
};

export type Position = {
  x: number;
  y: number;
  z: number;
};

export type MapObject = {
  id: string;
  type: 'wall' | 'desk' | 'plant';
  position: Position;
  rotation: number;
  scale: [number, number, number];
};

// ============================================================
// COLORS
// ============================================================

const COLORS: Record<PCState, string> = {
  available: '#22c55e',
  reserved: '#eab308',
  in_session: '#ef4444',
  offline: '#64748b',
  maintenance: '#a855f7',
};

const NEON = {
  cyan: '#00e5ff',
  purple: '#8b5cf6',
  pink: '#ec4899',
  blue: '#2563eb',
  green: '#22c55e',
};

// ============================================================
// REUSABLE NEON MATERIAL
// ============================================================

function NeonBar({
  position,
  size,
  color = NEON.cyan,
  rotation,
}: {
  position: [number, number, number];
  size: [number, number, number];
  color?: string;
  rotation?: [number, number, number];
}) {
  return (
    <Box
      args={size}
      position={position}
      rotation={rotation || [0, 0, 0]}
    >
      <meshStandardMaterial
        color={color}
        emissive={color}
        emissiveIntensity={2.5}
        toneMapped={false}
      />
    </Box>
  );
}

// ============================================================
// FLOOR
// ============================================================

function Floor() {
  return (
    <group>
      {/* Glossy dark floor */}
      <Plane
        args={[50, 50]}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.1, 0]}
        receiveShadow
      >
        <meshStandardMaterial
          color="#090b18"
          roughness={0.25}
          metalness={0.65}
        />
      </Plane>

      {/* Floor grid */}
      <Grid
        position={[0, -0.085, 0]}
        args={[50, 50]}
        cellSize={2}
        cellThickness={0.4}
        cellColor="#18223c"
        sectionSize={10}
        sectionThickness={1}
        sectionColor="#263c64"
        fadeDistance={40}
        fadeStrength={1}
      />

      {/* Gaming zone floor borders */}
      <NeonBar
        position={[0, 0.015, -12]}
        size={[35, 0.035, 0.08]}
        color={NEON.purple}
      />

      <NeonBar
        position={[0, 0.015, 12]}
        size={[35, 0.035, 0.08]}
        color={NEON.cyan}
      />

      {/* Reception floor border */}
      <NeonBar
        position={[0, 0.02, 16]}
        size={[12, 0.04, 0.12]}
        color={NEON.pink}
      />

      {/* Decorative floor strips */}
      {[-16, 16].map((x) => (
        <NeonBar
          key={x}
          position={[x, 0.01, 0]}
          size={[0.06, 0.025, 35]}
          color={NEON.blue}
        />
      ))}
    </group>
  );
}

// ============================================================
// WALL DECORATION
// ============================================================

function WallPanel({
  position,
  color = '#171a32',
}: {
  position: [number, number, number];
  color?: string;
}) {
  return (
    <group position={position}>
      <Box args={[3.5, 4, 0.3]}>
        <meshStandardMaterial
          color={color}
          roughness={0.35}
          metalness={0.7}
        />
      </Box>

      <NeonBar
        position={[0, 1.85, 0.2]}
        size={[2.9, 0.07, 0.06]}
        color={NEON.cyan}
      />

      <NeonBar
        position={[0, -1.85, 0.2]}
        size={[2.9, 0.07, 0.06]}
        color={NEON.purple}
      />

      <NeonBar
        position={[-1.65, 0, 0.2]}
        size={[0.07, 3.6, 0.06]}
        color={NEON.pink}
      />
    </group>
  );
}

// ============================================================
// GAMING ROOM WALLS
// ============================================================

function RoomDecor() {
  return (
    <group>
      {/* Back wall */}
      <Box
        args={[50, 10, 0.5]}
        position={[0, 5, -25]}
        receiveShadow
      >
        <meshStandardMaterial color="#101323" roughness={0.85} />
      </Box>

      {/* Left wall */}
      <Box
        args={[0.5, 10, 50]}
        position={[-25, 5, 0]}
        receiveShadow
      >
        <meshStandardMaterial color="#101323" roughness={0.85} />
      </Box>

      {/* Right wall */}
      <Box
        args={[0.5, 10, 50]}
        position={[25, 5, 0]}
        receiveShadow
      >
        <meshStandardMaterial color="#101323" roughness={0.85} />
      </Box>

      {/* Wall baseboards */}
      <NeonBar
        position={[0, 0.15, -24.65]}
        size={[49, 0.16, 0.15]}
        color={NEON.cyan}
      />

      <NeonBar
        position={[-24.65, 0.15, 0]}
        size={[0.15, 0.16, 49]}
        color={NEON.purple}
      />

      <NeonBar
        position={[24.65, 0.15, 0]}
        size={[0.15, 0.16, 49]}
        color={NEON.pink}
      />

      {/* Decorative wall panels */}
      {[-19, -13, 13, 19].map((x, i) => (
        <WallPanel
          key={x}
          position={[x, 5, -24.65]}
          color={i % 2 === 0 ? '#171c36' : '#211735'}
        />
      ))}

      {/* Side wall panels */}
      {[-16, -7, 7, 16].map((z, i) => (
        <group
          key={z}
          position={[-24.65, 5, z]}
          rotation={[0, Math.PI / 2, 0]}
        >
          <WallPanel
            position={[0, 0, 0]}
            color={i % 2 === 0 ? '#171c36' : '#211735'}
          />
        </group>
      ))}
    </group>
  );
}

// ============================================================
// GAMING CENTER BRANDING
// ============================================================

function GamingSign() {
  return (
    <group position={[0, 6.9, -24.45]}>
      {/* Sign background */}
      <RoundedBox
        args={[19, 3.2, 0.35]}
        radius={0.15}
      >
        <meshStandardMaterial
          color="#090d20"
          metalness={0.8}
          roughness={0.25}
        />
      </RoundedBox>

      {/* Sign border */}
      <NeonBar
        position={[0, 1.55, 0.22]}
        size={[18, 0.07, 0.08]}
        color={NEON.cyan}
      />

      <NeonBar
        position={[0, -1.55, 0.22]}
        size={[18, 0.07, 0.08]}
        color={NEON.purple}
      />

      {/* Main text */}
      <Text
        position={[0, 0.35, 0.23]}
        fontSize={1.65}
        color="#ffffff"
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.035}
        outlineColor="#00e5ff"
      >
        NEXUS GAMING
      </Text>

      <Text
        position={[0, -0.8, 0.23]}
        fontSize={0.42}
        color="#00e5ff"
        anchorX="center"
        anchorY="middle"
        letterSpacing={0.25}
      >
        PLAY  •  COMPETE  •  WIN
      </Text>
    </group>
  );
}

// ============================================================
// CEILING DECORATION
// ============================================================

function CeilingDecor() {
  return (
    <group>
      {/* Suspended geometric LED frames */}
      {[-13, 0, 13].map((z, i) => (
        <group key={z} position={[0, 8.8, z]}>
          <NeonBar
            position={[0, 0, 0]}
            size={[28, 0.12, 0.18]}
            color={i === 1 ? NEON.cyan : NEON.purple}
          />

          <NeonBar
            position={[0, 0, 0]}
            size={[0.18, 0.12, 13]}
            color={NEON.pink}
          />

          <NeonBar
            position={[-14, -0.15, 0]}
            size={[0.12, 0.12, 2]}
            color={NEON.cyan}
          />

          <NeonBar
            position={[14, -0.15, 0]}
            size={[0.12, 0.12, 2]}
            color={NEON.cyan}
          />
        </group>
      ))}

      {/* Hanging light fixtures */}
      {[-10, 0, 10].map((x) =>
        [-8, 8].map((z) => (
          <group key={`${x}-${z}`} position={[x, 8, z]}>
            <Box args={[0.08, 1.5, 0.08]}>
              <meshStandardMaterial color="#44445b" />
            </Box>

            <NeonBar
              position={[0, -0.8, 0]}
              size={[1.8, 0.08, 0.25]}
              color={NEON.cyan}
            />
          </group>
        ))
      )}
    </group>
  );
}

// ============================================================
// GAMING CHAIR
// ============================================================

function GamingChair({
  position,
  rotation = 0,
}: {
  position: [number, number, number];
  rotation?: number;
}) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      {/* Chair base */}
      <mesh position={[0, 0.15, 0]}>
        <cylinderGeometry args={[0.45, 0.5, 0.12, 12]} />
        <meshStandardMaterial color="#11121c" metalness={0.8} />
      </mesh>

      {/* Central support */}
      <Box args={[0.12, 0.45, 0.12]} position={[0, 0.4, 0]}>
        <meshStandardMaterial color="#777788" metalness={0.9} />
      </Box>

      {/* Seat */}
      <RoundedBox
        args={[1.1, 0.25, 1]}
        radius={0.15}
        position={[0, 0.7, 0.15]}
        castShadow
      >
        <meshStandardMaterial color="#17182b" roughness={0.7} />
      </RoundedBox>

      {/* Backrest */}
      <RoundedBox
        args={[1.05, 1.6, 0.25]}
        radius={0.18}
        position={[0, 1.55, -0.35]}
        rotation={[-0.12, 0, 0]}
        castShadow
      >
        <meshStandardMaterial color="#20213a" roughness={0.7} />
      </RoundedBox>

      {/* Shoulder cushions */}
      <RoundedBox
        args={[0.22, 1.1, 0.28]}
        radius={0.1}
        position={[-0.4, 1.6, -0.18]}
      >
        <meshStandardMaterial color={NEON.purple} />
      </RoundedBox>

      <RoundedBox
        args={[0.22, 1.1, 0.28]}
        radius={0.1}
        position={[0.4, 1.6, -0.18]}
      >
        <meshStandardMaterial color={NEON.purple} />
      </RoundedBox>

      {/* Armrests */}
      {[-0.65, 0.65].map((x) => (
        <group key={x}>
          <Box
            args={[0.12, 0.45, 0.12]}
            position={[x, 0.85, 0.1]}
          >
            <meshStandardMaterial color="#111" />
          </Box>

          <RoundedBox
            args={[0.2, 0.12, 0.75]}
            radius={0.05}
            position={[x, 1.08, 0.1]}
          >
            <meshStandardMaterial color="#292a3c" />
          </RoundedBox>
        </group>
      ))}
    </group>
  );
}

// ============================================================
// PLAYER AVATAR
// ============================================================

function PlayerAvatar({
  position,
}: {
  position: [number, number, number];
}) {
  return (
    <group position={position}>
      <mesh position={[0, 0.4, 0]} castShadow>
        <capsuleGeometry args={[0.2, 0.4, 4, 8]} />
        <meshStandardMaterial color="#1e293b" roughness={0.7} />
      </mesh>

      <mesh position={[0, 0.85, 0]} castShadow>
        <sphereGeometry args={[0.18, 16, 16]} />
        <meshStandardMaterial color="#fcd34d" />
      </mesh>

      <mesh position={[0, 0.9, 0]}>
        <torusGeometry args={[0.2, 0.03, 8, 16, Math.PI]} />
        <meshStandardMaterial
          color="#ef4444"
          emissive="#ef4444"
          emissiveIntensity={1}
        />
      </mesh>
    </group>
  );
}

// ============================================================
// GAMING PC TOWER
// ============================================================

function PCTower({ color }: { color: string }) {
  return (
    <group>
      {/* PC case */}
      <RoundedBox
        args={[0.65, 1.25, 0.85]}
        radius={0.08}
        position={[0, 0.65, 0]}
        castShadow
      >
        <meshStandardMaterial
          color="#10111d"
          metalness={0.8}
          roughness={0.2}
        />
      </RoundedBox>

      {/* Glass side panel */}
      <Box
        args={[0.015, 0.95, 0.65]}
        position={[0.33, 0.65, 0]}
      >
        <meshStandardMaterial
          color="#27334d"
          metalness={0.6}
          roughness={0.15}
          transparent
          opacity={0.65}
        />
      </Box>

      {/* RGB fans */}
      {[-0.3, 0, 0.3].map((y) => (
        <mesh
          key={y}
          position={[0.35, 0.65 + y, 0]}
          rotation={[0, Math.PI / 2, 0]}
        >
          <torusGeometry args={[0.13, 0.025, 8, 24]} />
          <meshStandardMaterial
            color={color}
            emissive={color}
            emissiveIntensity={3}
          />
        </mesh>
      ))}

      {/* Tower RGB strip */}
      <NeonBar
        position={[0.36, 0.65, 0.36]}
        size={[0.04, 1.05, 0.04]}
        color={color}
      />
    </group>
  );
}

// ============================================================
// GAMING PC STATION
// ============================================================

function PCModel({
  pc,
  isEditMode,
  onMove,
  onSelectPC,
}: {
  pc: PCData;
  isEditMode: boolean;
  onMove: (id: string, p: Position) => void;
  onSelectPC?: (id: string) => void;
}) {
  const color = COLORS[pc.state];
  const pos = pc.map_position || { x: 0, y: 0, z: 0 };
  const isPlaying = pc.state === 'in_session';

  return (
    <Draggable
      position={pos}
      isEditMode={isEditMode}
      onDragEnd={(newPos) => onMove(pc.pc_id, newPos)}
    >
      {/* Desk */}
      <RoundedBox
        args={[3.2, 0.16, 1.65]}
        position={[0, 0.85, 0]}
        radius={0.08}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          color="#171a2d"
          roughness={0.25}
          metalness={0.75}
        />
      </RoundedBox>

      {/* Desk legs */}
      {[-1.4, 1.4].map((x) =>
        [-0.65, 0.65].map((z) => (
          <Box
            key={`${x}-${z}`}
            args={[0.1, 0.85, 0.1]}
            position={[x, 0.42, z]}
          >
            <meshStandardMaterial color="#25283a" metalness={0.8} />
          </Box>
        ))
      )}

      {/* Desk RGB edge */}
      <NeonBar
        position={[0, 0.78, 0.82]}
        size={[3, 0.055, 0.06]}
        color={color}
      />

      {/* Monitor body */}
      <RoundedBox
        args={[1.55, 1, 0.12]}
        position={[0, 1.65, -0.48]}
        radius={0.06}
        castShadow
        onClick={(e) => {
          e.stopPropagation();
          if (!isEditMode && onSelectPC) {
            onSelectPC(pc.pc_id);
          }
        }}
        onPointerOver={() => {
          if (!isEditMode) document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          if (!isEditMode) document.body.style.cursor = 'default';
        }}
      >
        <meshStandardMaterial
          color="#050610"
          metalness={0.8}
          roughness={0.15}
        />
      </RoundedBox>

      {/* Monitor screen */}
      <Plane
        args={[1.4, 0.85]}
        position={[0, 1.65, -0.412]}
      >
        <meshStandardMaterial
          color="#07182e"
          emissive={color}
          emissiveIntensity={pc.state === 'offline' ? 0.05 : 0.45}
          roughness={0.2}
        />
      </Plane>

      {/* Screen decorative content */}
      <NeonBar
        position={[-0.35, 1.75, -0.4]}
        size={[0.55, 0.035, 0.015]}
        color={color}
      />

      <NeonBar
        position={[-0.35, 1.62, -0.4]}
        size={[0.35, 0.025, 0.015]}
        color={NEON.cyan}
      />

      {/* Monitor stand */}
      <Box
        args={[0.16, 0.45, 0.15]}
        position={[0, 1.15, -0.48]}
      >
        <meshStandardMaterial color="#333747" />
      </Box>

      <Box
        args={[0.65, 0.06, 0.4]}
        position={[0, 0.95, -0.48]}
      >
        <meshStandardMaterial color="#333747" />
      </Box>

      {/* Second small monitor */}
      <RoundedBox
        args={[0.9, 0.65, 0.1]}
        position={[-1, 1.45, -0.4]}
        radius={0.04}
      >
        <meshStandardMaterial
          color="#050610"
          metalness={0.7}
        />
      </RoundedBox>

      <Plane
        args={[0.8, 0.55]}
        position={[-1, 1.45, -0.345]}
      >
        <meshStandardMaterial
          color="#101a37"
          emissive={NEON.blue}
          emissiveIntensity={0.6}
        />
      </Plane>

      {/* Gaming keyboard */}
      <RoundedBox
        args={[0.85, 0.07, 0.3]}
        position={[0, 0.98, 0.3]}
        radius={0.04}
      >
        <meshStandardMaterial color="#080912" />
      </RoundedBox>

      <NeonBar
        position={[0, 1.02, 0.45]}
        size={[0.7, 0.015, 0.025]}
        color={NEON.pink}
      />

      {/* Mouse */}
      <mesh position={[0.8, 1, 0.3]} rotation={[0, 0, 0]}>
        <capsuleGeometry args={[0.09, 0.15, 4, 8]} />
        <meshStandardMaterial color="#11121d" />
      </mesh>

      {/* PC tower */}
      <group position={[1.15, 0.9, -0.3]}>
        <PCTower color={color} />
      </group>

      {/* Gaming chair */}
      <GamingChair position={[0, 0, 1.6]} />

      {/* Active player */}
      {isPlaying && (
        <PlayerAvatar position={[0, 1, 1.6]} />
      )}

      {/* PC hostname */}
      <Text
        position={[0, 2.55, -0.3]}
        fontSize={0.38}
        color="#ffffff"
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.04}
        outlineColor="#000000"
      >
        {pc.hostname}
      </Text>

      {/* State indicator */}
      <Text
        position={[0, 2.18, -0.3]}
        fontSize={0.2}
        color={color}
        anchorX="center"
        anchorY="middle"
      >
        {pc.state.replace('_', ' ').toUpperCase()}
      </Text>
    </Draggable>
  );
}

// ============================================================
// ARCADE MACHINES
// ============================================================

function ArcadeMachines() {
  return (
    <group>
      {[-18, -13, 13, 18].map((x, i) => (
        <group
          key={x}
          position={[x, 0, -18]}
        >
          {/* Arcade cabinet */}
          <RoundedBox
            args={[1.7, 3.2, 1.3]}
            radius={0.12}
            position={[0, 1.6, 0]}
            castShadow
          >
            <meshStandardMaterial
              color="#101323"
              metalness={0.65}
              roughness={0.25}
            />
          </RoundedBox>

          {/* Screen frame */}
          <Box
            args={[1.35, 1.2, 0.08]}
            position={[0, 2.05, 0.67]}
          >
            <meshStandardMaterial color="#02030b" />
          </Box>

          {/* Arcade screen */}
          <Plane
            args={[1.15, 1]}
            position={[0, 2.05, 0.72]}
          >
            <meshStandardMaterial
              color="#0b1534"
              emissive={i % 2 === 0 ? NEON.purple : NEON.cyan}
              emissiveIntensity={1.1}
            />
          </Plane>

          {/* Joystick */}
          <mesh position={[-0.35, 1.15, 0.72]}>
            <cylinderGeometry args={[0.045, 0.045, 0.3, 12]} />
            <meshStandardMaterial color="#d1d5db" metalness={0.8} />
          </mesh>

          <mesh position={[-0.35, 1.32, 0.72]}>
            <sphereGeometry args={[0.11, 12, 12]} />
            <meshStandardMaterial
              color={NEON.pink}
              emissive={NEON.pink}
              emissiveIntensity={1}
            />
          </mesh>

          {/* Buttons */}
          {[-0.05, 0.2, 0.45].map((bx, j) => (
            <mesh
              key={bx}
              position={[bx, 1.2, 0.73]}
            >
              <cylinderGeometry args={[0.075, 0.075, 0.06, 16]} />
              <meshStandardMaterial
                color={j % 2 === 0 ? NEON.cyan : NEON.pink}
                emissive={j % 2 === 0 ? NEON.cyan : NEON.pink}
                emissiveIntensity={1.5}
              />
            </mesh>
          ))}

          {/* Neon cabinet base */}
          <NeonBar
            position={[0, 0.12, 0.68]}
            size={[1.35, 0.08, 0.06]}
            color={i % 2 === 0 ? NEON.cyan : NEON.purple}
          />
        </group>
      ))}
    </group>
  );
}

// ============================================================
// GAMING LOUNGE
// ============================================================

function GamingLounge() {
  return (
    <group position={[15, 0, 13]}>
      {/* Sofa seat */}
      <RoundedBox
        args={[7, 0.8, 2.2]}
        position={[0, 0.6, 0]}
        radius={0.2}
        castShadow
      >
        <meshStandardMaterial color="#25243e" roughness={0.8} />
      </RoundedBox>

      {/* Sofa back */}
      <RoundedBox
        args={[7, 1.5, 0.5]}
        position={[0, 1.5, -0.85]}
        radius={0.2}
      >
        <meshStandardMaterial color="#302b4b" />
      </RoundedBox>

      {/* Sofa cushions */}
      {[-2, 0, 2].map((x) => (
        <RoundedBox
          key={x}
          args={[1.8, 0.55, 1.2]}
          radius={0.15}
          position={[x, 1.1, 0.1]}
        >
          <meshStandardMaterial color="#373354" />
        </RoundedBox>
      ))}

      {/* Sofa lighting */}
      <NeonBar
        position={[0, 0.15, 1.1]}
        size={[6, 0.06, 0.06]}
        color={NEON.purple}
      />

      {/* Coffee table */}
      <RoundedBox
        args={[3, 0.15, 1.5]}
        position={[0, 0.55, 3]}
        radius={0.08}
      >
        <meshStandardMaterial
          color="#111426"
          metalness={0.8}
          roughness={0.2}
        />
      </RoundedBox>

      {/* Table legs */}
      {[-1.2, 1.2].map((x) =>
        [-0.5, 0.5].map((z) => (
          <Box
            key={`${x}-${z}`}
            args={[0.08, 0.5, 0.08]}
            position={[x, 0.25, 3 + z]}
          >
            <meshStandardMaterial color="#55566b" />
          </Box>
        ))
      )}

      {/* Lounge decoration */}
      <Text
        position={[0, 3.1, -1.2]}
        fontSize={0.55}
        color={NEON.purple}
        anchorX="center"
      >
        VIP LOUNGE
      </Text>
    </group>
  );
}

// ============================================================
// RECEPTION
// ============================================================

function Reception() {
  return (
    <group position={[0, 0, 20]}>
      {/* Reception platform */}
      <Box
        args={[13, 0.15, 5]}
        position={[0, 0.05, 0]}
      >
        <meshStandardMaterial color="#15182a" metalness={0.7} />
      </Box>

      {/* Counter */}
      <RoundedBox
        args={[9, 1.5, 1.8]}
        radius={0.15}
        position={[0, 0.85, -0.3]}
        castShadow
      >
        <meshStandardMaterial
          color="#111426"
          metalness={0.8}
          roughness={0.2}
        />
      </RoundedBox>

      {/* Counter lighting */}
      <NeonBar
        position={[0, 0.95, 0.62]}
        size={[8.5, 0.08, 0.06]}
        color={NEON.cyan}
      />

      <NeonBar
        position={[0, 0.2, 0.62]}
        size={[8.5, 0.08, 0.06]}
        color={NEON.purple}
      />

      {/* Reception branding */}
      <Text
        position={[0, 1.9, 0.65]}
        fontSize={0.75}
        color="#ffffff"
        anchorX="center"
      >
        NEXUS
      </Text>

      <Text
        position={[0, 1.35, 0.65]}
        fontSize={0.3}
        color={NEON.cyan}
        anchorX="center"
      >
        GAMING CENTER
      </Text>

      {/* Reception monitors */}
      {[-2, 2].map((x) => (
        <group key={x} position={[x, 1.7, -0.3]}>
          <Box args={[1, 0.7, 0.08]}>
            <meshStandardMaterial color="#03040b" />
          </Box>

          <Plane
            args={[0.85, 0.55]}
            position={[0, 0, 0.05]}
          >
            <meshStandardMaterial
              color="#101d3b"
              emissive={NEON.blue}
              emissiveIntensity={0.7}
            />
          </Plane>
        </group>
      ))}

      {/* Reception sign above counter */}
      <Text
        position={[0, 4, -1.5]}
        fontSize={0.85}
        color={NEON.cyan}
        anchorX="center"
      >
        WELCOME PLAYERS
      </Text>
    </group>
  );
}

// ============================================================
// DECORATIVE PLANTS
// ============================================================

function DecorativePlant({
  position,
}: {
  position: [number, number, number];
}) {
  return (
    <group position={position}>
      {/* Pot */}
      <mesh position={[0, 0.45, 0]}>
        <cylinderGeometry args={[0.55, 0.4, 0.9, 12]} />
        <meshStandardMaterial
          color="#202438"
          roughness={0.6}
        />
      </mesh>

      {/* Soil */}
      <mesh position={[0, 0.91, 0]}>
        <cylinderGeometry args={[0.48, 0.48, 0.06, 12]} />
        <meshStandardMaterial color="#292018" />
      </mesh>

      {/* Plant leaves */}
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh
          key={i}
          position={[
            Math.sin(i * 1.25) * 0.25,
            1.4 + (i % 2) * 0.3,
            Math.cos(i * 1.25) * 0.25,
          ]}
          rotation={[
            0.3,
            i * 1.25,
            (i % 2 === 0 ? 1 : -1) * 0.35,
          ]}
        >
          <capsuleGeometry args={[0.13, 0.75, 4, 8]} />
          <meshStandardMaterial
            color="#15803d"
            roughness={0.8}
          />
        </mesh>
      ))}

      {/* Pot neon ring */}
      <mesh position={[0, 0.5, 0]}>
        <torusGeometry args={[0.48, 0.025, 8, 32]} />
        <meshStandardMaterial
          color={NEON.green}
          emissive={NEON.green}
          emissiveIntensity={1.5}
        />
      </mesh>
    </group>
  );
}

// ============================================================
// GAMING DECORATION
// ============================================================

function GamingDecor() {
  return (
    <group>
      <GamingSign />
      <CeilingDecor />
      <ArcadeMachines />
      <GamingLounge />
      <Reception />

      {/* Decorative plants */}
      <DecorativePlant position={[-22, 0, -22]} />
      <DecorativePlant position={[22, 0, -22]} />
      <DecorativePlant position={[-22, 0, 10]} />
      <DecorativePlant position={[22, 0, 10]} />

      {/* Decorative neon columns */}
      {[-22, 22].map((x) =>
        [-5, 5].map((z) => (
          <group key={`${x}-${z}`} position={[x, 0, z]}>
            <Box
              args={[0.35, 6, 0.35]}
              position={[0, 3, 0]}
            >
              <meshStandardMaterial
                color="#171b30"
                metalness={0.8}
              />
            </Box>

            <NeonBar
              position={[0, 3, 0.2]}
              size={[0.08, 5.7, 0.05]}
              color={NEON.cyan}
            />
          </group>
        ))
      )}
    </group>
  );
}

// ============================================================
// DRAG AND DROP
// ============================================================

function Draggable({
  position,
  onDragEnd,
  isEditMode,
  children,
}: {
  position: Position;
  onDragEnd: (pos: Position) => void;
  isEditMode: boolean;
  children: React.ReactNode;
}) {
  const [pos, setPos] = useState<[number, number, number]>([
    position.x,
    position.y,
    position.z,
  ]);

  const [isDragging, setIsDragging] = useState(false);

  const { camera, raycaster, gl } = useThree();

  const plane = useMemo(
    () => new THREE.Plane(new THREE.Vector3(0, 1, 0), 0),
    []
  );

  const intersectionPoint = useMemo(
    () => new THREE.Vector3(),
    []
  );

  useEffect(() => {
    if (!isDragging) {
      setPos([position.x, position.y, position.z]);
    }
  }, [position.x, position.y, position.z, isDragging]);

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
        setPos([
          intersectionPoint.x,
          0,
          intersectionPoint.z,
        ]);
      }
    };

    const handleWindowMouseUp = () => {
      setIsDragging(false);
      document.body.style.cursor = 'default';

      onDragEnd({
        x: pos[0],
        y: 0,
        z: pos[2],
      });
    };

    window.addEventListener('mousemove', handleWindowMouseMove);
    window.addEventListener('mouseup', handleWindowMouseUp);

    return () => {
      window.removeEventListener('mousemove', handleWindowMouseMove);
      window.removeEventListener('mouseup', handleWindowMouseUp);
      document.body.style.cursor = 'default';
    };
  }, [
    isDragging,
    camera,
    raycaster,
    plane,
    intersectionPoint,
    pos,
    onDragEnd,
    gl,
  ]);

  return (
    <group
      position={pos}
      onPointerDown={onPointerDown}
      onPointerOver={() => {
        if (isEditMode) document.body.style.cursor = 'grab';
      }}
      onPointerOut={() => {
        if (isEditMode && !isDragging) {
          document.body.style.cursor = 'default';
        }
      }}
    >
      {children}
    </group>
  );
}

// ============================================================
// MAIN 3D FLOOR MAP
// ============================================================

export default function FloorMap3D({
  pcs = [],
  isEditMode = false,
  onMovePC,
  mapObjects = [],
  onAddObject,
  onMoveObject,
  onSelectPC,
}: {
  pcs: PCData[];
  isEditMode?: boolean;
  onMovePC?: (pcId: string, pos: Position) => void;
  mapObjects?: MapObject[];
  onAddObject?: (type: 'wall' | 'desk' | 'plant') => void;
  onMoveObject?: (id: string, pos: Position) => void;
  onSelectPC?: (pcId: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  const [isFullscreen, setIsFullscreen] = useState(false);

  // Fullscreen handling
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener(
      'fullscreenchange',
      handleFullscreenChange
    );

    return () => {
      document.removeEventListener(
        'fullscreenchange',
        handleFullscreenChange
      );
    };
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen().catch((err) => {
        console.error(
          `Error attempting to enable fullscreen: ${err.message}`
        );
      });
    } else {
      document.exitFullscreen();
    }
  };

  // Safe data
  const safePcs = Array.isArray(pcs) ? pcs : [];
  const safeMapObjects = Array.isArray(mapObjects)
    ? mapObjects
    : [];

  // Automatic PC positioning
  const pcsWithPositions = safePcs.map((pc, index) => {
    if (
      pc.map_position &&
      (
        pc.map_position.x !== 0 ||
        pc.map_position.z !== 0
      )
    ) {
      return pc;
    }

    const itemsPerRow = 5;
    const row = Math.floor(index / itemsPerRow);
    const col = index % itemsPerRow;

    return {
      ...pc,
      map_position: {
        x: (col - 2) * 4,
        y: 0,
        z: (row - 2) * 4,
      },
    };
  });

  return (
    <div
      ref={containerRef}
      className={`w-full bg-[#05050f] overflow-hidden border border-[#282c4b] shadow-2xl relative ${isFullscreen
          ? 'h-screen rounded-none border-none'
          : 'h-[700px] rounded-2xl'
        }`}
    >
      {/* EDIT MODE TOOLBAR */}
      {isEditMode && (
        <div className="absolute top-4 left-4 z-10 bg-[#111426]/95 p-4 rounded-xl border border-[#343957] backdrop-blur">
          <h3 className="text-white font-bold mb-3">
            🛠️ Gaming Center Editor
          </h3>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => onAddObject?.('wall')}
              className="px-3 py-2 bg-[#20243b] text-white rounded-lg hover:bg-[#343957] border border-[#414767] text-sm"
            >
              🧱 Wall
            </button>

            <button
              onClick={() => onAddObject?.('desk')}
              className="px-3 py-2 bg-[#20243b] text-white rounded-lg hover:bg-[#343957] border border-[#414767] text-sm"
            >
              🪑 Desk
            </button>

            <button
              onClick={() => onAddObject?.('plant')}
              className="px-3 py-2 bg-[#20243b] text-white rounded-lg hover:bg-[#343957] border border-[#414767] text-sm"
            >
              🪴 Plant
            </button>
          </div>
        </div>
      )}

      {/* FULLSCREEN BUTTON */}
      <button
        onClick={toggleFullscreen}
        className="absolute top-4 right-4 z-10 bg-[#111426]/95 hover:bg-[#292e4a] text-white p-2 px-4 rounded-xl border border-[#343957] backdrop-blur transition flex items-center gap-2 shadow-lg"
        title={isFullscreen ? 'Quit fullscreen' : 'Fullscreen'}
      >
        {isFullscreen ? '🗗 Exit' : '⛶ Fullscreen'}
      </button>

      {/* LEGEND */}
      <div className="absolute bottom-4 left-4 z-10 bg-[#111426]/90 border border-[#343957] rounded-xl px-4 py-3 backdrop-blur">
        <div className="text-white text-xs font-bold mb-2">
          PC STATUS
        </div>

        <div className="flex flex-wrap gap-3">
          {Object.entries(COLORS).map(([state, color]) => (
            <div
              key={state}
              className="flex items-center gap-1.5 text-white text-xs"
            >
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: color }}
              />
              {state.replace('_', ' ')}
            </div>
          ))}
        </div>
      </div>

      {/* 3D SCENE */}
      <Canvas
        shadows
        dpr={[1, 1.5]}
        camera={{
          position: [28, 30, 30],
          fov: 42,
          near: 0.1,
          far: 150,
        }}
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.15,
        }}
      >
        {/* Background */}
        <color attach="background" args={['#070817']} />

        {/* Lighting */}
        <ambientLight intensity={0.45} />

        <directionalLight
          position={[10, 20, 10]}
          intensity={1.2}
          castShadow
          shadow-mapSize={[2048, 2048]}
        />

        {/* RGB zone lighting */}
        <pointLight
          position={[-15, 7, -15]}
          intensity={45}
          distance={35}
          color="#8b5cf6"
        />

        <pointLight
          position={[15, 7, 10]}
          intensity={40}
          distance={35}
          color="#2563eb"
        />

        <pointLight
          position={[0, 7, 20]}
          intensity={30}
          distance={25}
          color="#ec4899"
        />

        <pointLight
          position={[0, 7, -10]}
          intensity={25}
          distance={30}
          color="#00e5ff"
        />

        <Environment preset="night" />

        {/* ROOM */}
        <Floor />
        <RoomDecor />
        <GamingDecor />

        {/* USER-ADDED OBJECTS */}
        {safeMapObjects.map((obj) => (
          <Draggable
            key={obj.id}
            position={obj.position}
            isEditMode={isEditMode}
            onDragEnd={(p) => onMoveObject?.(obj.id, p)}
          >
            <group rotation={[0, obj.rotation || 0, 0]}>
              {obj.type === 'wall' && (
                <Box
                  args={[
                    10 * (obj.scale?.[0] || 1),
                    3 * (obj.scale?.[1] || 1),
                    0.2 * (obj.scale?.[2] || 1),
                  ]}
                  position={[0, 1.5, 0]}
                  castShadow
                  receiveShadow
                >
                  <meshStandardMaterial
                    color="#343650"
                    metalness={0.5}
                  />
                </Box>
              )}

              {obj.type === 'desk' && (
                <RoundedBox
                  args={[
                    3 * (obj.scale?.[0] || 1),
                    0.8 * (obj.scale?.[1] || 1),
                    2 * (obj.scale?.[2] || 1),
                  ]}
                  position={[0, 0.4, 0]}
                  radius={0.1}
                  castShadow
                  receiveShadow
                >
                  <meshStandardMaterial color="#20243b" />
                </RoundedBox>
              )}

              {obj.type === 'plant' && (
                <DecorativePlant position={[0, 0, 0]} />
              )}
            </group>
          </Draggable>
        ))}

        {/* PC STATIONS */}
        {pcsWithPositions.map((pc) => (
          <PCModel
            key={pc.pc_id}
            pc={pc}
            isEditMode={isEditMode}
            onMove={(id, p) => onMovePC?.(id, p)}
            onSelectPC={onSelectPC}
          />
        ))}

        {/* CONTACT SHADOWS */}
        <ContactShadows
          position={[0, 0, 0]}
          opacity={0.55}
          scale={50}
          blur={2.5}
          far={15}
          color="#000000"
        />

        {/* CAMERA CONTROLS */}
        <OrbitControls
          makeDefault
          maxPolarAngle={Math.PI / 2.05}
          minDistance={12}
          maxDistance={75}
          enableRotate={!isEditMode}
          enableDamping
          dampingFactor={0.05}
        />
      </Canvas>
    </div>
  );
}
