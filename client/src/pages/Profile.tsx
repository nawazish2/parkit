import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Car, Plus, Trash2, Star, ArrowLeft, AlertTriangle, Loader2, Mail, Shield, Sparkles, CheckCircle2 } from 'lucide-react';
import Navbar from '../components/Navbar';
import AppFooter from '../components/AppFooter';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';
import type { Vehicle } from '../types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import EmptyStateCard from '../components/dashboard/EmptyStateCard';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';

const Profile: React.FC = () => {
  const navigate = useNavigate();
  const { user, syncProfile } = useAuth();
  const { toast } = useToast();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [confirmDeletePlate, setConfirmDeletePlate] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [error, setError] = useState('');

  const [newType, setNewType] = useState('Sedan');
  const [newPlate, setNewPlate] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [newIsDefault, setNewIsDefault] = useState(false);

  useEffect(() => {
    if (user) {
      setVehicles(user.savedVehicles || []);
      setLoading(false);
    }
  }, [user]);

  const handleSetDefault = async (plate: string) => {
    setUpdating(true);
    setError('');
    const updated = vehicles.map(v => ({
      ...v,
      isDefault: v.plate === plate,
    }));

    try {
      await api.put('/auth/profile/vehicles', { vehicles: updated });
      await syncProfile();
      toast({ title: 'Default updated', description: 'Saved vehicle marked as default.', variant: 'success' });
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to update default vehicle');
      toast({ title: 'Update failed', description: err.response?.data?.message || 'Failed to update default vehicle', variant: 'error' });
    } finally {
      setUpdating(false);
    }
  };

  const handleDelete = async (plate: string) => {
    setUpdating(true);
    setError('');
    const wasDefault = vehicles.find(v => v.plate === plate)?.isDefault;
    const updated = vehicles.filter(v => v.plate !== plate);

    if (wasDefault && updated.length > 0) {
      updated[0].isDefault = true;
    }

    try {
      await api.put('/auth/profile/vehicles', { vehicles: updated });
      await syncProfile();
      toast({ title: 'Vehicle removed', description: 'Saved vehicle deleted.', variant: 'success' });
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to delete vehicle');
      toast({ title: 'Delete failed', description: err.response?.data?.message || 'Failed to delete vehicle', variant: 'error' });
    } finally {
      setUpdating(false);
    }
  };

  const handleAddVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlate.trim()) {
      setError('License plate number is required');
      return;
    }

    const uppercasePlate = newPlate.trim().toUpperCase();

    if (uppercasePlate.length < 6) {
      setError('Enter a valid license plate');
      return;
    }

    if (vehicles.some(v => v.plate === uppercasePlate)) {
      setError('A vehicle with this license plate is already registered');
      return;
    }

    setUpdating(true);
    setError('');

    const newVehicle: Vehicle = {
      type: newType,
      plate: uppercasePlate,
      label: newLabel.trim() || undefined,
      isDefault: newIsDefault || vehicles.length === 0,
    };

    let updated = [...vehicles];
    if (newVehicle.isDefault) {
      updated = updated.map(v => ({ ...v, isDefault: false }));
    }
    updated.push(newVehicle);

    try {
      await api.put('/auth/profile/vehicles', { vehicles: updated });
      await syncProfile();
      toast({ title: 'Vehicle added', description: 'Saved for faster checkout.', variant: 'success' });

      setNewType('Sedan');
      setNewPlate('');
      setNewLabel('');
      setNewIsDefault(false);
      setShowAddModal(false);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to add vehicle');
      toast({ title: 'Add vehicle failed', description: err.response?.data?.message || 'Failed to add vehicle', variant: 'error' });
    } finally {
      setUpdating(false);
    }
  };

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-[#0A0807] text-stone-50 flex flex-col">
        <Navbar />
        <div className="max-w-4xl mx-auto px-5 w-full mt-8 space-y-4 animate-pulse">
          <div className="h-32 rounded-2xl bg-[#14110F] border border-white/[0.06]" />
          <div className="h-10 w-40 bg-[#14110F] rounded" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className="h-24 rounded-2xl bg-[#14110F] border border-white/[0.06]" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0A0807] text-stone-50 flex flex-col pb-16">
      <Navbar />

      <div className="pointer-events-none fixed inset-0 overflow-hidden -z-0">
        <div className="absolute left-[-6rem] top-24 h-72 w-72 rounded-full bg-orange-600/[0.05] blur-3xl" />
        <div className="absolute right-[-5rem] top-[20rem] h-80 w-80 rounded-full bg-amber-500/[0.04] blur-3xl" />
      </div>

      <main className="max-w-4xl mx-auto px-5 sm:px-6 lg:px-8 w-full space-y-6 mt-6 relative z-10">
        <button
          onClick={() => navigate('/search')}
          className="flex items-center gap-1.5 text-sm text-stone-400 hover:text-stone-100 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to search
        </button>

        <section className="relative overflow-hidden rounded-2xl border border-white/[0.06] bg-[#14110F] p-6 md:p-8">
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/[0.02] to-transparent" />
          <div className="pointer-events-none absolute -top-20 -right-20 h-60 w-60 rounded-full bg-orange-500/[0.06] blur-3xl" />

          <div className="relative flex flex-col sm:flex-row items-start sm:items-center gap-5">
            <div className="relative">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-600 flex items-center justify-center text-2xl font-semibold text-white shadow-[0_0_24px_-4px_rgba(249,115,22,0.6)]">
                {(user.name?.[0] || '?').toUpperCase()}
              </div>
            </div>
            <div className="space-y-1.5 flex-1 min-w-0">
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-stone-50">{user.name}</h1>
              <p className="text-stone-400 flex items-center gap-1.5 text-sm">
                <Mail className="w-3.5 h-3.5 text-orange-500" />
                {user.email}
              </p>
              <div className="flex gap-2 pt-1">
                <span className="text-[10px] uppercase tracking-wider font-semibold px-2.5 py-0.5 rounded-full bg-orange-500/[0.08] text-orange-400 border border-orange-500/20 flex items-center gap-1">
                  <Shield className="w-2.5 h-2.5" /> {user.role}
                </span>
              </div>
            </div>
          </div>
        </section>

        {error && (
          <div className="rounded-xl border border-rose-500/20 bg-rose-500/[0.07] px-4 py-3 flex items-center gap-2.5 text-sm text-rose-300">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}

        <section className="space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-amber-500/20 to-orange-500/10 border border-orange-500/20 flex items-center justify-center">
                <Car className="w-3.5 h-3.5 text-orange-400" />
              </div>
              <h2 className="text-base font-semibold text-stone-50">Saved vehicles</h2>
              {vehicles.length > 0 && (
                <span className="text-[10px] px-2 py-0.5 rounded-full border border-white/[0.06] bg-white/[0.02] text-stone-400 font-semibold">
                  {vehicles.length}
                </span>
              )}
            </div>
            <Button
              onClick={() => setShowAddModal(true)}
              aria-label="Add vehicle"
              className="bg-gradient-to-b from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-white font-semibold flex items-center gap-1.5 text-xs px-4 py-2 h-9 rounded-full cursor-pointer shadow-[0_0_16px_-4px_rgba(249,115,22,0.5)]"
            >
              <Plus className="w-3.5 h-3.5" /> Add vehicle
            </Button>
          </div>

          {vehicles.length === 0 ? (
            <EmptyStateCard
              className="max-w-md mx-auto"
              icon={
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500/15 to-orange-500/10 border border-orange-500/20">
                  <Car className="h-6 w-6 text-orange-400" strokeWidth={1.5} />
                </div>
              }
              title="No vehicles yet"
              description="Save vehicle details here to quickly select them during checkout."
              action={
                <Button
                  onClick={() => setShowAddModal(true)}
                  className="bg-gradient-to-b from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-white font-semibold px-5 py-2 rounded-full cursor-pointer text-xs shadow-[0_0_16px_-4px_rgba(249,115,22,0.5)]"
                >
                  Add first vehicle
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {vehicles.map((vehicle) => (
                <div
                  key={vehicle.plate}
                  className={`relative overflow-hidden rounded-2xl border bg-[#14110F] p-4 flex justify-between items-center transition-all ${
                    vehicle.isDefault
                      ? 'border-emerald-500/20 bg-gradient-to-br from-emerald-500/[0.04] to-[#14110F]'
                      : 'border-white/[0.06] hover:border-white/[0.12]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-11 h-11 rounded-xl flex items-center justify-center border shrink-0 ${
                      vehicle.isDefault
                        ? 'bg-gradient-to-br from-amber-500/20 to-orange-500/10 border-orange-500/20 text-orange-400'
                        : 'bg-white/[0.03] border-white/[0.06] text-stone-400'
                    }`}>
                      <Car className="w-5 h-5" strokeWidth={1.5} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-stone-100 text-sm tracking-tight truncate">
                          {vehicle.label || `${vehicle.type}`}
                        </span>
                        {vehicle.isDefault && (
                          <span className="text-[9px] uppercase tracking-wider font-bold px-2 py-0.5 rounded-full text-emerald-400 bg-emerald-500/[0.08] border border-emerald-500/20">
                            Default
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-mono font-semibold text-stone-300 mt-1.5 bg-white/[0.04] border border-white/[0.06] px-2 py-0.5 rounded-md w-fit uppercase">
                        {vehicle.plate}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {!vehicle.isDefault && (
                      <button
                        onClick={() => handleSetDefault(vehicle.plate)}
                        disabled={updating}
                        aria-label={`Set ${vehicle.label || vehicle.type} as default vehicle`}
                        className="w-8 h-8 rounded-lg border border-white/[0.06] bg-white/[0.02] hover:bg-amber-500/[0.08] hover:border-amber-500/20 text-stone-500 hover:text-orange-400 cursor-pointer flex items-center justify-center transition-colors"
                        title="Set as default"
                      >
                        <Star className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {confirmDeletePlate === vehicle.plate ? (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => { handleDelete(vehicle.plate); setConfirmDeletePlate(null); }}
                          className="text-[10px] font-semibold px-2 py-1 rounded-md cursor-pointer h-7 bg-rose-500 hover:bg-rose-400 text-white"
                        >
                          Confirm
                        </button>
                        <button
                          onClick={() => setConfirmDeletePlate(null)}
                          className="text-[10px] font-medium px-2 py-1 rounded-md border border-white/[0.08] text-stone-400 hover:bg-white/[0.04] cursor-pointer h-7"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setConfirmDeletePlate(vehicle.plate)}
                        disabled={updating}
                        aria-label={`Delete ${vehicle.label || vehicle.type}`}
                        className="w-8 h-8 rounded-lg border border-white/[0.06] bg-white/[0.02] hover:bg-rose-500/[0.08] hover:border-rose-500/20 text-stone-500 hover:text-rose-400 cursor-pointer flex items-center justify-center transition-colors"
                        title="Delete vehicle"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
      <AppFooter />

      <Dialog open={showAddModal} onOpenChange={(open) => { if (!open) setShowAddModal(false); }}>
        <DialogContent className="max-w-md w-full p-0 border-white/[0.08] bg-[#14110F] text-stone-50 rounded-2xl overflow-hidden">
          <div className="relative px-6 pt-6 pb-4 border-b border-white/[0.06]">
            <div className="pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 h-32 w-60 rounded-full bg-orange-500/[0.12] blur-3xl" />
            <div className="relative">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.06] bg-white/[0.02] px-2.5 py-0.5 text-[10px] uppercase tracking-wider font-medium text-orange-400 mb-3">
                <Sparkles className="h-3 w-3" />
                New vehicle
              </div>
              <DialogTitle className="text-xl font-bold text-stone-50 tracking-tight">Add vehicle</DialogTitle>
              <DialogDescription className="text-xs text-stone-500 mt-1">Save for faster checkout next time.</DialogDescription>
            </div>
          </div>

          <form onSubmit={handleAddVehicle} className="px-6 py-5 space-y-4">
            <div className="space-y-3">
              <div>
                <label className="text-[10px] font-medium text-stone-500 uppercase tracking-wider mb-1.5 block">
                  Vehicle type
                </label>
                <select
                  value={newType}
                  onChange={e => setNewType(e.target.value)}
                  className="w-full bg-[#0F0D0B] border border-white/[0.06] text-stone-100 rounded-lg h-10 px-3 text-sm font-medium focus:outline-none focus:border-orange-500/50 cursor-pointer"
                >
                  <option value="Sedan">Sedan</option>
                  <option value="SUV">SUV</option>
                  <option value="Hatchback">Hatchback</option>
                  <option value="Motorcycle">Motorcycle</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] font-medium text-stone-500 uppercase tracking-wider mb-1.5 block">
                  License plate
                </label>
                <Input
                  type="text"
                  placeholder="e.g. MH12AB1234"
                  value={newPlate}
                  onChange={e => setNewPlate(e.target.value.toUpperCase())}
                  maxLength={15}
                  required
                  autoComplete="off"
                  className="bg-[#0F0D0B] border-white/[0.06] text-stone-50 placeholder:text-stone-600 rounded-lg h-10 px-3 text-sm font-medium uppercase focus:border-orange-500/50"
                />
              </div>

              <div>
                <label className="text-[10px] font-medium text-stone-500 uppercase tracking-wider mb-1.5 block">
                  Custom label <span className="text-stone-600 normal-case">(optional)</span>
                </label>
                <Input
                  type="text"
                  placeholder="e.g. My Audi, Dad's scooter"
                  value={newLabel}
                  onChange={e => setNewLabel(e.target.value)}
                  maxLength={20}
                  className="bg-[#0F0D0B] border-white/[0.06] text-stone-50 placeholder:text-stone-600 rounded-lg h-10 px-3 text-sm font-medium focus:border-orange-500/50"
                />
              </div>

              {vehicles.length > 0 && (
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setNewIsDefault(!newIsDefault)}
                    className="flex items-center gap-2 text-xs text-stone-300 font-medium cursor-pointer"
                  >
                    <div className={`w-4 h-4 rounded-md border flex items-center justify-center transition-colors ${
                      newIsDefault
                        ? 'bg-gradient-to-b from-amber-500 to-orange-600 border-transparent'
                        : 'border-white/[0.12] bg-white/[0.02]'
                    }`}>
                      {newIsDefault && <CheckCircle2 className="h-2.5 w-2.5 text-white" strokeWidth={3} />}
                    </div>
                    Set as default vehicle
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-3 border-t border-white/[0.06]">
              <Button
                type="submit"
                disabled={updating}
                aria-label="Save vehicle"
                className="flex-1 h-10 rounded-full bg-gradient-to-b from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-white font-semibold cursor-pointer text-sm shadow-[0_0_16px_-4px_rgba(249,115,22,0.5)]"
              >
                {updating ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Add vehicle'}
              </Button>
              <Button
                type="button"
                onClick={() => setShowAddModal(false)}
                variant="outline"
                aria-label="Cancel add vehicle"
                className="flex-1 h-10 rounded-full border-white/[0.08] bg-white/[0.02] text-stone-300 hover:bg-white/[0.05] font-semibold cursor-pointer text-sm"
              >
                Cancel
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Profile;
