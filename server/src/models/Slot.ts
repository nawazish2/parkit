import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/db';
import { ParkingLot } from './ParkingLot';

export type SlotType = 'STANDARD' | 'EV_22KW' | 'COMPACT' | 'ACCESSIBLE';
export type SlotOperationalStatus = 'ACTIVE' | 'MAINTENANCE';

export class Slot extends Model {
  public declare id: number;
  public declare lotId: number;
  public declare floor: string; // e.g. 'B1', 'B2'
  public declare zone: string; // e.g. 'A', 'B', 'E'
  public declare slotNumber: string; // e.g. 'B1-A01', 'B1-E01'
  public declare slotType: SlotType;
  public declare priceMultiplier: number; // 1.0 standard, 1.375 EV
  public declare status: SlotOperationalStatus;
  public declare readonly createdAt: Date;
  public declare readonly updatedAt: Date;
  public declare lot?: ParkingLot;
}

Slot.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    lotId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    floor: {
      type: DataTypes.STRING(16),
      allowNull: false,
      defaultValue: 'B1',
    },
    zone: {
      type: DataTypes.STRING(16),
      allowNull: false,
      defaultValue: 'A',
    },
    slotNumber: {
      type: DataTypes.STRING(24),
      allowNull: false,
    },
    slotType: {
      type: DataTypes.ENUM('STANDARD', 'EV_22KW', 'COMPACT', 'ACCESSIBLE'),
      allowNull: false,
      defaultValue: 'STANDARD',
    },
    priceMultiplier: {
      type: DataTypes.DECIMAL(5, 3),
      allowNull: false,
      defaultValue: 1.0,
    },
    status: {
      type: DataTypes.ENUM('ACTIVE', 'MAINTENANCE'),
      allowNull: false,
      defaultValue: 'ACTIVE',
    },
  },
  {
    sequelize,
    tableName: 'slots',
    timestamps: true,
    indexes: [
      { fields: ['lotId'] },
      { unique: true, fields: ['lotId', 'slotNumber'] },
    ],
  }
);

Slot.belongsTo(ParkingLot, { foreignKey: 'lotId', as: 'lot' });
ParkingLot.hasMany(Slot, { foreignKey: 'lotId', as: 'slots' });
