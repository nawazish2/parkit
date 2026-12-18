export type UserRole = 'driver' | 'owner' | 'admin';

export interface Vehicle {
  type: 'Sedan' | 'SUV' | 'Hatchback' | 'EV' | 'Two-Wheeler';
  plate: string;
  label?: string;
  isDefault?: boolean;
}

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  savedVehicles?: Vehicle[];
  createdAt?: string;
}

export interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isHydrating: boolean;
  login: (token: string, user: User) => void;
  logout: () => Promise<void>;
  syncProfile: () => Promise<void>;
}

export interface ParkingLot {
  id: number;
  code: string;
  ownerId: number;
  name: string;
  address: string;
  city: string;
  latitude: number;
  longitude: number;
  pricePerHour: number;
  clearanceMeters: number;
  totalLevels: number;
  status: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string | null;
  photos: string[];
  amenities: string[];
  createdAt: string;
  owner?: { id: number; name: string; email: string };
  totalSlots?: number;
  availableSlots?: number;
  heldSlots?: number;
  evAvailableSlots?: number;
  distanceKm?: number | null;
  estimatedTotal?: number;
  windowStart?: string;
  windowEnd?: string;
}

export type SlotType = 'STANDARD' | 'EV_22KW' | 'COMPACT' | 'ACCESSIBLE';
export type BayAvailabilityState = 'FREE' | 'HELD' | 'OCCUPIED' | 'MAINTENANCE';

export interface Slot {
  id: number;
  lotId: number;
  floor: string;
  zone: string;
  slotNumber: string;
  slotType: SlotType;
  priceMultiplier: number;
  hourlyPrice: number;
  status: 'ACTIVE' | 'MAINTENANCE';
  availabilityState: BayAvailabilityState;
  isAvailable: boolean;
  holdExpiresAt?: string | null;
  occupiedUntil?: string | null;
}

export type BookingStatus =
  | 'HELD'
  | 'CONFIRMED'
  | 'CHECKED_IN'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'EXPIRED';

export interface Booking {
  id: number;
  userId: number;
  lotId: number;
  slotId: number;
  startTime: string;
  endTime: string;
  totalAmount: number;
  refundAmount: number;
  status: BookingStatus;
  holdExpiresAt?: string | null;
  checkedInAt?: string | null;
  checkedOutAt?: string | null;
  passCode?: string | null;
  qrToken?: string | null;
  vehicleType: string;
  licensePlate: string;
  lot?: ParkingLot;
  slot?: Slot;
  user?: { id: number; name: string; email: string };
  createdAt: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface OwnerStats {
  revenue: number;
  totalBookings: number;
  occupancyRate: number;
  totalSlots: number;
  occupiedSlots: number;
  activeSessions: number;
  activeHolds: number;
  avgDwellMinutes: number;
  chartData: { date: string; revenue: number }[];
  recentBookings: PaginatedResponse<Booking>;
  lots: ParkingLot[];
}

export interface AdminStats {
  totalUsers: number;
  driverCount: number;
  ownerCount: number;
  totalLots: number;
  approvedLots: number;
  pendingCount: number;
  totalRevenue: number;
  holdConversionRate: number;
  expiredHolds: number;
  pendingLots: ParkingLot[];
}

export interface GatePassInspection {
  valid: boolean;
  passCode: string;
  bookingId: number;
  status: BookingStatus;
  lotName: string;
  lotCode: string;
  slotNumber: string;
  licensePlate: string;
  driverName: string;
  startTime: string;
  endTime: string;
  checkedInAt?: string | null;
  checkedOutAt?: string | null;
  totalAmount: number;
  overstayMinutes: number;
  dwellMinutes?: number;
  overstayFee?: number;
  recommendedAction: 'CHECK_IN' | 'CHECK_OUT' | 'NONE';
}
