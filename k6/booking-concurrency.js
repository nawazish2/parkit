import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter } from 'k6/metrics';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:5001';
const DRIVER_EMAIL = __ENV.DRIVER_EMAIL || 'driver@demo.com';
const DRIVER_PASSWORD = __ENV.DRIVER_PASSWORD || 'demo1234';

const holdsCreated = new Counter('parkit_holds_created');
const holdsConflicted = new Counter('parkit_holds_conflicted');

export const options = {
  scenarios: {
    bay_contention_burst: {
      executor: 'per-vu-iterations',
      vus: 50,
      iterations: 1,
      exec: 'contendSingleBay',
      startTime: '0s',
    },
    read_heavy_traffic: {
      executor: 'constant-vus',
      vus: 20,
      duration: '15s',
      exec: 'browseGarages',
      startTime: '3s',
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    'http_req_duration{scenario:read_heavy_traffic}': ['p(95)<200'],
    parkit_holds_created: ['count==1'],
    parkit_holds_conflicted: ['count==49'],
  },
};

export function setup() {
  const loginRes = http.post(
    `${BASE_URL}/api/auth/login`,
    JSON.stringify({ email: DRIVER_EMAIL, password: DRIVER_PASSWORD }),
    { headers: { 'Content-Type': 'application/json' } }
  );
  check(loginRes, { 'login succeeded': (r) => r.status === 200 });
  const token = loginRes.json('token');

  const lotsRes = http.get(`${BASE_URL}/api/lots`);
  const firstLot = lotsRes.json('items.0');
  const slotsRes = http.get(`${BASE_URL}/api/slots/lot/${firstLot.id}`);
  const targetSlot = slotsRes.json('0');

  const start = new Date(Date.now() + 240 * 3600_000).toISOString();
  const end = new Date(Date.now() + 242 * 3600_000).toISOString();

  return { token, lotId: firstLot.id, slotId: targetSlot.id, start, end };
}

export function contendSingleBay(data) {
  const res = http.post(
    `${BASE_URL}/api/bookings`,
    JSON.stringify({
      lotId: data.lotId,
      slotId: data.slotId,
      startTime: data.start,
      endTime: data.end,
      vehicleType: 'Sedan',
      licensePlate: `DL9CK6${String(__VU).padStart(2, '0')}`,
    }),
    {
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${data.token}`,
      },
      responseCallback: http.expectedStatuses(201, 409),
    }
  );

  if (res.status === 201) holdsCreated.add(1);
  if (res.status === 409) holdsConflicted.add(1);

  check(res, {
    'status is 201 or 409 (zero 5xx)': (r) => r.status === 201 || r.status === 409,
  });
}

export function browseGarages(data) {
  const lots = http.get(`${BASE_URL}/api/lots?city=Delhi`);
  check(lots, { 'lots 200': (r) => r.status === 200 });

  const floor = http.get(
    `${BASE_URL}/api/slots/lot/${data.lotId}?startTime=${encodeURIComponent(data.start)}&endTime=${encodeURIComponent(data.end)}`
  );
  check(floor, { 'floor plan 200': (r) => r.status === 200 });
  sleep(0.1);
}
