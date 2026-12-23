const key = (text) => String(text || '').trim().toLowerCase();

/** The customer whose company or name matches what was typed. */
export function findCustomer(customers, name) {
  const wanted = key(name);
  return wanted ? customers.find((c) => key(c.company) === wanted || key(c.name) === wanted) : undefined;
}
