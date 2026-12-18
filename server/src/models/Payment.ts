import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/db';
import { Booking } from './Booking';

export type PaymentStatus = 'created' | 'captured' | 'refunded' | 'failed';
export type PaymentKind = 'initial' | 'extension';

export class Payment extends Model {
  public declare id: number;
  public declare bookingId: number;
  public declare provider: 'razorpay' | 'mock';
  public declare providerOrderId: string;
  public declare providerPaymentId: string | null;
  public declare amountPaise: number;
  public declare currency: string;
  public declare kind: PaymentKind;
  public declare additionalHours: number;
  public declare status: PaymentStatus;
  public declare readonly createdAt: Date;
  public declare readonly updatedAt: Date;
}

Payment.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    bookingId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    provider: {
      type: DataTypes.ENUM('razorpay', 'mock'),
      allowNull: false,
      defaultValue: 'razorpay',
    },
    providerOrderId: {
      type: DataTypes.STRING(128),
      allowNull: false,
      unique: true,
    },
    providerPaymentId: {
      type: DataTypes.STRING(128),
      allowNull: true,
      unique: true,
    },
    amountPaise: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    currency: {
      type: DataTypes.STRING(8),
      allowNull: false,
      defaultValue: 'INR',
    },
    kind: {
      type: DataTypes.ENUM('initial', 'extension'),
      allowNull: false,
      defaultValue: 'initial',
    },
    additionalHours: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    status: {
      type: DataTypes.ENUM('created', 'captured', 'refunded', 'failed'),
      allowNull: false,
      defaultValue: 'created',
    },
  },
  {
    sequelize,
    tableName: 'payments',
    timestamps: true,
    indexes: [{ fields: ['bookingId'] }, { fields: ['status'] }],
  }
);

Payment.belongsTo(Booking, { foreignKey: 'bookingId', as: 'booking' });
Booking.hasMany(Payment, { foreignKey: 'bookingId', as: 'payments' });
