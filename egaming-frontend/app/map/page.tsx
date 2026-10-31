'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import FloorMap3D, { PCData, MapObject, Position } from '@/components/FloorMap3D';
import { cloud, localApi, getAuthToken } from '@/lib/api';
import toast from 'react-hot-toast';

export default function MapPage() {
  const router = useRouter();
  const [pcs, setPcs] = useState<PCData[]>([]);
  const [objects, setObjects] = useState<MapObject[]>([]);
  const [loading, setLoading] = useState(true);
  const [isEditMode, setIsEditMode] = useState(false);

  useEffect(() => {
    const token = getAuthToken();
    if (!token) { router.push('/login'); return; }
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      // 1. Fetch PCs
      const res = await cloud.listPCs('main');
      const rawPcs = res.data?.pcs || [];
      setPcs(rawPcs.map((pc: any) => ({
        pc_id: pc.pc_id,
        name: pc.hostname || pc.pc_id.split('-')[0],
        state: pc.state || 'offline',
        map_position: pc.map_position || undefined 
      })));

      // 2. Fetch Map Objects
      const objRes = await localApi.get('/api/map/objects');
      // 👇 Safe extraction to prevent .map() crash
      const objectsData = objRes.data?.objects || [];
      setObjects(Array.isArray(objectsData) ? objectsData : []);

    } catch (error: any) {
      console.error(error);
      toast.error('Erreur de chargement de la carte');
      setPcs([]); 
      setObjects([]);
    } finally {
      setLoading(false);
    }
  };

  const handleMovePC = async (pcId: string, newPos: Position) => {
    setPcs(prev => prev.map(pc => pc.pc_id === pcId ? { ...pc, map_position: newPos } : pc));
    try {
      await localApi.put(`/api/pc/${pcId}/position`, { position: newPos });
    } catch (error) {
      toast.error('Erreur de sauvegarde du PC');
    }
  };

  const handleAddObject = async (type: 'wall' | 'desk' | 'plant') => {
    const newObj: MapObject = {
      id: `obj_${Date.now()}`,
      type: type,
      position: { x: 0, y: 0, z: 0 },
      rotation: 0,
      // 👇 Fixed Tuple type
      scale: [1, 1, 1] as [number, number, number] 
    };
    
    setObjects([...objects, newObj]);
    try {
      await localApi.post('/api/map/objects', newObj);
    } catch (error) {
      toast.error('Erreur lors de l\'ajout du décor');
    }
  };

  const handleMoveObject = async (id: string, newPos: Position) => {
    setObjects(prev => prev.map(obj => obj.id === id ? { ...obj, position: newPos } : obj));
    try {
      await localApi.put(`/api/map/objects/${id}/position`, { position: newPos });
    } catch (error) {
      toast.error('Erreur de sauvegarde du décor');
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0a1a] p-6">
      <div className="max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-3xl font-bold text-white">🗺️ Vue 3D Interactive</h1>
            <p className="text-gray-400">Cliquez et glissez pour déplacer les PC et le décor.</p>
          </div>
          <div className="flex gap-4">
            <button 
              onClick={() => setIsEditMode(!isEditMode)}
              className={`px-6 py-2 rounded-lg font-bold transition ${
                isEditMode ? 'bg-yellow-500 text-black shadow-lg' : 'bg-[#1a1a2e] text-white border border-[#2a2a4a]'
              }`}
            >
              {isEditMode ? '✅ Terminer' : '🛠️ Mode Édition'}
            </button>
            <button onClick={() => router.push('/dashboard')} className="px-4 py-2 bg-[#1a1a2e] border border-[#2a2a4a] rounded-lg text-white">
              ← Retour
            </button>
          </div>
        </div>

        {loading ? (
          <div className="h-[600px] flex items-center justify-center text-white">Chargement de la carte...</div>
        ) : (
          <FloorMap3D 
            pcs={pcs} 
            isEditMode={isEditMode} 
            onMovePC={handleMovePC}
            mapObjects={objects}
            onAddObject={handleAddObject}
            onMoveObject={handleMoveObject}
          />
        )}
      </div>
    </div>
  );
}