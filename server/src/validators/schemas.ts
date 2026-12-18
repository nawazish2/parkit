import { z } from 'zod';

const vehicleSchema = z.object({
  type: z.enum(['Sedan', 'SUV', 'Hatchback', 'EV', 'Two-Wheeler']),
  plate: z
    .string()
    .trim()
    .min(4)
    .max(20)
    .transform((v) => v.toUpperCase()),
  label: z.string().trim().max(40).optional(),
  isDefault: z.boolean().optional(),
});

export const registerSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(255),
    password: z.string().min(8, 'Password must be at least 8 characters').max(128),
    role: z.enum(['driver', 'owner']).default('driver'),
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email: z.string().trim().email(),
    password: z.string().min(1),
  }),
});

export const updateVehiclesSchema = z.object({
  body: z.object({
    vehicles: z.array(vehicleSchema).max(10),
  }),
});

export const createLotSchema = z.object({
  body: z.object({
    name: z.string().trim().min(3).max(180),
    address: z.string().trim().min(5).max(255),
    city: z.string().trim().min(2).max(100),
    latitude: z.coerce.number().min(-90).max(90),
    longitude: z.coerce.number().min(-180).max(180),
    pricePerHour: z.coerce.number().positive().max(10000),
    capacity: z.coerce.number().int().min(4).max(200).default(20),
    clearanceMeters: z.coerce.number().min(1.5).max(6).default(2.2),
    totalLevels: z.coerce.number().int().min(1).max(10).default(2),
    amenities: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
    photos: z.array(z.string().url()).max(6).default([]),
  }),
});

export const searchLotsSchema = z.object({
  query: z.object({
    city: z.string().trim().max(100).optional(),
    lat: z.coerce.number().min(-90).max(90).optional(),
    lng: z.coerce.number().min(-180).max(180).optional(),
    radiusKm: z.coerce.number().positive().max(200).optional(),
    minLat: z.coerce.number().min(-90).max(90).optional(),
    maxLat: z.coerce.number().min(-90).max(90).optional(),
    minLng: z.coerce.number().min(-180).max(180).optional(),
    maxLng: z.coerce.number().min(-180).max(180).optional(),
    startTime: z.string().datetime().optional(),
    endTime: z.string().datetime().optional(),
    maxPrice: z.coerce.number().positive().optional(),
    evOnly: z
      .enum(['true', 'false'])
      .optional()
      .transform((v) => v === 'true'),
    sort: z.enum(['distance', 'price_asc', 'price_desc', 'availability', 'name']).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  }),
});

export const createBookingSchema = z.object({
  body: z.object({
    lotId: z.coerce.number().int().positive(),
    slotId: z.coerce.number().int().positive(),
    startTime: z.string().datetime({ message: 'startTime must be an ISO-8601 UTC timestamp' }),
    endTime: z.string().datetime({ message: 'endTime must be an ISO-8601 UTC timestamp' }),
    vehicleType: z.enum(['Sedan', 'SUV', 'Hatchback', 'EV', 'Two-Wheeler']).default('Sedan'),
    licensePlate: z
      .string()
      .trim()
      .min(4, 'Enter a valid license plate')
      .max(20)
      .transform((v) => v.toUpperCase()),
  }),
});

export const createPaymentOrderSchema = z.object({
  body: z.object({
    bookingId: z.coerce.number().int().positive(),
  }),
});

export const verifyPaymentSchema = z.object({
  body: z.object({
    bookingId: z.coerce.number().int().positive(),
    razorpay_order_id: z.string().min(4),
    razorpay_payment_id: z.string().min(4),
    razorpay_signature: z.string().min(16),
  }),
});

export const createExtensionOrderSchema = z.object({
  body: z.object({
    bookingId: z.coerce.number().int().positive(),
    additionalHours: z.coerce.number().int().min(1).max(24),
  }),
});

export const verifyExtensionPaymentSchema = z.object({
  body: z.object({
    bookingId: z.coerce.number().int().positive(),
    additionalHours: z.coerce.number().int().min(1).max(24),
    razorpay_order_id: z.string().min(4),
    razorpay_payment_id: z.string().min(4),
    razorpay_signature: z.string().min(16),
  }),
});

export const gateScanSchema = z.object({
  body: z.object({
    qrToken: z.string().min(10),
  }),
});

export const updateSlotStatusSchema = z.object({
  body: z.object({
    status: z.enum(['ACTIVE', 'MAINTENANCE']),
  }),
});

export const updateLotStatusSchema = z.object({
  body: z.object({
    status: z.enum(['approved', 'rejected', 'pending']),
    rejectionReason: z.string().trim().max(255).optional(),
  }),
});
