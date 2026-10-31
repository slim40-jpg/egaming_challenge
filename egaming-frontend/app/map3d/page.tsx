'use client';

import FloorMap3D, { PCData } from '@/components/FloorMap3D';

export default function TestMapPage() {
  // Generate mock data for testing
  const mockPCs: PCData[] = [
    { pc_id: '1', name: 'PC 1', state: 'in_session' },
    { pc_id: '2', name: 'PC 2', state: 'available' },
    { pc_id: '3', name: 'PC 3', state: 'available' },
    { pc_id: '4', name: 'PC 4', state: 'offline' },
    { pc_id: '14', name: 'PC 14', state: 'in_session' },
    { pc_id: '15', name: 'PC 15', state: 'available' },
    { pc_id: '28', name: 'PC 28', state: 'offline' },
    { pc_id: '48', name: 'PC 48', state: 'in_session' },
  ];

  return (
    <div className="min-h-screen bg-[#0a0a1a] p-8">
      <div className="max-w-6xl mx-auto">
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-white">🗺️ Test de la Vue 3D</h1>
          <p className="text-gray-400 mt-2">
            Cette page est uniquement pour tester le rendu 3D. Les données sont fausses.
          </p>
        </div>
        
        {/* Render the 3D Map */}
        <FloorMap3D pcs={mockPCs} />
        
        <div className="mt-6 p-4 bg-[#1a1a2e] rounded-lg border border-[#2a2a4a]">
          <h3 className="text-white font-bold mb-2">🛠️ Comment personnaliser :</h3>
          <ul className="text-sm text-gray-400 list-disc list-inside space-y-1">
            <li>Allez dans <code>components/FloorMap3D.tsx</code></li>
            <li>Modifiez le tableau <code>LAYOUT</code> pour changer les positions (X, Z) des PC.</li>
            <li>Utilisez la souris pour tourner, zoomer et déplacer la caméra.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}