import React, { useState } from 'react';
import SignageNavbar from '../components/SignageNavbar';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';
import type { Vehicle } from '../types';
import { getApiErrorMessage } from '../utils/errors';

const Profile: React.FC = () => {
  const { user, syncProfile } = useAuth();
  const [vehicles, setVehicles] = useState<Vehicle[]>(user?.savedVehicles || []);
  const [plate, setPlate] = useState('');
  const [type, setType] = useState<Vehicle['type']>('Sedan');
  const [label, setLabel] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  const persist = async (next: Vehicle[]) => {
    setSaving(true);
    setMessage('');
    try {
      await api.put('/auth/profile/vehicles', { vehicles: next });
      setVehicles(next);
      await syncProfile();
      setMessage('Saved vehicles updated.');
    } catch (err: unknown) {
      setMessage(getApiErrorMessage(err, 'Failed to save vehicles'));
    } finally {
      setSaving(false);
    }
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = plate.trim().toUpperCase();
    if (cleaned.length < 4) return;
    const next: Vehicle[] = [
      ...vehicles,
      { plate: cleaned, type, label: label.trim() || type, isDefault: vehicles.length === 0 },
    ];
    setPlate('');
    setLabel('');
    persist(next);
  };

  const setDefault = (idx: number) => {
    persist(vehicles.map((v, i) => ({ ...v, isDefault: i === idx })));
  };

  const removeVehicle = (idx: number) => {
    const next = vehicles.filter((_, i) => i !== idx);
    if (next.length > 0 && !next.some((v) => v.isDefault)) {
      next[0].isDefault = true;
    }
    persist(next);
  };

  return (
    <div className="min-h-[100dvh] bg-[#FAF9F6] text-[#0A0B0D] flex flex-col relative">
      <div className="grain-overlay" aria-hidden="true" />
      <SignageNavbar variant="concrete" />
      <main className="max-w-3xl w-full mx-auto px-4 md:px-6 py-12 flex flex-col gap-7">
        <div>
          <span className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#828690]">
            {user?.name} · {user?.email}
          </span>
          <h1 className="text-[34px] font-semibold tracking-[-0.035em] mt-1">
            Driver profile &amp;{' '}
            <span className="font-editorial italic font-normal text-[#555861]">vehicles.</span>
          </h1>
        </div>

        {message && (
          <div className="px-4 py-3 rounded-2xl bg-[#E6F7F0] ring-1 ring-[#0D9468]/25 font-mono-tech text-xs text-[#0A6E4E]">
            {message}
          </div>
        )}

        <div className="bezel-light">
          <form onSubmit={handleAdd} className="bezel-light-core p-6 md:p-7 flex flex-col gap-4">
            <div className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#828690]">
              Add vehicle plate
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                minLength={4}
                value={plate}
                onChange={(e) => setPlate(e.target.value.toUpperCase())}
                placeholder="DL3CAF1234"
                className="px-4 py-2.5 rounded-2xl bg-[#FAF9F6] ring-1 ring-[#0A0B0D]/15 focus:ring-2 focus:ring-[#0A0B0D] font-mono-tech text-sm font-semibold uppercase focus:outline-none"
              />
              <select
                value={type}
                onChange={(e) => setType(e.target.value as Vehicle['type'])}
                className="px-3.5 py-2.5 rounded-2xl bg-[#FAF9F6] ring-1 ring-[#0A0B0D]/10 font-mono-tech text-xs font-medium focus:outline-none"
              >
                <option value="Sedan">Sedan</option>
                <option value="SUV">SUV</option>
                <option value="Hatchback">Hatchback</option>
                <option value="EV">EV</option>
                <option value="Two-Wheeler">Two-Wheeler</option>
              </select>
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Nickname (optional)"
                className="px-4 py-2.5 rounded-2xl bg-[#FAF9F6] ring-1 ring-[#0A0B0D]/10 text-sm focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-full bg-[#0A0B0D] hover:bg-[#1A1C22] text-[#FAF9F6] font-semibold text-xs w-fit cursor-pointer spring-transition"
            >
              {saving ? 'Saving...' : '+ Save vehicle'}
            </button>
          </form>
        </div>

        <div className="bezel-light">
          <div className="bezel-light-core divide-y divide-[#0A0B0D]/[0.06] overflow-hidden">
            {vehicles.length === 0 ? (
              <div className="p-8 text-sm text-[#6A6E78]">No saved vehicles yet.</div>
            ) : (
              vehicles.map((v, i) => (
                <div key={`${v.plate}-${i}`} className="p-5 flex items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono-tech text-base font-semibold">{v.plate}</span>
                      {v.isDefault && (
                        <span className="px-2.5 py-0.5 rounded-full bg-[#0A0B0D] text-[#E5A910] font-mono-tech text-[10px] font-semibold">
                          Default
                        </span>
                      )}
                    </div>
                    <div className="font-mono-tech text-[11px] text-[#828690] mt-0.5">
                      {v.type} {v.label ? `· ${v.label}` : ''}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    {!v.isDefault && (
                      <button
                        type="button"
                        onClick={() => setDefault(i)}
                        className="px-3.5 py-1.5 rounded-full bg-[#FAF9F6] ring-1 ring-[#0A0B0D]/12 hover:ring-[#0A0B0D]/30 font-mono-tech text-[10px] font-medium cursor-pointer"
                      >
                        Set default
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => removeVehicle(i)}
                      className="px-3.5 py-1.5 rounded-full bg-[#FEE2E2]/80 text-[#B91C1C] font-mono-tech text-[10px] font-medium cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default Profile;
