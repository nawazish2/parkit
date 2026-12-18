import { Sequelize } from 'sequelize';
import { env } from './env';
import { logger } from '../lib/logger';
import { resetSchemaWithMigrations, runMigrations } from '../db/migrator';

const isSqlite = env.DATABASE_URL.startsWith('sqlite:');

export const isSqliteDialect = isSqlite;

export const sequelize = isSqlite
  ? new Sequelize({
      dialect: 'sqlite',
      storage: env.DATABASE_URL.replace(/^sqlite:/, ''),
      logging: false,
    })
  : new Sequelize(env.DATABASE_URL, {
      dialect: 'mysql',
      logging: false,
      pool: {
        max: 10,
        min: 1,
        acquire: 30000,
        idle: 10000,
      },
      dialectOptions: {
        ssl: env.DATABASE_URL.includes('tidbcloud')
          ? {
              require: true,
              rejectUnauthorized: true,
            }
          : undefined,
      },
    });

export const connectDB = async (options?: { force?: boolean }): Promise<void> => {
  await sequelize.authenticate();

  // Enable WAL mode & foreign keys for SQLite so concurrent transactions serialize cleanly
  if (isSqlite) {
    await sequelize.query('PRAGMA foreign_keys = ON;');
    if (env.DATABASE_URL !== 'sqlite::memory:') {
      await sequelize.query('PRAGMA journal_mode = WAL;');
    }
  }

  logger.info({ dialect: sequelize.getDialect() }, 'Database connected');

  const forceSync = options?.force ?? process.env.FORCE_DB_SYNC === 'true';
  if (forceSync) {
    logger.warn('FORCE_DB_SYNC enabled — resetting schema via Umzug migrations');
    await resetSchemaWithMigrations(sequelize, isSqlite);
  } else {
    const applied = await runMigrations(sequelize);
    if (applied.length > 0) {
      logger.info({ applied }, 'Applied pending SQL migrations');
    }
  }
};

export const checkDBHealth = async (): Promise<boolean> => {
  try {
    await sequelize.query('SELECT 1');
    return true;
  } catch {
    return false;
  }
};
