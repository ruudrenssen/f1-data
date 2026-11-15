import { describe, it, expect } from 'vitest';
import { headToHead, predictOrder, retirementRate } from '../../src/lib/forecastOrder';
import type { Row } from '../../src/lib/csv';

describe('forecast order', () => {
  it('orders teams by pace, then teammates by head-to-head', () => {
    const drivers = [{ driverId: 1, constructorId: 10 }, { driverId: 2, constructorId: 10 }, { driverId: 3, constructorId: 20 }, { driverId: 4, constructorId: 20 }];
    expect(predictOrder(drivers, new Map([[10, 100], [20, -200]]), new Map([[2, 5], [1, 3], [3, 4], [4, 4]]), new Map([[3, 6], [4, 2]]))).toEqual([4, 3, 2, 1]);
  });
  it('puts teams without a forecast last', () => {
    const drivers = [{ driverId: 1, constructorId: 99 }, { driverId: 2, constructorId: 10 }];
    expect(predictOrder(drivers, new Map([[10, 0]]), new Map(), new Map())).toEqual([2, 1]);
  });
  it('headToHead counts finishing ahead of a teammate per race', () => {
    const rows = [
      { raceId: '1', driverId: '1', constructorId: '10', positionOrder: '2' }, { raceId: '1', driverId: '2', constructorId: '10', positionOrder: '5' },
      { raceId: '2', driverId: '1', constructorId: '10', positionOrder: '7' }, { raceId: '2', driverId: '2', constructorId: '10', positionOrder: '3' },
      { raceId: '3', driverId: '2', constructorId: '10', positionOrder: '1' }, { raceId: '3', driverId: '1', constructorId: '20', positionOrder: '2' },
    ];
    expect(Object.fromEntries(headToHead(rows as Row[]))).toEqual({ 1: 1, 2: 1 });
  });
  it('retirementRate is the share of retired starters', () => {
    const status = new Map([['1', 'Finished'], ['11', '+1 Lap'], ['5', 'Engine']]);
    const rows = ['1', '1', '11', '5'].map((statusId) => ({ statusId })) as Row[];
    expect(retirementRate(rows, status)).toBe(0.25);
  });
});
