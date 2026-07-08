// Utility functions for Home Management System

// Format currency
export function formatCurrency(amount: number, currency: 'USD' | 'SOS' = 'USD'): string {
  if (currency === 'SOS') {
    // 1 USD = approx 25,000 SOS (or custom conversion)
    return `${(amount * 25000).toLocaleString()} SOS`;
  }
  return `$${amount.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

// Generate a random unique ID
export function generateId(prefix: string = 'id'): string {
  return `${prefix}-${Math.random().toString(36).substring(2, 9)}`;
}

// Generate formatted Invoice Number
export function generateInvoiceNumber(): string {
  const year = new Date().getFullYear();
  const rand = Math.floor(100 + Math.random() * 900);
  return `INV-${year}-${rand}`;
}

// Get month list for billing dropdown
export function getBillingMonths(): string[] {
  return [
    'January 2026', 'February 2026', 'March 2026', 'April 2026', 'May 2026', 'June 2026',
    'July 2026', 'August 2026', 'September 2026', 'October 2026', 'November 2026', 'December 2026'
  ];
}

// Save to LocalStorage helper
export function saveToStorage<T>(key: string, data: T): void {
  try {
    localStorage.setItem(`hms_${key}`, JSON.stringify(data));
  } catch (e) {
    console.error('Failed to save to localStorage:', e);
  }
}

// Load from LocalStorage helper
export function loadFromStorage<T>(key: string, defaultValue: T): T {
  try {
    const item = localStorage.getItem(`hms_${key}`);
    return item ? JSON.parse(item) : defaultValue;
  } catch (e) {
    console.error('Failed to load from localStorage:', e);
    return defaultValue;
  }
}
