import { User, Property, Tenant, Payment, Expense, MaintenanceTask, AppNotification } from './types';

export const INITIAL_USERS: User[] = [
  {
    id: 'usr-admin-1',
    name: 'Mohamed Abdi',
    email: 'mohamed@hms.com',
    role: 'Admin',
    phone: '+252 61 555 1234',
    password: 'admin123',
    passwordHint: 'Standard system password starting with adm'
  },
  {
    id: 'usr-manager-1',
    name: 'Faduma Omar',
    email: 'faduma@hms.com',
    role: 'Manager',
    phone: '+252 61 555 5678',
    password: 'manager123',
    passwordHint: 'Standard system password starting with man'
  },
  {
    id: 'usr-tenant-1',
    name: 'Ahmed Yasin',
    email: 'ahmed@hms.com',
    role: 'Tenant',
    phone: '+252 63 444 9876',
    password: 'tenant123',
    passwordHint: 'Standard tenant password starting with ten'
  },
  {
    id: 'usr-tenant-2',
    name: 'Halima Ali',
    email: 'halima@hms.com',
    role: 'Tenant',
    phone: '+252 63 444 1122',
    password: 'tenant123',
    passwordHint: 'Standard tenant password starting with ten'
  }
];

export const INITIAL_PROPERTIES: Property[] = [];

export const INITIAL_TENANTS: Tenant[] = [];

export const INITIAL_PAYMENTS: Payment[] = [];

export const INITIAL_EXPENSES: Expense[] = [];

export const INITIAL_TASKS: MaintenanceTask[] = [];

export const INITIAL_NOTIFICATIONS: AppNotification[] = [];
