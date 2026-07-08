-- HMS GuryoMaamul Supabase Database Schema

-- 1. Users Table
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    role TEXT NOT NULL, -- 'Admin' | 'Manager' | 'Tenant'
    phone TEXT,
    password TEXT,
    biometric_enabled BOOLEAN DEFAULT FALSE,
    password_hint TEXT,
    two_factor_enabled BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW())
);

-- 2. Properties Table
CREATE TABLE IF NOT EXISTS properties (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT NOT NULL, -- 'Bac Weyne' | 'Bac Yare' | 'Villo' | 'Ganacsi' | 'Garaash' | 'Salaxa'
    location TEXT NOT NULL,
    status TEXT NOT NULL, -- 'Occupied' | 'Vacant'
    rooms_count TEXT NOT NULL,
    rent_amount NUMERIC NOT NULL DEFAULT 0,
    photos TEXT[] DEFAULT '{}',
    game_time TEXT, -- Specific to Salaxa
    teams TEXT[] DEFAULT '{}', -- Specific to Salaxa
    price_per_team NUMERIC, -- Specific to Salaxa
    is_match_active BOOLEAN DEFAULT FALSE, -- Specific to Salaxa
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW())
);

-- 3. Tenants Table
CREATE TABLE IF NOT EXISTS tenants (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL,
    property_id TEXT REFERENCES properties(id) ON DELETE SET NULL,
    rent_amount NUMERIC NOT NULL DEFAULT 0,
    start_date TEXT NOT NULL,
    status TEXT NOT NULL, -- 'Active' | 'Inactive'
    lease_contract TEXT,
    documents TEXT[] DEFAULT '{}',
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW())
);

-- 4. Payments Table
CREATE TABLE IF NOT EXISTS payments (
    id TEXT PRIMARY KEY,
    tenant_id TEXT REFERENCES tenants(id) ON DELETE SET NULL,
    tenant_name TEXT NOT NULL,
    property_id TEXT REFERENCES properties(id) ON DELETE SET NULL,
    property_name TEXT NOT NULL,
    amount NUMERIC NOT NULL DEFAULT 0,
    date TEXT NOT NULL,
    status TEXT NOT NULL, -- 'Paid' | 'Pending' | 'Overdue'
    billing_month TEXT NOT NULL,
    invoice_number TEXT NOT NULL,
    payment_method TEXT, -- 'Cash' | 'EVC Plus' | 'eDahab' | 'Jeeb'
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW())
);

-- 5. Expenses Table
CREATE TABLE IF NOT EXISTS expenses (
    id TEXT PRIMARY KEY,
    property_id TEXT REFERENCES properties(id) ON DELETE SET NULL,
    property_name TEXT NOT NULL,
    category TEXT NOT NULL, -- 'Electricity' | 'Water' | 'Internet' | 'Security' | 'Maintenance' | 'Other'
    amount NUMERIC NOT NULL DEFAULT 0,
    date TEXT NOT NULL,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW())
);

-- 6. Tasks Table
CREATE TABLE IF NOT EXISTS tasks (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    property_id TEXT REFERENCES properties(id) ON DELETE SET NULL,
    property_name TEXT NOT NULL,
    assigned_to_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    assigned_to_name TEXT NOT NULL,
    due_date TEXT NOT NULL,
    status TEXT NOT NULL, -- 'Pending' | 'In Progress' | 'Completed'
    priority TEXT NOT NULL, -- 'Low' | 'Medium' | 'High'
    description TEXT,
    photo_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW())
);

-- 7. Notifications Table
CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    date TEXT NOT NULL,
    read BOOLEAN DEFAULT FALSE,
    type TEXT NOT NULL, -- 'info' | 'warning' | 'success' | 'alert'
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW())
);

-- Row Level Security (RLS) - Disabled by default for easy local prototyping
-- Enable and configure as required for production deployment:
ALTER TABLE users DISABLE ROW LEVEL SECURITY;
ALTER TABLE properties DISABLE ROW LEVEL SECURITY;
ALTER TABLE tenants DISABLE ROW LEVEL SECURITY;
ALTER TABLE payments DISABLE ROW LEVEL SECURITY;
ALTER TABLE expenses DISABLE ROW LEVEL SECURITY;
ALTER TABLE tasks DISABLE ROW LEVEL SECURITY;
ALTER TABLE notifications DISABLE ROW LEVEL SECURITY;

-- Insert initial users (standard system profiles)
INSERT INTO users (id, name, email, role, phone, password, password_hint)
VALUES 
('usr-admin-1', 'Mohamed Abdi', 'mohamed@hms.com', 'Admin', '+252 61 555 1234', 'admin123', 'Standard system password starting with adm')
ON CONFLICT (id) DO NOTHING;

INSERT INTO users (id, name, email, role, phone, password, password_hint)
VALUES 
('usr-manager-1', 'Faduma Omar', 'faduma@hms.com', 'Manager', '+252 61 555 5678', 'manager123', 'Standard system password starting with man')
ON CONFLICT (id) DO NOTHING;

INSERT INTO users (id, name, email, role, phone, password, password_hint)
VALUES 
('usr-tenant-1', 'Ahmed Yasin', 'ahmed@hms.com', 'Tenant', '+252 63 444 9876', 'tenant123', 'Standard tenant password starting with ten')
ON CONFLICT (id) DO NOTHING;

INSERT INTO users (id, name, email, role, phone, password, password_hint)
VALUES 
('usr-tenant-2', 'Halima Ali', 'halima@hms.com', 'Tenant', '+252 63 444 1122', 'tenant123', 'Standard tenant password starting with ten')
ON CONFLICT (id) DO NOTHING;
