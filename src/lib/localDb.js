import { mockCustomers, mockDeals, mockActivities, mockProducts } from './mockData';

// ==============================
// Session-scoped storage keys
// Each guest gets a unique session ID so multiple users
// on the same device don't share data.
// ==============================

const GLOBAL_KEYS = {
  SESSION_ID: 'nova_guest_session_id',
  TRIAL_STATE: 'nova_trial_state', // kept for backward compatibility
};

const getSessionId = () => {
  let id = sessionStorage.getItem(GLOBAL_KEYS.SESSION_ID);
  if (!id) {
    id = 'guest_' + Math.random().toString(36).substr(2, 12) + '_' + Date.now();
    sessionStorage.setItem(GLOBAL_KEYS.SESSION_ID, id);
  }
  return id;
};

// Session-scoped localStorage keys (per-tab / per-browser-session)
const getSessionKeys = () => {
  const sid = getSessionId();
  return {
    TRIAL_STATE: `nova_trial_state_${sid}`,
    DEALS: `nova_local_deals_${sid}`,
    CUSTOMERS: `nova_local_customers_${sid}`,
    ACTIVITIES: `nova_local_activities_${sid}`,
    TEMPLATES: `nova_local_templates_${sid}`,
    ICT: `nova_local_ict_${sid}`,
    PRODUCTS: `nova_local_products_${sid}`,
  };
};

// Trial duration: 3 days in milliseconds
const TRIAL_DURATION_MS = 3 * 24 * 60 * 60 * 1000;

// ==============================
// 1. Trial State Management
// ==============================

/** The target the sample data is measured against. */
export const DEMO_MONTHLY_TARGET = 10_000_000;

export const startLocalTrial = () => {
  const keys = getSessionKeys();
  const trialState = {
    isActive: true,
    startTime: Date.now(),
    expiresAt: Date.now() + TRIAL_DURATION_MS,
  };
  localStorage.setItem(keys.TRIAL_STATE, JSON.stringify(trialState));
  
  // Initialize with fresh seed data for this session
  localStorage.setItem(keys.DEALS, JSON.stringify(mockDeals));
  localStorage.setItem(keys.CUSTOMERS, JSON.stringify(mockCustomers));
  localStorage.setItem(keys.ACTIVITIES, JSON.stringify(mockActivities));
  localStorage.setItem(keys.PRODUCTS, JSON.stringify(mockProducts));
};

export const getTrialState = () => {
  try {
    const keys = getSessionKeys();
    const raw = localStorage.getItem(keys.TRIAL_STATE);
    if (!raw) {
      // Check legacy key for backward compatibility
      const legacy = localStorage.getItem(GLOBAL_KEYS.TRIAL_STATE);
      if (legacy) {
        const parsed = JSON.parse(legacy);
        // Migrate: add expiresAt if missing
        if (!parsed.expiresAt && parsed.startTime) {
          parsed.expiresAt = parsed.startTime + TRIAL_DURATION_MS;
        }
        return parsed;
      }
      return { isActive: false, startTime: null, expiresAt: null };
    }
    return JSON.parse(raw);
  } catch {
    return { isActive: false, startTime: null, expiresAt: null };
  }
};

export const endLocalTrial = () => {
  const keys = getSessionKeys();
  localStorage.removeItem(keys.TRIAL_STATE);
  localStorage.removeItem(keys.DEALS);
  localStorage.removeItem(keys.CUSTOMERS);
  localStorage.removeItem(keys.ACTIVITIES);
  localStorage.removeItem(keys.TEMPLATES);
  localStorage.removeItem(keys.ICT);
  localStorage.removeItem(keys.PRODUCTS);
  // Also clear legacy keys
  localStorage.removeItem(GLOBAL_KEYS.TRIAL_STATE);
  localStorage.removeItem('nova_local_deals');
  localStorage.removeItem('nova_local_customers');
  localStorage.removeItem('nova_local_activities');
  sessionStorage.removeItem(GLOBAL_KEYS.SESSION_ID);
};

export const isLocalTrialActive = () => {
  const state = getTrialState();
  if (!state.isActive) return false;
  // Check real time expiry
  if (state.expiresAt && Date.now() >= state.expiresAt) {
    // Auto-mark as expired without destroying data
    return false;
  }
  return true;
};

export const isLocalTrialExpired = () => {
  const state = getTrialState();
  if (!state.isActive && !state.startTime) return false; // never started
  if (!state.expiresAt) return false;
  return Date.now() >= state.expiresAt;
};

// Returns milliseconds left (precise for countdown timers)
export const getTrialMsLeft = () => {
  const state = getTrialState();
  if (!state.isActive || !state.expiresAt) return 0;
  return Math.max(0, state.expiresAt - Date.now());
};

// Returns days left (for display)
export const getTrialDaysLeft = () => {
  const msLeft = getTrialMsLeft();
  return Math.ceil(msLeft / (1000 * 60 * 60 * 24));
};

// Reset session — clear data and start fresh (for "Reset Demo" feature)
export const resetGuestSession = () => {
  endLocalTrial();
  startLocalTrial();
};

// ==============================
// 2. Generic Helpers
// ==============================

const getList = (key) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

const saveList = (key, list) => {
  localStorage.setItem(key, JSON.stringify(list));
};

const generateId = (prefix) => `${prefix}-${Math.random().toString(36).substr(2, 9)}-${Date.now()}`;

// Deleted deals and customers stay in the list with `deleted_at`, so the trash works in the trial too.
const table = (keyName, prefix) => {
  const read = () => getList(getSessionKeys()[keyName]);
  const write = (rows) => saveList(getSessionKeys()[keyName], rows);
  const patch = (ids, changes) => write(read().map((row) => (ids.includes(row.id) ? { ...row, ...changes } : row)));
  return {
    list: () => read().filter((row) => !row.deleted_at),
    trash: () => read().filter((row) => row.deleted_at),
    add: (row) => {
      const added = { ...row, id: generateId(prefix), created_at: new Date().toISOString() };
      write([added, ...read()]);
      return added;
    },
    update: (id, updates) => {
      patch([id], { ...updates, updated_at: new Date().toISOString() });
      return read().find((row) => row.id === id) || null;
    },
    trashRows: (ids) => patch(ids, { deleted_at: new Date().toISOString() }),
    restore: (ids) => patch(ids, { deleted_at: null }),
    purge: (ids) => write(read().filter((row) => !ids.includes(row.id))),
  };
};

export const localDeals = table('DEALS', 'deal');
export const localCustomers = table('CUSTOMERS', 'cust');
export const localActivities = table('ACTIVITIES', 'act');
export const localTemplates = table('TEMPLATES', 'tpl');
export const localStandards = table('ICT', 'ict');
export const localProducts = table('PRODUCTS', 'prod');
