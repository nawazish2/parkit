import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search as SearchIcon, MapPin, Loader2, SlidersHorizontal, ArrowUpRight, Sparkles, X, MapPinned } from 'lucide-react';
import Navbar from '../components/Navbar';
import AppFooter from '../components/AppFooter';
import EmptyStateCard from '../components/dashboard/EmptyStateCard';
import api from '../api/axios';
import type { ParkingLot } from '../types';
import { safeParseJSON } from '../utils/json';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';

const POPULAR_CITIES = ['Mumbai', 'Delhi', 'Bangalore', 'Pune', 'Hyderabad', 'Chennai'];
const AVAILABLE_FILTERS = ['CCTV', 'Security', 'Valet', 'EV Charging'];

const Search: React.FC = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [city, setCity] = useState('');
  const [lots, setLots] = useState<ParkingLot[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const [sortBy, setSortBy] = useState<'price_asc' | 'price_desc' | 'name' | 'none'>('none');
  const [maxPrice, setMaxPrice] = useState<number>(200);
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([]);
  const [notice, setNotice] = useState('');

  const fetchLots = async (cityQuery?: string) => {
    setLoading(true);
    setSearched(true);
    setNotice('');
    try {
      const res = await api.get('/lots', { params: cityQuery ? { city: cityQuery } : {} });
      setLots(res.data);
      localStorage.setItem('parkit_last_city', cityQuery || '');
      setNotice(cityQuery ? `Showing results for ${cityQuery}` : 'Showing all verified parking lots');
      toast({ title: 'Search updated', description: cityQuery ? `Loaded lots for ${cityQuery}.` : 'Loaded all verified lots.', variant: 'success' });
    } catch {
      setNotice('Unable to refresh parking lots right now.');
      toast({ title: 'Search failed', description: 'Could not load parking lots.', variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const savedCity = localStorage.getItem('parkit_last_city') || '';
    if (savedCity) {
      setCity(savedCity);
      fetchLots(savedCity);
    } else {
      fetchLots();
    }
    inputRef.current?.focus();
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchLots(city || undefined);
  };

  const clearSearch = () => {
    setCity('');
    setSortBy('none');
    setMaxPrice(200);
    setSelectedAmenities([]);
    localStorage.removeItem('parkit_last_city');
    fetchLots();
  };

  const parsedAmenities = React.useMemo(() => {
    const map = new Map<number, string[]>();
    lots.forEach((lot) => {
      map.set(lot.id, safeParseJSON(lot.amenities) as string[]);
    });
    return map;
  }, [lots]);

  const filteredAndSortedLots = React.useMemo(() => {
    let result = [...lots];
    result = result.filter((lot) => lot.pricePerHour <= maxPrice);

    if (selectedAmenities.length > 0) {
      result = result.filter((lot) => {
        const lotAmenities = (parsedAmenities.get(lot.id) || []).map((a) => a.toLowerCase().trim());
        return selectedAmenities.every((amenity) => lotAmenities.some((a) => a.includes(amenity.toLowerCase().trim())));
      });
    }

    if (sortBy === 'price_asc') result.sort((a, b) => a.pricePerHour - b.pricePerHour);
    else if (sortBy === 'price_desc') result.sort((a, b) => b.pricePerHour - a.pricePerHour);
    else if (sortBy === 'name') result.sort((a, b) => a.name.localeCompare(b.name));

    return result;
  }, [lots, sortBy, maxPrice, selectedAmenities, parsedAmenities]);

  return (
    <div className="min-h-screen bg-[#0A0807] text-stone-50 flex flex-col">
      <Navbar />

      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute left-[-8rem] top-24 h-72 w-72 rounded-full bg-orange-600/[0.06] blur-3xl" />
        <div className="absolute right-[-6rem] top-[28rem] h-80 w-80 rounded-full bg-amber-500/[0.05] blur-3xl" />
      </div>

      <main className="mx-auto w-full max-w-7xl px-5 pb-20 pt-8 sm:px-6 lg:px-8">
        <section className="mb-8">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.06] bg-white/[0.02] px-2.5 py-0.5 text-[10px] uppercase tracking-wider font-medium text-orange-400 mb-3">
              <Sparkles className="h-3 w-3" />
              Verified inventory
            </div>
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight">Find parking.</h1>
            <p className="mt-2 text-stone-400 text-sm sm:text-base">{notice || 'Search lots and refine results with filters.'}</p>
          </div>

          <form onSubmit={handleSearch} className="mt-7 flex flex-col gap-2 sm:flex-row sm:gap-2.5">
            <div className="relative flex-1">
              <MapPin className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500" />
              <Input
                ref={inputRef}
                id="city-search-input"
                type="text"
                placeholder="Search by city…"
                className="h-12 rounded-full border-white/[0.06] bg-[#14110F] pl-11 pr-4 text-stone-50 placeholder:text-stone-500 focus:border-orange-500/50"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
              {city && (
                <button
                  type="button"
                  onClick={() => setCity('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full text-stone-500 hover:text-stone-200 hover:bg-white/[0.04]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <Button
              id="city-search-btn"
              type="submit"
              className="h-12 gap-2 rounded-full bg-gradient-to-b from-amber-500 to-orange-600 px-7 font-semibold text-white shadow-[0_0_24px_-8px_rgba(249,115,22,0.6)] hover:from-amber-400 hover:to-orange-500 cursor-pointer"
            >
              <SearchIcon className="h-4 w-4" /> Search
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={clearSearch}
              className="h-12 rounded-full border-white/[0.08] bg-white/[0.02] text-stone-200 hover:bg-white/[0.05] px-6 cursor-pointer"
            >
              Reset
            </Button>
          </form>

          <div className="mt-4 flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] uppercase tracking-wider font-medium text-stone-500 mr-1">Popular:</span>
            {POPULAR_CITIES.map((c) => {
              const active = city.toLowerCase() === c.toLowerCase();
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    setCity(c);
                    fetchLots(c);
                  }}
                  className={`h-7 rounded-full px-3 text-xs font-medium transition-all ${
                    active
                      ? 'bg-gradient-to-b from-amber-500 to-orange-600 text-white shadow-[0_0_16px_-4px_rgba(249,115,22,0.6)]'
                      : 'border border-white/[0.06] bg-white/[0.02] text-stone-300 hover:bg-white/[0.05] hover:border-white/[0.12]'
                  }`}
                >
                  {c}
                </button>
              );
            })}
          </div>
        </section>

        <section className="mb-6 rounded-2xl border border-white/[0.06] bg-[#14110F] p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-amber-500/15 to-orange-500/10 border border-orange-500/20 flex items-center justify-center">
                <SlidersHorizontal className="h-3.5 w-3.5 text-orange-400" />
              </div>
              <p className="text-sm font-semibold text-stone-100">Refine</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSortBy('none');
                setMaxPrice(200);
                setSelectedAmenities([]);
              }}
              className="text-xs text-stone-500 hover:text-orange-400 transition-colors"
            >
              Reset filters
            </button>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-[10px] font-semibold uppercase tracking-wider text-stone-500">Sort by</label>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="h-10 w-full rounded-xl border border-white/[0.06] bg-[#0F0D0B] px-3.5 text-sm text-stone-100 focus:border-orange-500/50 focus:outline-none cursor-pointer"
              >
                <option value="none">Default</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="name">Alphabetical</option>
              </select>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                <label>Max price</label>
                <span className="text-stone-300 normal-case tracking-normal text-xs">₹{maxPrice}<span className="text-stone-500">/hr</span></span>
              </div>
              <input
                type="range"
                min="20"
                max="200"
                step="10"
                value={maxPrice}
                onChange={(e) => setMaxPrice(Number(e.target.value))}
                className="mt-3 w-full accent-orange-500"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[10px] font-semibold uppercase tracking-wider text-stone-500">Amenities</label>
              <div className="flex flex-wrap gap-1.5">
                {AVAILABLE_FILTERS.map((amenity) => {
                  const isSelected = selectedAmenities.includes(amenity);
                  return (
                    <button
                      key={amenity}
                      type="button"
                      onClick={() => setSelectedAmenities((prev) => (prev.includes(amenity) ? prev.filter((a) => a !== amenity) : [...prev, amenity]))}
                      className={`rounded-full border px-3 py-1 text-[11px] font-medium transition-all ${
                        isSelected
                          ? 'border-orange-500/50 bg-gradient-to-b from-amber-500/15 to-orange-500/10 text-stone-50'
                          : 'border-white/[0.06] bg-white/[0.02] text-stone-400 hover:bg-white/[0.04] hover:text-stone-200'
                      }`}
                    >
                      {amenity}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {!loading && searched && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-stone-400">
              {filteredAndSortedLots.length > 0
                ? <><span className="font-semibold text-stone-100">{filteredAndSortedLots.length}</span> {filteredAndSortedLots.length === 1 ? 'lot' : 'lots'} available{city ? ` in "${city}"` : ''}</>
                : 'No lots match the current filters'}
            </p>
          </div>
        )}

        {loading && (
          <div className="py-16 text-center">
            <Loader2 className="mx-auto h-7 w-7 animate-spin text-orange-500" />
            <p className="mt-3 text-sm text-stone-500">Searching parking lots…</p>
          </div>
        )}

        {!loading && filteredAndSortedLots.length === 0 && searched && (
          <EmptyStateCard
            className="mx-auto max-w-md"
            icon={
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500/15 to-orange-500/10 border border-orange-500/20">
                <MapPinned className="h-6 w-6 text-orange-400" strokeWidth={1.5} />
              </div>
            }
            title="No matches found"
            description="Try another city or broaden the price and amenities filters."
          />
        )}

        {!loading && filteredAndSortedLots.length > 0 && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredAndSortedLots.map((lot) => {
              const amenities = safeParseJSON(lot.amenities) as string[];
              return (
                <div
                  key={lot.id}
                  id={`lot-card-${lot.id}`}
                  onClick={() => navigate(`/lot/${lot.id}`)}
                  className="group relative cursor-pointer overflow-hidden rounded-2xl border border-white/[0.06] bg-[#14110F] p-5 transition-all hover:border-white/[0.12] hover:-translate-y-0.5 hover:shadow-2xl hover:shadow-black/30"
                >
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/[0.02] to-transparent" />
                  <div className="pointer-events-none absolute -top-20 -right-20 h-40 w-40 rounded-full bg-orange-500/[0.05] blur-3xl opacity-0 transition-opacity group-hover:opacity-100" />

                  <div className="relative">
                    <div className="flex items-start justify-between gap-3 mb-4">
                      <div className="min-w-0 flex-1">
                        <h3 className="text-base font-semibold text-stone-50 tracking-tight truncate group-hover:text-orange-300 transition-colors">{lot.name}</h3>
                        <p className="mt-1.5 flex items-center gap-1.5 text-xs text-stone-500">
                          <MapPin className="h-3 w-3 shrink-0 text-orange-500" />
                          <span className="truncate">{lot.address}, {lot.city}</span>
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="text-xl font-bold text-stone-50 tabular-nums">₹{lot.pricePerHour}</div>
                        <div className="text-[10px] text-stone-500 font-medium">/hour</div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 mb-5">
                      {amenities.slice(0, 3).map((a: string) => (
                        <span key={a} className="text-[10px] font-medium text-stone-400 px-2 py-0.5 rounded-full border border-white/[0.06] bg-white/[0.02]">
                          {a}
                        </span>
                      ))}
                      {amenities.length > 3 && <span className="text-[10px] font-medium text-stone-500 self-center">+{amenities.length - 3} more</span>}
                    </div>

                    <div className="flex items-center justify-between border-t border-white/[0.06] pt-4">
                      <div className="flex items-center gap-1.5 text-xs text-stone-500">
                        <span className="relative flex h-1.5 w-1.5">
                          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        </span>
                        Live availability
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-stone-300 group-hover:text-orange-400 transition-colors">
                        View slots
                        <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
      <AppFooter />
    </div>
  );
};

export default Search;
