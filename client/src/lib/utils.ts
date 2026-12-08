import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export const rupees = (n: number) => `₹${n.toLocaleString('en-IN')}`;

export function timeAgo(date: string | Date) {
  const s = Math.round((Date.now() - new Date(date).getTime()) / 1000);
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d} d ago`;
  return formatDate(date);
}

export const formatDate = (date: string | Date) => new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export const formatDateTime = (date: string | Date) =>
  new Date(date).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export const initials = (name: string) =>
  name
    .replace(/^(Dr|Prof)\.?\s+/i, '')
    .replace(/\(.*?\)/g, '')
    .split(/\s+/)
    .filter((p) => /^[a-z]/i.test(p))
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

export const daysUntil = (isoDate: string) => Math.ceil((new Date(isoDate + 'T23:59:59').getTime() - Date.now()) / 86400000);

export const roleLabel: Record<string, string> = {
  student: 'Student',
  faculty: 'Faculty',
  admin: 'Admin',
  tpo: 'Placement Officer',
  cafe: 'Cafe Vendor',
};
