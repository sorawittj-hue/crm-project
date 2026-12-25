import { BarChart3, Home, KanbanSquare, Settings, TrendingUp, Trophy, Users, Wrench } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useMyProfile } from '../../hooks/useUserProfiles';

const NAV_GROUPS = [
  {
    label: 'ทำงาน',
    items: [
      { to: '/command', icon: Home, label: 'วันนี้' },
      { to: '/pipeline', icon: KanbanSquare, label: 'ดีล' },
      { to: '/customers', icon: Users, label: 'ลูกค้า' },
    ],
  },
  {
    label: 'วัดผล',
    items: [
      { to: '/sales', icon: TrendingUp, label: 'ยอดขาย' },
      { to: '/analytics', icon: BarChart3, label: 'รายงาน' },
      { to: '/team', icon: Trophy, label: 'ทีมขาย', adminOnly: true },
    ],
  },
  {
    label: 'อื่น ๆ',
    items: [
      { to: '/tools', icon: Wrench, label: 'เครื่องมือ' },
      { to: '/settings', icon: Settings, label: 'ตั้งค่า' },
    ],
  },
];

/** The menu for the signed-in person: admins also get the team page. */
export function useNavGroups() {
  const { user } = useAuth();
  const { data: profile } = useMyProfile(user?.id);
  const isAdmin = profile?.role === 'admin';
  return NAV_GROUPS.map((group) => ({ ...group, items: group.items.filter((item) => isAdmin || !item.adminOnly) }));
}

export const useNavItems = () => useNavGroups().flatMap((group) => group.items);
