import { DataTypes, QueryInterface } from 'sequelize';

async function addColumnIfMissing(
  qi: QueryInterface,
  table: string,
  column: string,
  spec: Parameters<QueryInterface['addColumn']>[2]
) {
  const desc = await qi.describeTable(table);
  if (!desc[column]) {
    await qi.addColumn(table, column, spec);
  }
}

export const migration003V1ToV2Backfill = {
  name: '003_v1_to_v2_column_backfill',
  async up({ context: qi }: { context: QueryInterface }): Promise<void> {
    await addColumnIfMissing(qi, 'users', 'savedVehicles', {
      type: DataTypes.TEXT,
      allowNull: false,
      defaultValue: '[]',
    });

    await addColumnIfMissing(qi, 'parking_lots', 'code', {
      type: DataTypes.STRING(12),
      allowNull: false,
      defaultValue: 'P1',
    });
    await addColumnIfMissing(qi, 'parking_lots', 'latitude', {
      type: DataTypes.DOUBLE,
      allowNull: false,
      defaultValue: 28.6315,
    });
    await addColumnIfMissing(qi, 'parking_lots', 'longitude', {
      type: DataTypes.DOUBLE,
      allowNull: false,
      defaultValue: 77.2167,
    });
    await addColumnIfMissing(qi, 'parking_lots', 'clearanceMeters', {
      type: DataTypes.DECIMAL(4, 2),
      allowNull: false,
      defaultValue: 2.2,
    });
    await addColumnIfMissing(qi, 'parking_lots', 'totalLevels', {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 2,
    });
    await addColumnIfMissing(qi, 'parking_lots', 'rejectionReason', {
      type: DataTypes.STRING(255),
      allowNull: true,
      defaultValue: null,
    });

    await addColumnIfMissing(qi, 'slots', 'floor', {
      type: DataTypes.STRING(16),
      allowNull: false,
      defaultValue: 'B1',
    });
    await addColumnIfMissing(qi, 'slots', 'zone', {
      type: DataTypes.STRING(16),
      allowNull: false,
      defaultValue: 'A',
    });
    await addColumnIfMissing(qi, 'slots', 'slotType', {
      type: DataTypes.ENUM('STANDARD', 'EV_22KW', 'COMPACT', 'ACCESSIBLE'),
      allowNull: false,
      defaultValue: 'STANDARD',
    });
    await addColumnIfMissing(qi, 'slots', 'priceMultiplier', {
      type: DataTypes.DECIMAL(5, 3),
      allowNull: false,
      defaultValue: 1.0,
    });
    await addColumnIfMissing(qi, 'slots', 'status', {
      type: DataTypes.ENUM('ACTIVE', 'MAINTENANCE'),
      allowNull: false,
      defaultValue: 'ACTIVE',
    });

    await addColumnIfMissing(qi, 'bookings', 'refundAmount', {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 0,
    });
    await addColumnIfMissing(qi, 'bookings', 'holdExpiresAt', {
      type: DataTypes.DATE,
      allowNull: true,
    });
    await addColumnIfMissing(qi, 'bookings', 'checkedInAt', {
      type: DataTypes.DATE,
      allowNull: true,
    });
    await addColumnIfMissing(qi, 'bookings', 'checkedOutAt', {
      type: DataTypes.DATE,
      allowNull: true,
    });
    await addColumnIfMissing(qi, 'bookings', 'passCode', {
      type: DataTypes.STRING(32),
      allowNull: true,
    });
    await addColumnIfMissing(qi, 'bookings', 'qrToken', {
      type: DataTypes.TEXT,
      allowNull: true,
    });
    await addColumnIfMissing(qi, 'bookings', 'idempotencyKey', {
      type: DataTypes.STRING(128),
      allowNull: true,
    });
    await addColumnIfMissing(qi, 'bookings', 'vehicleType', {
      type: DataTypes.STRING(40),
      allowNull: false,
      defaultValue: 'Sedan',
    });
    await addColumnIfMissing(qi, 'bookings', 'licensePlate', {
      type: DataTypes.STRING(32),
      allowNull: false,
      defaultValue: 'UNKNOWN',
    });

    const dialect = qi.sequelize.getDialect();
    if (dialect === 'mysql') {
      await qi.sequelize.query(
        "ALTER TABLE bookings MODIFY COLUMN status ENUM('HELD','CONFIRMED','CHECKED_IN','COMPLETED','CANCELLED','EXPIRED','pending','confirmed','cancelled') NOT NULL DEFAULT 'HELD';"
      );
      await qi.sequelize.query("UPDATE bookings SET status = 'CONFIRMED' WHERE status = 'confirmed';");
      await qi.sequelize.query("UPDATE bookings SET status = 'CANCELLED' WHERE status = 'cancelled';");
      await qi.sequelize.query("UPDATE bookings SET status = 'EXPIRED' WHERE status = 'pending';");
      await qi.sequelize.query(
        "ALTER TABLE bookings MODIFY COLUMN status ENUM('HELD','CONFIRMED','CHECKED_IN','COMPLETED','CANCELLED','EXPIRED') NOT NULL DEFAULT 'HELD';"
      );
    }
  },

  async down(): Promise<void> {
    // Non-destructive backfill migration
  },
};
