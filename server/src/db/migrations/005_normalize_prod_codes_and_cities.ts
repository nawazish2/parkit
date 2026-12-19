import { QueryInterface } from 'sequelize';

const INDIA_CITIES: Record<string, [number, number]> = {
  delhi: [28.6315, 77.2167],
  'new delhi': [28.6139, 77.209],
  mumbai: [19.076, 72.8777],
  bangalore: [12.9716, 77.5946],
  bengaluru: [12.9716, 77.5946],
  hyderabad: [17.385, 78.4867],
  chennai: [13.0827, 80.2707],
  pune: [18.5204, 73.8567],
  kolkata: [22.5726, 88.3639],
  noida: [28.5355, 77.391],
  gurgaon: [28.4595, 77.0266],
  gurugram: [28.4595, 77.0266],
  jaipur: [26.9124, 75.7873],
  goa: [15.4909, 73.8278],
  rishikesh: [30.1033, 78.2948],
  ahmedabad: [23.0225, 72.5714],
  chandigarh: [30.7333, 76.7794],
  kochi: [9.9312, 76.2673],
  lucknow: [26.8467, 80.9462],
  surat: [21.1702, 72.8311],
  nagpur: [21.1458, 79.0882],
  indore: [22.7196, 75.8577],
  coimbatore: [11.0168, 76.9558],
  visakhapatnam: [17.6868, 83.2185],
  bhopal: [23.2599, 77.4126],
  vadodara: [22.3072, 73.1812],
  patna: [25.5941, 85.1376],
  guwahati: [26.1445, 91.7362],
  dehradun: [30.3165, 78.0322],
  mysuru: [12.2958, 76.6394],
  mysore: [12.2958, 76.6394],
};

const DELHI_NCR = new Set(['delhi', 'new delhi', 'noida', 'gurgaon', 'gurugram']);

export const migration005NormalizeProdCodesAndCities = {
  name: '005_normalize_prod_codes_and_cities',
  async up({ context: qi }: { context: QueryInterface }): Promise<void> {
    const [rows] = (await qi.sequelize.query(
      'SELECT id, code, city, latitude, longitude FROM parking_lots ORDER BY id ASC;'
    )) as unknown as [
      Array<{ id: number; code: string; city: string; latitude: number; longitude: number }>,
      unknown,
    ];

    if (!Array.isArray(rows) || rows.length === 0) return;

    const cityOffsets = new Map<string, number>();

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const cityKey = String(row.city || 'delhi').trim().toLowerCase();
      const targetCenter = INDIA_CITIES[cityKey];

      // Replace auto-increment batch codes like P30001 with compact sequential P1..Pn
      const nextCode = /^P\d{4,}$/.test(String(row.code || '')) ? `P${i + 1}` : row.code;

      const lat = Number(row.latitude);
      const lng = Number(row.longitude);
      const looksLikeDelhiFallback =
        !DELHI_NCR.has(cityKey) && lat > 28.4 && lat < 28.8 && lng > 76.9 && lng < 77.5;

      let nextLat = lat;
      let nextLng = lng;

      if (looksLikeDelhiFallback && targetCenter) {
        const idx = cityOffsets.get(cityKey) ?? 0;
        cityOffsets.set(cityKey, idx + 1);
        const angle = (idx * 137.5 * Math.PI) / 180;
        const radius = idx === 0 ? 0 : 0.012 + (idx % 4) * 0.006;
        nextLat = Number((targetCenter[0] + Math.sin(angle) * radius).toFixed(5));
        nextLng = Number((targetCenter[1] + Math.cos(angle) * radius).toFixed(5));
      }

      if (nextCode !== row.code || nextLat !== lat || nextLng !== lng) {
        await qi.sequelize.query(
          'UPDATE parking_lots SET code = :code, latitude = :lat, longitude = :lng WHERE id = :id;',
          {
            replacements: { code: nextCode, lat: nextLat, lng: nextLng, id: row.id },
          }
        );
      }
    }
  },

  async down(): Promise<void> {
    // Non-destructive coordinate & code normalization
  },
};
