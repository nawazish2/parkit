import { sequelize } from '../config/db';
import { getMigrationStatus, rollbackLastMigration, runMigrations } from '../db/migrator';
import { logger } from '../lib/logger';

async function main() {
  const command = process.argv[2] || 'up';
  await sequelize.authenticate();

  if (command === 'up') {
    const applied = await runMigrations(sequelize);
    logger.info({ applied }, 'Migrations complete');
  } else if (command === 'down') {
    const reverted = await rollbackLastMigration(sequelize);
    logger.info({ reverted }, 'Rollback complete');
  } else if (command === 'status') {
    const status = await getMigrationStatus(sequelize);
    console.log(JSON.stringify(status, null, 2));
  } else {
    console.error(`Unknown migration command: ${command}. Use up | down | status.`);
    process.exit(1);
  }

  await sequelize.close();
}

main().catch((err) => {
  logger.error({ err }, 'Migration script failed');
  process.exit(1);
});
