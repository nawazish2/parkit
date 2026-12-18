import { connectDB, sequelize } from '../config/db';
import { seedDatabase } from '../config/seed';

import '../models/User';
import '../models/RefreshToken';
import '../models/ParkingLot';
import '../models/Slot';
import '../models/Booking';
import '../models/Payment';

async function main() {
  await connectDB();
  await seedDatabase();
  await sequelize.close();
  console.log('Seed finished.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
