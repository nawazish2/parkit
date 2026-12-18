import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/db';
import { User } from './User';

export function parseStringArray(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.filter((x): x is string => typeof x === 'string');
  if (typeof raw !== 'string') return [];
  let cur: unknown = raw;
  for (let i = 0; i < 3 && typeof cur === 'string'; i++) {
    try {
      cur = JSON.parse(cur);
    } catch {
      return [];
    }
  }
  return Array.isArray(cur) ? cur.filter((x): x is string => typeof x === 'string') : [];
}

export class ParkingLot extends Model {
  public declare id: number;
  public declare code: string; // P1, P2, P3...
  public declare ownerId: number;
  public declare name: string;
  public declare address: string;
  public declare city: string;
  public declare latitude: number;
  public declare longitude: number;
  public declare pricePerHour: number;
  public declare clearanceMeters: number;
  public declare totalLevels: number;
  public declare status: 'pending' | 'approved' | 'rejected';
  public declare rejectionReason: string | null;
  public declare photos: string;
  public declare amenities: string;
  public declare readonly createdAt: Date;
  public declare readonly updatedAt: Date;
  public declare owner?: User;

  public toPublicJSON() {
    return {
      id: this.id,
      code: this.code,
      ownerId: this.ownerId,
      name: this.name,
      address: this.address,
      city: this.city,
      latitude: Number(this.latitude),
      longitude: Number(this.longitude),
      pricePerHour: Number(this.pricePerHour),
      clearanceMeters: Number(this.clearanceMeters),
      totalLevels: this.totalLevels,
      status: this.status,
      rejectionReason: this.rejectionReason,
      photos: parseStringArray(this.photos),
      amenities: parseStringArray(this.amenities),
      createdAt: this.createdAt,
      owner: this.owner,
    };
  }
}

ParkingLot.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    code: {
      type: DataTypes.STRING(12),
      allowNull: false,
      defaultValue: 'P1',
    },
    ownerId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    name: {
      type: DataTypes.STRING(180),
      allowNull: false,
    },
    address: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    city: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },
    latitude: {
      type: DataTypes.DOUBLE,
      allowNull: false,
      defaultValue: 28.6315,
    },
    longitude: {
      type: DataTypes.DOUBLE,
      allowNull: false,
      defaultValue: 77.2167,
    },
    pricePerHour: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
    },
    clearanceMeters: {
      type: DataTypes.DECIMAL(4, 2),
      allowNull: false,
      defaultValue: 2.2,
    },
    totalLevels: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 2,
    },
    status: {
      type: DataTypes.ENUM('pending', 'approved', 'rejected'),
      allowNull: false,
      defaultValue: 'pending',
    },
    rejectionReason: {
      type: DataTypes.STRING(255),
      allowNull: true,
      defaultValue: null,
    },
    photos: {
      type: DataTypes.TEXT,
      allowNull: false,
      defaultValue: '[]',
    },
    amenities: {
      type: DataTypes.TEXT,
      allowNull: false,
      defaultValue: '[]',
    },
  },
  {
    sequelize,
    tableName: 'parking_lots',
    timestamps: true,
    indexes: [
      { fields: ['ownerId'] },
      { fields: ['city'] },
      { fields: ['status'] },
      { fields: ['latitude', 'longitude'] },
    ],
  }
);

ParkingLot.belongsTo(User, { foreignKey: 'ownerId', as: 'owner' });
User.hasMany(ParkingLot, { foreignKey: 'ownerId', as: 'lots' });
