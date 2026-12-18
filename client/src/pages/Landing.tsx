import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { QRCodeSVG } from 'qrcode.react';
import { ArrowUpRight } from 'lucide-react';
import SignageNavbar from '../components/SignageNavbar';
import { Reveal } from '../components/Reveal';
import api from '../api/axios';
import type { PaginatedResponse, ParkingLot } from '../types';
import { getDefaultWindow, localInputToIso } from '../utils/time';

interface PreviewBay {
  id: string;
  label: string;
  price: number;
  status: 'open' | 'taken' | 'held' | 'ev';
  meta: string;
}

const PREVIEW_TOP_BAYS: PreviewBay[] = [
  { id: 'A01', label: 'B1-A01', price: 80, status: 'open', meta: '₹80/hr' },
  { id: 'A02', label: 'B1-A02', price: 80, status: 'taken', meta: 'Until 20:15' },
  { id: 'A03', label: 'B1-A03', price: 80, status: 'open', meta: '₹80/hr' },
  { id: 'A04', label: 'B1-A04', price: 80, status: 'open', meta: 'Near lift' },
  { id: 'A05', label: 'B1-A05', price: 80, status: 'held', meta: 'Hold 03:42' },
];

const PREVIEW_BOTTOM_BAYS: PreviewBay[] = [
  { id: 'E01', label: 'B1-E01', price: 110, status: 'ev', meta: 'EV 22kW · ₹110' },
  { id: 'E02', label: 'B1-E02', price: 110, status: 'ev', meta: 'EV 22kW · ₹110' },
  { id: 'B03', label: 'B1-B03', price: 80, status: 'open', meta: '₹80/hr' },
  { id: 'B04', label: 'B1-B04', price: 80, status: 'taken', meta: 'Until 19:45' },
];

const Landing: React.FC = () => {
  const navigate = useNavigate();
  const defaults = getDefaultWindow();
  const [city, setCity] = useState('Delhi');
  const [startLocal, setStartLocal] = useState(defaults.startLocal);
  const [endLocal, setEndLocal] = useState(defaults.endLocal);
  const [previewBayId, setPreviewBayId] = useState('A04');

  const { data } = useQuery({
    queryKey: ['landing-hubs'],
    queryFn: async () => {
      const res = await api.get<PaginatedResponse<ParkingLot>>('/lots', {
        params: { limit: 6, sort: 'availability' },
      });
      return res.data;
    },
    staleTime: 30_000,
  });

  const hubs = data?.items || [];
  const totalOpenBays = hubs.reduce((sum, h) => sum + (h.availableSlots || 0), 0);
  const heroHub = hubs.find((h) => h.code === 'P1') || hubs[0];
  const featuredLotId = heroHub?.id ?? 1;

  const allPreviewBays = [...PREVIEW_TOP_BAYS, ...PREVIEW_BOTTOM_BAYS];
  const activePreviewBay =
    allPreviewBays.find((b) => b.id === previewBayId) || PREVIEW_TOP_BAYS[3];

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (city.trim()) params.set('city', city.trim());
    params.set('startTime', localInputToIso(startLocal));
    params.set('endTime', localInputToIso(endLocal));
    navigate(`/search?${params.toString()}`);
  };

  const renderPreviewBay = (bay: PreviewBay) => {
    const selectable = bay.status === 'open' || bay.status === 'ev';
    const isSelected = previewBayId === bay.id;
    const isEv = bay.status === 'ev';

    let surface =
      'bg-white text-[#0A0B0D] ring-1 ring-[#0A0B0D]/[0.08] hover:ring-[#0A0B0D]/25 hover:-translate-y-0.5';
    if (isSelected) {
      surface =
        'bg-[#0A0B0D] text-[#FAF9F6] ring-2 ring-[#E5A910] shadow-[0_14px_30px_-10px_rgba(10,11,13,0.38)] -translate-y-0.5';
    } else if (isEv) {
      surface =
        'bg-[#13151A] text-[#FAF9F6] ring-1 ring-white/10 hover:ring-[#E5A910]/60 hover:-translate-y-0.5';
    } else if (bay.status === 'held') {
      surface = 'bg-[#FEF3C7]/60 text-[#92400E] ring-1 ring-[#D97706]/30';
    } else if (bay.status === 'taken') {
      surface = 'bg-[#F2F0EB] text-[#828690] ring-1 ring-[#0A0B0D]/[0.05]';
    }

    return (
      <button
        key={bay.id}
        type="button"
        disabled={!selectable}
        onClick={() => selectable && setPreviewBayId(bay.id)}
        className={`h-[108px] p-3.5 rounded-2xl flex flex-col justify-between text-left spring-transition ${surface} ${
          selectable ? 'cursor-pointer active:scale-[0.98]' : 'cursor-not-allowed opacity-75'
        }`}
      >
        <div className="flex items-center justify-between w-full">
          <span className="font-semibold text-[22px] tracking-[-0.03em] leading-none">
            {bay.id}
          </span>
          {isSelected ? (
            <span className="px-2 py-0.5 rounded-full bg-[#E5A910] text-[#0A0B0D] font-mono-tech text-[9px] font-semibold uppercase tracking-wider">
              Yours
            </span>
          ) : isEv ? (
            <span className="px-2 py-0.5 rounded-full bg-white/10 text-[#E5A910] font-mono-tech text-[9px] font-medium">
              22kW
            </span>
          ) : (
            <span
              className={`w-2 h-2 rounded-full ${
                bay.status === 'open'
                  ? 'bg-[#0D9468]'
                  : bay.status === 'held'
                  ? 'bg-[#D97706]'
                  : 'bg-[#CBD0D8]'
              }`}
            />
          )}
        </div>
        <span
          className={`font-mono-tech text-[10px] ${
            isSelected
              ? 'text-[#E5A910]'
              : isEv
              ? 'text-[#A1A6B2]'
              : bay.status === 'held'
              ? 'text-[#92400E]'
              : 'text-[#6A6E78]'
          }`}
        >
          {isSelected ? `Selected · ₹${bay.price}/hr` : bay.meta}
        </span>
      </button>
    );
  };

  return (
    <div className="min-h-[100dvh] bg-[#FAF9F6] text-[#0A0B0D] flex flex-col relative">
      <div className="grain-overlay" aria-hidden="true" />

      <SignageNavbar
        variant="concrete"
        liveBaysLabel={totalOpenBays > 0 ? `${totalOpenBays} bays open` : 'Live sync'}
      />

      <section className="max-w-[1280px] w-full mx-auto px-4 md:px-8 pt-12 md:pt-20 pb-24 md:pb-32 flex flex-col gap-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-end">
          <div className="lg:col-span-7 flex flex-col gap-6">
            <div className="inline-flex items-center gap-2 w-fit px-3.5 py-1.5 rounded-full bg-white ring-1 ring-[#0A0B0D]/[0.08] font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#555861]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#0D9468]" />
              Live across {data?.pagination.total || 12} Indian metro hubs
            </div>

            <h1 className="text-[48px] sm:text-[68px] lg:text-[86px] font-semibold leading-[0.96] tracking-[-0.045em] text-[#0A0B0D]">
              Stop circling.
              <br />
              Claim{' '}
              <span className="font-editorial italic font-normal text-[1.08em] tracking-[-0.02em]">
                bay A04.
              </span>
            </h1>
          </div>

          <div className="lg:col-span-5 flex flex-col gap-6 pb-1">
            <p className="text-[16px] leading-[1.65] text-[#555861] max-w-[440px]">
              Precision bay reservations for modern city garages. Choose your exact spot on the
              floor plan, hold it atomically for five minutes, and roll straight through the QR
              barrier.
            </p>
            <div className="flex items-center gap-7 pt-5 border-t border-[#0A0B0D]/[0.08]">
              <div>
                <div className="text-[24px] font-semibold tracking-[-0.03em] leading-none">
                  {data?.pagination.total || 12}
                </div>
                <div className="font-mono-tech text-[10px] uppercase tracking-[0.12em] text-[#828690] mt-1.5">
                  Verified hubs
                </div>
              </div>
              <div className="w-px h-8 bg-[#0A0B0D]/[0.08]" />
              <div>
                <div className="text-[24px] font-semibold tracking-[-0.03em] leading-none text-[#0D9468]">
                  410ms
                </div>
                <div className="font-mono-tech text-[10px] uppercase tracking-[0.12em] text-[#828690] mt-1.5">
                  HMAC gate scan
                </div>
              </div>
              <div className="w-px h-8 bg-[#0A0B0D]/[0.08]" />
              <div>
                <div className="text-[24px] font-semibold tracking-[-0.03em] leading-none">
                  5:00
                </div>
                <div className="font-mono-tech text-[10px] uppercase tracking-[0.12em] text-[#828690] mt-1.5">
                  Atomic hold TTL
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="bezel-light">
          <form
            onSubmit={handleSearch}
            className="rounded-[calc(2rem-6px)] bg-[#0A0B0D] p-2.5 grid grid-cols-1 md:grid-cols-12 gap-2 items-stretch shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
          >
            <label className="md:col-span-5 flex flex-col justify-center gap-1 px-5 py-3 rounded-[1.25rem] bg-white/[0.05] ring-1 ring-white/[0.06] focus-within:ring-[#E5A910]/60 spring-transition">
              <span className="font-mono-tech text-[9px] uppercase tracking-[0.18em] text-[#828690]">
                Destination or city
              </span>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Delhi, Mumbai, Bangalore, Hyderabad..."
                className="bg-transparent text-white text-[15px] font-medium focus:outline-none placeholder:text-[#555861]"
              />
            </label>

            <label className="md:col-span-2 flex flex-col justify-center gap-1 px-4 py-3 rounded-[1.25rem] bg-white/[0.05] ring-1 ring-white/[0.06] focus-within:ring-[#E5A910]/60 spring-transition">
              <span className="font-mono-tech text-[9px] uppercase tracking-[0.18em] text-[#828690]">
                Arrive
              </span>
              <input
                type="datetime-local"
                value={startLocal}
                onChange={(e) => setStartLocal(e.target.value)}
                className="bg-transparent text-white font-mono-tech text-xs focus:outline-none [color-scheme:dark]"
              />
            </label>

            <label className="md:col-span-2 flex flex-col justify-center gap-1 px-4 py-3 rounded-[1.25rem] bg-white/[0.05] ring-1 ring-white/[0.06] focus-within:ring-[#E5A910]/60 spring-transition">
              <span className="font-mono-tech text-[9px] uppercase tracking-[0.18em] text-[#828690]">
                Depart
              </span>
              <input
                type="datetime-local"
                value={endLocal}
                onChange={(e) => setEndLocal(e.target.value)}
                className="bg-transparent text-white font-mono-tech text-xs focus:outline-none [color-scheme:dark]"
              />
            </label>

            <button
              type="submit"
              className="md:col-span-3 group rounded-[1.25rem] bg-[#E5A910] hover:bg-[#EDA908] text-[#0A0B0D] font-semibold text-sm pl-5 pr-2.5 py-3 flex items-center justify-between gap-2 cursor-pointer spring-transition active:scale-[0.98]"
            >
              <span>Find open bays</span>
              <span className="w-9 h-9 rounded-full bg-[#0A0B0D]/12 flex items-center justify-center spring-transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:scale-105">
                <ArrowUpRight className="w-4 h-4" strokeWidth={1.75} />
              </span>
            </button>
          </form>
        </div>

        <Reveal>
          <div className="bezel-light">
            <div className="relative w-full h-[360px] sm:h-[480px] lg:h-[580px] rounded-[calc(2rem-6px)] overflow-hidden bg-[#111318]">
              <img
                src="/images/hero-garage.jpg"
                alt="Architectural poured-concrete underground parking garage with warm linear lighting"
                className="w-full h-full object-cover scale-[1.01]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0A0B0D]/70 via-transparent to-[#0A0B0D]/20 pointer-events-none" />

              <div className="absolute top-5 left-5 inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-[#0A0B0D]/72 backdrop-blur-xl ring-1 ring-white/15">
                <span className="w-2 h-2 rounded-full bg-[#0D9468]" />
                <span className="font-mono-tech text-[11px] font-medium text-white/95 tracking-[0.04em]">
                  {heroHub ? `${heroHub.code} · ${heroHub.name}` : 'P1 · Connaught Place Underground'} · Level B1
                </span>
              </div>

              <div className="absolute bottom-5 left-5 right-5 flex flex-wrap items-end justify-between gap-4">
                <div className="hidden md:flex items-center gap-2">
                  <span className="px-3.5 py-1.5 rounded-full bg-[#0A0B0D]/65 backdrop-blur-xl ring-1 ring-white/12 font-mono-tech text-[10px] text-white/85">
                    Clearance 2.2m
                  </span>
                  <span className="px-3.5 py-1.5 rounded-full bg-[#0A0B0D]/65 backdrop-blur-xl ring-1 ring-white/12 font-mono-tech text-[10px] text-white/85">
                    EV 22kW Fast Charge
                  </span>
                </div>

                <Link
                  to={`/lot/${featuredLotId}`}
                  className="group flex items-center gap-4 pl-5 pr-2.5 py-2.5 rounded-full bg-[#0A0B0D]/80 backdrop-blur-xl ring-1 ring-white/15 hover:ring-[#E5A910]/60 spring-transition"
                >
                  <div className="flex items-baseline gap-2">
                    <span className="font-semibold text-[22px] tracking-[-0.03em] text-[#E5A910] leading-none">
                      {heroHub?.availableSlots ?? 18}/{heroHub?.totalSlots ?? 20}
                    </span>
                    <span className="font-mono-tech text-[10px] uppercase tracking-[0.12em] text-white/80">
                      Bays open now
                    </span>
                  </div>
                  <span className="w-8 h-8 rounded-full bg-white/12 text-white flex items-center justify-center spring-transition group-hover:bg-[#E5A910] group-hover:text-[#0A0B0D] group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                    <ArrowUpRight className="w-4 h-4" strokeWidth={1.75} />
                  </span>
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      <section className="w-full bg-[#0A0B0D] text-[#FAF9F6] py-24 md:py-36 px-4 md:px-8">
        <div className="max-w-[1280px] mx-auto flex flex-col gap-12">
          <Reveal>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="flex flex-col gap-4">
                <span className="inline-flex items-center gap-2 w-fit px-3.5 py-1.5 rounded-full bg-white/[0.06] ring-1 ring-white/10 font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#E5A910]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#0D9468]" />
                  Live network telemetry
                </span>
                <h2 className="text-[36px] md:text-[52px] font-semibold tracking-[-0.04em] leading-[1.02]">
                  Real-time availability{' '}
                  <span className="font-editorial italic font-normal text-[#D4D7DF]">
                    across the city.
                  </span>
                </h2>
              </div>

              <Link
                to="/search"
                className="group inline-flex items-center gap-3 w-fit pl-5 pr-2 py-2 rounded-full bg-white/[0.07] ring-1 ring-white/12 hover:bg-white/[0.12] text-sm font-medium text-white spring-transition"
              >
                <span>Explore all {data?.pagination.total || 12} garages</span>
                <span className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center spring-transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                  <ArrowUpRight className="w-4 h-4" strokeWidth={1.75} />
                </span>
              </Link>
            </div>
          </Reveal>

          <Reveal delayMs={80}>
            <div className="bezel-dark">
              <div className="bezel-dark-core overflow-x-auto">
                <div className="min-w-[740px]">
                  <div className="grid grid-cols-12 px-7 py-4 border-b border-white/[0.07] font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#737780]">
                    <div className="col-span-1">Hub</div>
                    <div className="col-span-5">Garage &amp; district</div>
                    <div className="col-span-2">EV charging</div>
                    <div className="col-span-2">Availability</div>
                    <div className="col-span-1 text-right">Tariff</div>
                    <div className="col-span-1 text-right">Floor</div>
                  </div>
                  {hubs.slice(0, 4).map((lot, idx) => {
                    const avail = lot.availableSlots ?? 0;
                    const isLow = avail > 0 && avail <= 3;
                    return (
                      <Link
                        key={lot.id}
                        to={`/lot/${lot.id}`}
                        className="group grid grid-cols-12 items-center px-7 py-5 border-b border-white/[0.05] last:border-b-0 hover:bg-white/[0.03] spring-transition"
                      >
                        <div className="col-span-1">
                          <span
                            className={`inline-flex items-center justify-center px-2.5 py-1 rounded-full font-mono-tech text-xs font-semibold ${
                              idx === 0
                                ? 'bg-[#E5A910] text-[#0A0B0D]'
                                : 'bg-white/[0.07] text-white/90 ring-1 ring-white/10'
                            }`}
                          >
                            {lot.code}
                          </span>
                        </div>
                        <div className="col-span-5 pr-4">
                          <div className="font-semibold text-[16px] text-white group-hover:text-[#E5A910] spring-transition">
                            {lot.name}
                          </div>
                          <div className="font-mono-tech text-[11px] text-[#7E828C] mt-0.5">
                            {lot.city} · {lot.address}
                          </div>
                        </div>
                        <div className="col-span-2 font-mono-tech text-xs text-[#2DD4A0]">
                          {lot.evAvailableSlots || 2} × 22kW free
                        </div>
                        <div className="col-span-2 flex items-center gap-2">
                          <span
                            className={`w-2 h-2 rounded-full ${
                              isLow ? 'bg-[#E5A910]' : 'bg-[#0D9468]'
                            }`}
                          />
                          <span className="font-semibold text-[18px] tracking-[-0.02em] text-white">
                            {String(avail).padStart(2, '0')} open
                          </span>
                        </div>
                        <div className="col-span-1 text-right font-mono-tech text-sm text-white/90">
                          ₹{lot.pricePerHour}/hr
                        </div>
                        <div className="col-span-1 flex justify-end">
                          <span className="w-9 h-9 rounded-full bg-white/[0.06] ring-1 ring-white/10 flex items-center justify-center text-white/80 spring-transition group-hover:bg-[#E5A910] group-hover:text-[#0A0B0D] group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                            <ArrowUpRight className="w-4 h-4" strokeWidth={1.75} />
                          </span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="w-full bg-[#FAF9F6] py-24 md:py-36 px-4 md:px-8">
        <div className="max-w-[1280px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          <Reveal className="lg:col-span-5 flex flex-col gap-8">
            <div className="flex flex-col gap-4">
              <span className="inline-flex items-center gap-2 w-fit px-3.5 py-1.5 rounded-full bg-white ring-1 ring-[#0A0B0D]/[0.08] font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#555861]">
                01 · Spatial selection
              </span>
              <h2 className="text-[38px] md:text-[50px] font-semibold leading-[1.02] tracking-[-0.04em]">
                Pick the exact bay.
                <br />
                <span className="font-editorial italic font-normal text-[#555861]">
                  Not a vague lot.
                </span>
              </h2>
              <p className="text-[16px] leading-[1.65] text-[#555861]">
                Every bay is scheduled by time interval rather than a static flag. Click any open
                bay on the live schematic to test how ParkIt locks availability down to the level
                and charger.
              </p>
            </div>

            <div className="flex flex-col">
              {[
                { title: 'Atomic 5-minute checkout holds', detail: 'Zero double-booking under burst contention' },
                { title: 'Time-window overlap math', detail: 'Multiple sessions per bay each day' },
                { title: 'EV 22kW & accessible bays', detail: 'Filtered by floor, zone, and clearance' },
              ].map((spec, idx) => (
                <div
                  key={spec.title}
                  className="flex items-baseline justify-between gap-4 py-4 border-t border-[#0A0B0D]/[0.08] last:border-b"
                >
                  <span className="font-medium text-[15px] text-[#0A0B0D]">
                    <span className="font-mono-tech text-[11px] text-[#828690] mr-2.5">
                      0{idx + 1}
                    </span>
                    {spec.title}
                  </span>
                  <span className="font-mono-tech text-[11px] text-[#6A6E78] text-right hidden sm:inline">
                    {spec.detail}
                  </span>
                </div>
              ))}
            </div>
          </Reveal>

          <Reveal delayMs={100} className="lg:col-span-7">
            <div className="bezel-light">
              <div className="bezel-light-core p-5 md:p-7 flex flex-col gap-5">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#0A0B0D]/[0.07]">
                  <div className="flex items-center gap-3">
                    <span className="px-3 py-1 rounded-full bg-[#0A0B0D] text-[#FAF9F6] font-mono-tech text-[11px] font-semibold">
                      Level B1
                    </span>
                    <span className="font-medium text-sm text-[#0A0B0D]">
                      Connaught Place · Interactive preview
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1.5 font-mono-tech text-[10px] uppercase tracking-[0.12em] text-[#0D9468]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#0D9468]" />
                    Live sync
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {PREVIEW_TOP_BAYS.map(renderPreviewBay)}
                </div>

                <div className="flex items-center justify-between px-5 py-2.5 rounded-full bg-[#F2F0EB] font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#555861]">
                  <span>Drive lane B1 →</span>
                  <span className="hidden sm:inline text-[#828690]">One way · 10 km/h</span>
                  <span>Exit ramp →</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {PREVIEW_BOTTOM_BAYS.map(renderPreviewBay)}
                </div>

                <div className="pt-3 border-t border-[#0A0B0D]/[0.07] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="font-mono-tech text-[11px] uppercase tracking-[0.1em] text-[#828690]">
                      Selected
                    </span>
                    <span className="font-semibold text-sm text-[#0A0B0D]">
                      {activePreviewBay.label}
                    </span>
                    <span className="font-mono-tech text-xs text-[#555861]">
                      ₹{activePreviewBay.price}/hr
                    </span>
                  </div>
                  <Link
                    to={`/lot/${featuredLotId}`}
                    className="group inline-flex items-center gap-2 pl-4 pr-1.5 py-1.5 rounded-full bg-[#0A0B0D] text-[#FAF9F6] text-xs font-semibold spring-transition active:scale-[0.98]"
                  >
                    <span>Reserve {activePreviewBay.label}</span>
                    <span className="w-6 h-6 rounded-full bg-white/15 flex items-center justify-center spring-transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                      <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </span>
                  </Link>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="w-full bg-[#F2F0EB] py-24 md:py-36 px-4 md:px-8">
        <div className="max-w-[1280px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          <Reveal className="lg:col-span-7">
            <div className="bezel-light">
              <div className="relative h-[360px] md:h-[480px] rounded-[calc(2rem-6px)] overflow-hidden bg-[#111318]">
                <img
                  src="/images/gate-barrier.jpg"
                  alt="Minimalist automated concrete parking gate with QR scanner pedestal"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0A0B0D]/60 via-transparent to-transparent pointer-events-none" />
                <div className="absolute bottom-5 left-5 inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-[#0A0B0D]/75 backdrop-blur-xl ring-1 ring-white/15">
                  <span className="w-2 h-2 rounded-full bg-[#0D9468]" />
                  <span className="font-mono-tech text-[11px] text-white/95">
                    Barrier 01 · HMAC-SHA256 verified in 410ms
                  </span>
                </div>
              </div>
            </div>
          </Reveal>

          <Reveal delayMs={100} className="lg:col-span-5 flex flex-col gap-8">
            <div className="flex flex-col gap-4">
              <span className="inline-flex items-center gap-2 w-fit px-3.5 py-1.5 rounded-full bg-white ring-1 ring-[#0A0B0D]/[0.08] font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#555861]">
                02 · Cryptographic entry
              </span>
              <h2 className="text-[38px] md:text-[48px] font-semibold leading-[1.03] tracking-[-0.04em]">
                Zero paper tickets.
                <br />
                <span className="font-editorial italic font-normal text-[#555861]">
                  Scan and roll in.
                </span>
              </h2>
              <p className="text-[16px] leading-[1.65] text-[#555861]">
                Every confirmed reservation mints a compact HMAC-SHA256 signed QR pass. Running late
                at dinner? Extend your stay in one tap with real-time overlap validation built in.
              </p>
            </div>

            <div className="bezel-light">
              <div className="bezel-light-core flex flex-col sm:flex-row overflow-hidden">
                <div className="flex-1 p-6 flex flex-col justify-between gap-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0A0B0D] text-[#FAF9F6] font-mono-tech text-[10px] font-medium">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#E5A910]" />
                      Active Pass
                    </span>
                    <span className="font-mono-tech text-[11px] font-semibold text-[#0D9468]">
                      01:14:22 left
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between gap-4">
                    <span className="text-[40px] font-semibold tracking-[-0.04em] leading-none">
                      B1-A04
                    </span>
                    <span className="font-mono-tech text-xs font-semibold text-[#555861]">
                      DL 3C AF 1234
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-4 border-t border-dashed border-[#0A0B0D]/15 font-mono-tech text-[11px]">
                    <span className="text-[#6A6E78]">18:30 → 20:30 IST</span>
                    <span className="font-semibold text-[#0A0B0D]">Paid ₹160 UPI</span>
                  </div>
                </div>

                <div className="sm:w-[144px] shrink-0 bg-[#FAF9F6] border-t sm:border-t-0 sm:border-l border-dashed border-[#0A0B0D]/15 p-5 flex flex-col items-center justify-center gap-2.5">
                  <div className="p-2 rounded-xl bg-white ring-1 ring-[#0A0B0D]/[0.07]">
                    <QRCodeSVG value="PKT.DEMO.HMAC.VERIFIED.B1-A04" size={84} fgColor="#0A0B0D" />
                  </div>
                  <span className="font-mono-tech text-[9px] uppercase tracking-[0.14em] text-[#6A6E78]">
                    PKT-8842
                  </span>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="w-full bg-[#FAF9F6] py-24 md:py-36 px-4 md:px-8">
        <div className="max-w-[1280px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Reveal className="lg:col-span-7">
            <div className="bezel-light h-full">
              <div className="bezel-light-core h-full p-8 md:p-12 flex flex-col justify-between gap-10">
                <div className="flex flex-col gap-4">
                  <span className="inline-flex w-fit px-3 py-1 rounded-full bg-[#F2F0EB] font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#555861]">
                    For drivers
                  </span>
                  <h3 className="text-[32px] md:text-[42px] font-semibold leading-[1.05] tracking-[-0.035em]">
                    Browse freely.
                    <br />
                    <span className="font-editorial italic font-normal text-[#555861]">
                      Reserve in 18 seconds.
                    </span>
                  </h3>
                  <p className="text-[15px] leading-[1.65] text-[#555861] max-w-[480px]">
                    No login wall before checking bay availability. Compare EV 22kW chargers,
                    clearance, and hourly tariffs on a calm map, then save your license plate for
                    one-tap holds.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-5">
                  <Link
                    to="/search"
                    className="group inline-flex items-center gap-3 pl-6 pr-2 py-2 rounded-full bg-[#0A0B0D] text-[#FAF9F6] text-sm font-semibold spring-transition active:scale-[0.98]"
                  >
                    <span>Open live map</span>
                    <span className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center spring-transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                      <ArrowUpRight className="w-4 h-4" strokeWidth={1.75} />
                    </span>
                  </Link>
                  <span className="font-mono-tech text-[11px] text-[#828690]">
                    100% refund &gt; 2h before arrival
                  </span>
                </div>
              </div>
            </div>
          </Reveal>

          <Reveal delayMs={90} className="lg:col-span-5">
            <div className="bezel-light h-full">
              <div className="rounded-[calc(2rem-6px)] bg-[#0A0B0D] text-[#FAF9F6] h-full p-8 md:p-12 flex flex-col justify-between gap-10 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
                <div className="flex flex-col gap-4">
                  <span className="inline-flex w-fit px-3 py-1 rounded-full bg-white/[0.08] ring-1 ring-white/10 font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#E5A910]">
                    For operators
                  </span>
                  <h3 className="text-[32px] md:text-[40px] font-semibold leading-[1.06] tracking-[-0.035em]">
                    Run your garage like{' '}
                    <span className="font-editorial italic font-normal text-[#D4D7DF]">
                      a terminal.
                    </span>
                  </h3>
                  <p className="text-[15px] leading-[1.65] text-[#9A9FA8]">
                    Publish multi-level floor plans, scan driver QR passes with any browser webcam,
                    and monitor Redis-backed occupancy and SQL-settled revenue.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  <Link
                    to="/register"
                    className="group inline-flex items-center gap-3 pl-6 pr-2 py-2 rounded-full bg-[#E5A910] hover:bg-[#EDA908] text-[#0A0B0D] text-sm font-semibold spring-transition active:scale-[0.98]"
                  >
                    <span>Register your lot</span>
                    <span className="w-8 h-8 rounded-full bg-[#0A0B0D]/12 flex items-center justify-center spring-transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                      <ArrowUpRight className="w-4 h-4" strokeWidth={1.75} />
                    </span>
                  </Link>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="w-full bg-[#FAF9F6] px-4 md:px-8 pb-16">
        <Reveal>
          <div className="max-w-[1280px] mx-auto bezel-light">
            <div className="relative rounded-[calc(2rem-6px)] bg-[#0A0B0D] text-[#FAF9F6] px-8 py-16 md:px-16 md:py-24 overflow-hidden">
              <div
                className="absolute -top-32 right-0 w-[460px] h-[460px] rounded-full opacity-25 pointer-events-none"
                style={{
                  background:
                    'radial-gradient(circle, rgba(229,169,16,0.55) 0%, rgba(229,169,16,0) 70%)',
                }}
              />
              <div className="relative flex flex-col lg:flex-row lg:items-end justify-between gap-10">
                <div className="flex flex-col gap-4 max-w-2xl">
                  <span className="font-mono-tech text-[10px] uppercase tracking-[0.2em] text-[#E5A910]">
                    Ready when you roll up
                  </span>
                  <h2 className="text-[40px] md:text-[62px] font-semibold leading-[0.98] tracking-[-0.04em]">
                    Claim your bay{' '}
                    <span className="font-editorial italic font-normal text-[#E5A910]">
                      in 18 seconds.
                    </span>
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    to="/search"
                    className="group inline-flex items-center gap-3 pl-6 pr-2 py-2.5 rounded-full bg-[#FAF9F6] text-[#0A0B0D] hover:bg-white text-sm font-semibold spring-transition active:scale-[0.98]"
                  >
                    <span>Find parking now</span>
                    <span className="w-8 h-8 rounded-full bg-[#0A0B0D]/10 flex items-center justify-center spring-transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                      <ArrowUpRight className="w-4 h-4" strokeWidth={1.75} />
                    </span>
                  </Link>
                  <Link
                    to="/login"
                    className="px-6 py-3.5 rounded-full bg-white/[0.08] ring-1 ring-white/15 hover:bg-white/[0.14] text-sm font-medium text-white spring-transition"
                  >
                    Operator sign in
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      <footer className="w-full bg-[#FAF9F6] border-t border-[#0A0B0D]/[0.08] pt-14 pb-12 px-4 md:px-8">
        <div className="max-w-[1280px] mx-auto flex flex-col gap-12">
          <div className="flex flex-col md:flex-row justify-between gap-10">
            <div className="max-w-[320px] flex flex-col gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[#0A0B0D] text-[#FAF9F6] flex items-center justify-center font-bold text-xs">
                  P
                </span>
                <span className="font-bold text-sm tracking-[-0.02em]">ParkIt</span>
              </div>
              <p className="text-xs leading-6 text-[#6A6E78]">
                Real-time bay reservations, atomic 5-minute holds, and cryptographic HMAC gate
                passes for modern urban parking infrastructure.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-10 text-xs">
              <div className="flex flex-col gap-2.5">
                <span className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#828690]">
                  Product
                </span>
                <Link to="/search" className="text-[#555861] hover:text-[#0A0B0D]">
                  Live Map Search
                </Link>
                <Link to="/bookings" className="text-[#555861] hover:text-[#0A0B0D]">
                  Active QR Passes
                </Link>
                <Link to="/profile" className="text-[#555861] hover:text-[#0A0B0D]">
                  Saved Vehicles
                </Link>
              </div>
              <div className="flex flex-col gap-2.5">
                <span className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#828690]">
                  Operators
                </span>
                <Link to="/owner" className="text-[#555861] hover:text-[#0A0B0D]">
                  Owner Terminal
                </Link>
                <Link to="/admin" className="text-[#555861] hover:text-[#0A0B0D]">
                  Admin Governance
                </Link>
              </div>
              <div className="flex flex-col gap-2.5 font-mono-tech text-[11px]">
                <span className="text-[10px] uppercase tracking-[0.16em] text-[#828690]">
                  System
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#0D9468]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#0D9468]" />
                  API v2 online
                </span>
                <span className="text-[#828690]">HMAC · WebSockets · Metrics</span>
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-[#0A0B0D]/[0.06] flex flex-wrap items-center justify-between gap-4 font-mono-tech text-[11px] text-[#828690]">
            <span>© {new Date().getFullYear()} ParkIt Systems</span>
            <span>Atomic holds · Signed QR barriers · Live telemetry</span>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Landing;
