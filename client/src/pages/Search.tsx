import React, { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight } from 'lucide-react';
import SignageNavbar from '../components/SignageNavbar';
import ParkingMap from '../components/ParkingMap';
import api from '../api/axios';
import type { PaginatedResponse, ParkingLot } from '../types';
import { getDefaultWindow, localInputToIso } from '../utils/time';

const QUICK_CITIES = ['All Cities', 'Delhi', 'Mumbai', 'Bangalore', 'Hyderabad', 'Chennai', 'Pune'];

const Search: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const defaults = useMemo(() => getDefaultWindow(), []);

  const [cityInput, setCityInput] = useState(searchParams.get('city') || '');
  const [cityFilter, setCityFilter] = useState(searchParams.get('city') || '');
  const [startLocal, setStartLocal] = useState(defaults.startLocal);
  const [endLocal, setEndLocal] = useState(defaults.endLocal);
  const [evOnly, setEvOnly] = useState(false);
  const [maxPrice, setMaxPrice] = useState<number>(200);
  const [sort, setSort] = useState<'availability' | 'price_asc' | 'price_desc' | 'name'>('availability');
  const [selectedLotId, setSelectedLotId] = useState<number | null>(null);

  const startIso = useMemo(() => localInputToIso(startLocal), [startLocal]);
  const endIso = useMemo(() => localInputToIso(endLocal), [endLocal]);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['lots-search', cityFilter, startIso, endIso, evOnly, maxPrice, sort],
    queryFn: async () => {
      const res = await api.get<PaginatedResponse<ParkingLot>>('/lots', {
        params: {
          city: cityFilter || undefined,
          startTime: startIso,
          endTime: endIso,
          evOnly: evOnly ? 'true' : undefined,
          maxPrice,
          sort,
          limit: 30,
        },
      });
      return res.data;
    },
  });

  const lots = data?.items || [];
  const activeLot = lots.find((l) => l.id === selectedLotId) || lots[0] || null;

  const applySearch = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = cityInput.trim();
    setCityFilter(cleaned);
    const next = new URLSearchParams();
    if (cleaned) next.set('city', cleaned);
    setSearchParams(next);
  };

  const openLotDetail = (lot: ParkingLot) => {
    const params = new URLSearchParams({ startTime: startIso, endTime: endIso });
    navigate(`/lot/${lot.id}?${params.toString()}`);
  };

  return (
    <div className="min-h-[100dvh] bg-[#FAF9F6] text-[#0A0B0D] flex flex-col relative">
      <div className="grain-overlay" aria-hidden="true" />
      <SignageNavbar
        variant="concrete"
        liveBaysLabel={`${lots.length} garages live`}
      />

      <main className="flex-1 max-w-[1380px] w-full mx-auto px-4 md:px-8 pt-8 pb-10 flex flex-col gap-6">
        <div className="bezel-light">
          <form
            onSubmit={applySearch}
            className="rounded-[calc(2rem-6px)] bg-[#0A0B0D] p-2 grid grid-cols-1 md:grid-cols-12 gap-2 items-center"
          >
            <input
              id="city-search-input"
              type="text"
              value={cityInput}
              onChange={(e) => setCityInput(e.target.value)}
              placeholder="Search city, district, or garage name..."
              className="md:col-span-5 h-11 px-4 rounded-2xl bg-white/[0.06] ring-1 ring-white/[0.07] text-white text-sm font-medium focus:ring-[#E5A910]/60 focus:outline-none placeholder:text-[#6A6E78]"
            />
            <input
              type="datetime-local"
              value={startLocal}
              onChange={(e) => setStartLocal(e.target.value)}
              className="md:col-span-2 h-11 px-3.5 rounded-2xl bg-white/[0.06] ring-1 ring-white/[0.07] text-white font-mono-tech text-xs focus:ring-[#E5A910]/60 focus:outline-none [color-scheme:dark]"
            />
            <input
              type="datetime-local"
              value={endLocal}
              onChange={(e) => setEndLocal(e.target.value)}
              className="md:col-span-2 h-11 px-3.5 rounded-2xl bg-white/[0.06] ring-1 ring-white/[0.07] text-white font-mono-tech text-xs focus:ring-[#E5A910]/60 focus:outline-none [color-scheme:dark]"
            />
            <button
              id="city-search-btn"
              type="submit"
              className="md:col-span-2 h-11 rounded-2xl bg-[#E5A910] hover:bg-[#EDA908] text-[#0A0B0D] font-semibold text-xs tracking-wide cursor-pointer spring-transition active:scale-[0.98]"
            >
              Update window
            </button>
            <button
              type="button"
              onClick={() => {
                setCityInput('');
                setCityFilter('');
                setEvOnly(false);
                setMaxPrice(200);
                setSearchParams({});
              }}
              className="md:col-span-1 h-11 rounded-2xl bg-white/[0.06] ring-1 ring-white/[0.08] text-[#A1A6B2] hover:text-white font-mono-tech text-[11px] cursor-pointer spring-transition"
            >
              Reset
            </button>
          </form>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {QUICK_CITIES.map((c) => {
              const val = c === 'All Cities' ? '' : c;
              const active = cityFilter.toLowerCase() === val.toLowerCase();
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    setCityInput(val);
                    setCityFilter(val);
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium spring-transition cursor-pointer ${
                    active
                      ? 'bg-[#0A0B0D] text-[#FAF9F6]'
                      : 'bg-white text-[#555861] ring-1 ring-[#0A0B0D]/[0.08] hover:text-[#0A0B0D] hover:ring-[#0A0B0D]/20'
                  }`}
                >
                  {c}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setEvOnly((prev) => !prev)}
              className={`px-3.5 py-1.5 rounded-full font-mono-tech text-[11px] font-medium spring-transition cursor-pointer ${
                evOnly
                  ? 'bg-[#0A0B0D] text-[#E5A910] ring-1 ring-[#E5A910]/40'
                  : 'bg-white text-[#555861] ring-1 ring-[#0A0B0D]/[0.08] hover:text-[#0A0B0D]'
              }`}
            >
              EV 22kW only
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2.5 font-mono-tech text-[11px] text-[#555861]">
              <span>Max ₹{maxPrice}/hr</span>
              <input
                type="range"
                min={30}
                max={200}
                step={10}
                value={maxPrice}
                onChange={(e) => setMaxPrice(Number(e.target.value))}
                className="w-24 accent-[#0A0B0D]"
              />
            </div>
            <select
              value={sort}
              onChange={(e) =>
                setSort(e.target.value as 'availability' | 'price_asc' | 'price_desc' | 'name')
              }
              className="px-3.5 py-1.5 rounded-full bg-white ring-1 ring-[#0A0B0D]/[0.09] font-mono-tech text-[11px] text-[#0A0B0D] cursor-pointer focus:outline-none"
            >
              <option value="availability">Sort: Most open</option>
              <option value="price_asc">Sort: Price low → high</option>
              <option value="price_desc">Sort: Price high → low</option>
              <option value="name">Sort: A → Z</option>
            </select>
          </div>
        </div>

        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-[580px]">
          <div className="lg:col-span-5 flex flex-col gap-3 overflow-y-auto max-h-[calc(100dvh-250px)] pr-1">
            <div className="flex items-center justify-between px-1 font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#828690]">
              <span>{lots.length} verified garages</span>
              <span>Time-window availability</span>
            </div>

            {isLoading && (
              <div className="space-y-3">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="h-32 rounded-3xl bg-white ring-1 ring-[#0A0B0D]/[0.06] animate-pulse"
                  />
                ))}
              </div>
            )}

            {isError && (
              <div className="p-6 rounded-3xl bg-white ring-1 ring-[#DC2626]/25 flex flex-col gap-3">
                <div className="font-semibold text-sm text-[#B91C1C]">
                  Failed to load parking lots.
                </div>
                <button
                  type="button"
                  onClick={() => refetch()}
                  className="px-4 py-2 rounded-full bg-[#0A0B0D] text-[#FAF9F6] text-xs font-medium w-fit cursor-pointer"
                >
                  Retry
                </button>
              </div>
            )}

            {!isLoading && !isError && lots.length === 0 && (
              <div className="p-10 rounded-3xl bg-white ring-1 ring-[#0A0B0D]/[0.08] text-center flex flex-col items-center gap-2">
                <div className="font-semibold text-base">No garages match these filters.</div>
                <p className="text-xs text-[#6A6E78]">
                  Expand your hourly rate cap or clear the city filter.
                </p>
              </div>
            )}

            {lots.map((lot) => {
              const isSelected = activeLot?.id === lot.id;
              const avail = lot.availableSlots ?? 0;
              const isLow = avail > 0 && avail <= 3;

              return (
                <div
                  key={lot.id}
                  id={`lot-card-${lot.id}`}
                  onClick={() => setSelectedLotId(lot.id)}
                  className={`p-5 rounded-3xl bg-white cursor-pointer flex flex-col gap-4 spring-transition ${
                    isSelected
                      ? 'ring-2 ring-[#0A0B0D] shadow-[0_18px_40px_-20px_rgba(10,11,13,0.22)]'
                      : 'ring-1 ring-[#0A0B0D]/[0.07] hover:ring-[#0A0B0D]/20 hover:shadow-[0_12px_30px_-18px_rgba(10,11,13,0.14)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <span
                        className={`px-2.5 py-1 rounded-full font-mono-tech text-xs font-semibold shrink-0 ${
                          isSelected
                            ? 'bg-[#E5A910] text-[#0A0B0D]'
                            : 'bg-[#0A0B0D] text-[#FAF9F6]'
                        }`}
                      >
                        {lot.code}
                      </span>
                      <div>
                        <div className="font-semibold text-[15px] text-[#0A0B0D] leading-snug">
                          {lot.name}
                        </div>
                        <div className="font-mono-tech text-[11px] text-[#6A6E78] mt-0.5">
                          {lot.city} · {lot.address}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[22px] font-semibold tracking-[-0.03em] leading-none">
                        ₹{lot.estimatedTotal ?? lot.pricePerHour * 2}
                      </div>
                      <div className="font-mono-tech text-[10px] text-[#828690] mt-1">
                        ₹{lot.pricePerHour}/hr
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-[#0A0B0D]/[0.06]">
                    <div className="flex items-center gap-3">
                      <span
                        className={`inline-flex items-center gap-1.5 font-mono-tech text-xs font-semibold ${
                          avail === 0
                            ? 'text-[#DC2626]'
                            : isLow
                            ? 'text-[#D97706]'
                            : 'text-[#0D9468]'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            avail === 0
                              ? 'bg-[#DC2626]'
                              : isLow
                              ? 'bg-[#D97706]'
                              : 'bg-[#0D9468]'
                          }`}
                        />
                        {avail === 0 ? 'Full' : `${String(avail).padStart(2, '0')} open`}
                      </span>
                      <span className="font-mono-tech text-[10px] text-[#828690] hidden sm:inline">
                        {lot.amenities.slice(0, 2).join(' · ')}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openLotDetail(lot);
                      }}
                      className="group inline-flex items-center gap-1.5 pl-3.5 pr-1.5 py-1.5 rounded-full bg-[#0A0B0D] text-[#FAF9F6] text-[11px] font-semibold cursor-pointer spring-transition active:scale-[0.98]"
                    >
                      <span>Floor plan</span>
                      <span className="w-5 h-5 rounded-full bg-white/15 flex items-center justify-center spring-transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                        <ArrowUpRight className="w-3 h-3" strokeWidth={1.75} />
                      </span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="lg:col-span-7 bezel-light min-h-[480px] flex flex-col">
            <div className="flex-1 relative rounded-[calc(2rem-6px)] overflow-hidden bg-[#ECEAE4]">
              <ParkingMap
                lots={lots}
                selectedLotId={activeLot?.id ?? null}
                onSelectLot={(lot) => setSelectedLotId(lot.id)}
              />

              {activeLot && (
                <div className="absolute bottom-4 left-4 right-4 z-[400] p-4 rounded-3xl bg-[#0A0B0D]/90 backdrop-blur-2xl ring-1 ring-white/12 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_24px_60px_-16px_rgba(0,0,0,0.55)]">
                  <div className="flex items-center gap-3.5">
                    <span className="px-3 py-1.5 rounded-full bg-[#E5A910] text-[#0A0B0D] font-mono-tech text-xs font-bold">
                      {activeLot.code}
                    </span>
                    <div>
                      <div className="font-semibold text-[15px]">{activeLot.name}</div>
                      <div className="font-mono-tech text-[11px] text-[#9A9FA8]">
                        {activeLot.availableSlots ?? 0} open · {activeLot.totalLevels} levels ·{' '}
                        {activeLot.evAvailableSlots ?? 0} EV 22kW · ₹{activeLot.pricePerHour}/hr
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openLotDetail(activeLot)}
                    className="group inline-flex items-center gap-2.5 pl-5 pr-2 py-2 rounded-full bg-[#FAF9F6] text-[#0A0B0D] hover:bg-white font-semibold text-xs shrink-0 cursor-pointer spring-transition active:scale-[0.98]"
                  >
                    <span>Select bay</span>
                    <span className="w-7 h-7 rounded-full bg-[#0A0B0D]/10 flex items-center justify-center spring-transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                      <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Search;
