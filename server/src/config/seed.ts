import bcrypt from 'bcryptjs';
import { User } from '../models/User';
import { ParkingLot } from '../models/ParkingLot';
import { Slot } from '../models/Slot';
import { Booking } from '../models/Booking';
import { Payment } from '../models/Payment';
import { generateSlots } from '../utils/generateSlots';
import { generatePassCode, signGatePass } from '../lib/qrSigner';
import { logger } from '../lib/logger';

const HUBS = [
  {
    code: 'P1',
    name: 'Connaught Place Underground',
    address: 'Inner Circle, Block B, Connaught Place',
    city: 'Delhi',
    latitude: 28.6315,
    longitude: 77.2167,
    pricePerHour: 80,
    capacity: 20,
    amenities: ['EV 22kW', 'Underground', 'QR Barrier', '24/7 CCTV'],
  },
  {
    code: 'P2',
    name: 'Metropolis Central Hub',
    address: 'Barakhamba Road, Sector 4',
    city: 'Delhi',
    latitude: 28.6289,
    longitude: 77.2244,
    pricePerHour: 60,
    capacity: 20,
    amenities: ['EV Fast Charge', 'Covered Roof', '24/7 CCTV', 'Valet'],
  },
  {
    code: 'P3',
    name: 'Janpath Metro Plaza Deck',
    address: 'Janpath Lane, Near Metro Gate 2',
    city: 'Delhi',
    latitude: 28.6251,
    longitude: 77.2194,
    pricePerHour: 40,
    capacity: 16,
    amenities: ['Metro Gate 2', 'Accessible', '24/7 CCTV'],
  },
  {
    code: 'P4',
    name: 'Mandi House Multi-Level',
    address: 'Tansen Marg, Mandi House',
    city: 'Delhi',
    latitude: 28.6258,
    longitude: 77.2342,
    pricePerHour: 50,
    capacity: 24,
    amenities: ['EV 22kW', 'Multi-Level', 'Valet', 'Covered Roof'],
  },
  {
    code: 'P5',
    name: 'Mumbai Bandra Kurla Complex',
    address: 'BKC, Bandra East',
    city: 'Mumbai',
    latitude: 19.0653,
    longitude: 72.8687,
    pricePerHour: 120,
    capacity: 24,
    amenities: ['EV 22kW', 'Valet', 'Underground', '24/7 CCTV'],
  },
  {
    code: 'P6',
    name: 'Mumbai Marine Plaza Parking',
    address: '45 Marine Drive, Nariman Point',
    city: 'Mumbai',
    latitude: 18.9432,
    longitude: 72.8235,
    pricePerHour: 100,
    capacity: 20,
    amenities: ['Covered Roof', 'Valet', 'QR Barrier'],
  },
  {
    code: 'P7',
    name: 'Bengaluru Whitefield ITPL',
    address: 'ITPL Main Road, Whitefield',
    city: 'Bangalore',
    latitude: 12.9854,
    longitude: 77.7369,
    pricePerHour: 55,
    capacity: 24,
    amenities: ['EV 22kW', 'Multi-Level', '24/7 CCTV', 'QR Barrier'],
  },
  {
    code: 'P8',
    name: 'Bangalore Tech Park Parking',
    address: 'Electronic City Phase 1, Hosur Road',
    city: 'Bangalore',
    latitude: 12.8452,
    longitude: 77.6602,
    pricePerHour: 50,
    capacity: 20,
    amenities: ['EV 22kW', 'Covered Roof', '24/7 CCTV'],
  },
  {
    code: 'P9',
    name: 'Hyderabad HITEC Cyber Towers',
    address: 'Cyber Towers, HITEC City, Madhapur',
    city: 'Hyderabad',
    latitude: 17.4483,
    longitude: 78.3915,
    pricePerHour: 45,
    capacity: 20,
    amenities: ['EV 22kW', 'Multi-Level', 'Valet', '24/7 CCTV'],
  },
  {
    code: 'P10',
    name: 'Chennai T Nagar Central',
    address: 'Usman Road, T Nagar',
    city: 'Chennai',
    latitude: 13.0418,
    longitude: 80.2341,
    pricePerHour: 55,
    capacity: 20,
    amenities: ['Covered Roof', 'Accessible', '24/7 CCTV'],
  },
  {
    code: 'P11',
    name: 'Pune Koregaon Park Deck',
    address: 'Lane 5, Koregaon Park',
    city: 'Pune',
    latitude: 18.5362,
    longitude: 73.894,
    pricePerHour: 40,
    capacity: 20,
    amenities: ['EV 22kW', 'Valet', '24/7 CCTV'],
  },
  {
    code: 'P12',
    name: 'Kolkata Park Street Hub',
    address: 'Park Street, Near Metro Station',
    city: 'Kolkata',
    latitude: 22.5513,
    longitude: 88.3526,
    pricePerHour: 35,
    capacity: 20,
    amenities: ['Covered Roof', '24/7 CCTV', 'QR Barrier'],
  },
];

export const seedDatabase = async (): Promise<void> => {
  const existing = await User.findOne({ where: { email: 'driver@demo.com' } });
  if (existing) {
    logger.info('Demo dataset already present — skipping seed');
    return;
  }

  logger.info('Seeding ParkIt v2 demo dataset');
  const hashedPassword = await bcrypt.hash('demo1234', 10);

  const [driver, owner, admin] = await Promise.all([
    User.create({
      name: 'Alex Driver',
      email: 'driver@demo.com',
      password: hashedPassword,
      role: 'driver',
      savedVehicles: JSON.stringify([
        { type: 'Sedan', plate: 'DL3CAF1234', label: 'Daily Sedan', isDefault: true },
        { type: 'EV', plate: 'DL8CEV9042', label: 'City EV', isDefault: false },
      ]),
    }),
    User.create({
      name: 'Sarah Owner',
      email: 'owner@demo.com',
      password: hashedPassword,
      role: 'owner',
    }),
    User.create({
      name: 'Super Admin',
      email: 'admin@demo.com',
      password: hashedPassword,
      role: 'admin',
    }),
  ]);

  const createdLots: ParkingLot[] = [];
  for (const hub of HUBS) {
    const lot = await ParkingLot.create({
      code: hub.code,
      ownerId: owner.id,
      name: hub.name,
      address: hub.address,
      city: hub.city,
      latitude: hub.latitude,
      longitude: hub.longitude,
      pricePerHour: hub.pricePerHour,
      clearanceMeters: 2.2,
      totalLevels: 2,
      status: 'approved',
      photos: JSON.stringify(['/images/hero-garage.jpg']),
      amenities: JSON.stringify(hub.amenities),
    });
    await generateSlots(lot.id, hub.capacity);
    createdLots.push(lot);
  }

  // Two pending lots for Admin verification queue
  const pending1 = await ParkingLot.create({
    code: 'P13',
    ownerId: owner.id,
    name: 'Goa Beachfront Parking',
    address: 'Calangute Beach Road, North Goa',
    city: 'Goa',
    latitude: 15.5439,
    longitude: 73.7553,
    pricePerHour: 45,
    status: 'pending',
    photos: JSON.stringify(['/images/gate-barrier.jpg']),
    amenities: JSON.stringify(['EV 22kW', 'Valet', '24/7 CCTV']),
  });
  await generateSlots(pending1.id, 20);

  const pending2 = await ParkingLot.create({
    code: 'P14',
    ownerId: owner.id,
    name: 'Rishikesh Riverside Parking',
    address: 'Lakshman Jhula Road',
    city: 'Rishikesh',
    latitude: 30.1264,
    longitude: 78.3292,
    pricePerHour: 25,
    status: 'pending',
    photos: JSON.stringify(['/images/gate-barrier.jpg']),
    amenities: JSON.stringify(['Open Air', '24/7 CCTV']),
  });
  await generateSlots(pending2.id, 16);

  // Put one bay on maintenance in P1 so floor plan showcases every state
  const p1 = createdLots[0];
  const p1Slots = await Slot.findAll({ where: { lotId: p1.id }, order: [['slotNumber', 'ASC']] });
  if (p1Slots.length > 9) {
    p1Slots[9].status = 'MAINTENANCE';
    await p1Slots[9].save();
  }

  const now = new Date();

  // Seed 7 days of historical COMPLETED bookings with real check-in / check-out dwell times
  const historySpecs = [
    { daysAgo: 6, hours: 3, amount: 240, idx: 0 },
    { daysAgo: 5, hours: 4, amount: 320, idx: 1 },
    { daysAgo: 4, hours: 2, amount: 160, idx: 2 },
    { daysAgo: 3, hours: 5, amount: 400, idx: 3 },
    { daysAgo: 2, hours: 3, amount: 240, idx: 4 },
    { daysAgo: 2, hours: 2, amount: 220, idx: 5 },
    { daysAgo: 1, hours: 4, amount: 320, idx: 6 },
    { daysAgo: 1, hours: 3, amount: 240, idx: 7 },
    { daysAgo: 0, hours: 2, amount: 160, idx: 8 },
  ];

  for (const spec of historySpecs) {
    const start = new Date(now.getTime() - spec.daysAgo * 86400000 - 5 * 3600000);
    const end = new Date(start.getTime() + spec.hours * 3600000);
    const slot = p1Slots[spec.idx % p1Slots.length];
    const b = await Booking.create({
      userId: driver.id,
      lotId: p1.id,
      slotId: slot.id,
      startTime: start,
      endTime: end,
      totalAmount: spec.amount,
      status: 'COMPLETED',
      checkedInAt: new Date(start.getTime() + 4 * 60000),
      checkedOutAt: new Date(end.getTime() - 6 * 60000),
      vehicleType: 'Sedan',
      licensePlate: `DL3CAF${1100 + spec.idx}`,
    });
    await Booking.update(
      { createdAt: start },
      { where: { id: b.id }, silent: true }
    );
  }

  // Seed 1 active CHECKED_IN booking right now with a REAL signed HMAC QR pass
  if (p1Slots[1]) {
    const activeStart = new Date(now.getTime() - 35 * 60000);
    const activeEnd = new Date(now.getTime() + 85 * 60000);
    const activeBooking = await Booking.create({
      userId: driver.id,
      lotId: p1.id,
      slotId: p1Slots[1].id,
      startTime: activeStart,
      endTime: activeEnd,
      totalAmount: 160,
      status: 'CHECKED_IN',
      checkedInAt: new Date(now.getTime() - 31 * 60000),
      vehicleType: 'Sedan',
      licensePlate: 'DL3CAF1234',
    });
    const passCode = generatePassCode(activeBooking.id);
    const qrToken = signGatePass({
      bookingId: activeBooking.id,
      passCode,
      lotId: p1.id,
      slotId: p1Slots[1].id,
      slotNumber: p1Slots[1].slotNumber,
      licensePlate: activeBooking.licensePlate,
      startTime: activeStart.toISOString(),
      endTime: activeEnd.toISOString(),
    });
    activeBooking.passCode = passCode;
    activeBooking.qrToken = qrToken;
    await activeBooking.save();

    await Payment.create({
      bookingId: activeBooking.id,
      provider: 'mock',
      providerOrderId: `order_seed_${activeBooking.id}`,
      providerPaymentId: `pay_seed_${activeBooking.id}`,
      amountPaise: 16000,
      currency: 'INR',
      kind: 'initial',
      status: 'captured',
    });
  }

  // Seed 1 upcoming CONFIRMED booking tomorrow with signed QR pass
  if (p1Slots[6]) {
    const tmrStart = new Date(now.getTime() + 22 * 3600000);
    const tmrEnd = new Date(tmrStart.getTime() + 3 * 3600000);
    const upcoming = await Booking.create({
      userId: driver.id,
      lotId: p1.id,
      slotId: p1Slots[6].id,
      startTime: tmrStart,
      endTime: tmrEnd,
      totalAmount: 330,
      status: 'CONFIRMED',
      vehicleType: 'EV',
      licensePlate: 'DL8CEV9042',
    });
    const passCode = generatePassCode(upcoming.id);
    upcoming.passCode = passCode;
    upcoming.qrToken = signGatePass({
      bookingId: upcoming.id,
      passCode,
      lotId: p1.id,
      slotId: p1Slots[6].id,
      slotNumber: p1Slots[6].slotNumber,
      licensePlate: upcoming.licensePlate,
      startTime: tmrStart.toISOString(),
      endTime: tmrEnd.toISOString(),
    });
    await upcoming.save();
  }

  logger.info(
    { admin: admin.email, owner: owner.email, driver: driver.email, lots: createdLots.length + 2 },
    'ParkIt demo seed completed'
  );
};
