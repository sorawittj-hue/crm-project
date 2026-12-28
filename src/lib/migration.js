import { addActivity } from '../services/apiActivities';
import { createCustomer } from '../services/apiCustomers';
import { addDeal } from '../services/apiDeals';
import { addEmailTemplate } from '../services/apiEmailTemplates';
import { mockActivities, mockCustomers, mockDeals } from './mockData';
import { endLocalTrial, isLocalTrialActive, localActivities, localCustomers, localDeals, localTemplates } from './localDb';

const SAMPLE_IDS = new Set([...mockCustomers, ...mockDeals, ...mockActivities].map((r) => r.id));
const ownRecords = (records) => records.filter((r) => !SAMPLE_IDS.has(r.id));

/**
 * What the visitor added while trying the app. The sample companies the trial
 * starts with are left out, so they never end up in a real account.
 */
export function ownTrialData() {
  return {
    customers: ownRecords(localCustomers.list()),
    deals: ownRecords(localDeals.list()),
    activities: ownRecords(localActivities.list()),
    templates: localTemplates.list(),
  };
}

let running = null;

async function migrate() {
  const { customers, deals, activities, templates } = ownTrialData();
  const customerIds = new Map();
  const dealIds = new Map();
  const moved = { customers: 0, deals: 0, activities: 0, templates: 0, failed: 0 };

  const save = async (kind, work) => {
    try {
      const row = await work();
      moved[kind] += 1;
      return row;
    } catch (error) {
      console.error(`Trial ${kind} record was not moved:`, error);
      moved.failed += 1;
      return null;
    }
  };

  // Oldest first, so the newest record is also the newest in the account
  for (const c of [...customers].reverse()) {
    const row = await save('customers', () => createCustomer(c));
    if (row) customerIds.set(c.id, row.id);
  }
  for (const d of [...deals].reverse()) {
    const row = await save('deals', () => addDeal({ ...d, assigned_to: undefined, customer_id: customerIds.get(d.customer_id) || null }));
    if (row) dealIds.set(d.id, row.id);
  }
  for (const a of [...activities].reverse()) {
    // An activity on a sample deal has nothing to belong to in the account
    if (a.deal_id && !dealIds.has(a.deal_id)) continue;
    await save('activities', () => addActivity({ ...a, created_by: undefined, deal_id: dealIds.get(a.deal_id) || null, customer_id: customerIds.get(a.customer_id) || null }));
  }
  for (const { name, subject, body, category } of [...templates].reverse()) {
    await save('templates', () => addEmailTemplate({ name, subject, body, category }));
  }

  endLocalTrial();
  return moved;
}

/**
 * Moves the visitor's own trial data into the signed-in account, then ends the trial.
 * Needs a session. Calls made while one is running share it, so nothing is saved twice.
 */
export function moveTrialToAccount() {
  if (!isLocalTrialActive()) return Promise.resolve(null);
  running ??= migrate().finally(() => { running = null; });
  return running;
}
