export type Role = 'student' | 'faculty' | 'admin' | 'tpo' | 'cafe';

export interface User {
  _id: string;
  fullName: string;
  email: string;
  role: Role;
  idNumber?: string;
  phone?: string;
  gender?: string;
  department?: string;
  branch?: string;
  semester?: number;
  graduationYear?: number;
  hostelName?: string;
  roomNo?: string;
  designation?: string;
  cabin?: string;
  focusAreas?: string;
  position?: string;
  cafeName?: string;
  address?: string;
  avatarUrl: string | null;
  favorites: string[];
  savedLocations: { id: string; label: string; address: string }[];
  activeLocationId?: string;
  manualStatus?: string;
  showTimetable?: boolean;
}

export interface MenuItem {
  _id: string;
  name: string;
  price: number;
  image: string;
  category?: string;
  veg?: boolean;
  cafeName: string;
  available: boolean;
  averageRating: number;
  totalRatings: number;
}

export interface Cafe {
  name: string;
  items: number;
  rating: number | null;
  image: string | null;
}

export type OrderStatus = 'Pending' | 'Accepted' | 'Preparing' | 'Ready' | 'Delivered' | 'Cancelled';

export interface Order {
  _id: string;
  studentId: string;
  studentName: string;
  items: { itemId: string; name: string; qty: number; price: number }[];
  total: number;
  cafeName: string;
  status: OrderStatus;
  paymentMethod: 'cash' | 'upi';
  phone?: string;
  location?: string;
  createdAt: string;
  updatedAt: string;
}

export type Department = 'Hostel' | 'Academic' | 'Mess';
export type ComplaintStatus = 'Pending' | 'In Progress' | 'Resolved' | 'Rejected';

export interface Complaint {
  _id: string;
  code: string;
  studentName: string;
  title: string;
  category: string;
  description: string;
  assignedTo: Department;
  status: ComplaintStatus;
  adminResponse: string;
  createdAt: string;
  updatedAt: string;
}

export type LeaveStatus = 'Pending' | 'Approved' | 'Rejected' | 'Returned';
export interface Leave {
  _id: string;
  studentName: string;
  idNumber?: string;
  roomNo?: string;
  hostelName?: string;
  leaveType: string;
  reason: string;
  fromDate: string;
  toDate: string;
  destination: string;
  parentContact: string;
  parentName?: string;
  studentPhone?: string;
  alternatePhone?: string;
  outTime?: string;
  semester?: number;
  branch?: string;
  messRebate?: { reason: string; from: string; to: string; days: number };
  status: LeaveStatus;
  adminComment?: string;
  actualReturnDate?: string;
  createdAt: string;
}

export interface Availability {
  status: 'Available' | 'In Class' | 'In Lab' | 'In Meeting' | 'Busy' | 'On Leave' | 'Unavailable' | 'Off Hours' | 'Hidden';
  detail?: string;
  period?: string | null;
  subject?: string;
  location?: string;
  until?: string;
}

export interface FacultyCard {
  _id: string;
  fullName: string;
  email: string;
  department: string;
  designation: string;
  cabin: string;
  focusAreas: string;
  avatarUrl: string | null;
  availability: Availability;
}

export interface Period {
  _id: string;
  period: string;
  start_time: string;
  end_time: string;
}

export interface Slot {
  _id?: string;
  day: string;
  period: string;
  subject: string;
  type: 'class' | 'lab' | 'meeting';
  location: string;
}

export interface Appointment {
  _id: string;
  facultyId: string;
  studentName: string;
  studentRoll?: string;
  day: string;
  period: string;
  reason: string;
  status: 'pending' | 'accepted' | 'declined';
  facultyNote?: string;
  requestedAt: string;
  faculty?: { fullName: string; cabin?: string };
}

export interface Drive {
  _id: string;
  company: string;
  role: string;
  package: string;
  deadline: string;
  location?: string;
  eligibility?: string;
  description?: string;
  applicants: number;
}

export interface Application {
  _id: string;
  driveId: string;
  company: string;
  role: string;
  skills: string;
  resumeUrl: string | null;
  studentDetails: Record<string, string | undefined>;
  status: 'Applied' | 'Shortlisted' | 'Selected' | 'Rejected';
  appliedAt: string;
}

export interface Alumnus {
  _id: string;
  name: string;
  batch: string;
  company: string;
  position?: string;
  linkedin?: string;
}

export interface PlacementStats {
  latestYear: number;
  offersThisYear: number;
  totalOffers: number;
  highestPackage: number;
  averagePackage: number;
  companiesVisited: number;
  yearly: { year: number; offers: number; average: number }[];
  branches: { branch: string; count: number }[];
  packageBands: { label: string; count: number }[];
  topCompanies: { company: string; offers: number; best: number }[];
}

export interface Clock {
  day: string;
  hhmm: string;
  minutes: number;
  date: string;
}
