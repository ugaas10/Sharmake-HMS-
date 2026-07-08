import React, { useState, useEffect } from 'react';
import { initiatePayment, verifyPayment, getGatewayLog, GATEWAYS, type GatewayType } from '../lib/paymentGateway';
import { 
  Receipt, 
  Search, 
  Plus, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  Printer, 
  Download, 
  X,
  FileText,
  User,
  Building,
  CalendarDays,
  CreditCard,
  Trash2,
  Layers,
  Settings,
  Check,
  CheckSquare,
  Square,
  Play,
  AlertCircle,
  QrCode,
  Home,
  Sparkles,
  Smartphone
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { TRANSLATIONS, Language } from '../translations';
import { Payment, PaymentStatus, PaymentMethod, Tenant, Property, UserRole } from '../types';
import { formatCurrency, generateId, generateInvoiceNumber, getBillingMonths } from '../utils';

interface RentPageProps {
  currentLanguage: Language;
  currentRole: UserRole;
  payments: Payment[];
  tenants: Tenant[];
  properties: Property[];
  onAddPayment: (payment: Payment) => void;
  onAddPayments?: (payments: Payment[]) => void;
  onUpdatePaymentStatus: (id: string, status: PaymentStatus) => void;
  onDeletePayment: (id: string) => void;
}

export default function RentPage({
  currentLanguage,
  currentRole,
  payments,
  tenants,
  properties,
  onAddPayment,
  onAddPayments,
  onUpdatePaymentStatus,
  onDeletePayment
}: RentPageProps) {
  const t = TRANSLATIONS[currentLanguage];
  const isTenant = currentRole === 'Tenant';
  const isManager = currentRole === 'Manager';

  // Active Simulated Tenant
  const [activeTenantName, setActiveTenantName] = useState('Ahmed Yasin');

  // Filters state
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<PaymentStatus | 'All'>('All');
  const [filterMonth, setFilterMonth] = useState<string>('All');

  // Modal State
  const [isRecordModalOpen, setIsRecordModalOpen] = useState(false);
  const [invoiceModalPayment, setInvoiceModalPayment] = useState<Payment | null>(null);
  const [qrModalPayment, setQrModalPayment] = useState<Payment | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // Mobile Payment Gateway States
  const [selectedPaymentForGateway, setSelectedPaymentForGateway] = useState<Payment | null>(null);
  const [paymentGatewayStep, setPaymentGatewayStep] = useState<'select' | 'ussd' | 'processing' | 'success'>('select');
  const [selectedMethod, setSelectedMethod] = useState<GatewayType>('EVC');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [paymentPin, setPaymentPin] = useState('');
  const [gatewayError, setGatewayError] = useState<string | null>(null);
  const [processingLogs, setProcessingLogs] = useState<string[]>([]);
  const [currentTransactionId, setCurrentTransactionId] = useState<string>('');
  const [isSimulated, setIsSimulated] = useState<boolean>(true);

  const handleOpenGateway = (pay: Payment) => {
    setSelectedPaymentForGateway(pay);
    setPaymentGatewayStep('select');
    setSelectedMethod('EVC');
    
    // Attempt to pre-fill the tenant phone number
    const tenantObj = tenants.find(t => t.id === pay.tenantId);
    if (tenantObj && tenantObj.phone) {
      const digits = tenantObj.phone.replace(/\D/g, '');
      if (digits.startsWith('252') && digits.length >= 12) {
        setPhoneNumber(digits.slice(3));
      } else if (digits.length >= 9) {
        setPhoneNumber(digits.slice(-9));
      } else {
        setPhoneNumber(digits);
      }
    } else {
      setPhoneNumber('');
    }
    setPaymentPin('');
    setGatewayError(null);
  };

  // Deep-linking: check if a payment ID is in the query parameters on load
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const payId = params.get('pay_id') || params.get('payInvoiceId');
    if (payId) {
      const matchedPayment = payments.find(p => p.id === payId);
      if (matchedPayment) {
        if (matchedPayment.status !== 'Paid') {
          handleOpenGateway(matchedPayment);
        } else {
          setInvoiceModalPayment(matchedPayment);
        }
        // Clean up the URL search params so it doesn't trigger on every mount/refresh
        const newUrl = window.location.pathname;
        window.history.replaceState({}, document.title, newUrl);
      }
    }
  }, [payments]);

  const handleTriggerUssdPush = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedMethod !== 'CASH' && (!phoneNumber || phoneNumber.length < 9)) {
      setGatewayError(currentLanguage === 'so' ? 'Fadlan geli lambar telefoon oo sax ah (9 god)' : 'Please enter a valid 9-digit phone number');
      return;
    }
    setGatewayError(null);
    setPaymentGatewayStep('processing');
    setProcessingLogs([getGatewayLog(selectedMethod, 'initiating', currentLanguage)]);

    const reference = selectedPaymentForGateway?.invoiceNumber || `HMS-${Date.now()}`;
    const result = await initiatePayment({
      gateway: selectedMethod,
      phone: phoneNumber,
      amount: selectedPaymentForGateway?.amount || 0,
      reference,
    });

    if (result.status === 'FAILED' || !result.transactionId) {
      setGatewayError(result.message || 'Payment initiation failed');
      setPaymentGatewayStep('select');
      return;
    }

    setCurrentTransactionId(result.transactionId);
    setIsSimulated(result.simulated);
    setProcessingLogs(prev => [...prev, getGatewayLog(selectedMethod, 'ussd_sent', currentLanguage)]);

    if (selectedMethod === 'CASH') {
      // Cash: auto-approve immediately
      setTimeout(() => {
        if (selectedPaymentForGateway) onUpdatePaymentStatus(selectedPaymentForGateway.id, 'Paid');
        setProcessingLogs(prev => [...prev, getGatewayLog('CASH', 'approved', currentLanguage), getGatewayLog('CASH', 'done', currentLanguage)]);
        setPaymentGatewayStep('success');
      }, 1200);
    } else {
      // USSD gateways: show PIN entry
      setPaymentGatewayStep('ussd');
      setPaymentPin('');
    }
  };

  const handleConfirmPaymentPin = async () => {
    if (!paymentPin || paymentPin.length < 4) {
      alert(currentLanguage === 'so' ? 'Fadlan geli PIN-kaaga oo dhamaystiran!' : 'Please enter your complete PIN!');
      return;
    }

    setPaymentGatewayStep('processing');
    setProcessingLogs([getGatewayLog(selectedMethod, 'verifying', currentLanguage)]);

    const result = await verifyPayment({
      gateway: selectedMethod,
      transactionId: currentTransactionId,
      pin: paymentPin,
    });

    if (result.success && result.status === 'APPROVED') {
      setProcessingLogs(prev => [...prev,
        getGatewayLog(selectedMethod, 'approved', currentLanguage),
        getGatewayLog(selectedMethod, 'syncing', currentLanguage)
      ]);
      setTimeout(() => {
        if (selectedPaymentForGateway) onUpdatePaymentStatus(selectedPaymentForGateway.id, 'Paid');
        setProcessingLogs(prev => [...prev, getGatewayLog(selectedMethod, 'done', currentLanguage)]);
        setPaymentGatewayStep('success');
      }, 800);
    } else {
      setProcessingLogs(prev => [...prev, getGatewayLog(selectedMethod, 'failed', currentLanguage)]);
      setTimeout(() => {
        setGatewayError(result.error || result.message || (currentLanguage === 'so' ? 'Lacag-bixintu wey fashilantay.' : 'Payment failed. Please try again.'));
        setPaymentGatewayStep('select');
      }, 1200);
    }
  };


  // Batch process states
  const [isBatchModalOpen, setIsBatchModalOpen] = useState(false);
  const [batchTab, setBatchTab] = useState<'generate' | 'invoices'>('generate');
  const [batchBillingMonth, setBatchBillingMonth] = useState<string>(getBillingMonths()[5]); // June 2026 default
  const [selectedBatchInvoices, setSelectedBatchInvoices] = useState<string[]>([]);
  const [isBatchPrinting, setIsBatchPrinting] = useState(false);

  // Record Form States
  const [formTenantId, setFormTenantId] = useState('');
  const [formAmount, setFormAmount] = useState(0);
  const [formTenantError, setFormTenantError] = useState(false);
  const [formMonth, setFormMonth] = useState(getBillingMonths()[5]); // Defaults to June 2026
  const [formStatus, setFormStatus] = useState<PaymentStatus>('Paid');
  const [formDate, setFormDate] = useState('2026-06-28');
  const [formMethod, setFormMethod] = useState<PaymentMethod>('Cash');

  // Handle Select Tenant: Auto-fill rent amount
  const handleTenantChange = (tenantId: string) => {
    setFormTenantId(tenantId);
    const tenant = tenants.find(t => t.id === tenantId);
    if (tenant) {
      setFormAmount(tenant.rentAmount);
    }
  };

  // Handle Record Payment
  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTenantId) {
      setFormTenantError(true);
      return;
    }
    setFormTenantError(false);
    if (formAmount <= 0) return;

    const tenant = tenants.find(t => t.id === formTenantId);
    const property = properties.find(p => p.id === tenant?.propertyId);

    if (tenant && property) {
      onAddPayment({
        id: generateId('pay'),
        tenantId: tenant.id,
        tenantName: tenant.name,
        propertyId: property.id,
        propertyName: property.name,
        amount: formAmount,
        date: formDate,
        status: formStatus,
        billingMonth: formMonth,
        invoiceNumber: generateInvoiceNumber(),
        paymentMethod: formMethod
      });
      setIsRecordModalOpen(false);
    }
  };

  // Filter payments list
  // If user is tenant, only show payments belonging to the active simulated tenant
  const filteredPayments = payments.filter(pay => {
    if (isTenant && pay.tenantName !== activeTenantName) {
      return false;
    }
    const matchesSearch = pay.tenantName.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          pay.propertyName.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          pay.invoiceNumber.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = filterStatus === 'All' || pay.status === filterStatus;
    const matchesMonth = filterMonth === 'All' || pay.billingMonth === filterMonth;
    return matchesSearch && matchesStatus && matchesMonth;
  });

  // Calculate summary metrics based on filteredPayments
  const totalCollected = filteredPayments
    .filter(p => p.status === 'Paid')
    .reduce((sum, p) => sum + p.amount, 0);

  const totalPending = filteredPayments
    .filter(p => p.status === 'Pending')
    .reduce((sum, p) => sum + p.amount, 0);

  const totalOverdue = filteredPayments
    .filter(p => p.status === 'Overdue')
    .reduce((sum, p) => sum + p.amount, 0);

  const pendingBalance = totalPending + totalOverdue;
  const totalBilled = totalCollected + pendingBalance;
  const collectionRate = totalBilled > 0 ? Math.round((totalCollected / totalBilled) * 100) : 0;

  const exportToCSV = () => {
    // CSV headers
    const headers = [
      currentLanguage === 'so' ? 'Lambar-ka Invois-ka' : 'Invoice Number',
      currentLanguage === 'so' ? 'Magaca Kiraystaha' : 'Tenant Name',
      currentLanguage === 'so' ? 'Magaca Guriga' : 'Property Name',
      currentLanguage === 'so' ? 'Bisha Biilka' : 'Billing Month',
      currentLanguage === 'so' ? 'Cadadka' : 'Amount',
      currentLanguage === 'so' ? 'Taariikhda' : 'Date',
      currentLanguage === 'so' ? 'Xaaladda' : 'Status'
    ];

    // Map through filteredPayments to format rows
    const rows = filteredPayments.map(pay => [
      pay.invoiceNumber,
      pay.tenantName,
      pay.propertyName,
      pay.billingMonth,
      pay.amount.toString(),
      pay.date,
      pay.status
    ]);

    // Build the CSV string
    const csvContent = [
      headers.map(h => `"${h.replace(/"/g, '""')}"`).join(','),
      ...rows.map(row => row.map(val => `"${val.replace(/"/g, '""')}"`).join(','))
    ].join('\n');

    // Create a blob and trigger download
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `rent_payments_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // -------------------------------------------------------------------------
  // BATCH PROCESS HELPERS
  // -------------------------------------------------------------------------
  // Filter active tenants that don't have a recorded payment in payments for the batchBillingMonth
  const tenantsWithoutBill = tenants.filter(tenant => {
    if (tenant.status !== 'Active') return false;
    const hasRecord = payments.some(p => p.tenantId === tenant.id && p.billingMonth === batchBillingMonth);
    return !hasRecord;
  });

  // Filter existing payments with 'Pending' status (all months)
  const pendingPaymentsForBatch = payments.filter(p => p.status === 'Pending');

  // Handle batch generation
  const handleBatchGenerateInvoices = () => {
    if (tenantsWithoutBill.length === 0) return;
    
    const newBills: Payment[] = tenantsWithoutBill.map(tenant => {
      const property = properties.find(p => p.id === tenant.propertyId);
      return {
        id: generateId('pay'),
        tenantId: tenant.id,
        tenantName: tenant.name,
        propertyId: tenant.propertyId,
        propertyName: property?.name || 'Unknown Property',
        amount: tenant.rentAmount,
        date: new Date().toISOString().split('T')[0], // Today's date
        status: 'Pending',
        billingMonth: batchBillingMonth,
        invoiceNumber: generateInvoiceNumber()
      };
    });

    if (onAddPayments) {
      onAddPayments(newBills);
    } else {
      newBills.forEach(b => onAddPayment(b));
    }

    // Switch to invoices tab and auto select the newly created invoices
    setBatchTab('invoices');
    setSelectedBatchInvoices(prev => [...prev, ...newBills.map(b => b.id)]);
  };

  const handleToggleAllPending = () => {
    if (selectedBatchInvoices.length === pendingPaymentsForBatch.length) {
      setSelectedBatchInvoices([]);
    } else {
      setSelectedBatchInvoices(pendingPaymentsForBatch.map(p => p.id));
    }
  };

  const handleTogglePending = (id: string) => {
    setSelectedBatchInvoices(prev => 
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const selectedInvoicesData = payments.filter(p => selectedBatchInvoices.includes(p.id));
  const batchTotalAmount = selectedInvoicesData.reduce((sum, p) => sum + p.amount, 0);

  const activeTenantObj = tenants.find(t => t.name === activeTenantName);
  const activePropertyObj = activeTenantObj ? properties.find(p => p.id === activeTenantObj.propertyId) : null;
  const pendingTenantInvoices = filteredPayments.filter(p => p.status !== 'Paid');

  return (
    <div className="space-y-6" id="rent-page">
      {isTenant ? (
        <>
          {/* Welcome Greeting Banner */}
          <div className="bg-gradient-to-r from-indigo-900 via-slate-900 to-slate-950 text-white rounded-2xl p-6 shadow-md border border-slate-800 relative overflow-hidden" id="tenant-welcome-banner">
            {/* Background decorative elements */}
            <div className="absolute -top-12 -right-12 w-48 h-48 bg-indigo-500/10 rounded-full blur-2xl" />
            <div className="absolute -bottom-12 -left-12 w-48 h-48 bg-indigo-500/10 rounded-full blur-2xl" />

            <div className="relative flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-indigo-500/20 text-indigo-300 rounded-full text-xs font-bold uppercase tracking-wider mb-2">
                  <User className="h-3.5 w-3.5" />
                  {currentLanguage === 'so' ? 'Macaamilka Guriga' : 'Tenant Portal'}
                </span>
                <h2 className="text-2xl font-extrabold tracking-tight">
                  {currentLanguage === 'so' ? `Ku soo dhowow, ${activeTenantName}! 👋` : `Welcome, ${activeTenantName}! 👋`}
                </h2>
                <p className="text-xs text-indigo-200 mt-1.5 max-w-xl leading-relaxed">
                  {currentLanguage === 'so' 
                    ? 'Halkan waxaad ka arki kartaa biilashaada kirada, ku bixin kartaa lacagaha adoo adeegsanaya Hormuud EVC Plus ama Somtel eDahab, kuna soo degsan kartaa rasiidhadada.'
                    : 'Here you can view your active rent details, pay your outstanding bills via Hormuud EVC Plus or Somtel eDahab, and print your transaction receipts.'}
                </p>
              </div>

              {/* Tenant Simulator Selector */}
              <div className="bg-white/10 backdrop-blur-md p-3 rounded-xl border border-white/10 shrink-0 text-left w-full md:w-auto">
                <label className="block text-[10px] font-bold text-indigo-200 uppercase tracking-wider mb-1">
                  {currentLanguage === 'so' ? 'Dooro Kiraystaha (Tijaabo)' : 'Simulate Tenant (Testing):'}
                </label>
                <select
                  value={activeTenantName}
                  onChange={(e) => setActiveTenantName(e.target.value)}
                  className="bg-slate-800 text-white border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-bold cursor-pointer w-full focus:outline-hidden"
                >
                  {tenants.map(ten => (
                    <option key={ten.id} value={ten.name} className="bg-slate-900 text-white">
                      {ten.name} ({properties.find(p => p.id === ten.propertyId)?.name || 'N/A'})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Lease & Outstanding Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5" id="tenant-cards-hub">
            {/* Lease details card */}
            <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-xs flex flex-col justify-between" id="tenant-lease-card">
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-50 pb-3">
                  <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                    <Home className="h-4 w-4 text-indigo-500" />
                    {currentLanguage === 'so' ? 'Faahfaahinta Gurigaaga' : 'Lease & Property Info'}
                  </h3>
                  <span className="text-[10px] font-mono font-bold uppercase bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full">
                    {activeTenantObj?.status === 'Active' ? (currentLanguage === 'so' ? 'Kiro furan' : 'Active') : activeTenantObj?.status || 'N/A'}
                  </span>
                </div>

                <div className="space-y-3">
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-slate-500">{currentLanguage === 'so' ? 'Magaca Guriga:' : 'Property Name:'}</span>
                    <span className="font-bold text-slate-800">{activePropertyObj?.name || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-slate-500">{currentLanguage === 'so' ? 'Goobta uu yaalo:' : 'Location:'}</span>
                    <span className="font-semibold text-slate-700 font-mono text-[11px]">{activePropertyObj?.location || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-slate-500">{currentLanguage === 'so' ? 'Nooca Guriga:' : 'Property Type:'}</span>
                    <span className="font-semibold text-slate-700">{activePropertyObj?.type || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-slate-500">{currentLanguage === 'so' ? 'Cabirka/Qolalka:' : 'Size/Rooms:'}</span>
                    <span className="font-semibold text-slate-700">{activePropertyObj?.roomsCount || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs border-t border-slate-50 pt-2">
                    <span className="text-slate-500">{currentLanguage === 'so' ? 'Taariikhda Bilowga:' : 'Lease Started:'}</span>
                    <span className="font-mono font-semibold text-slate-700">{activeTenantObj?.startDate || 'N/A'}</span>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">{currentLanguage === 'so' ? 'Kirada Bisha' : 'Monthly Rent'}</p>
                  <p className="text-xl font-black text-indigo-600 font-mono mt-0.5">{formatCurrency(activeTenantObj?.rentAmount || 0)}</p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">{currentLanguage === 'so' ? 'Xiriirka' : 'Contact Phone'}</p>
                  <p className="text-xs font-bold text-slate-800 font-mono mt-0.5">{activeTenantObj?.phone || 'N/A'}</p>
                </div>
              </div>
            </div>

            {/* Outstanding Rent Status Card */}
            <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-xs flex flex-col justify-between" id="tenant-status-card">
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-50 pb-3">
                  <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                    <Receipt className="h-4 w-4 text-indigo-500" />
                    {currentLanguage === 'so' ? 'Xaaladda Lacag bixinta' : 'Rent Payment Status'}
                  </h3>
                  <span className="text-[10px] font-mono font-bold bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-full">
                    HMS Settlement
                  </span>
                </div>

                <div className="space-y-3">
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-slate-500">{currentLanguage === 'so' ? 'Kirada Guud ee la Bixiyey:' : 'Total Rent Paid:'}</span>
                    <span className="font-bold text-emerald-600 font-mono">{formatCurrency(totalCollected)}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-slate-500">{currentLanguage === 'so' ? 'Haridda Kugu Dhiman:' : 'Outstanding Due:'}</span>
                    <span className={`font-bold font-mono ${pendingBalance > 0 ? 'text-rose-600' : 'text-slate-700'}`}>{formatCurrency(pendingBalance)}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs border-t border-slate-50 pt-2">
                    <span className="text-slate-500">{currentLanguage === 'so' ? 'Boqolayda Bixinta:' : 'Collection Rate:'}</span>
                    <span className="font-bold text-slate-800">{collectionRate}%</span>
                  </div>
                </div>
              </div>

              {/* Settlement Progress bar */}
              <div className="space-y-1.5 mt-4">
                <div className="flex justify-between text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  <span>{currentLanguage === 'so' ? 'Heerka bixinta' : 'Settlement progress'}</span>
                  <span>{collectionRate}%</span>
                </div>
                <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                  <div 
                    className="bg-indigo-600 h-full rounded-full transition-all duration-500"
                    style={{ width: `${collectionRate}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Mobile Money Payment Guide */}
            <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-xs flex flex-col justify-between" id="tenant-guide-card">
              <div className="space-y-3">
                <div className="flex items-center gap-2 border-b border-slate-50 pb-3">
                  <div className="p-1 bg-indigo-50 text-indigo-600 rounded-lg">
                    <Sparkles className="h-4 w-4" />
                  </div>
                  <h3 className="font-bold text-slate-800 text-sm">
                    {currentLanguage === 'so' ? 'Bixinta Degdegga ah' : 'Instant Payment Portal'}
                  </h3>
                </div>

                <p className="text-xs text-slate-500 leading-relaxed">
                  {currentLanguage === 'so' 
                    ? 'HMS wuxuu taageeraa bixinta tooska ah. Waxaad kirada kaga bixin kartaa meel kasta adoo isticmaalaya Hormuud EVC Plus ama Somtel eDahab.'
                    : 'HMS supports direct, automated billing integration. Select any pending bill below and trigger an interactive USSD push payment securely.'}
                </p>

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 space-y-1.5 text-[11px] text-slate-600 font-mono">
                  <p className="font-bold text-slate-700 mb-1 flex items-center gap-1">
                    <Smartphone className="h-3.5 w-3.5 text-indigo-500" />
                    {currentLanguage === 'so' ? 'Talaabooyinka bixinta:' : 'How to settle:'}
                  </p>
                  <p>1. {currentLanguage === 'so' ? 'Guji batoonka "Bixi Hadda" ee biilka.' : 'Click "Pay Now" on any pending bill.'}</p>
                  <p>2. {currentLanguage === 'so' ? 'Dooro Hormuud EVC ama Somtel eDahab.' : 'Choose Hormuud EVC or Somtel eDahab.'}</p>
                  <p>3. {currentLanguage === 'so' ? 'Geli PIN-ka si toos ah xisaabta ugu xalliso.' : 'Confirm PIN on simulated screen to settle.'}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Pending Invoices Panel */}
          <div className="space-y-4" id="tenant-due-invoices">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div>
                <h3 className="font-black text-slate-800 text-base">
                  {currentLanguage === 'so' ? 'Biilasha Kugu Dhiman & Bixinta Degdegga ah' : 'My Outstanding Due Bills'}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {currentLanguage === 'so' ? 'Kaga bixi kiradaada halkan si ammaan ah' : 'Settle your rent immediately using mobile cellular money.'}
                </p>
              </div>
              <span className={`text-xs font-extrabold px-2.5 py-1 rounded-full font-mono ${
                pendingTenantInvoices.length > 0 ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'
              }`}>
                {pendingTenantInvoices.length} {currentLanguage === 'so' ? 'biilal dhiman' : 'due bills'}
              </span>
            </div>

            {pendingTenantInvoices.length === 0 ? (
              <div className="bg-emerald-50/50 border border-emerald-100 rounded-2xl p-6 text-center text-emerald-950 flex flex-col items-center justify-center space-y-2">
                <div className="p-3 bg-emerald-100 text-emerald-700 rounded-full">
                  <Check className="h-6 w-6" />
                </div>
                <h4 className="font-bold text-sm">{currentLanguage === 'so' ? 'Dhammaan Waa La Bixiyey!' : 'All Clear & fully settled!'}</h4>
                <p className="text-xs text-emerald-700/80 max-w-md">
                  {currentLanguage === 'so' 
                    ? 'Ma haysatid wax biilal ah oo kugu dhiman hadda. Waad ku mahadsantahay bixinta saxda ah!'
                    : 'Great job! You have no outstanding rent invoices under your account. Thank you for your continued cooperation.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {pendingTenantInvoices.map((pay) => (
                  <div 
                    key={pay.id} 
                    className={`bg-white rounded-2xl border-2 p-4.5 shadow-sm transition flex flex-col justify-between relative overflow-hidden ${
                      pay.status === 'Overdue' ? 'border-rose-200/80 bg-rose-50/5' : 'border-slate-100 hover:border-indigo-100'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="text-[10px] font-mono font-bold text-indigo-600">{pay.invoiceNumber}</p>
                          <h4 className="font-extrabold text-slate-800 text-sm mt-0.5">{pay.billingMonth}</h4>
                        </div>
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold font-mono uppercase tracking-wider ${
                          pay.status === 'Overdue' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'
                        }`}>
                          {pay.status === 'Overdue' ? t.overdue : t.pending}
                        </span>
                      </div>

                      <div className="flex items-baseline gap-1 bg-slate-50 p-3 rounded-xl border border-slate-100/50">
                        <span className="text-xs font-semibold text-slate-400">USD</span>
                        <span className="text-2xl font-black font-mono text-slate-900 leading-none">{formatCurrency(pay.amount)}</span>
                      </div>

                      <div className="space-y-1.5 text-[11px] text-slate-500 font-mono">
                        <div className="flex justify-between">
                          <span>{currentLanguage === 'so' ? 'Guri:' : 'Property:'}</span>
                          <span className="font-bold text-slate-700 font-sans">{pay.propertyName}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>{currentLanguage === 'so' ? 'Taariikhda biilka:' : 'Due Date:'}</span>
                          <span className="font-semibold text-slate-700">{pay.date}</span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-center gap-2">
                      <button
                        onClick={() => handleOpenGateway(pay)}
                        className="flex-1 py-2 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white text-xs font-bold rounded-xl shadow-md hover:shadow-indigo-100 transition flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <CreditCard className="h-3.5 w-3.5" />
                        <span>{currentLanguage === 'so' ? 'Bixi Hadda' : 'Pay Now'}</span>
                      </button>
                      <button
                        onClick={() => setQrModalPayment(pay)}
                        className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl transition cursor-pointer"
                        title={currentLanguage === 'so' ? 'Arag QR Code' : 'View QR Code'}
                      >
                        <QrCode className="h-4.5 w-4.5" />
                      </button>
                      <button
                        onClick={() => setInvoiceModalPayment(pay)}
                        className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl transition cursor-pointer"
                        title={t.generateInvoice}
                      >
                        <FileText className="h-4.5 w-4.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Tenant Payment History */}
          <div className="space-y-4" id="tenant-payment-history">
            <div className="border-b border-slate-100 pb-2.5">
              <h3 className="font-black text-slate-800 text-base">
                {currentLanguage === 'so' ? 'Taariikhda Bixinta & Rasiidhada' : 'My Paid Receipts & History'}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {currentLanguage === 'so' ? 'Halkan waxaad ku arki kartaa diiwaanka biilashii hore ee aad bixisay' : 'Review your historical settled invoices and download PDF/print receipts.'}
              </p>
            </div>

            {filteredPayments.filter(p => p.status === 'Paid').length === 0 ? (
              <div className="bg-slate-50 border border-slate-100 rounded-2xl p-6 text-center text-slate-400">
                <Receipt className="h-8 w-8 mx-auto text-slate-300 mb-1.5" />
                <p className="text-xs font-medium">{currentLanguage === 'so' ? 'Ma jiro taariikh lacag-bixineed hadda' : 'No paid transactions in your history yet.'}</p>
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-100 text-xs font-bold text-slate-500 uppercase tracking-wider">
                        <th className="p-4">{t.invoice}</th>
                        <th className="p-4">{t.propertyDetails}</th>
                        <th className="p-4">{t.billingMonth}</th>
                        <th className="p-4">{t.amount}</th>
                        <th className="p-4">{t.paymentMethod}</th>
                        <th className="p-4">{currentLanguage === 'so' ? 'Taariikhda Bixinta' : 'Settled Date'}</th>
                        <th className="p-4 text-right">{t.actions}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                      {filteredPayments.filter(p => p.status === 'Paid').map((pay) => (
                        <tr key={pay.id} className="hover:bg-slate-50/50 transition">
                          <td className="p-4 font-mono font-bold text-indigo-600">
                            {pay.invoiceNumber}
                          </td>
                          <td className="p-4">
                            <div>
                              <p className="font-bold text-slate-800">{pay.propertyName}</p>
                              <p className="text-[10px] text-slate-400">{pay.invoiceNumber}</p>
                            </div>
                          </td>
                          <td className="p-4 font-semibold text-slate-600">
                            {pay.billingMonth}
                          </td>
                          <td className="p-4 font-bold text-slate-900 font-mono text-sm">
                            {formatCurrency(pay.amount)}
                          </td>
                          <td className="p-4">
                            <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded-md font-bold font-mono text-[10px]">
                              {pay.paymentMethod === 'Cash' ? t.cash :
                               pay.paymentMethod === 'EVC Plus' ? t.evcPlus :
                               pay.paymentMethod === 'eDahab' ? t.eDahab : t.jeeb}
                            </span>
                          </td>
                          <td className="p-4 text-slate-500 font-mono">
                            {pay.date}
                          </td>
                          <td className="p-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => setInvoiceModalPayment(pay)}
                                className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition cursor-pointer"
                                title={t.printInvoice}
                              >
                                <FileText className="h-4.5 w-4.5" />
                              </button>
                              <button
                                onClick={() => setQrModalPayment(pay)}
                                className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition cursor-pointer"
                                title={currentLanguage === 'so' ? 'Arag QR Code' : 'View QR Code'}
                              >
                                <QrCode className="h-4.5 w-4.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </>
      ) : (
        <>
          {/* Header */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <h2 className="text-xl font-bold text-slate-800 tracking-tight">{t.rentBillingManagement}</h2>
              <p className="text-sm text-slate-500 mt-0.5">La soco bixinta biilasha guryaha, rasiidhada, iyo kirada dhiman.</p>
            </div>
            <div className="flex items-center gap-2.5 w-full sm:w-auto self-stretch sm:self-auto">
              <button
                onClick={exportToCSV}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-4 py-2.5 bg-white hover:bg-slate-50 active:bg-slate-100 text-slate-700 border border-slate-200 rounded-xl text-sm font-semibold transition shadow-xs cursor-pointer"
                id="btn-export-csv"
                title={currentLanguage === 'so' ? 'U dhoofbi CSV' : 'Export current filtered data to CSV'}
              >
                <Download className="h-4 w-4 text-slate-500" />
                <span>{currentLanguage === 'so' ? 'Dhoofbi CSV' : 'Export CSV'}</span>
              </button>

              {currentRole === 'Admin' && (
                <button
                  onClick={() => {
                    const pendingIds = payments.filter(p => p.status === 'Pending').map(p => p.id);
                    setSelectedBatchInvoices(pendingIds);
                    setBatchTab('generate');
                    setIsBatchModalOpen(true);
                  }}
                  className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-4 py-2.5 bg-slate-800 hover:bg-slate-900 active:bg-slate-950 text-white rounded-xl text-sm font-semibold transition shadow-md cursor-pointer"
                  id="btn-batch-process"
                  title={currentLanguage === 'so' ? 'Hawl Dufcad ah' : 'Batch Process Invoices'}
                >
                  <Layers className="h-4 w-4 text-slate-300" />
                  <span>{currentLanguage === 'so' ? 'Dufcad' : 'Batch Process'}</span>
                </button>
              )}

              {!isTenant && (
                <button
                  onClick={() => {
                    setFormTenantId(tenants[0]?.id || '');
                    setFormAmount(tenants[0]?.rentAmount || 500);
                    setFormTenantError(false);
                    setIsRecordModalOpen(true);
                  }}
                  className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white rounded-xl text-sm font-semibold transition shadow-md shadow-indigo-600/10 cursor-pointer"
                  id="btn-record-payment"
                >
                  <Plus className="h-4.5 w-4.5" />
                  <span>{t.recordPayment}</span>
                </button>
              )}
            </div>
          </div>

          {/* Filter and Search Bar */}
          <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-xs flex flex-col md:flex-row gap-3.5 items-center justify-between">
            {/* Search */}
            <div className="relative w-full md:w-80">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder={t.search}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
                id="rent-search-input"
              />
            </div>

            {/* Filters */}
            <div className="flex flex-wrap gap-2.5 w-full md:w-auto">
              {/* Status filter */}
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value as PaymentStatus | 'All')}
                className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 transition"
                id="rent-status-filter"
              >
                <option value="All">{t.all} Statuses</option>
                <option value="Paid">{t.paid}</option>
                <option value="Pending">{t.pending}</option>
                <option value="Overdue">{t.overdue}</option>
              </select>

              {/* Month filter */}
              <select
                value={filterMonth}
                onChange={(e) => setFilterMonth(e.target.value)}
                className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 transition"
                id="rent-month-filter"
              >
                <option value="All">{t.all} Months</option>
                {getBillingMonths().map(m => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Financial Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4" id="rent-financial-summary">
            {/* Total Collected */}
            <div className="bg-white p-4.5 rounded-xl border border-slate-100 shadow-xs flex items-center justify-between" id="card-total-collected">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  {currentLanguage === 'so' ? 'Kirada La Bixiyey' : 'Total Collected'}
                </p>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-bold font-mono text-slate-900">
                    {formatCurrency(totalCollected)}
                  </span>
                  {totalBilled > 0 && (
                    <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded-md">
                      {collectionRate}%
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-400">
                  {currentLanguage === 'so' ? 'Wadarta guud ee la bixiyey' : 'Paid transaction logs'}
                </p>
              </div>
              <div className="h-11 w-11 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600">
                <CheckCircle2 className="h-5.5 w-5.5" />
              </div>
            </div>

            {/* Pending Balance */}
            <div className="bg-white p-4.5 rounded-xl border border-slate-100 shadow-xs flex items-center justify-between" id="card-pending-balance">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  {currentLanguage === 'so' ? 'Haridda Dhiman' : 'Pending Balance'}
                </p>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-bold font-mono text-slate-900">
                    {formatCurrency(pendingBalance)}
                  </span>
                  {totalBilled > 0 && pendingBalance > 0 && (
                    <span className="text-xs font-bold text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded-md">
                      {Math.round((pendingBalance / totalBilled) * 100)}%
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-400">
                  {currentLanguage === 'so' 
                    ? `${formatCurrency(totalPending)} sugan | ${formatCurrency(totalOverdue)} dib u dhacay`
                    : `${formatCurrency(totalPending)} pending | ${formatCurrency(totalOverdue)} overdue`}
                </p>
              </div>
              <div className="h-11 w-11 bg-amber-50 rounded-xl flex items-center justify-center text-amber-600">
                <Clock className="h-5.5 w-5.5" />
              </div>
            </div>

            {/* Total Billed */}
            <div className="bg-white p-4.5 rounded-xl border border-slate-100 shadow-xs flex items-center justify-between" id="card-total-billed">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  {currentLanguage === 'so' ? 'Wadarta Guud' : 'Total Target Billed'}
                </p>
                <span className="text-2xl font-bold font-mono text-slate-900 block">
                  {formatCurrency(totalBilled)}
                </span>
                <p className="text-[11px] text-slate-400">
                  {currentLanguage === 'so' 
                    ? `Guud ahaan ${filteredPayments.length} biilal` 
                    : `Across ${filteredPayments.length} billing records`}
                </p>
              </div>
              <div className="h-11 w-11 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600">
                <Receipt className="h-5.5 w-5.5" />
              </div>
            </div>
          </div>

          {/* Rent Payment Log Table */}
          <div className="bg-white rounded-xl border border-slate-100 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse" id="rent-payments-table">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-100 text-xs font-bold text-slate-500 uppercase tracking-wider">
                    <th className="p-4">{t.invoice}</th>
                    <th className="p-4">{isTenant ? t.propertyDetails : t.tenantName}</th>
                    <th className="p-4">{t.billingMonth}</th>
                    <th className="p-4">{t.amount}</th>
                    <th className="p-4">{t.date}</th>
                    <th className="p-4">{t.status}</th>
                    <th className="p-4 text-right">{t.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm text-slate-700">
                  {filteredPayments.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-slate-400">
                        <Receipt className="h-10 w-10 mx-auto text-slate-300 mb-2" />
                        No transactions found.
                      </td>
                    </tr>
                  ) : (
                    filteredPayments.map((pay) => (
                      <tr key={pay.id} className="hover:bg-slate-50/50 transition">
                        <td className="p-4 font-mono text-xs font-semibold text-indigo-600">
                          {pay.invoiceNumber}
                        </td>
                        <td className="p-4">
                          <div>
                            <p className="font-semibold text-slate-800">
                              {isTenant ? pay.propertyName : pay.tenantName}
                            </p>
                            <p className="text-xs text-slate-500">
                              {isTenant ? pay.invoiceNumber : pay.propertyName}
                            </p>
                          </div>
                        </td>
                        <td className="p-4 text-slate-600 font-medium">
                          {pay.billingMonth}
                        </td>
                        <td className="p-4 font-bold text-slate-800 font-mono">
                          <div>
                            <span>{formatCurrency(pay.amount)}</span>
                            {pay.paymentMethod && (
                              <span className="text-[10px] text-slate-400 font-mono block font-normal">
                                {pay.paymentMethod === 'Cash' ? t.cash :
                                 pay.paymentMethod === 'EVC Plus' ? t.evcPlus :
                                 pay.paymentMethod === 'eDahab' ? t.eDahab : t.jeeb}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="p-4 text-xs font-mono text-slate-500">
                          {pay.date}
                        </td>
                        <td className="p-4">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold
                            ${pay.status === 'Paid' ? 'bg-emerald-50 text-emerald-700' :
                              pay.status === 'Pending' ? 'bg-amber-50 text-amber-700' :
                              'bg-rose-50 text-rose-700'}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full 
                              ${pay.status === 'Paid' ? 'bg-emerald-500' :
                                pay.status === 'Pending' ? 'bg-amber-500' :
                                'bg-rose-500'}`} 
                            />
                            {pay.status === 'Paid' ? t.paid : pay.status === 'Pending' ? t.pending : t.overdue}
                          </span>
                        </td>
                        <td className="p-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {pay.status !== 'Paid' && (
                              <button
                                onClick={() => handleOpenGateway(pay)}
                                className="px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 transition cursor-pointer shadow-xs shrink-0"
                                title={currentLanguage === 'so' ? 'Ku bixi EVC Plus / eDahab / Jeeb' : 'Pay via EVC Plus / eDahab / Jeeb'}
                              >
                                <CreditCard className="h-3.5 w-3.5" />
                                <span>{currentLanguage === 'so' ? 'Bixi' : 'Pay'}</span>
                              </button>
                            )}

                            <button
                              onClick={() => setInvoiceModalPayment(pay)}
                              className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition"
                              title={t.generateInvoice}
                            >
                              <FileText className="h-4.5 w-4.5" />
                            </button>

                            <button
                              onClick={() => setQrModalPayment(pay)}
                              className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition"
                              title={currentLanguage === 'so' ? 'Arag QR Code' : 'View QR Code'}
                            >
                              <QrCode className="h-4.5 w-4.5" />
                            </button>

                            {!isTenant && (
                              <>
                                {/* Toggle Quick Status */}
                                <select
                                  value={pay.status}
                                  onChange={(e) => onUpdatePaymentStatus(pay.id, e.target.value as PaymentStatus)}
                                  className="px-2 py-1 text-xs border border-slate-200 rounded bg-white hover:border-indigo-400 transition"
                                >
                                  <option value="Paid">{t.paid}</option>
                                  <option value="Pending">{t.pending}</option>
                                  <option value="Overdue">{t.overdue}</option>
                                </select>

                                <button
                                  onClick={() => setDeleteConfirmId(pay.id)}
                                  className="p-1.5 rounded-lg transition text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                                  title={t.delete}
                                >
                                  <X className="h-4 w-4" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Record Rent Payment Modal (Admin/Manager only) */}
      {isRecordModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-xs" id="record-payment-modal">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl overflow-hidden border border-slate-100 flex flex-col">
            <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
              <h3 className="font-bold text-slate-800 text-lg">{t.recordPayment}</h3>
              <button 
                onClick={() => {
                  setIsRecordModalOpen(false);
                  setFormTenantError(false);
                }}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleRecordPayment} className="p-5 space-y-4">
              {tenants.length === 0 ? (
                <div className="p-4 bg-amber-50 border border-amber-200/60 rounded-xl text-amber-800 text-xs flex gap-2.5 items-start">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
                  <div className="space-y-1">
                    <p className="font-bold">
                      {currentLanguage === 'so' ? 'Ma Jiraan Kiraystayaal!' : 'No Tenants Available!'}
                    </p>
                    <p className="leading-relaxed text-slate-600">
                      {currentLanguage === 'so' 
                        ? 'Fadlan marka hore ku dar kirayste nidaamka si aad u diiwaangeliso lacag bixinta kirada.' 
                        : 'Please add at least one tenant to the system first before recording any payments.'}
                    </p>
                  </div>
                </div>
              ) : (
                /* Tenant Select */
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                    {t.selectTenant} *
                  </label>
                  <select
                    value={formTenantId}
                    onChange={(e) => {
                      const tId = e.target.value;
                      handleTenantChange(tId);
                      if (tId) {
                        setFormTenantError(false);
                      } else {
                        setFormTenantError(true);
                      }
                    }}
                    className={`w-full px-3 py-2 border rounded-lg text-sm bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition ${
                      formTenantError ? 'border-rose-500 focus:border-rose-500 bg-rose-50/10' : 'border-slate-200 focus:border-indigo-500'
                    }`}
                    id="form-pay-tenant"
                  >
                    <option value="">-- {t.selectTenant} --</option>
                    {tenants.map(ten => (
                      <option key={ten.id} value={ten.id}>{ten.name} ({properties.find(p => p.id === ten.propertyId)?.name})</option>
                    ))}
                  </select>
                  {formTenantError && (
                    <p className="text-[11px] text-rose-500 mt-1 font-medium flex items-center gap-1">
                      <AlertTriangle className="h-3 w-3" />
                      <span>{currentLanguage === 'so' ? 'Fadlan dooro kirayste sax ah.' : 'Please select a valid tenant.'}</span>
                    </p>
                  )}
                </div>
              )}

              {/* Amount Display / Custom Override */}
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                  {t.amount} (USD) *
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  value={formAmount}
                  onChange={(e) => setFormAmount(Number(e.target.value))}
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition font-mono"
                  placeholder="Rent amount"
                  id="form-pay-amount"
                />
              </div>

              {/* Billing Month & Status */}
              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                    {t.billingMonth}
                  </label>
                  <select
                    value={formMonth}
                    onChange={(e) => setFormMonth(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
                    id="form-pay-month"
                  >
                    {getBillingMonths().map(m => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                    {t.status}
                  </label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as PaymentStatus)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
                    id="form-pay-status"
                  >
                    <option value="Paid">{t.paid}</option>
                    <option value="Pending">{t.pending}</option>
                    <option value="Overdue">{t.overdue}</option>
                  </select>
                </div>
              </div>

              {/* Payment Date */}
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                  {t.paymentDate}
                </label>
                <input
                  type="date"
                  value={formDate}
                  onChange={(e) => setFormDate(e.target.value)}
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition font-mono"
                  id="form-pay-date"
                />
              </div>

              {/* Payment Method */}
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                  {t.paymentMethod} *
                </label>
                <select
                  required
                  value={formMethod}
                  onChange={(e) => setFormMethod(e.target.value as PaymentMethod)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
                  id="form-pay-method"
                >
                  <option value="Cash">{t.cash}</option>
                  <option value="EVC Plus">{t.evcPlus}</option>
                  <option value="eDahab">{t.eDahab}</option>
                  <option value="Jeeb">{t.jeeb}</option>
                </select>
              </div>

              {/* Actions */}
              <div className="pt-4 flex justify-end gap-2.5 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setIsRecordModalOpen(false);
                    setFormTenantError(false);
                  }}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-50 text-sm font-semibold rounded-lg transition"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={tenants.length === 0}
                  className={`px-5 py-2 text-sm font-semibold rounded-lg transition shadow-md ${
                    tenants.length === 0 
                      ? 'bg-slate-200 text-slate-400 cursor-not-allowed shadow-none' 
                      : 'bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white shadow-indigo-600/10'
                  }`}
                  id="btn-pay-save-submit"
                >
                  {t.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Invoice Details & Receipt Modal */}
      {invoiceModalPayment && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs" id="invoice-modal">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden border border-slate-100 flex flex-col">
            {/* Modal Controls */}
            <div className="p-4 bg-slate-50 border-b border-slate-100 flex justify-between items-center no-print">
              <span className="text-sm font-bold text-slate-700 flex items-center gap-1.5">
                <FileText className="h-4.5 w-4.5 text-slate-400" />
                {t.invoiceDetails}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => window.print()}
                  className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg transition flex items-center gap-1 text-xs font-semibold"
                  id="btn-print-invoice"
                >
                  <Printer className="h-4 w-4" />
                  <span>{t.printInvoice}</span>
                </button>
                <button 
                  onClick={() => {
                    alert('Rasiidhka waxaa lagu soo dejiyey si guul leh (Demo Download)!');
                  }}
                  className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg transition flex items-center gap-1 text-xs font-semibold"
                  id="btn-download-invoice"
                >
                  <Download className="h-4 w-4" />
                  <span>{t.downloadInvoice}</span>
                </button>
                <button 
                  onClick={() => setInvoiceModalPayment(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200 rounded-lg transition"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Invoice Printable View */}
            <div className="p-8 space-y-6 bg-white overflow-y-auto max-h-[75vh]" id="printable-invoice">
              {/* Header: Company and status stamp */}
              <div className="flex justify-between items-start">
                <div>
                  <h1 className="text-xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                    <span className="p-1.5 bg-indigo-600 text-white rounded-md text-xs font-mono">HMS</span>
                    HOME MANAGEMENT
                  </h1>
                  <p className="text-xs text-slate-400 mt-1 font-mono">Maamulka Guryaha, Kiraynta iyo Biilasha</p>
                </div>
                {/* Stamp */}
                <div className={`px-4 py-1.5 border-3 rounded-md text-sm font-bold tracking-widest font-mono uppercase transform rotate-6 
                  ${invoiceModalPayment.status === 'Paid' ? 'border-emerald-500 text-emerald-600 bg-emerald-50/50' :
                    invoiceModalPayment.status === 'Pending' ? 'border-amber-500 text-amber-600 bg-amber-50/50' :
                    'border-rose-500 text-rose-600 bg-rose-50/50'}`}
                >
                  {invoiceModalPayment.status === 'Paid' ? t.paid : invoiceModalPayment.status === 'Pending' ? t.pending : t.overdue}
                </div>
              </div>

              {/* Meta information */}
              <div className="grid grid-cols-2 gap-4 border-y border-slate-100 py-4 text-xs">
                <div>
                  <p className="font-semibold text-slate-400 uppercase tracking-wider mb-1">Invoice Info</p>
                  <p className="text-slate-700 font-bold font-mono">No: {invoiceModalPayment.invoiceNumber}</p>
                  <p className="text-slate-600 mt-0.5">Billing Month: <span className="font-semibold">{invoiceModalPayment.billingMonth}</span></p>
                  <p className="text-slate-600">Due Date: <span className="font-semibold">{invoiceModalPayment.date}</span></p>
                  {invoiceModalPayment.paymentMethod && (
                    <p className="text-slate-600 mt-0.5">
                      {currentLanguage === 'so' ? 'Qaabka Bixinta' : 'Payment Method'}:{' '}
                      <span className="font-semibold">
                        {invoiceModalPayment.paymentMethod === 'Cash' ? t.cash :
                         invoiceModalPayment.paymentMethod === 'EVC Plus' ? t.evcPlus :
                         invoiceModalPayment.paymentMethod === 'eDahab' ? t.eDahab : t.jeeb}
                      </span>
                    </p>
                  )}
                </div>
                <div className="text-right">
                  <p className="font-semibold text-slate-400 uppercase tracking-wider mb-1">HMS Operations</p>
                  <p className="text-slate-700 font-bold">HMS HQ Mogadishu / Hargeisa</p>
                  <p className="text-slate-500">support@guryomaamul.com</p>
                  <p className="text-slate-500">+252 61 555 1234</p>
                </div>
              </div>

              {/* From/To address block */}
              <div className="grid grid-cols-2 gap-4 text-xs">
                <div className="p-3 bg-slate-50 rounded-lg">
                  <p className="font-semibold text-slate-400 uppercase tracking-wider mb-1">{t.issuedTo}</p>
                  <p className="text-sm font-bold text-slate-800 flex items-center gap-1.5 mt-1">
                    <User className="h-3.5 w-3.5 text-slate-400" />
                    {invoiceModalPayment.tenantName}
                  </p>
                  <p className="text-slate-600 mt-1">Kiraystaha la xaqiijiyey</p>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg">
                  <p className="font-semibold text-slate-400 uppercase tracking-wider mb-1">{t.issuedBy}</p>
                  <p className="text-sm font-bold text-slate-800 flex items-center gap-1.5 mt-1">
                    <Building className="h-3.5 w-3.5 text-slate-400" />
                    {invoiceModalPayment.propertyName}
                  </p>
                  <p className="text-slate-600 mt-1">Maamulka Guriga HMS</p>
                </div>
              </div>

              {/* Bill Line Items Table */}
              <div className="border border-slate-100 rounded-lg overflow-hidden">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="bg-slate-50 text-slate-500 font-bold border-b border-slate-100">
                      <th className="p-3">Description</th>
                      <th className="p-3 text-right">Quantity</th>
                      <th className="p-3 text-right">Unit Price</th>
                      <th className="p-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    <tr>
                      <td className="p-3">
                        <p className="font-semibold">Rent Payment for {invoiceModalPayment.billingMonth}</p>
                        <p className="text-[10px] text-slate-400 mt-0.5">{invoiceModalPayment.propertyName}</p>
                      </td>
                      <td className="p-3 text-right font-mono">1 Month</td>
                      <td className="p-3 text-right font-mono">{formatCurrency(invoiceModalPayment.amount)}</td>
                      <td className="p-3 text-right font-bold font-mono">{formatCurrency(invoiceModalPayment.amount)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Total calculations & QR Code */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4 border-t border-slate-100 text-xs">
                {/* QR Code Section */}
                <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl border border-slate-100/80">
                  <div 
                    className="bg-white p-1.5 rounded-lg border border-slate-200/60 shadow-xs shrink-0 cursor-pointer hover:scale-105 transition"
                    title={currentLanguage === 'so' ? 'Guji si aad toos ugu bixiso' : 'Click to pay instantly'}
                    onClick={() => {
                      if (invoiceModalPayment.status !== 'Paid') {
                        handleOpenGateway(invoiceModalPayment);
                        setInvoiceModalPayment(null);
                      }
                    }}
                  >
                    <QRCodeSVG 
                      value={`${window.location.origin}${window.location.pathname}?pay_id=${invoiceModalPayment.id}`}
                      size={72}
                      level={"M"}
                    />
                  </div>
                  <div className="text-left space-y-1">
                    <p className="font-extrabold text-slate-800 text-[10px] uppercase tracking-wider flex items-center gap-1">
                      <span>{currentLanguage === 'so' ? 'Koodhka QR ee Lacagta' : 'QR Payment Code'}</span>
                      {invoiceModalPayment.status !== 'Paid' && (
                        <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-ping" />
                      )}
                    </p>
                    <p className="text-[10px] text-slate-500 font-medium leading-normal">
                      {currentLanguage === 'so' 
                        ? 'Skenari garee si aad u bixiso biilkan, ama guji koodhka si aad hadda u bixiso.'
                        : 'Scan QR with phone camera to pay this invoice, or click code to checkout instantly.'}
                    </p>
                  </div>
                </div>

                {/* Total */}
                <div className="flex justify-end items-center">
                  <div className="w-full sm:w-56 space-y-1.5 text-slate-600">
                    <div className="flex justify-between">
                      <span>Subtotal:</span>
                      <span className="font-mono">{formatCurrency(invoiceModalPayment.amount)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Tax (0%):</span>
                      <span className="font-mono">$0.00</span>
                    </div>
                    <div className="flex justify-between text-sm font-bold text-slate-800 pt-1.5 border-t border-slate-100">
                      <span>Total Amount:</span>
                      <span className="font-mono text-indigo-600">{formatCurrency(invoiceModalPayment.amount)}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Footer notes */}
              <div className="pt-8 text-center text-[10px] text-slate-400 border-t border-slate-100 font-mono">
                <p>Mahadsanid! Waad ku mahadsantahay la-macaamilka HMS.</p>
                <p className="mt-0.5">HMS is a verified Property Management Platform in Somalia.</p>
              </div>

              {/* Mobile Payment Quick Integration Section */}
              {invoiceModalPayment.status !== 'Paid' && (
                <div className="no-print mt-6 p-4 bg-slate-50 border border-slate-100 rounded-xl space-y-3.5">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 bg-indigo-600 text-white rounded-lg">
                      <CreditCard className="h-4 w-4" />
                    </div>
                    <div className="text-left">
                      <h4 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider">
                        {currentLanguage === 'so' ? 'Bixinta Online-ka ah' : 'Secure Online Payment'}
                      </h4>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        {currentLanguage === 'so' ? 'Ku bixi EVC Plus, eDahab, ama Jeeb Wallet si toos ah' : 'Pay instantly via Somali Mobile Money Networks'}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <button
                      onClick={() => {
                        handleOpenGateway(invoiceModalPayment);
                        setSelectedMethod('EVC');
                        setInvoiceModalPayment(null);
                      }}
                      className="px-3 py-2.5 border-2 border-indigo-600/10 hover:border-indigo-600 bg-white rounded-xl text-xs font-bold text-slate-700 transition flex flex-col items-center gap-1 cursor-pointer"
                    >
                      <span className="text-[11px] font-black text-indigo-600">EVC Plus</span>
                      <span className="text-[9px] text-slate-400 font-medium">Hormuud</span>
                    </button>
                    <button
                      onClick={() => {
                        handleOpenGateway(invoiceModalPayment);
                        setSelectedMethod('eDahab');
                        setInvoiceModalPayment(null);
                      }}
                      className="px-3 py-2.5 border-2 border-indigo-600/10 hover:border-indigo-600 bg-white rounded-xl text-xs font-bold text-slate-700 transition flex flex-col items-center gap-1 cursor-pointer"
                    >
                      <span className="text-[11px] font-black text-amber-600">eDahab</span>
                      <span className="text-[9px] text-slate-400 font-medium">Somtel</span>
                    </button>
                    <button
                      onClick={() => {
                        handleOpenGateway(invoiceModalPayment);
                        setSelectedMethod('Jeeb');
                        setInvoiceModalPayment(null);
                      }}
                      className="px-3 py-2.5 border-2 border-indigo-600/10 hover:border-indigo-600 bg-white rounded-xl text-xs font-bold text-slate-700 transition flex flex-col items-center gap-1 cursor-pointer"
                    >
                      <span className="text-[11px] font-black text-emerald-600">Jeeb Wallet</span>
                      <span className="text-[9px] text-slate-400 font-medium">Golis/Hormuud</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Rent Payment Delete Confirmation Modal */}
      {deleteConfirmId && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 transition duration-200" id="rent-delete-confirm-modal">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-100 flex flex-col text-center items-center space-y-4 animate-in zoom-in-95 duration-200">
            <div className="h-12 w-12 bg-rose-50 rounded-full flex items-center justify-center text-rose-600">
              <Trash2 className="h-6 w-6" />
            </div>
            <div className="space-y-1.5">
              <h3 className="font-extrabold text-slate-900 text-base">
                {currentLanguage === 'so' ? 'Ma hubtaa?' : 'Are you sure?'}
              </h3>
              <p className="text-xs text-slate-500 font-sans leading-relaxed">
                {currentLanguage === 'so' 
                  ? 'Tirtirista biilkan waa mid joogto ah oo aan dib loo celin karin.' 
                  : 'Permanently deleting this bill is irreversible and will remove all billing logs for this record.'}
              </p>
            </div>
            <div className="flex w-full gap-2.5 pt-2">
              <button
                onClick={() => setDeleteConfirmId(null)}
                className="flex-1 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
                id="btn-delete-rent-cancel"
              >
                {currentLanguage === 'so' ? 'Ka noqo' : 'Cancel'}
              </button>
              <button
                onClick={() => {
                  onDeletePayment(deleteConfirmId);
                  setDeleteConfirmId(null);
                }}
                className="flex-1 py-2 bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white rounded-xl text-xs font-bold transition shadow-md cursor-pointer"
                id="btn-delete-rent-confirm"
              >
                {currentLanguage === 'so' ? 'Haa, Tirtir' : 'Yes, Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Batch Process Modal (Admin only) */}
      {isBatchModalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 z-50 flex items-center justify-center p-4 backdrop-blur-xs no-print" id="batch-process-modal">
          <div className="bg-slate-900 rounded-2xl max-w-4xl w-full border border-slate-800 shadow-2xl flex flex-col h-[85vh] overflow-hidden animate-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-800 flex justify-between items-center bg-slate-950/40">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-indigo-600/10 text-indigo-400 rounded-xl">
                  <Layers className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-bold text-white text-base">
                    {currentLanguage === 'so' ? 'Dufcadaha & Biilasha Tooska ah' : 'Batch Billing & PDF Generation'}
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {currentLanguage === 'so' ? 'Habee biilasha bisha oo dhan, soo saar oo daabac dhamaan Invois-yada sugan mar qura.' : 'Automate monthly billing cycles and batch generate/print pending tenant invoices.'}
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setIsBatchModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Tabs Row */}
            <div className="flex border-b border-slate-800 bg-slate-950/20 px-4">
              <button
                onClick={() => setBatchTab('generate')}
                className={`py-3.5 px-4 text-xs font-bold uppercase tracking-wider border-b-2 transition flex items-center gap-2 cursor-pointer ${
                  batchTab === 'generate' 
                    ? 'border-indigo-500 text-indigo-400 font-bold' 
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Settings className="h-4 w-4" />
                <span>{currentLanguage === 'so' ? '1. Dhali Biilasha Cusub' : '1. Generate Monthly Bills'}</span>
              </button>
              <button
                onClick={() => setBatchTab('invoices')}
                className={`py-3.5 px-4 text-xs font-bold uppercase tracking-wider border-b-2 transition flex items-center gap-2 cursor-pointer ${
                  batchTab === 'invoices' 
                    ? 'border-indigo-500 text-indigo-400 font-bold' 
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <FileText className="h-4 w-4" />
                <span>
                  {currentLanguage === 'so' ? '2. Invois-yada PDF' : '2. Batch PDF Invoices'}
                  {pendingPaymentsForBatch.length > 0 && (
                    <span className="ml-1.5 px-2 py-0.5 text-[10px] font-extrabold bg-amber-500 text-slate-950 rounded-full font-mono">
                      {pendingPaymentsForBatch.length}
                    </span>
                  )}
                </span>
              </button>
            </div>

            {/* Tab Body */}
            <div className="flex-1 overflow-y-auto p-6 bg-slate-900/50 space-y-6">
              {batchTab === 'generate' ? (
                <div className="space-y-5">
                  <div className="p-4 bg-indigo-950/40 border border-indigo-900/40 rounded-xl flex items-start gap-3">
                    <Play className="h-5 w-5 text-indigo-400 shrink-0 mt-0.5" />
                    <div className="text-xs text-indigo-200 space-y-1 text-left">
                      <p className="font-bold text-indigo-100">
                        {currentLanguage === 'so' ? 'Sidee u shaqaysaa?' : 'How does this automate billing?'}
                      </p>
                      <p className="leading-relaxed opacity-90 text-slate-300">
                        {currentLanguage === 'so'
                          ? 'Dooro bisha biilka hoose. HMS wuxuu baari doonaa dhamaan kiraystayaasha firfircoon ee aan weli loo qorin wax biil ah bishaas, kadib wuxuu kuu soo saarayaa biilal diyaar ah (Pending) mar qura.'
                          : 'Select a billing month. The system automatically scans all active tenants who do not have a recorded payment/invoice for that specific month yet, allowing you to generate pending bills for everyone in one click.'}
                      </p>
                    </div>
                  </div>

                  {/* Choose billing month */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 p-4 bg-slate-950/40 border border-slate-800 rounded-xl">
                    <div className="space-y-1 text-left">
                      <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider">
                        {currentLanguage === 'so' ? 'Dooro Bisha Biilka' : 'Select Billing Cycle Month'}
                      </label>
                      <p className="text-xs text-slate-500 font-mono">Select target month to automate generation</p>
                    </div>
                    <select
                      value={batchBillingMonth}
                      onChange={(e) => setBatchBillingMonth(e.target.value)}
                      className="px-4 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white font-medium focus:outline-hidden focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500 transition w-full sm:w-64 cursor-pointer"
                      id="batch-billing-month-select"
                    >
                      {getBillingMonths().map(m => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                  </div>

                  {/* Tenants without bill lists */}
                  <div className="space-y-3">
                    <h4 className="font-bold text-sm text-slate-200 flex justify-between items-center">
                      <span>{currentLanguage === 'so' ? 'Kiraystayaasha u diyaar ah Biilasha' : 'Tenants Ready to Bill'}</span>
                      <span className="text-xs text-slate-500 font-mono font-medium">Month: {batchBillingMonth}</span>
                    </h4>

                    {tenantsWithoutBill.length === 0 ? (
                      <div className="p-8 text-center bg-slate-950/30 border border-dashed border-slate-800 rounded-xl space-y-2">
                        <CheckCircle2 className="h-10 w-10 text-emerald-500 mx-auto" />
                        <p className="text-sm font-bold text-slate-200">
                          {currentLanguage === 'so' ? 'Dhamaan kiraystayaasha waa la biileeyey!' : 'Billing is completely up-to-date!'}
                        </p>
                        <p className="text-xs text-slate-500">
                          {currentLanguage === 'so' 
                            ? `Dhamaan kiraystayaasha firfircoon waxay leeyihiin biil bisha ${batchBillingMonth}.`
                            : `All active tenants already have recorded payment transactions for ${batchBillingMonth}.`}
                        </p>
                      </div>
                    ) : (
                      <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-950/20">
                        <div className="overflow-x-auto max-h-[35vh]">
                          <table className="w-full text-left text-xs text-slate-300">
                            <thead className="bg-slate-950 text-slate-400 uppercase font-bold tracking-wider border-b border-slate-800 sticky top-0">
                              <tr>
                                <th className="p-3">{currentLanguage === 'so' ? 'Magaca' : 'Tenant'}</th>
                                <th className="p-3">{currentLanguage === 'so' ? 'Guriga' : 'Property'}</th>
                                <th className="p-3">{currentLanguage === 'so' ? 'Qiimaha Kirada' : 'Rent Amount'}</th>
                                <th className="p-3 text-right">{currentLanguage === 'so' ? 'Xaaladda' : 'Status'}</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800 font-sans">
                              {tenantsWithoutBill.map(tenant => {
                                const prop = properties.find(p => p.id === tenant.propertyId);
                                return (
                                  <tr key={tenant.id} className="hover:bg-slate-800/30">
                                    <td className="p-3 font-semibold text-slate-200">{tenant.name}</td>
                                    <td className="p-3 text-slate-400">{prop?.name || 'Unknown'}</td>
                                    <td className="p-3 font-mono font-bold text-slate-200">{formatCurrency(tenant.rentAmount)}</td>
                                    <td className="p-3 text-right">
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                                        {currentLanguage === 'so' ? 'Biil dhiman' : 'Pending Bill'}
                                      </span>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="p-4 bg-amber-950/40 border border-amber-900/40 rounded-xl flex items-start gap-3">
                    <AlertCircle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
                    <div className="text-xs text-amber-200 space-y-1 text-left">
                      <p className="font-bold text-amber-100">
                        {currentLanguage === 'so' ? 'Soo saarista Dufcadaha PDF' : 'How to print or generate PDFs?'}
                      </p>
                      <p className="leading-relaxed opacity-90 text-slate-300">
                        {currentLanguage === 'so'
                          ? 'Dooro Invois-yada aad rabto inaad u samayso PDF. Markaad gujiso "Daabac", wuxuu kuu diyaarinayaa bogag habaysan oo si toos ah loo PDF-gari karo (Choose "Save as PDF" on print window).'
                          : 'Select the pending invoices you wish to generate PDFs for. Clicking "Compile & Print Invoices" will bundle all selected items with dynamic page breaks. When the print menu opens, select "Save as PDF" to generate a single consolidated PDF invoice document.'}
                      </p>
                    </div>
                  </div>

                  {/* List of pending invoices */}
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <h4 className="font-bold text-sm text-slate-200">
                        {currentLanguage === 'so' ? 'Xulo Invois-yada Sugan' : 'Select Pending Invoices to Generate'}
                      </h4>
                      {pendingPaymentsForBatch.length > 0 && (
                        <button 
                          onClick={handleToggleAllPending}
                          className="text-xs font-bold text-indigo-400 hover:text-indigo-300 flex items-center gap-1.5 cursor-pointer"
                        >
                          {selectedBatchInvoices.length === pendingPaymentsForBatch.length ? (
                            <>
                              <Square className="h-4 w-4 text-indigo-400" />
                              <span>{currentLanguage === 'so' ? 'Eber Dhamaan' : 'Deselect All'}</span>
                            </>
                          ) : (
                            <>
                              <CheckSquare className="h-4 w-4 text-indigo-400" />
                              <span>{currentLanguage === 'so' ? 'Xulo Dhamaan' : 'Select All'}</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>

                    {pendingPaymentsForBatch.length === 0 ? (
                      <div className="p-8 text-center bg-slate-950/30 border border-dashed border-slate-800 rounded-xl space-y-2">
                        <CheckCircle2 className="h-10 w-10 text-emerald-500 mx-auto" />
                        <p className="text-sm font-bold text-slate-200">
                          {currentLanguage === 'so' ? 'Ma jiraan biilal sugan!' : 'No pending bills available!'}
                        </p>
                        <p className="text-xs text-slate-500">
                          {currentLanguage === 'so'
                            ? 'Dhamaan biilasha diiwaanka ku jira waa la wada bixiyey.'
                            : 'All recorded payments in the system are settled. Outstanding invoices are at 0.'}
                        </p>
                      </div>
                    ) : (
                      <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-950/20">
                        <div className="overflow-x-auto max-h-[35vh]">
                          <table className="w-full text-left text-xs text-slate-300">
                            <thead className="bg-slate-950 text-slate-400 uppercase font-bold tracking-wider border-b border-slate-800 sticky top-0">
                              <tr>
                                <th className="p-3 w-10">Select</th>
                                <th className="p-3">{currentLanguage === 'so' ? 'Invois' : 'Invoice No.'}</th>
                                <th className="p-3">{currentLanguage === 'so' ? 'Magaca' : 'Tenant'}</th>
                                <th className="p-3">{currentLanguage === 'so' ? 'Bisha' : 'Billing Month'}</th>
                                <th className="p-3 text-right">{currentLanguage === 'so' ? 'Cadadka' : 'Amount'}</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800 font-sans">
                              {pendingPaymentsForBatch.map(pay => (
                                <tr 
                                  key={pay.id} 
                                  className={`hover:bg-slate-800/30 cursor-pointer ${selectedBatchInvoices.includes(pay.id) ? 'bg-indigo-600/5' : ''}`}
                                  onClick={() => handleTogglePending(pay.id)}
                                >
                                  <td className="p-3" onClick={(e) => e.stopPropagation()}>
                                    <input 
                                      type="checkbox"
                                      checked={selectedBatchInvoices.includes(pay.id)}
                                      onChange={() => handleTogglePending(pay.id)}
                                      className="rounded bg-slate-800 border-slate-700 text-indigo-600 focus:ring-0 cursor-pointer h-4 w-4"
                                    />
                                  </td>
                                  <td className="p-3 font-mono font-bold text-indigo-400">{pay.invoiceNumber}</td>
                                  <td className="p-3 text-slate-200">
                                    <span className="font-semibold block">{pay.tenantName}</span>
                                    <span className="text-[10px] text-slate-500 font-mono block">{pay.propertyName}</span>
                                  </td>
                                  <td className="p-3 text-slate-400 font-medium">{pay.billingMonth}</td>
                                  <td className="p-3 text-right font-mono font-bold text-slate-200">{formatCurrency(pay.amount)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-5 border-t border-slate-800 flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-4 bg-slate-950/40">
              <div className="text-xs text-slate-400 text-left">
                {batchTab === 'generate' ? (
                  <span>
                    {currentLanguage === 'so'
                      ? `${tenantsWithoutBill.length} kirayste ayaa dhiman oo loo dhalin karaa biilal.`
                      : `${tenantsWithoutBill.length} tenants are outstanding for this monthly cycle.`}
                  </span>
                ) : (
                  <div className="flex items-center gap-3 font-mono text-slate-300">
                    <div>
                      Selected: <span className="font-bold text-indigo-400">{selectedBatchInvoices.length}</span> / {pendingPaymentsForBatch.length}
                    </div>
                    <div className="h-3 w-px bg-slate-850" />
                    <div>
                      Total Value: <span className="font-bold text-emerald-400">{formatCurrency(batchTotalAmount)}</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsBatchModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  {currentLanguage === 'so' ? 'Xir' : 'Close'}
                </button>

                {batchTab === 'generate' ? (
                  <button
                    type="button"
                    disabled={tenantsWithoutBill.length === 0}
                    onClick={handleBatchGenerateInvoices}
                    className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:pointer-events-none text-white text-xs font-bold rounded-xl transition shadow-md shadow-indigo-600/10 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    <span>
                      {currentLanguage === 'so' 
                        ? `Dhal ${tenantsWithoutBill.length} Biilal oo Sugan` 
                        : `Generate ${tenantsWithoutBill.length} Pending Bills`}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={selectedBatchInvoices.length === 0}
                    onClick={() => setIsBatchPrinting(true)}
                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:pointer-events-none text-white text-xs font-bold rounded-xl transition shadow-md shadow-emerald-600/10 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Printer className="h-4 w-4" />
                    <span>
                      {currentLanguage === 'so'
                        ? `Daabac ${selectedBatchInvoices.length} Invois`
                        : `Compile & Print ${selectedBatchInvoices.length} Invoices`}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Full-screen Batch Invoices Print & Compilation Overlay */}
      {isBatchPrinting && (
        <div className="fixed inset-0 bg-slate-950 z-55 overflow-y-auto flex flex-col" id="batch-print-preview-overlay">
          {/* Controls Bar */}
          <div className="p-4 bg-slate-900 border-b border-slate-800 flex flex-col sm:flex-row justify-between items-center gap-4 sticky top-0 no-print z-50">
            <div className="flex items-start gap-3 text-left">
              <div className="p-2 bg-emerald-500/10 text-emerald-400 rounded-lg shrink-0">
                <Printer className="h-5 w-5" />
              </div>
              <div>
                <h4 className="font-extrabold text-sm text-white">
                  {currentLanguage === 'so' ? 'Diyaarinta Dufcadda PDF / Invois-yada' : 'Batch PDF Invoice Compilation'}
                </h4>
                <p className="text-slate-400 text-xs mt-0.5 leading-relaxed">
                  {currentLanguage === 'so'
                    ? `Waxaad diyaaridisay ${selectedBatchInvoices.length} Invois. Isticmaal badhanka "Trigger" kadib dooro "Save as PDF".`
                    : `You compiled ${selectedBatchInvoices.length} invoices. Click "Trigger System Print" and choose "Save as PDF" to generate your consolidated document.`}
                </p>
              </div>
            </div>
            
            <div className="flex items-center gap-2.5 w-full sm:w-auto">
              <button
                onClick={() => setIsBatchPrinting(false)}
                className="flex-1 sm:flex-initial px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl transition cursor-pointer"
              >
                {currentLanguage === 'so' ? 'Dib u Noqo' : 'Go Back'}
              </button>
              <button
                onClick={() => window.print()}
                className="flex-1 sm:flex-initial px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-1.5 cursor-pointer animate-pulse font-extrabold"
              >
                <Printer className="h-4.5 w-4.5" />
                <span>{currentLanguage === 'so' ? 'Daabac Dufcadda' : 'Trigger System Print'}</span>
              </button>
            </div>
          </div>

          {/* Printable Styles for exact compilation layout */}
          <style dangerouslySetInnerHTML={{ __html: `
            @media print {
              html, body {
                background-color: white !important;
                color: black !important;
              }
              .no-print {
                display: none !important;
              }
              #batch-print-area {
                display: block !important;
                background-color: white !important;
              }
              .print-page-block {
                background: white !important;
                border: none !important;
                padding: 0 !important;
                margin: 0 !important;
                box-shadow: none !important;
                width: 100% !important;
                page-break-after: always !important;
                break-after: page !important;
              }
              /* Hide standard browser page numbers, headers and footers optionally */
              @page {
                size: portrait;
                margin: 1.5cm;
              }
            }
          `}} />

          {/* Render compiled batch of invoices */}
          <div className="flex-1 bg-slate-950 p-6 md:p-12 overflow-y-auto no-scrollbar" id="batch-print-area">
            <div className="space-y-12 max-w-3xl mx-auto print:space-y-0">
              {selectedInvoicesData.map((invoice, index) => (
                <div 
                  key={invoice.id} 
                  className="bg-white p-8 md:p-12 rounded-2xl border border-slate-200 shadow-xl relative print-page-block text-slate-800 flex flex-col justify-between min-h-[85vh] print:min-h-0 print:h-full print:border-none print:shadow-none"
                >
                  {/* Top content wrapper */}
                  <div className="space-y-6">
                    {/* Invoice header */}
                    <div className="flex justify-between items-start">
                      <div className="text-left">
                        <h2 className="text-xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                          <span className="p-1.5 bg-indigo-600 text-white rounded-md text-xs font-mono">HMS</span>
                          HOME MANAGEMENT
                        </h2>
                        <p className="text-[10px] text-slate-400 mt-1 font-mono uppercase tracking-wider">Property & Tenant Services Billing</p>
                      </div>
                      <div className="px-4 py-1.5 border-3 border-amber-500 text-amber-600 bg-amber-50/50 rounded-md text-xs font-extrabold tracking-widest font-mono uppercase transform rotate-6">
                        {invoice.status === 'Pending' ? t.pending : t.overdue}
                      </div>
                    </div>

                    {/* Metadata grids */}
                    <div className="grid grid-cols-2 gap-4 border-y border-slate-100 py-4 text-[11px] text-left">
                      <div>
                        <p className="font-bold text-slate-400 uppercase tracking-wider mb-1">Invoice Details</p>
                        <p className="text-slate-800 font-extrabold font-mono text-xs font-bold">No: {invoice.invoiceNumber}</p>
                        <p className="text-slate-600 mt-0.5">Billing Month: <span className="font-semibold text-slate-800">{invoice.billingMonth}</span></p>
                        <p className="text-slate-600">Issued On: <span className="font-semibold text-slate-800">{invoice.date}</span></p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-slate-400 uppercase tracking-wider mb-1">HMS Operations</p>
                        <p className="text-slate-800 font-bold">HMS HQ Mogadishu / Somalia</p>
                        <p className="text-slate-500">billing@hms-management.com</p>
                        <p className="text-slate-500">+252 61 555 1234</p>
                      </div>
                    </div>

                    {/* From / To address boxes */}
                    <div className="grid grid-cols-2 gap-4 text-[11px] text-left">
                      <div className="p-3 bg-slate-50 border border-slate-100 rounded-xl">
                        <p className="font-bold text-slate-400 uppercase tracking-wider mb-1">Tenant Information</p>
                        <p className="text-sm font-extrabold text-slate-800 flex items-center gap-1.5 mt-1">
                          <User className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          {invoice.tenantName}
                        </p>
                        <p className="text-slate-500 mt-0.5 font-sans font-medium">Registered Active Tenant</p>
                      </div>
                      <div className="p-3 bg-slate-50 border border-slate-100 rounded-xl">
                        <p className="font-bold text-slate-400 uppercase tracking-wider mb-1">Issued For Property</p>
                        <p className="text-sm font-extrabold text-slate-800 flex items-center gap-1.5 mt-1">
                          <Building className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          {invoice.propertyName}
                        </p>
                        <p className="text-slate-500 mt-0.5 font-sans font-medium">HMS Managed Asset</p>
                      </div>
                    </div>

                    {/* Item lines table */}
                    <div className="border border-slate-100 rounded-xl overflow-hidden mt-2">
                      <table className="w-full text-[11px] text-left">
                        <thead>
                          <tr className="bg-slate-50 text-slate-500 font-bold border-b border-slate-100">
                            <th className="p-3">Description</th>
                            <th className="p-3 text-right">Qty</th>
                            <th className="p-3 text-right">Unit Price</th>
                            <th className="p-3 text-right">Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700">
                          <tr>
                            <td className="p-3">
                              <p className="font-bold">Rent Payment for {invoice.billingMonth}</p>
                              <p className="text-[9px] text-slate-400 mt-0.5">{invoice.propertyName}</p>
                            </td>
                            <td className="p-3 text-right font-mono">1 Mo</td>
                            <td className="p-3 text-right font-mono">{formatCurrency(invoice.amount)}</td>
                            <td className="p-3 text-right font-bold font-mono text-slate-900">{formatCurrency(invoice.amount)}</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    {/* Totals computation */}
                    <div className="flex justify-end pt-4 border-t border-slate-100 text-[11px]">
                      <div className="w-56 space-y-1.5 text-slate-600 text-left">
                        <div className="flex justify-between font-sans">
                          <span>Subtotal:</span>
                          <span className="font-mono">{formatCurrency(invoice.amount)}</span>
                        </div>
                        <div className="flex justify-between font-sans">
                          <span>Tax / Service (0%):</span>
                          <span className="font-mono">$0.00</span>
                        </div>
                        <div className="flex justify-between text-xs font-extrabold text-slate-900 pt-1.5 border-t border-slate-100">
                          <span>Grand Total Due:</span>
                          <span className="font-mono text-indigo-600 text-sm font-bold">{formatCurrency(invoice.amount)}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Footnotes block */}
                  <div className="pt-6 text-center text-[9px] text-slate-400 border-t border-slate-100 font-mono mt-8">
                    <p>Mahadsanid! Waad ku mahadsantahay la-macaamilka HMS.</p>
                    <p className="mt-0.5">Invoice generated autonomously during batch billing run. Page {index + 1} of {selectedBatchInvoices.length}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Somali Mobile Payment Gateway Modal */}
      {selectedPaymentForGateway && (
        <div className="fixed inset-0 bg-slate-900/75 backdrop-blur-md flex items-center justify-center p-4 z-50 transition-all duration-300" id="somali-payment-gateway-modal">
          <div className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-100 flex flex-col relative animate-in zoom-in-95 duration-200">
            {/* Header */}
            <div className={`p-4 text-white flex items-center justify-between transition-colors duration-300 ${
              selectedMethod === 'EVC' ? 'bg-indigo-600' :
              selectedMethod === 'eDahab' ? 'bg-amber-600' :
              'bg-emerald-600'
            }`}>
              <div className="flex items-center gap-2.5">
                <div className="p-1.5 bg-white/10 rounded-lg">
                  <CreditCard className="h-5 w-5 text-white" />
                </div>
                <div>
                  <h3 className="text-xs font-black uppercase tracking-wider">
                    {currentLanguage === 'so' ? 'ALBAABKA LACAG BIXINTA TOOSKA AH' : 'SOMALI MOBILE MONEY GATEWAY'}
                  </h3>
                  <p className="text-[10px] text-white/80 font-medium">
                    {currentLanguage === 'so' ? 'Adeegga EVC Plus, eDahab, iyo Jeeb' : 'Simulated Direct Settlement API Gateway'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedPaymentForGateway(null)}
                className="p-1 hover:bg-white/10 rounded-lg text-white/80 hover:text-white transition cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Content Body */}
            <div className="p-6 overflow-y-auto max-h-[80vh] space-y-5">
              
              {/* Payment Details Card */}
              <div className="bg-slate-50 rounded-xl p-4 border border-slate-100 space-y-2.5">
                <div className="flex justify-between items-start">
                  <div>
                    <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                      {currentLanguage === 'so' ? 'Macmiilka' : 'Tenant'}
                    </h4>
                    <p className="text-xs font-bold text-slate-800">{selectedPaymentForGateway.tenantName}</p>
                  </div>
                  <div className="text-right">
                    <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                      {currentLanguage === 'so' ? 'Biilka' : 'Invoice'}
                    </h4>
                    <p className="text-xs font-bold text-slate-800 font-mono">{selectedPaymentForGateway.invoiceNumber}</p>
                  </div>
                </div>

                <div className="border-t border-slate-200/60 pt-2.5 flex justify-between items-center">
                  <div>
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                      {currentLanguage === 'so' ? 'Bisha & Guriga' : 'Property & Period'}
                    </span>
                    <span className="text-xs font-semibold text-slate-600">
                      {selectedPaymentForGateway.propertyName} ({selectedPaymentForGateway.billingMonth})
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                      {currentLanguage === 'so' ? 'Cadadka' : 'Total Amount'}
                    </span>
                    <span className="text-lg font-black text-indigo-600 font-mono">{formatCurrency(selectedPaymentForGateway.amount)}</span>
                  </div>
                </div>
              </div>

              {/* Step 1: Select payment method & enter phone */}
              {paymentGatewayStep === 'select' && (
                <div className="space-y-4">
                  <div>
                    <label className="text-xs font-extrabold text-slate-700 dark:text-slate-300 block mb-2">
                      {currentLanguage === 'so' ? '1. Dooro Adeegga Lacag Bixinta:' : '1. Select Payment System Provider:'}
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {GATEWAYS.map(gw => (
                        <button
                          key={gw.id}
                          type="button"
                          onClick={() => setSelectedMethod(gw.id)}
                          className={`p-3 rounded-xl border-2 text-center transition flex flex-col items-center gap-1 cursor-pointer ${
                            selectedMethod === gw.id
                              ? `${gw.borderColor} ${gw.bgColor} shadow-sm`
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-slate-300'
                          }`}
                        >
                          <span className="text-xl">{gw.emoji}</span>
                          <span className={`text-xs font-black ${selectedMethod === gw.id ? gw.color : 'text-slate-700 dark:text-slate-200'}`}>{gw.label}</span>
                          <span className="text-[9px] text-slate-400">{currentLanguage === 'so' ? gw.labelSo : gw.description}</span>
                          {selectedMethod === gw.id && <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse mt-0.5" />}
                        </button>
                      ))}
                    </div>
                  </div>

                  <form onSubmit={handleTriggerUssdPush} className="space-y-3">
                    {selectedMethod !== 'CASH' && (
                      <div className="space-y-1.5">
                        <label className="text-xs font-extrabold text-slate-700 dark:text-slate-300 block">
                          {currentLanguage === 'so' ? '2. Geli Lambarka Mobile-ka:' : '2. Enter Customer Mobile Number:'}
                        </label>
                        <div className="flex gap-2">
                          <div className="bg-slate-100 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg px-3 py-2.5 text-xs font-bold text-slate-500 flex items-center justify-center shrink-0">
                            🇸🇴 +252
                          </div>
                          <input
                            type="tel"
                            value={phoneNumber}
                            onChange={e => { setPhoneNumber(e.target.value.replace(/\D/g, '')); setGatewayError(null); }}
                            placeholder={GATEWAYS.find(g => g.id === selectedMethod)?.phonePrefix
                              ? `${GATEWAYS.find(g => g.id === selectedMethod)?.phonePrefix}xxxxxxx`
                              : '6xxxxxxxxx'}
                            className="flex-1 text-xs font-bold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-lg px-3.5 py-2.5 focus:outline-none focus:border-indigo-500 font-mono tracking-wider"
                            maxLength={9}
                            required
                          />
                        </div>
                        <p className="text-[10px] text-slate-400">
                          {currentLanguage === 'so'
                            ? 'Gateway-ga wuxuu u diri doonaa USSD push taleefanka macaamilka si toos ah.'
                            : 'The gateway will trigger a USSD push directly to the customer phone.'}
                        </p>
                      </div>
                    )}
                    <button type="submit" className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg transition cursor-pointer">
                      {currentLanguage === 'so' ? 'Dir Codsiga Lacag Bixinta' : 'Initiate Payment Request'}
                    </button>
                  </form>
                </div>
              )}

              {/* Step 2: USSD Simulator */}
              {paymentGatewayStep === 'ussd' && (
                <div className="space-y-4 animate-in fade-in zoom-in duration-300">
                  <div className="bg-amber-50 border border-amber-100 p-3 rounded-xl">
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-widest">
                      {currentLanguage === 'so' ? 'Shabakadda Telefoonka Macmiilka' : 'Interactive Handset USSD Simulator'}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {currentLanguage === 'so' ? 'U kuurgal screen-ka telefoonka macmiilka hadda:' : 'Watch the customer\'s simulated screen response in real-time below:'}
                    </p>
                  </div>

                  {/* Smartphone Frame Outer Shell */}
                  <div className="mx-auto max-w-[280px] bg-slate-950 rounded-[36px] p-3 shadow-xl border-4 border-slate-800 relative">
                    {/* Speaker notch */}
                    <div className="absolute top-1 left-1/2 -translate-x-1/2 w-16 h-4 bg-slate-950 rounded-b-xl flex items-center justify-center">
                      <div className="w-8 h-1 bg-slate-800 rounded-full" />
                    </div>

                    {/* Smartphone Screen Inner */}
                    <div className="bg-slate-900 rounded-[28px] p-4 text-white font-mono aspect-[9/16] flex flex-col justify-between overflow-hidden relative pt-6 text-[11px]">
                      {/* Top bar status */}
                      <div className="flex justify-between items-center text-[8px] text-slate-400 font-sans px-1 select-none">
                        <span>{selectedMethod === 'EVC' ? 'Hormuud' : selectedMethod === 'eDahab' ? 'Somtel' : 'Golis'} LTE</span>
                        <div className="flex items-center gap-1">
                          <span>100%</span>
                          <span className="w-3.5 h-2 border border-slate-400 rounded-xs flex items-center p-px"><span className="w-full h-full bg-slate-200 rounded-xs block" /></span>
                        </div>
                      </div>

                      {/* Monospace Interactive USSD Window Overlay */}
                      <div className="my-auto bg-slate-100 text-slate-900 p-4 rounded-xl shadow-2xl border border-slate-300 space-y-3 font-mono animate-in zoom-in-95 duration-150">
                        <div className="text-[10px] font-bold text-center border-b border-slate-200 pb-1.5 text-slate-500 tracking-wider">
                          {selectedMethod === 'EVC' ? 'Hormuud EVC Plus' : selectedMethod === 'eDahab' ? 'Somtel eDahab' : 'Jeeb Wallet API'}
                        </div>
                        
                        <p className="text-[10px] text-slate-800 leading-relaxed font-semibold">
                          {selectedMethod === 'EVC' ? (
                            currentLanguage === 'so' 
                              ? `HMS wuxuu kaa codsaday $${selectedPaymentForGateway.amount}. Geli PIN-kaaga si aad u xaqiijiso:`
                              : `HMS requested payment of $${selectedPaymentForGateway.amount}. Enter EVC PIN to approve:`
                          ) : selectedMethod === 'eDahab' ? (
                            currentLanguage === 'so'
                              ? `eDahab: Geli PIN-kaaga sirta ah si aad u bixiso $${selectedPaymentForGateway.amount} oo ku socota HMS:`
                              : `eDahab: Enter your security PIN to approve $${selectedPaymentForGateway.amount} to HMS:`
                          ) : (
                            currentLanguage === 'so'
                              ? `Jeeb Wallet: Geli furahaaga sirta ah si aad u fasaxdo bixinta $${selectedPaymentForGateway.amount} ee HMS:`
                              : `Jeeb Wallet: Enter your pin code to release $${selectedPaymentForGateway.amount} payment for HMS:`
                          )}
                        </p>

                        <input
                          type="password"
                          value={paymentPin}
                          onChange={(e) => setPaymentPin(e.target.value.replace(/\D/g, ''))}
                          className="w-full bg-slate-200 border-b-2 border-indigo-600 text-center py-1.5 focus:outline-hidden text-slate-900 font-bold text-sm tracking-widest placeholder:text-slate-400"
                          maxLength={4}
                          placeholder="••••"
                          autoFocus
                          required
                        />

                        <div className="grid grid-cols-2 gap-2 text-[9px] font-bold">
                          <button
                            type="button"
                            onClick={() => setPaymentGatewayStep('select')}
                            className="bg-slate-200 hover:bg-slate-300 text-slate-700 py-1.5 rounded-lg active:scale-95 transition cursor-pointer"
                          >
                            {currentLanguage === 'so' ? 'Ka noqo' : 'Cancel'}
                          </button>
                          <button
                            type="button"
                            onClick={handleConfirmPaymentPin}
                            className={`text-white py-1.5 rounded-lg active:scale-95 transition cursor-pointer ${
                              selectedMethod === 'EVC' ? 'bg-indigo-600 hover:bg-indigo-700' :
                              selectedMethod === 'eDahab' ? 'bg-amber-600 hover:bg-amber-700' :
                              'bg-emerald-600 hover:bg-emerald-700'
                            }`}
                          >
                            {currentLanguage === 'so' ? 'Dir (Send)' : 'Send'}
                          </button>
                        </div>
                      </div>

                      {/* Home button circle */}
                      <div className="w-6 h-6 border border-slate-700 rounded-full mx-auto select-none opacity-30 shrink-0" />
                    </div>
                  </div>
                </div>
              )}

              {/* Step 3: API Processing Spinner Logs */}
              {paymentGatewayStep === 'processing' && (
                <div className="py-6 space-y-5 text-center">
                  <div className="relative w-16 h-16 mx-auto">
                    {/* Custom high-craft spinner */}
                    <div className={`absolute inset-0 rounded-full border-4 border-slate-100 ${
                      selectedMethod === 'EVC' ? 'border-t-indigo-600' :
                      selectedMethod === 'eDahab' ? 'border-t-amber-600' :
                      'border-t-emerald-600'
                    } animate-spin`} />
                  </div>

                  <div className="space-y-1">
                    <h4 className="text-xs font-bold text-slate-800 uppercase tracking-widest">
                      {currentLanguage === 'so' ? 'La xaqiijinayo xisaabta...' : 'Processing Payment...'}
                    </h4>
                    <p className="text-[10px] text-slate-400">
                      {currentLanguage === 'so' ? 'Macaamiil, fadlan ha xirin boggan' : 'Please do not close or refresh this view'}
                    </p>
                  </div>

                  {/* Real-time console transaction log outputs */}
                  <div className="bg-slate-900 rounded-xl p-4 text-left font-mono text-[9px] text-emerald-400 space-y-2 border border-slate-950 shadow-inner h-32 overflow-y-auto">
                    <div className="text-slate-500 font-semibold border-b border-slate-800 pb-1 flex justify-between">
                      <span>STATION LOG SYSTEM</span>
                      <span className="animate-pulse text-rose-500">● GATEWAY_LIVE</span>
                    </div>
                    {processingLogs.map((log, index) => (
                      <div key={index} className="flex gap-2 items-start animate-fade-in">
                        <span className="text-slate-600 font-bold">[{new Date().toLocaleTimeString()}]</span>
                        <span className="leading-relaxed">{log}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Step 4: Success Receipt */}
              {paymentGatewayStep === 'success' && (
                <div className="py-2 space-y-5 text-center">
                  {/* Circle Checkmark Animation */}
                  <div className="w-16 h-16 bg-emerald-50 border-2 border-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto animate-bounce">
                    <CheckCircle2 className="h-9 w-9" />
                  </div>

                  <div className="space-y-1">
                    <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider">
                      {currentLanguage === 'so' ? 'LACAG BIXINTU WAA GUULEYSATAY!' : 'PAYMENT COMPLETED SUCCESSFULLY!'}
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      {currentLanguage === 'so' ? 'Diiwaanka lacag bixinta waxaa si toos ah loogu kaydiyey HMS.' : 'HMS records has been settled with verified network receipt below.'}
                    </p>
                  </div>

                  {/* Mobile Slip Receipt mockup */}
                  <div className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-xl p-4 space-y-3 text-left text-xs text-slate-600 font-mono max-w-sm mx-auto relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-1.5 bg-emerald-600 text-white text-[8px] font-bold uppercase rounded-bl-lg select-none">
                      {currentLanguage === 'so' ? 'LA BIXIYEY' : 'SETTLED'}
                    </div>

                    <div className="text-center font-bold text-slate-800 border-b border-slate-200/60 pb-2 flex flex-col gap-0.5">
                      <span>HMS PAYMENT SYSTEM RECEIPT</span>
                      <span className="text-[9px] text-slate-400 font-normal">Somalia Inter-network Clearing API</span>
                    </div>

                    <div className="space-y-1.5 text-[11px]">
                      <div className="flex justify-between">
                        <span className="text-slate-400">Merchant Name:</span>
                        <span className="font-semibold text-slate-800">HMS Ltd</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">System Provider:</span>
                        <span className="font-bold text-slate-800">
                          {GATEWAYS.find(g => g.id === selectedMethod)?.labelSo || selectedMethod}
                        </span>
                      </div>
                      {selectedMethod !== 'CASH' && (
                        <div className="flex justify-between">
                          <span className="text-slate-400">Recipient Phone:</span>
                          <span className="font-bold text-slate-800 font-sans">+252 {phoneNumber}</span>
                        </div>
                      )}
                      <div className="flex justify-between">
                        <span className="text-slate-400">Transaction ID:</span>
                        <span className="font-bold text-slate-800 font-mono text-[10px]">{currentTransactionId || `TXN-${Math.floor(Math.random() * 90000000 + 10000000)}`}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Date & Time:</span>
                        <span className="font-medium text-slate-800">{new Date().toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between border-t border-slate-200/60 pt-2 text-xs font-bold">
                        <span className="text-slate-900 font-bold uppercase">Total Settled:</span>
                        <span className="text-indigo-600 font-black">{formatCurrency(selectedPaymentForGateway.amount)}</span>
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => setSelectedPaymentForGateway(null)}
                    className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl transition cursor-pointer"
                  >
                    {currentLanguage === 'so' ? 'Xir & Ku Laabo Liiska' : 'Close & Refresh Records'}
                  </button>
                </div>
              )}

            </div>
          </div>
        </div>
      )}

      {/* View QR Code Modal */}
      {qrModalPayment && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs no-print" id="qr-code-viewer-modal">
          <div className="bg-white rounded-2xl max-w-sm w-full shadow-2xl overflow-hidden border border-slate-100 flex flex-col animate-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
              <span className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                <QrCode className="h-4.5 w-4.5 text-indigo-600" />
                {currentLanguage === 'so' ? 'Koodhka QR ee Bixinta' : 'Scan to Pay QR Code'}
              </span>
              <button 
                onClick={() => setQrModalPayment(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Content */}
            <div className="p-6 text-center space-y-5 flex flex-col items-center">
              <div className="space-y-1">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest font-mono">Invoice Number</p>
                <h4 className="text-base font-black text-indigo-600 font-mono">{qrModalPayment.invoiceNumber}</h4>
              </div>

              {/* QR Container */}
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 flex items-center justify-center shadow-inner relative group">
                <div className="bg-white p-3 rounded-xl border border-slate-200/50 shadow-md">
                  <QRCodeSVG 
                    value={`${window.location.origin}${window.location.pathname}?pay_id=${qrModalPayment.id}`}
                    size={160}
                    level={"H"}
                  />
                </div>
              </div>

              {/* Payment Details */}
              <div className="bg-slate-50/80 rounded-xl p-3 w-full text-xs space-y-2 border border-slate-100 text-left font-sans">
                <div className="flex justify-between">
                  <span className="text-slate-400">{currentLanguage === 'so' ? 'Kiraystaha' : 'Tenant'}:</span>
                  <span className="font-bold text-slate-800">{qrModalPayment.tenantName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">{currentLanguage === 'so' ? 'Guriga' : 'Property'}:</span>
                  <span className="font-semibold text-slate-700">{qrModalPayment.propertyName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">{currentLanguage === 'so' ? 'Muddada biilka' : 'Billing Cycle'}:</span>
                  <span className="font-medium text-slate-700 font-mono">{qrModalPayment.billingMonth}</span>
                </div>
                <div className="flex justify-between border-t border-slate-200/50 pt-2 font-bold text-sm">
                  <span className="text-slate-900">{currentLanguage === 'so' ? 'Wadarta Guud' : 'Amount Due'}:</span>
                  <span className="text-indigo-600 font-black font-mono">{formatCurrency(qrModalPayment.amount)}</span>
                </div>
              </div>

              {/* Status explanation */}
              <p className="text-[11px] text-slate-500 font-medium leading-relaxed">
                {currentLanguage === 'so' 
                  ? 'U isticmaal kamarada telefoonkaaga ama scanner si aad u skenarto koodhkan, oo aad si toos ah ugu bilowdo lacag bixinta taleefankaaga.'
                  : 'Scan this QR code with your mobile camera to load this invoice on your device and complete secure payment.'}
              </p>

              {/* Simulated Deep-link Checkout button */}
              {qrModalPayment.status !== 'Paid' ? (
                <button
                  onClick={() => {
                    handleOpenGateway(qrModalPayment);
                    setQrModalPayment(null);
                  }}
                  className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white text-xs font-bold rounded-xl transition flex items-center justify-center gap-1.5 shadow-md shadow-indigo-600/10 cursor-pointer"
                >
                  <CreditCard className="h-4 w-4" />
                  <span>{currentLanguage === 'so' ? 'Ku Bixi EVC/eDahab (Simulate)' : 'Initiate Checkout (Simulation)'}</span>
                </button>
              ) : (
                <div className="w-full py-2 bg-emerald-50 text-emerald-700 text-xs font-bold rounded-xl border border-emerald-100 flex items-center justify-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{currentLanguage === 'so' ? 'Biilkan Waa La Bixiyey' : 'Invoice Already Paid'}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
