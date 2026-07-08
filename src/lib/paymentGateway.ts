// ─── HMS Payment Gateway Client ────────────────────────────────────────────
// Unified frontend client for all Somali payment gateways.
// Routes requests through /api/payments/* on the Express server (server.ts),
// which handles real API calls when credentials are configured, or returns
// a realistic simulation when they are not.

export type GatewayType = 'EVC' | 'ZAAD' | 'EDAHAB' | 'CASH';

export interface GatewayMeta {
  id: GatewayType;
  label: string;
  labelSo: string;
  color: string;
  bgColor: string;
  borderColor: string;
  emoji: string;
  description: string;
  descriptionSo: string;
  phonePrefix: string;
}

export const GATEWAYS: GatewayMeta[] = [
  {
    id: 'EVC',
    label: 'EVC Plus',
    labelSo: 'EVC Plus (Hormuud)',
    color: 'text-orange-700',
    bgColor: 'bg-orange-50 dark:bg-orange-900/20',
    borderColor: 'border-orange-200 dark:border-orange-800/30',
    emoji: '🟠',
    description: 'Hormuud EVC Plus — Push to phone',
    descriptionSo: 'EVC Plus waxay u diraysaa codsiga taleefankaaga',
    phonePrefix: '061',
  },
  {
    id: 'ZAAD',
    label: 'ZAAD',
    labelSo: 'Zaad (Telesom)',
    color: 'text-blue-700',
    bgColor: 'bg-blue-50 dark:bg-blue-900/20',
    borderColor: 'border-blue-200 dark:border-blue-800/30',
    emoji: '🔵',
    description: 'Telesom ZAAD — Push to phone',
    descriptionSo: 'Zaad waxay u diraysaa codsiga taleefankaaga',
    phonePrefix: '063',
  },
  {
    id: 'EDAHAB',
    label: 'eDahab',
    labelSo: 'eDahab (Dahabshiil)',
    color: 'text-yellow-700',
    bgColor: 'bg-yellow-50 dark:bg-yellow-900/20',
    borderColor: 'border-yellow-200 dark:border-yellow-800/30',
    emoji: '🟡',
    description: 'Dahabshiil eDahab — Push to app',
    descriptionSo: 'eDahab waxay u diraysaa codsiga app-kaaga',
    phonePrefix: '065',
  },
  {
    id: 'CASH',
    label: 'Cash',
    labelSo: 'Lacag Caddaan',
    color: 'text-emerald-700',
    bgColor: 'bg-emerald-50 dark:bg-emerald-900/20',
    borderColor: 'border-emerald-200 dark:border-emerald-800/30',
    emoji: '💵',
    description: 'Cash payment — Record manually',
    descriptionSo: 'Lacagta caddaanka ah — Gacanta ku bixinta',
    phonePrefix: '',
  },
];

export function getGateway(id: GatewayType): GatewayMeta {
  return GATEWAYS.find(g => g.id === id) || GATEWAYS[0];
}

// ─── API Response Types ────────────────────────────────────────────────────

export interface InitiateResponse {
  transactionId: string;
  status: 'PENDING' | 'FAILED';
  message: string;
  simulated: boolean;
  error?: string;
}

export interface VerifyResponse {
  success: boolean;
  status: 'APPROVED' | 'PENDING' | 'FAILED';
  receipt?: {
    transactionId: string;
    gateway: string;
    timestamp: string;
    [key: string]: any;
  };
  simulated?: boolean;
  message?: string;
  error?: string;
}

// ─── Gateway Client Functions ──────────────────────────────────────────────

/**
 * Initiates a payment — sends USSD push to the customer's phone.
 * Returns a transactionId that can be used to verify the payment later.
 */
export async function initiatePayment(opts: {
  gateway: GatewayType;
  phone: string;
  amount: number;
  reference: string;
}): Promise<InitiateResponse> {
  if (opts.gateway === 'CASH') {
    // Cash doesn't need a push — auto-approve with a local transaction ID
    return {
      transactionId: `CASH-${Date.now()}`,
      status: 'PENDING',
      message: 'Cash payment — confirm receipt manually.',
      simulated: true,
    };
  }

  try {
    const res = await fetch('/api/payments/initiate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        gateway: opts.gateway,
        phone: opts.phone,
        amount: opts.amount,
        reference: opts.reference,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      return { transactionId: '', status: 'FAILED', message: data.error || 'Gateway error', simulated: false };
    }
    return data as InitiateResponse;
  } catch (err: any) {
    return { transactionId: '', status: 'FAILED', message: err.message || 'Network error', simulated: false };
  }
}

/**
 * Verifies a payment transaction.
 * For USSD gateways: pass the PIN the customer entered.
 * For webhook-based gateways: poll until status changes.
 */
export async function verifyPayment(opts: {
  gateway: GatewayType;
  transactionId: string;
  pin?: string;
}): Promise<VerifyResponse> {
  if (opts.gateway === 'CASH') {
    // Cash payments are verified manually — always return approved
    return {
      success: true,
      status: 'APPROVED',
      receipt: {
        transactionId: opts.transactionId,
        gateway: 'CASH',
        timestamp: new Date().toISOString(),
        message: 'Cash received manually',
      },
      simulated: true,
    };
  }

  try {
    const res = await fetch('/api/payments/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        gateway: opts.gateway,
        transactionId: opts.transactionId,
        pin: opts.pin,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      return { success: false, status: 'FAILED', error: data.error || 'Verification failed' };
    }
    return data as VerifyResponse;
  } catch (err: any) {
    return { success: false, status: 'FAILED', error: err.message || 'Network error' };
  }
}

/**
 * Polls a transaction for up to maxWaitMs milliseconds at intervalMs intervals.
 * Resolves as soon as the transaction is APPROVED or FAILED.
 * Used for webhook-based gateways that confirm async via POST.
 */
export async function pollPaymentStatus(opts: {
  gateway: GatewayType;
  transactionId: string;
  intervalMs?: number;
  maxWaitMs?: number;
}): Promise<VerifyResponse> {
  const { gateway, transactionId, intervalMs = 3000, maxWaitMs = 60000 } = opts;
  const deadline = Date.now() + maxWaitMs;

  while (Date.now() < deadline) {
    const result = await verifyPayment({ gateway, transactionId });
    if (result.status === 'APPROVED' || result.status === 'FAILED') {
      return result;
    }
    await new Promise(resolve => setTimeout(resolve, intervalMs));
  }

  return { success: false, status: 'FAILED', error: 'Payment timed out after 60 seconds.' };
}

/**
 * Returns a human-readable log message based on gateway and step.
 */
export function getGatewayLog(gateway: GatewayType, step: string, lang: 'en' | 'so'): string {
  const logs: Record<string, Record<string, string>> = {
    initiating: {
      en: `Connecting to ${getGateway(gateway).label} payment network...`,
      so: `Xiriirka ${getGateway(gateway).labelSo} shabakadda lacag-bixinta...`,
    },
    ussd_sent: {
      en: 'USSD push sent to customer phone. Waiting for PIN confirmation...',
      so: 'Codsiga USSD waa la diray taleefanka macaamilka. Sugaya xaqiijinta PIN...',
    },
    verifying: {
      en: 'Verifying PIN with gateway server...',
      so: 'PIN-ka la xaqiijinayaa servarka gateway-ga...',
    },
    approved: {
      en: '✅ Payment APPROVED by gateway!',
      so: '✅ Lacag-bixinta waa la OGOLAADAY gateway-ga!',
    },
    syncing: {
      en: 'Syncing payment record to HMS database...',
      so: 'Diiwaanka lacag-bixinta HMS database-ka ayaa la la-tashanayaa...',
    },
    done: {
      en: '✅ Payment complete. Receipt generated.',
      so: '✅ Lacag-bixinta dhamaatay. Rasiidka waa la sameeyay.',
    },
    failed: {
      en: '❌ Payment failed. Please try again.',
      so: '❌ Lacag-bixinta wey fashilantay. Fadlan mar kale isku day.',
    },
    timeout: {
      en: '⏱ Payment timed out. No response from gateway.',
      so: '⏱ Lacag-bixintu waqtigeeda dhamaatay. Gateway-ka kuma jawabin.',
    },
  };
  return logs[step]?.[lang] || step;
}
