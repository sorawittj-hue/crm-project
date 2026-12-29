import { describe, expect, it, vi } from 'vitest';

vi.mock('../utils/supabase', () => ({ supabase: {} }));
const { prepareRestore } = await import('./apiBackup');

const backup = {
  owner_id: 'me',
  data: {
    customers: [{ id: 'c1', owner_id: 'me' }],
    deals: [{ id: 'd1', owner_id: 'me', customer_id: 'c1', assigned_to: 'me' }],
    activities: [{ id: 'a1', owner_id: 'me', deal_id: 'd1', customer_id: null, created_by: 'me' }],
    team_members: [{ id: 'me', owner_id: 'me' }, { id: 't1', owner_id: 'me' }],
    monthly_sales: [{ id: 'm1', owner_id: 'me', year: 2026, month: 1, amount: 5 }],
    sales_sheet_days: [{ id: 's1', owner_id: 'me', year: 2026, day: '2026-01-02', data: {} }],
    products: [{ id: 'p1', owner_id: 'me', key: 'me:p81:824', name: 'DL365' }],
    settings: { monthly_target: 1 },
  },
};

describe('prepareRestore', () => {
  it('keeps ids and links when the backup is from the same account', () => {
    const own = prepareRestore(backup, 'me');
    expect(own.deals[0]).toMatchObject({ id: 'd1', customer_id: 'c1', assigned_to: 'me' });
    expect(own.settings).toEqual({ monthly_target: 1 });
    expect(own.monthly_sales[0]).toEqual({ owner_id: 'me', year: 2026, month: 1, amount: 5 });
    expect(own.sales_sheet_days[0]).toEqual({ owner_id: 'me', year: 2026, day: '2026-01-02', data: {} });
  });

  it('gives new ids to a backup from another account and keeps the links between rows', () => {
    let n = 0;
    const own = prepareRestore(backup, 'you', () => `new${++n}`);
    expect(own.customers[0].id).not.toBe('c1');
    expect(own.deals[0]).toMatchObject({ owner_id: 'you', customer_id: own.customers[0].id, assigned_to: 'you' });
    expect(own.activities[0]).toMatchObject({ deal_id: own.deals[0].id, customer_id: null, created_by: 'you' });
    expect(own.team_members).toHaveLength(1);
    expect(own.products).toEqual([{ owner_id: 'you', key: 'you:p81:824', name: 'DL365' }]);
    expect(own.settings).toBeNull();
  });

  it('accepts older files that hold only deals, customers and activities', () => {
    const own = prepareRestore({ data: { deals: [{ id: 'd' }] } }, 'me');
    expect(own.deals).toEqual([{ id: 'd', owner_id: 'me' }]);
    expect(own.email_templates).toEqual([]);
  });
});
