import type { ObjectId } from 'mongodb';

export const ROLES = ['student', 'faculty', 'admin', 'tpo', 'cafe'] as const;
export type Role = (typeof ROLES)[number];

export const ADMIN_DEPARTMENTS = ['Hostel', 'Academic', 'Mess'] as const;
export type AdminDepartment = (typeof ADMIN_DEPARTMENTS)[number];

export interface SavedLocation {
  id: string;
  label: string;
  address: string;
}

export interface UserDoc {
  _id: ObjectId;
  fullName: string;
  email: string;
  password?: string;
  role: Role;
  idNumber?: string;
  phone?: string;
  gender?: string;
  dob?: Date | null;
  address?: string;
  department?: string;
  branch?: string;
  semester?: number;
  graduationYear?: number | null;
  roomNo?: string;
  hostelName?: string;
  cadre?: string;
  designation?: string;
  focusAreas?: string;
  cabin?: string;
  position?: string;
  cafeName?: string;
  avatarId?: ObjectId;
  favorites?: ObjectId[];
  savedLocations?: SavedLocation[];
  activeLocationId?: string;
  manualStatus?: string;
  showTimetable?: boolean;
  isActivated?: boolean;
  status?: 'active' | 'graduated';
  createdAt: Date;
  updatedAt: Date;
}

export interface Rating {
  userId: ObjectId;
  rating: number;
  comment: string;
  date: Date;
}

export interface MenuItemDoc {
  _id: ObjectId;
  name: string;
  price: number;
  image: string;
  category?: string;
  veg?: boolean;
  cafeName: string;
  available: boolean;
  ratings: Rating[];
  averageRating: number;
  totalRatings: number;
  createdAt: Date;
}

export const ORDER_STATUSES = ['Pending', 'Accepted', 'Preparing', 'Ready', 'Delivered', 'Cancelled'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export interface OrderDoc {
  _id: ObjectId;
  studentId: ObjectId;
  studentName: string;
  items: { itemId: ObjectId; name: string; qty: number; price: number }[];
  total: number;
  cafeName: string;
  status: OrderStatus;
  paymentMethod: 'cash' | 'upi';
  phone?: string;
  location?: string;
  createdAt: Date;
  updatedAt: Date;
}

export const COMPLAINT_STATUSES = ['Pending', 'In Progress', 'Resolved', 'Rejected'] as const;
export interface ComplaintDoc {
  _id: ObjectId;
  code: string;
  studentId: ObjectId;
  studentName: string;
  requesterRole: Role;
  title: string;
  category: string;
  description: string;
  assignedTo: AdminDepartment;
  status: (typeof COMPLAINT_STATUSES)[number];
  adminResponse: string;
  createdAt: Date;
  updatedAt: Date;
}

export const LEAVE_STATUSES = ['Pending', 'Approved', 'Rejected', 'Returned'] as const;
export interface LeaveDoc {
  _id: ObjectId;
  userId: ObjectId;
  studentName: string;
  idNumber?: string;
  roomNo?: string;
  hostelName?: string;
  leaveType: string;
  reason: string;
  fromDate: Date;
  toDate: Date;
  destination: string;
  parentContact: string;
  parentName?: string;
  studentPhone?: string;
  alternatePhone?: string;
  outTime?: string;
  semester?: number;
  branch?: string;
  messRebate?: { reason: string; from: Date; to: Date; days: number };
  status: (typeof LEAVE_STATUSES)[number];
  adminComment?: string;
  actualReturnDate?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface DriveDoc {
  _id: ObjectId;
  company: string;
  role: string;
  package: string;
  deadline: string; // YYYY-MM-DD
  location?: string;
  eligibility?: string;
  description?: string;
  createdAt: Date;
}

export interface ApplicationDoc {
  _id: ObjectId;
  userId: ObjectId;
  driveId: ObjectId;
  company: string;
  role: string;
  skills: string;
  resumeId?: ObjectId;
  studentDetails: Record<string, string | undefined>;
  status: 'Applied' | 'Shortlisted' | 'Selected' | 'Rejected';
  appliedAt: Date;
}

export interface AlumniDoc {
  _id: ObjectId;
  name: string;
  batch: string;
  company: string;
  position?: string;
  linkedin?: string;
  createdAt: Date;
}

export interface PastOfferDoc {
  _id: ObjectId;
  name?: string;
  company: string;
  branch: string;
  year: number;
  package: string;
  packageNum: number;
  createdAt: Date;
}

export interface PeriodDoc {
  _id: ObjectId;
  period: string;
  start_time: string;
  end_time: string;
}

export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
export interface SlotDoc {
  _id: ObjectId;
  facultyId: ObjectId;
  day: (typeof DAYS)[number];
  period: string;
  subject: string;
  type: 'class' | 'lab' | 'meeting';
  location: string;
  updatedAt: Date;
}

export interface PersonalBlockDoc {
  _id: ObjectId;
  facultyId: ObjectId;
  day: string;
  start: string;
  end: string;
  reason: string;
  createdAt: Date;
}

export interface AppointmentDoc {
  _id: ObjectId;
  facultyId: ObjectId;
  studentId: ObjectId;
  studentName: string;
  studentRoll?: string;
  day: string;
  period: string;
  reason: string;
  status: 'pending' | 'accepted' | 'declined';
  facultyNote?: string;
  requestedAt: Date;
  updatedAt: Date;
}
