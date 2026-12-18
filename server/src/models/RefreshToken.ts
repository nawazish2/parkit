import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/db';
import { User } from './User';

export class RefreshToken extends Model {
  public declare id: number;
  public declare userId: number;
  public declare familyId: string;
  public declare tokenHash: string;
  public declare expiresAt: Date;
  public declare revokedAt: Date | null;
  public declare readonly createdAt: Date;
}

RefreshToken.init(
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
    familyId: {
      type: DataTypes.STRING(64),
      allowNull: false,
      defaultValue: 'legacy',
    },
    tokenHash: {
      type: DataTypes.STRING(128),
      allowNull: false,
      unique: true,
    },
    expiresAt: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    revokedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      defaultValue: null,
    },
  },
  {
    sequelize,
    tableName: 'refresh_tokens',
    timestamps: true,
    indexes: [{ fields: ['userId'] }, { fields: ['familyId'] }, { fields: ['expiresAt'] }],
  }
);

RefreshToken.belongsTo(User, { foreignKey: 'userId', as: 'user' });
User.hasMany(RefreshToken, { foreignKey: 'userId', as: 'refreshTokens' });
