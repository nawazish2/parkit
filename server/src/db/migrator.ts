import { Sequelize } from 'sequelize';
import { Umzug, SequelizeStorage } from 'umzug';
import { migration001InitialSchema } from './migrations/001_initial_schema';
import { migration002RefreshTokenFamily } from './migrations/002_refresh_token_family';
import { migration003V1ToV2Backfill } from './migrations/003_v1_to_v2_column_backfill';
import { migration004BackfillLegacyLotGeo } from './migrations/004_backfill_legacy_lot_geo';
import { migration005NormalizeProdCodesAndCities } from './migrations/005_normalize_prod_codes_and_cities';
import { logger } from '../lib/logger';

export function createMigrator(sequelize: Sequelize) {
  return new Umzug({
    migrations: [
      migration001InitialSchema,
      migration002RefreshTokenFamily,
      migration003V1ToV2Backfill,
      migration004BackfillLegacyLotGeo,
      migration005NormalizeProdCodesAndCities,
    ],
    context: sequelize.getQueryInterface(),
    storage: new SequelizeStorage({ sequelize, tableName: 'SequelizeMeta' }),
    logger: {
      info: (msg) => logger.info({ migration: msg }, 'Migration event'),
      warn: (msg) => logger.warn({ migration: msg }, 'Migration warning'),
      error: (msg) => logger.error({ migration: msg }, 'Migration error'),
      debug: (msg) => logger.debug({ migration: msg }, 'Migration debug'),
    },
  });
}

export async function runMigrations(sequelize: Sequelize): Promise<string[]> {
  const migrator = createMigrator(sequelize);
  const executed = await migrator.up();
  return executed.map((m) => m.name);
}

export async function rollbackLastMigration(sequelize: Sequelize): Promise<string[]> {
  const migrator = createMigrator(sequelize);
  const reverted = await migrator.down();
  return reverted.map((m) => m.name);
}

export async function getMigrationStatus(sequelize: Sequelize) {
  const migrator = createMigrator(sequelize);
  const [executed, pending] = await Promise.all([migrator.executed(), migrator.pending()]);
  return {
    executed: executed.map((m) => m.name),
    pending: pending.map((m) => m.name),
  };
}

export async function resetSchemaWithMigrations(sequelize: Sequelize, isSqlite: boolean): Promise<void> {
  const qi = sequelize.getQueryInterface();
  if (!isSqlite) {
    await sequelize.query('SET FOREIGN_KEY_CHECKS = 0;');
  } else {
    await sequelize.query('PRAGMA foreign_keys = OFF;');
  }

  for (const table of ['payments', 'bookings', 'slots', 'parking_lots', 'refresh_tokens', 'users', 'SequelizeMeta']) {
    try {
      await qi.dropTable(table);
    } catch {
      // Table may not exist yet
    }
  }

  if (!isSqlite) {
    await sequelize.query('SET FOREIGN_KEY_CHECKS = 1;');
  } else {
    await sequelize.query('PRAGMA foreign_keys = ON;');
  }

  await runMigrations(sequelize);
}
