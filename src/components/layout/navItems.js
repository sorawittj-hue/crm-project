import { BarChart3, Home, KanbanSquare, Settings, TrendingUp, Users, Wrench } from 'lucide-react';

export const NAV_GROUPS = [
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

export const NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);
