import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/db';

export interface SavedVehicle {
  type: 'Sedan' | 'SUV' | 'Hatchback' | 'EV' | 'Two-Wheeler';
  plate: string;
  label?: string;
  isDefault?: boolean;
}

export class User extends Model {
  public declare id: number;
  public declare name: string;
  public declare email: string;
  public declare password: string;
  public declare role: 'driver' | 'owner' | 'admin';
  public declare savedVehicles: string;
  public declare readonly createdAt: Date;
  public declare readonly updatedAt: Date;

  public getVehicles(): SavedVehicle[] {
    try {
      const parsed = JSON.parse(this.savedVehicles || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
}

User.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    name: {
      type: DataTypes.STRING(120),
      allowNull: false,
    },
    email: {
      type: DataTypes.STRING(255),
      allowNull: false,
      unique: true,
      set(value: string) {
        this.setDataValue('email', String(value).trim().toLowerCase());
      },
    },
    password: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    role: {
      type: DataTypes.ENUM('driver', 'owner', 'admin'),
      allowNull: false,
      defaultValue: 'driver',
    },
    savedVehicles: {
      type: DataTypes.TEXT,
      allowNull: false,
      defaultValue: '[]',
    },
  },
  {
    sequelize,
    tableName: 'users',
    timestamps: true,
  }
);
