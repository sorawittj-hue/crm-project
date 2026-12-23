import { supabase } from '../utils/supabase';
import {
  addOwnerIdIfSupported,
  ensureOwnerTeamMember,
  filterRowByOwner,
  filterRowsByOwner,
  getRequiredUserId,
  isMissingColumnError,
  removeMissingColumn,
} from './sessionScope';
import { toISODate } from '../utils/workQueue';

/**
 * Fetch all deals with error handling
 */
export async function fetchDeals(options = {}) {
  const { page = 1, limit = 2000 } = options;
  const from = (page - 1) * limit;
  const to = from + limit - 1;

  try {
    const userId = await getRequiredUserId();
    await ensureOwnerTeamMember();
    const { data, error } = await supabase
      .from('deals')
      .select('*')
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .range(from, to);

    if (error) throw error;
    return filterRowsByOwner('deals', data, userId);
  } catch (error) {
    if (isMissingColumnError(error)) {
      const { data, error: legacyError } = await supabase
        .from('deals')
        .select('*')
        .is('deleted_at', null)
        .order('created_at', { ascending: false })
        .range(from, to);

      if (!legacyError) return data || [];
    }

    console.error('Error fetching deals:', error);
    throw new Error('โหลดดีลไม่ได้: ' + error.message);
  }
}

/**
 * Get a single deal by ID
 */
export async function getDealById(id) {
  try {
    const userId = await getRequiredUserId();
    await ensureOwnerTeamMember();
    const { data, error } = await supabase
      .from('deals')
      .select('*')
      .eq('id', id)
      .single();

    if (error) throw error;
    const ownedDeal = filterRowByOwner('deals', data, userId);
    if (!ownedDeal) throw new Error('ไม่พบดีลนี้');
    return ownedDeal;
  } catch (error) {
    if (isMissingColumnError(error)) {
      const { data, error: legacyError } = await supabase
        .from('deals')
        .select('*')
        .eq('id', id)
        .single();

      if (!legacyError) return data;
    }

    console.error('Error fetching deal:', error);
    throw new Error('โหลดดีลไม่ได้: ' + error.message);
  }
}

/**
 * Known columns for the deals table.
 * Any extra fields are stripped before the PATCH request.
 */
const DEAL_COLUMNS = new Set([
  'title', 'company', 'customer_id', 'value', 'stage',
  'probability', 'assigned_to', 'contact', 'contact_email',
  'contact_phone', 'description', 'source', 'priority',
  'expected_close_date', 'actual_close_date', 'last_activity',
  'next_step', 'tags', 'metadata', 'owner_id', 'updated_at',
  'lost_reason', 'won_reason', 'is_recurring', 'renewal_date'
]);

/**
 * Update a deal with validation
 */
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateEmail(email) {
  if (!email) return true;
  return EMAIL_REGEX.test(email.trim());
}

function sanitizePhone(phone) {
  if (!phone) return null;
  return phone.trim().replace(/[^\d+x()-]/g, ''); // Keep digits, +, x, (), -
}

export async function updateDeal({ id, ...updates }) {
  try {
    if (!id) throw new Error('ไม่พบดีลนี้');
    await getRequiredUserId();
    await ensureOwnerTeamMember();

    if (updates.contact_email && !validateEmail(updates.contact_email)) {
      throw new Error('รูปแบบอีเมลผู้ติดต่อไม่ถูกต้อง');
    }

    if (updates.contact_phone !== undefined) {
      updates.contact_phone = sanitizePhone(updates.contact_phone);
    }

    // Validate stage transitions
    const validStages = ['lead', 'contact', 'proposal', 'negotiation', 'won', 'lost'];
    if (updates.stage && !validStages.includes(updates.stage)) {
      throw new Error('ขั้นตอนดีลไม่ถูกต้อง');
    }

    // Validate probability
    if (updates.probability !== undefined) {
      if (updates.probability < 0 || updates.probability > 100) {
        throw new Error('โอกาสปิดต้องอยู่ระหว่าง 0 ถึง 100');
      }
    }

    // Auto-set actual_close_date when stage changes to won/lost
    if (updates.stage === 'won' || updates.stage === 'lost') {
      updates.actual_close_date = updates.actual_close_date || toISODate(new Date());
    }

    // Strip keys that are not real DB columns
    let payload = Object.fromEntries(
      Object.entries(updates).filter(([key]) => DEAL_COLUMNS.has(key))
    );
    payload.updated_at = new Date().toISOString();

    for (let attempt = 0; attempt < 6; attempt += 1) {
      const { data, error } = await supabase
        .from('deals')
        .update(payload)
        .eq('id', id)
        .select();

      if (!error) return data?.[0];

      if (!isMissingColumnError(error)) {
        console.error('Error updating deal:', error);
        throw new Error('บันทึกดีลไม่ได้: ' + error.message);
      }

      const nextPayload = removeMissingColumn(payload, error);
      if (nextPayload === payload) {
        console.error('Error updating deal (cannot remove column):', error);
        throw new Error('บันทึกดีลไม่ได้: ' + error.message);
      }
      payload = nextPayload;
    }

    return null;
  } catch (error) {
    console.error('Error updating deal:', error);
    throw error instanceof Error ? error : new Error('บันทึกดีลไม่ได้');
  }
}

/**
 * Get current authenticated user ID from Supabase session
 */
/**
 * Create a new deal with validation
 */
export async function addDeal(newDeal) {
  try {
    // Required fields validation
    if (!newDeal.title || !newDeal.title.trim()) {
      throw new Error('กรุณาระบุชื่อดีล');
    }

    if (newDeal.contact_email && !validateEmail(newDeal.contact_email)) {
      throw new Error('รูปแบบอีเมลผู้ติดต่อไม่ถูกต้อง');
    }

    // Validate probability range
    if (newDeal.probability !== undefined && (newDeal.probability < 0 || newDeal.probability > 100)) {
      throw new Error('โอกาสปิดต้องอยู่ระหว่าง 0 ถึง 100');
    }

    const userId = await getRequiredUserId();
    await ensureOwnerTeamMember();

    const phone = sanitizePhone(newDeal.contact_phone);

    // Set defaults - use authenticated user ID or null (not hardcoded 'leader')
    let dealData = addOwnerIdIfSupported('deals', {
      title: newDeal.title.trim(),
      company: newDeal.company?.trim() || null,
      customer_id: newDeal.customer_id || null,
      value: Number(newDeal.value) || 0,
      stage: newDeal.stage || 'lead',
      probability: newDeal.probability || 0,
      // Use provided assigned_to, or authenticated user ID, or null
      assigned_to: newDeal.assigned_to ?? userId,
      contact: newDeal.contact?.trim() || null,
      contact_email: newDeal.contact_email?.trim() || null,
      contact_phone: phone,
      description: newDeal.description?.trim() || null,
      source: newDeal.source || 'inbound',
      priority: newDeal.priority || 'medium',
      expected_close_date: newDeal.expected_close_date || null,
      ...closingFields(newDeal),
      last_activity: newDeal.last_activity || new Date().toISOString(),
      next_step: newDeal.next_step || null,
      tags: newDeal.tags || [],
      metadata: newDeal.metadata || {},
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    }, userId);

    for (let attempt = 0; attempt < 6; attempt += 1) {
      const { data, error } = await supabase
        .from('deals')
        .insert([dealData])
        .select();

      if (!error) return data?.[0];
      if (!isMissingColumnError(error)) throw error;

      const nextDealData = removeMissingColumn(dealData, error);
      if (nextDealData === dealData) throw error;
      dealData = nextDealData;
    }

    return dealData;
  } catch (error) {
    console.error('Error creating deal:', error);
    throw new Error('เพิ่มดีลไม่ได้: ' + error.message);
  }
}

/** Close date, reason and renewal. A deal added as already closed gets today when no date is given. */
function closingFields(deal) {
  const closed = deal.stage === 'won' || deal.stage === 'lost';
  return {
    actual_close_date: closed ? deal.actual_close_date || toISODate(new Date()) : null,
    won_reason: deal.stage === 'won' ? deal.won_reason || null : null,
    lost_reason: deal.stage === 'lost' ? deal.lost_reason || null : null,
    is_recurring: Boolean(deal.is_recurring),
    renewal_date: deal.renewal_date || null,
  };
}

/**
 * Create multiple deals
 */
export async function addMultipleDeals(deals) {
  try {
    if (!Array.isArray(deals) || deals.length === 0) {
      throw new Error('ยังไม่มีดีลให้บันทึก');
    }

    const userId = await getRequiredUserId();
    await ensureOwnerTeamMember();

    let dealsData = deals.map(newDeal => {
      if (newDeal.contact_email && !validateEmail(newDeal.contact_email)) {
        throw new Error('รูปแบบอีเมลผู้ติดต่อไม่ถูกต้อง');
      }
      return addOwnerIdIfSupported('deals', {
        title: newDeal.title?.trim() || 'ดีลไม่มีชื่อ',
        company: newDeal.company?.trim() || null,
        customer_id: newDeal.customer_id || null,
        value: Number(newDeal.value) || 0,
        stage: newDeal.stage || 'lead',
        probability: newDeal.probability || 0,
        // Use provided assigned_to, or authenticated user ID, or null
        assigned_to: newDeal.assigned_to ?? userId,
        contact: newDeal.contact?.trim() || null,
        contact_email: newDeal.contact_email?.trim() || null,
        contact_phone: sanitizePhone(newDeal.contact_phone),
        description: newDeal.description?.trim() || null,
        source: newDeal.source || 'inbound',
        priority: newDeal.priority || 'medium',
        expected_close_date: newDeal.expected_close_date || null,
        ...closingFields(newDeal),
        last_activity: newDeal.last_activity || new Date().toISOString(),
        next_step: newDeal.next_step || null,
        tags: newDeal.tags || [],
        metadata: newDeal.metadata || {},
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }, userId);
    });

    for (let attempt = 0; attempt < 6; attempt += 1) {
      const { data, error } = await supabase
        .from('deals')
        .insert(dealsData)
        .select();

      if (!error) return data;
      if (!isMissingColumnError(error)) throw error;

      const nextDealsData = dealsData.map((deal) => removeMissingColumn(deal, error));
      if (nextDealsData.every((deal, index) => deal === dealsData[index])) throw error;
      dealsData = nextDealsData;
    }

    return dealsData;
  } catch (error) {
    console.error('Error creating multiple deals:', error);
    throw new Error('เพิ่มดีลไม่ได้: ' + error.message);
  }
}

/**
 * Delete multiple deals
 */
export async function deleteDeals(ids) {
  try {
    if (!Array.isArray(ids) || ids.length === 0) {
      throw new Error('ยังไม่ได้เลือกดีล');
    }
    await getRequiredUserId();
    await ensureOwnerTeamMember();

    const { error } = await supabase
      .from('deals')
      .update({ deleted_at: new Date().toISOString(), updated_at: new Date().toISOString() })
      .in('id', ids);

    if (error) throw error;
    return true;
  } catch (error) {
    if (isMissingColumnError(error)) {
      const { error: legacyError } = await supabase
        .from('deals')
        .update({ deleted_at: new Date().toISOString() })
        .in('id', ids);

      if (!legacyError) return true;
    }

    console.error('Error deleting deals:', error);
    throw new Error('ลบดีลไม่ได้: ' + error.message);
  }
}

/**
 * Bulk update deals
 */
export async function bulkUpdateDeals(ids, updates) {
  try {
    if (!Array.isArray(ids) || ids.length === 0) {
      throw new Error('ยังไม่ได้เลือกดีล');
    }
    await getRequiredUserId();
    await ensureOwnerTeamMember();

    let payload = Object.fromEntries(
      Object.entries(updates).filter(([key]) => DEAL_COLUMNS.has(key))
    );

    const { data, error } = await supabase
      .from('deals')
      .update({
        ...payload,
        updated_at: new Date().toISOString()
      })
      .in('id', ids)
      .select();

    if (error) throw error;
    return data;
  } catch (error) {
    if (isMissingColumnError(error)) {
      let payload = Object.fromEntries(
        Object.entries(updates).filter(([key]) => DEAL_COLUMNS.has(key))
      );
      const { data, error: legacyError } = await supabase
        .from('deals')
        .update({
          ...payload,
          updated_at: new Date().toISOString()
        })
        .in('id', ids)
        .select();

      if (!legacyError) return data;
    }

    console.error('Error bulk updating deals:', error);
    throw new Error('บันทึกดีลไม่ได้: ' + error.message);
  }
}

/**
 * Search deals - throws errors so react-query can catch them
 */
export async function searchDeals(query, filters = {}) {
  try {
    const userId = await getRequiredUserId();
    let builder = supabase.from('deals').select('*');

    // Text search
    if (query) {
      builder = builder.or(`title.ilike.%${query}%,company.ilike.%${query}%`);
    }

    // Stage filter
    if (filters.stage) {
      builder = builder.eq('stage', filters.stage);
    }

    // Assigned to filter
    if (filters.assigned_to) {
      builder = builder.eq('assigned_to', filters.assigned_to);
    }

    // Value range
    if (filters.minValue) {
      builder = builder.gte('value', filters.minValue);
    }
    if (filters.maxValue) {
      builder = builder.lte('value', filters.maxValue);
    }

    const { data, error } = await builder.order('created_at', { ascending: false });

    // Throw error instead of returning empty array
    if (error) throw error;
    return filterRowsByOwner('deals', data, userId);
  } catch (error) {
    if (isMissingColumnError(error)) {
      let builder = supabase.from('deals').select('*');

      if (query) {
        builder = builder.or(`title.ilike.%${query}%,company.ilike.%${query}%`);
      }
      if (filters.stage) {
        builder = builder.eq('stage', filters.stage);
      }
      if (filters.assigned_to) {
        builder = builder.eq('assigned_to', filters.assigned_to);
      }
      if (filters.minValue) {
        builder = builder.gte('value', filters.minValue);
      }
      if (filters.maxValue) {
        builder = builder.lte('value', filters.maxValue);
      }

      const { data, error: legacyError } = await builder.order('created_at', { ascending: false });
      if (!legacyError) return data || [];
    }

    console.error('Error searching deals:', error);
    // Throw error so react-query can catch it and display error message
    throw new Error('ค้นหาดีลไม่ได้: ' + error.message);
  }
}
