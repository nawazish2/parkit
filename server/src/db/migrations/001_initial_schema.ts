import { DataTypes, QueryInterface } from 'sequelize';

async function tableExists(queryInterface: QueryInterface, tableName: string): Promise<boolean> {
  const raw = await queryInterface.showAllTables();
  const names = raw.map((t) =>
    typeof t === 'string' ? t.toLowerCase() : String((t as { tableName?: string }).tableName || '').toLowerCase()
  );
  return names.includes(tableName.toLowerCase());
}

export const migration001InitialSchema = {
  name: '001_initial_schema',
  async up({ context: queryInterface }: { context: QueryInterface }): Promise<void> {
    if (!(await tableExists(queryInterface, 'users'))) {
      await queryInterface.createTable('users', {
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
        createdAt: {
          type: DataTypes.DATE,
          allowNull: false,
        },
        updatedAt: {
          type: DataTypes.DATE,
          allowNull: false,
        },
      });
    }

    if (!(await tableExists(queryInterface, 'refresh_tokens'))) {
      await queryInterface.createTable('refresh_tokens', {
        id: {
          type: DataTypes.INTEGER,
          autoIncrement: true,
          primaryKey: true,
        },
        userId: {
          type: DataTypes.INTEGER,
          allowNull: false,
          references: { model: 'users', key: 'id' },
          onDelete: 'CASCADE',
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
        createdAt: {
          type: DataTypes.DATE,
          allowNull: false,
        },
        updatedAt: {
          type: DataTypes.DATE,
          allowNull: false,
        },
      });
      await queryInterface.addIndex('refresh_tokens', ['userId'], { name: 'idx_refresh_tokens_user' });
      await queryInterface.addIndex('refresh_tokens', ['expiresAt'], { name: 'idx_refresh_tokens_expires' });
    }

    if (!(await tableExists(queryInterface, 'parking_lots'))) {
      await queryInterface.createTable('parking_lots', {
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
          references: { model: 'users', key: 'id' },
          onDelete: 'CASCADE',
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
        createdAt: {
          type: DataTypes.DATE,
          allowNull: false,
        },
        updatedAt: {
          type: DataTypes.DATE,
          allowNull: false,
        },
      });
      await queryInterface.addIndex('parking_lots', ['ownerId'], { name: 'idx_lots_owner' });
      await queryInterface.addIndex('parking_lots', ['city'], { name: 'idx_lots_city' });
      await queryInterface.addIndex('parking_lots', ['status'], { name: 'idx_lots_status' });
      await queryInterface.addIndex('parking_lots', ['latitude', 'longitude'], { name: 'idx_lots_geo' });
    }

    if (!(await tableExists(queryInterface, 'slots'))) {
      await queryInterface.createTable('slots', {
        id: {
          type: DataTypes.INTEGER,
          autoIncrement: true,
          primaryKey: true,
        },
        lotId: {
          type: DataTypes.INTEGER,
          allowNull: false,
          references: { model: 'parking_lots', key: 'id' },
          onDelete: 'CASCADE',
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
        createdAt: {
          type: DataTypes.DATE,
          allowNull: false,
        },
        updatedAt: {
          type: DataTypes.DATE,
          allowNull: false,
        },
      });
      await queryInterface.addIndex('slots', ['lotId'], { name: 'idx_slots_lot' });
      await queryInterface.addIndex('slots', ['lotId', 'slotNumber'], {
        name: 'uq_slots_lot_number',
        unique: true,
      });
    }

    if (!(await tableExists(queryInterface, 'bookings'))) {
      await queryInterface.createTable('bookings', {
        id: {
          type: DataTypes.INTEGER,
          autoIncrement: true,
          primaryKey: true,
        },
        userId: {
          type: DataTypes.INTEGER,
          allowNull: false,
          references: { model: 'users', key: 'id' },
          onDelete: 'CASCADE',
        },
        lotId: {
          type: DataTypes.INTEGER,
          allowNull: false,
          references: { model: 'parking_lots', key: 'id' },
          onDelete: 'CASCADE',
        },
        slotId: {
          type: DataTypes.INTEGER,
          allowNull: false,
          references: { model: 'slots', key: 'id' },
          onDelete: 'CASCADE',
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
        createdAt: {
          type: DataTypes.DATE,
          allowNull: false,
        },
        updatedAt: {
          type: DataTypes.DATE,
          allowNull: false,
        },
      });
      await queryInterface.addIndex('bookings', ['userId'], { name: 'idx_bookings_user' });
      await queryInterface.addIndex('bookings', ['lotId'], { name: 'idx_bookings_lot' });
      await queryInterface.addIndex('bookings', ['slotId', 'status', 'startTime', 'endTime'], {
        name: 'idx_bookings_overlap',
      });
      await queryInterface.addIndex('bookings', ['status', 'holdExpiresAt'], {
        name: 'idx_bookings_hold_ttl',
      });
    }

    if (!(await tableExists(queryInterface, 'payments'))) {
      await queryInterface.createTable('payments', {
        id: {
          type: DataTypes.INTEGER,
          autoIncrement: true,
          primaryKey: true,
        },
        bookingId: {
          type: DataTypes.INTEGER,
          allowNull: false,
          references: { model: 'bookings', key: 'id' },
          onDelete: 'CASCADE',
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
        createdAt: {
          type: DataTypes.DATE,
          allowNull: false,
        },
        updatedAt: {
          type: DataTypes.DATE,
          allowNull: false,
        },
      });
      await queryInterface.addIndex('payments', ['bookingId'], { name: 'idx_payments_booking' });
      await queryInterface.addIndex('payments', ['status'], { name: 'idx_payments_status' });
    }
  },

  async down({ context: queryInterface }: { context: QueryInterface }): Promise<void> {
    await queryInterface.dropTable('payments');
    await queryInterface.dropTable('bookings');
    await queryInterface.dropTable('slots');
    await queryInterface.dropTable('parking_lots');
    await queryInterface.dropTable('refresh_tokens');
    await queryInterface.dropTable('users');
  },
};
