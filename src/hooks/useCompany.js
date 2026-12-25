import { useQuery } from '@tanstack/react-query';
import { fetchTeamCompany } from '../services/apiSettings';
import { useAuth } from './useAuth';
import { useSettings } from './useSettings';

/** The company printed on quotations: your own details, or the admin's when you have not filled any in. */
export function useCompany() {
  const { user } = useAuth();
  const { data: settings } = useSettings();
  const own = Boolean(settings?.company_name);
  const { data: team } = useQuery({
    queryKey: ['team_company', user?.id],
    queryFn: fetchTeamCompany,
    enabled: Boolean(user?.id) && Boolean(settings) && !own,
    staleTime: 10 * 60 * 1000,
  });
  const mine = settings?.company_profile || {};
  const shared = own ? null : team;
  // Two people using the same company must not issue the same number
  const initials = (user?.email || '').replace(/[^a-z]/gi, '').slice(0, 2).toUpperCase();
  return {
    name: settings?.company_name || shared?.company_name || '',
    profile: { ...shared?.company_profile, ...mine },
    shared: Boolean(shared),
    prefix: mine.quote_prefix || `${shared?.company_profile?.quote_prefix || 'QT'}${shared && !mine.quote_prefix ? initials : ''}`,
  };
}
