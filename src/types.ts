export type UserRole = 'Admin' | 'Manager' | 'Tenant';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  phone?: string;
  password?: string;
  biometricEnabled?: boolean;
  passwordHint?: string;
  twoFactorEnabled?: boolean;
}

export type PropertyType = 'Bac Weyne' | 'Bac Yare' | 'Villo' | 'Ganacsi' | 'Garaash' | 'Salaxa';
export type PropertyStatus = 'Occupied' | 'Vacant';

export interface Property {
  id: string;
  name: string;
  type: PropertyType;
  location: string;
  status: PropertyStatus;
  roomsCount: string | number;
  rentAmount: number;
  photos?: string[];
  gameTime?: string; // e.g. "17:00 - 18:00" (Waqtiga ciyaarta laso galo)
  teams?: string[]; // Registered teams
  pricePerTeam?: number; // Qiimaha halkii koox
  isMatchActive?: boolean; // Miyaa lagu jiraa (Match in progress)
}

export interface Tenant {
  id: string;
  name: string;
  email: string;
  phone: string;
  propertyId: string;
  rentAmount: number;
  startDate: string;
  status: 'Active' | 'Inactive';
  leaseContract?: string; // e.g. "12-Month Lease Agreement"
  documents?: string[]; // list of doc names/files
  notes?: string;
}

export type PaymentStatus = 'Paid' | 'Pending' | 'Overdue';
export type PaymentMethod = 'Cash' | 'EVC Plus' | 'eDahab' | 'Jeeb';

export interface Payment {
  id: string;
  tenantId: string;
  tenantName: string;
  propertyId: string;
  propertyName: string;
  amount: number;
  date: string;
  status: PaymentStatus;
  billingMonth: string; // e.g., "June 2026"
  invoiceNumber: string; // e.g., "INV-2026-001"
  paymentMethod?: PaymentMethod;
}

export interface Expense {
  id: string;
  propertyId: string;
  propertyName: string;
  category: 'Electricity' | 'Water' | 'Internet' | 'Security' | 'Maintenance' | 'Other';
  amount: number;
  date: string;
  description: string;
}

export type TaskStatus = 'Pending' | 'In Progress' | 'Completed';
export type TaskPriority = 'Low' | 'Medium' | 'High';

export interface MaintenanceTask {
  id: string;
  title: string;
  propertyId: string;
  propertyName: string;
  assignedToId: string;
  assignedToName: string;
  dueDate: string;
  status: TaskStatus;
  priority: TaskPriority;
  description: string;
  photoUrl?: string;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  date: string;
  read: boolean;
  type: 'info' | 'warning' | 'success' | 'alert';
}
