import { Slot, SlotType } from '../models/Slot';
import { Transaction } from 'sequelize';

/**
 * Generates realistic multi-level, multi-zone architectural parking bays
 * (Level B1: Zone A standard + Zone B EV 22kW & standard; Level B2: Compact & Accessible)
 * Guaranteed unique (lotId, slotNumber) for any capacity.
 */
export const generateSlots = async (
  lotId: number,
  numSlots = 20,
  transaction?: Transaction
): Promise<Slot[]> => {
  const clamped = Math.max(4, Math.min(200, Math.floor(numSlots)));
  const rows: Array<{
    lotId: number;
    floor: string;
    zone: string;
    slotNumber: string;
    slotType: SlotType;
    priceMultiplier: number;
    status: 'ACTIVE' | 'MAINTENANCE';
  }> = [];

  const perLevel = Math.ceil(clamped / 2);

  for (let i = 0; i < clamped; i++) {
    const isB1 = i < perLevel;
    const floor = isB1 ? 'B1' : 'B2';
    const localIdx = isB1 ? i : i - perLevel;
    const halfLevel = Math.ceil(perLevel / 2);

    let zone: string;
    let bayNum: number;
    let slotType: SlotType = 'STANDARD';
    let priceMultiplier = 1.0;

    if (isB1) {
      if (localIdx < halfLevel) {
        zone = 'A';
        bayNum = localIdx + 1;
        slotType = 'STANDARD';
      } else {
        const bIdx = localIdx - halfLevel;
        if (bIdx < 2) {
          zone = 'E';
          bayNum = bIdx + 1;
          slotType = 'EV_22KW';
          priceMultiplier = 1.375;
        } else {
          zone = 'B';
          bayNum = bIdx + 1;
          slotType = 'STANDARD';
        }
      }
    } else {
      if (localIdx < 2) {
        zone = 'C';
        bayNum = localIdx + 1;
        slotType = 'ACCESSIBLE';
        priceMultiplier = 1.0;
      } else {
        zone = localIdx < halfLevel ? 'C' : 'D';
        bayNum = localIdx < halfLevel ? localIdx + 1 : localIdx - halfLevel + 1;
        slotType = zone === 'C' ? 'COMPACT' : 'STANDARD';
        priceMultiplier = slotType === 'COMPACT' ? 0.9 : 1.0;
      }
    }

    const padded = String(bayNum).padStart(2, '0');
    rows.push({
      lotId,
      floor,
      zone,
      slotNumber: `${floor}-${zone}${padded}`,
      slotType,
      priceMultiplier,
      status: 'ACTIVE',
    });
  }

  return Slot.bulkCreate(rows, { transaction });
};
