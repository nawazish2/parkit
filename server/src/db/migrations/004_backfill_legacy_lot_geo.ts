import { QueryInterface } from 'sequelize';

const CITY_CENTERS: Record<string, [number, number]> = {
  delhi: [28.6315, 77.2167],
  'new delhi': [28.6139, 77.209],
  mumbai: [19.0653, 72.8687],
  bangalore: [12.9716, 77.5946],
  bengaluru: [12.9716, 77.5946],
  hyderabad: [17.4435, 78.3772],
  chennai: [13.0418, 80.2341],
  pune: [18.5362, 73.894],
  kolkata: [22.5513, 88.3526],
  noida: [28.5355, 77.391],
  gurgaon: [28.4595, 77.0266],
  gurugram: [28.4595, 77.0266],
  jaipur: [26.9124, 75.7873],
  goa: [15.5439, 73.7553],
  rishikesh: [30.1264, 78.3292],
  ahmedabad: [23.0225, 72.5714],
  chandigarh: [30.7333, 76.7794],
};

export const migration004BackfillLegacyLotGeo = {
  name: '004_backfill_legacy_lot_geo',
  async up({ context: qi }: { context: QueryInterface }): Promise<void> {
    const [rows] = (await qi.sequelize.query(
      'SELECT id, code, city, latitude, longitude FROM parking_lots ORDER BY id ASC;'
    )) as unknown as [
      Array<{ id: number; code: string; city: string; latitude: number; longitude: number }>,
      unknown,
    ];

    if (!Array.isArray(rows) || rows.length === 0) return;

    const cityOffsets = new Map<string, number>();

    for (const row of rows) {
      const nextCode = row.code === 'P1' && row.id > 1 ? `P${row.id}` : row.code;
      const isFallbackCoord =
        Math.abs(Number(row.latitude) - 28.6315) < 0.0001 &&
        Math.abs(Number(row.longitude) - 77.2167) < 0.0001 &&
        row.id > 1;

      let nextLat = Number(row.latitude);
      let nextLng = Number(row.longitude);

      if (isFallbackCoord) {
        const key = String(row.city || 'delhi').trim().toLowerCase();
        const base = CITY_CENTERS[key] || CITY_CENTERS.delhi;
        const idx = cityOffsets.get(key) ?? 0;
        cityOffsets.set(key, idx + 1);
        const angle = (idx * 137.5 * Math.PI) / 180;
        const radius = 0.012 + (idx % 5) * 0.007;
        nextLat = Number((base[0] + Math.sin(angle) * radius).toFixed(5));
        nextLng = Number((base[1] + Math.cos(angle) * radius).toFixed(5));
      }

      if (nextCode !== row.code || isFallbackCoord) {
        await qi.sequelize.query(
          'UPDATE parking_lots SET code = :code, latitude = :lat, longitude = :lng WHERE id = :id;',
          {
            replacements: {
              code: nextCode,
              lat: nextLat,
              lng: nextLng,
              id: row.id,
            },
          }
        );
      }
    }
  },

  async down(): Promise<void> {
    // Non-destructive geo & code backfill
  },
};
