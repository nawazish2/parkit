import { Op } from 'sequelize';
import { sequelize } from '../config/db';
import { ParkingLot, parseStringArray } from '../models/ParkingLot';
import { Slot } from '../models/Slot';
import { Booking } from '../models/Booking';
import { generateSlots } from '../utils/generateSlots';
import { BadRequestError, NotFoundError } from '../errors/AppError';

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function resolveTimeWindow(startStr?: string, endStr?: string): { start: Date; end: Date } {
  const now = new Date();
  const start = startStr ? new Date(startStr) : now;
  const end = endStr ? new Date(endStr) : new Date(start.getTime() + 2 * 60 * 60 * 1000);
  if (isNaN(start.getTime()) || isNaN(end.getTime()) || end <= start) {
    throw new BadRequestError('End time must be after start time');
  }
  return { start, end };
}

export async function createParkingLot(
  ownerId: number,
  input: {
    name: string;
    address: string;
    city: string;
    latitude: number;
    longitude: number;
    pricePerHour: number;
    capacity: number;
    clearanceMeters: number;
    totalLevels: number;
    amenities: string[];
    photos: string[];
  }
) {
  return sequelize.transaction(async (t) => {
    const count = await ParkingLot.count({ transaction: t });
    const code = `P${count + 1}`;
    const lot = await ParkingLot.create(
      {
        code,
        ownerId,
        name: input.name,
        address: input.address,
        city: input.city,
        latitude: input.latitude,
        longitude: input.longitude,
        pricePerHour: input.pricePerHour,
        clearanceMeters: input.clearanceMeters,
        totalLevels: input.totalLevels,
        amenities: JSON.stringify(input.amenities),
        photos: JSON.stringify(input.photos),
        status: 'pending',
      },
      { transaction: t }
    );

    await generateSlots(lot.id, input.capacity, t);
    return lot.toPublicJSON();
  });
}

export async function searchApprovedLots(query: {
  city?: string;
  lat?: number;
  lng?: number;
  radiusKm?: number;
  minLat?: number;
  maxLat?: number;
  minLng?: number;
  maxLng?: number;
  startTime?: string;
  endTime?: string;
  maxPrice?: number;
  evOnly?: boolean;
  sort?: 'distance' | 'price_asc' | 'price_desc' | 'availability' | 'name';
  page: number;
  limit: number;
}) {
  const { start, end } = resolveTimeWindow(query.startTime, query.endTime);
  const now = new Date();

  const where: Record<string, any> = { status: 'approved' };
  if (query.maxPrice) {
    where.pricePerHour = { [Op.lte]: query.maxPrice };
  }
  if (
    query.minLat !== undefined &&
    query.maxLat !== undefined &&
    query.minLng !== undefined &&
    query.maxLng !== undefined
  ) {
    where.latitude = { [Op.between]: [query.minLat, query.maxLat] };
    where.longitude = { [Op.between]: [query.minLng, query.maxLng] };
  }

  let lots = await ParkingLot.findAll({ where });

  // Case-insensitive city / address / name match (portable across MySQL & SQLite)
  if (query.city && query.city.trim().length > 0) {
    const needle = query.city.trim().toLowerCase();
    lots = lots.filter(
      (l) =>
        l.city.toLowerCase().includes(needle) ||
        l.name.toLowerCase().includes(needle) ||
        l.address.toLowerCase().includes(needle)
    );
  }

  const lotIds = lots.map((l) => l.id);
  const slots = lotIds.length
    ? await Slot.findAll({ where: { lotId: { [Op.in]: lotIds } } })
    : [];

  // Overlapping bookings in [start, end) that block a bay
  const busyBookings = lotIds.length
    ? await Booking.findAll({
        where: {
          lotId: { [Op.in]: lotIds },
          startTime: { [Op.lt]: end },
          endTime: { [Op.gt]: start },
          [Op.or]: [
            { status: { [Op.in]: ['CONFIRMED', 'CHECKED_IN'] } },
            { status: 'HELD', holdExpiresAt: { [Op.gt]: now } },
          ],
        },
        attributes: ['lotId', 'slotId', 'status'],
      })
    : [];

  const busySlotSet = new Set(busyBookings.map((b) => b.slotId));
  const heldCountByLot = new Map<number, number>();
  for (const b of busyBookings) {
    if (b.status === 'HELD') {
      heldCountByLot.set(b.lotId, (heldCountByLot.get(b.lotId) || 0) + 1);
    }
  }

  const slotsByLot = new Map<number, Slot[]>();
  for (const s of slots) {
    const list = slotsByLot.get(s.lotId) || [];
    list.push(s);
    slotsByLot.set(s.lotId, list);
  }

  const durationHours = Math.max(1, Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60)));

  let enriched = lots.map((lot) => {
    const lotSlots = slotsByLot.get(lot.id) || [];
    const activeSlots = lotSlots.filter((s) => s.status === 'ACTIVE');
    const availableSlots = activeSlots.filter((s) => !busySlotSet.has(s.id));
    const evAvailable = availableSlots.filter((s) => s.slotType === 'EV_22KW').length;
    const distanceKm =
      query.lat !== undefined && query.lng !== undefined
        ? Number(haversineKm(query.lat, query.lng, Number(lot.latitude), Number(lot.longitude)).toFixed(2))
        : null;

    return {
      ...lot.toPublicJSON(),
      totalSlots: lotSlots.length,
      availableSlots: availableSlots.length,
      heldSlots: heldCountByLot.get(lot.id) || 0,
      evAvailableSlots: evAvailable,
      distanceKm,
      estimatedTotal: Number((durationHours * Number(lot.pricePerHour)).toFixed(2)),
      windowStart: start.toISOString(),
      windowEnd: end.toISOString(),
    };
  });

  if (query.evOnly) {
    enriched = enriched.filter(
      (l) =>
        l.evAvailableSlots > 0 ||
        parseStringArray(l.amenities).some((a) => a.toLowerCase().includes('ev'))
    );
  }

  if (query.radiusKm !== undefined && query.lat !== undefined && query.lng !== undefined) {
    enriched = enriched.filter((l) => l.distanceKm !== null && l.distanceKm <= query.radiusKm!);
  }

  if (query.sort === 'price_asc') {
    enriched.sort((a, b) => a.pricePerHour - b.pricePerHour);
  } else if (query.sort === 'price_desc') {
    enriched.sort((a, b) => b.pricePerHour - a.pricePerHour);
  } else if (query.sort === 'availability') {
    enriched.sort((a, b) => b.availableSlots - a.availableSlots);
  } else if (query.sort === 'name') {
    enriched.sort((a, b) => a.name.localeCompare(b.name));
  } else if (query.lat !== undefined && query.lng !== undefined) {
    enriched.sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));
  }

  const total = enriched.length;
  const offset = (query.page - 1) * query.limit;
  const items = enriched.slice(offset, offset + query.limit);

  return {
    items,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getPublicLotById(lotId: number, requester?: { id: number; role: string }) {
  const lot = await ParkingLot.findByPk(lotId);
  if (!lot) throw new NotFoundError('Parking lot not found');

  // Unapproved lots are only visible to their owner or admins
  if (
    lot.status !== 'approved' &&
    requester?.role !== 'admin' &&
    requester?.id !== lot.ownerId
  ) {
    throw new NotFoundError('Parking lot not found');
  }

  return lot.toPublicJSON();
}

export async function getLotSlotsForWindow(
  lotId: number,
  startStr?: string,
  endStr?: string,
  requester?: { id: number; role: string }
) {
  const lot = await getPublicLotById(lotId, requester);
  const { start, end } = resolveTimeWindow(startStr, endStr);
  const now = new Date();

  const slots = await Slot.findAll({
    where: { lotId },
    order: [
      ['floor', 'ASC'],
      ['zone', 'ASC'],
      ['slotNumber', 'ASC'],
    ],
  });

  const overlapping = await Booking.findAll({
    where: {
      lotId,
      startTime: { [Op.lt]: end },
      endTime: { [Op.gt]: start },
      [Op.or]: [
        { status: { [Op.in]: ['CONFIRMED', 'CHECKED_IN'] } },
        { status: 'HELD', holdExpiresAt: { [Op.gt]: now } },
      ],
    },
    attributes: ['slotId', 'status', 'endTime', 'holdExpiresAt'],
  });

  const bySlot = new Map<number, Booking>();
  for (const b of overlapping) {
    bySlot.set(b.slotId, b);
  }

  return slots.map((slot) => {
    const conflict = bySlot.get(slot.id);
    let availabilityState: 'FREE' | 'HELD' | 'OCCUPIED' | 'MAINTENANCE' = 'FREE';
    if (slot.status === 'MAINTENANCE') {
      availabilityState = 'MAINTENANCE';
    } else if (conflict) {
      availabilityState = conflict.status === 'HELD' ? 'HELD' : 'OCCUPIED';
    }

    return {
      id: slot.id,
      lotId: slot.lotId,
      floor: slot.floor,
      zone: slot.zone,
      slotNumber: slot.slotNumber,
      slotType: slot.slotType,
      priceMultiplier: Number(slot.priceMultiplier),
      hourlyPrice: Number((lot.pricePerHour * Number(slot.priceMultiplier)).toFixed(2)),
      status: slot.status,
      availabilityState,
      isAvailable: availabilityState === 'FREE',
      holdExpiresAt: conflict?.status === 'HELD' ? conflict.holdExpiresAt : null,
      occupiedUntil: conflict && conflict.status !== 'HELD' ? conflict.endTime : null,
    };
  });
}
