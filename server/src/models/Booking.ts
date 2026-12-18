import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/db';
import { User } from './User';
import { Slot } from './Slot';
import { ParkingLot } from './ParkingLot';

export type BookingStatus =
  | 'HELD'
  | 'CONFIRMED'
  | 'CHECKED_IN'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'EXPIRED';

export const ALLOWED_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  HELD: ['CONFIRMED', 'CANCELLED', 'EXPIRED'],
  CONFIRMED: ['CHECKED_IN', 'COMPLETED', 'CANCELLED'],
  CHECKED_IN: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
  EXPIRED: [],
};

export class Booking extends Model {
  public declare id: number;
  public declare userId: number;
  public declare lotId: number;
  public declare slotId: number;
  public declare startTime: Date;
  public declare endTime: Date;
  public declare totalAmount: number;
  public declare refundAmount: number;
  public declare status: BookingStatus;
  public declare holdExpiresAt: Date | null;
  public declare checkedInAt: Date | null;
  public declare checkedOutAt: Date | null;
  public declare passCode: string | null;
  public declare qrToken: string | null;
  public declare idempotencyKey: string | null;
  public declare vehicleType: string;
  public declare licensePlate: string;
  public declare readonly createdAt: Date;
  public declare readonly updatedAt: Date;
  public declare user?: User;
  public declare lot?: ParkingLot;
  public declare slot?: Slot;
}

Booking.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    userId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    lotId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    slotId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    startTime: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    endTime: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    totalAmount: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
    },
    refundAmount: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 0,
    },
    status: {
      type: DataTypes.ENUM('HELD', 'CONFIRMED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED', 'EXPIRED'),
      allowNull: false,
      defaultValue: 'HELD',
    },
    holdExpiresAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    checkedInAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    checkedOutAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    passCode: {
      type: DataTypes.STRING(32),
      allowNull: true,
      unique: true,
    },
    qrToken: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    idempotencyKey: {
      type: DataTypes.STRING(128),
      allowNull: true,
      unique: true,
    },
    vehicleType: {
      type: DataTypes.STRING(40),
      allowNull: false,
      defaultValue: 'Sedan',
    },
    licensePlate: {
      type: DataTypes.STRING(32),
      allowNull: false,
    },
  },
  {
    sequelize,
    tableName: 'bookings',
    timestamps: true,
    indexes: [
      { fields: ['userId'] },
      { fields: ['lotId'] },
      { fields: ['slotId', 'status', 'startTime', 'endTime'] },
      { fields: ['status', 'holdExpiresAt'] },
    ],
  }
);

Booking.belongsTo(User, { foreignKey: 'userId', as: 'user' });
Booking.belongsTo(ParkingLot, { foreignKey: 'lotId', as: 'lot' });
Booking.belongsTo(Slot, { foreignKey: 'slotId', as: 'slot' });
User.hasMany(Booking, { foreignKey: 'userId', as: 'bookings' });
ParkingLot.hasMany(Booking, { foreignKey: 'lotId', as: 'bookings' });
Slot.hasMany(Booking, { foreignKey: 'slotId', as: 'bookings' });
