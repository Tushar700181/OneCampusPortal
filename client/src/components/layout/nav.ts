import { CalendarClock, ChefHat, ClipboardList, Coffee, GraduationCap, Home, LayoutGrid, Map, MessageSquareWarning, Plane, ReceiptText, Settings2, Users, type LucideIcon } from 'lucide-react';
import type { Role } from '@/lib/types';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  roles?: Role[];
}

export const NAV: NavItem[] = [
  { to: '/app', label: 'Home', icon: Home },
  { to: '/app/cafe', label: 'Order food', icon: Coffee, roles: ['student', 'faculty', 'admin', 'tpo'] },
  { to: '/app/orders', label: 'My orders', icon: ReceiptText, roles: ['student', 'faculty', 'admin', 'tpo'] },
  { to: '/app/vendor', label: 'Live orders', icon: ChefHat, roles: ['cafe'] },
  { to: '/app/vendor/menu', label: 'Menu', icon: ClipboardList, roles: ['cafe'] },
  { to: '/app/faculty', label: 'Faculty', icon: Users, roles: ['student', 'faculty', 'admin', 'tpo'] },
  { to: '/app/my-schedule', label: 'My schedule', icon: CalendarClock, roles: ['faculty'] },
  { to: '/app/complaints', label: 'Complaints', icon: MessageSquareWarning, roles: ['student', 'faculty', 'admin'] },
  { to: '/app/leaves', label: 'Hostel leave', icon: Plane, roles: ['student', 'admin'] },
  { to: '/app/placements', label: 'Placements', icon: GraduationCap, roles: ['student', 'tpo', 'admin', 'faculty'] },
  { to: '/app/admin', label: 'Administration', icon: Settings2, roles: ['admin'] },
  { to: '/app/admin/timetable', label: 'Timetables', icon: LayoutGrid, roles: ['admin'] },
  { to: '/app/map', label: 'Campus map', icon: Map },
];

export const navFor = (role: Role) => NAV.filter((n) => !n.roles || n.roles.includes(role));

