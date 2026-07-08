import { useState, FormEvent } from 'react';
import { 
  Building2, 
  Receipt, 
  Wallet, 
  Wrench, 
  PlusCircle, 
  BellRing, 
  TrendingUp, 
  Clock, 
  UserPlus, 
  ArrowUpRight,
  TrendingDown,
  CheckCircle2,
  X,
  AlertTriangle
} from 'lucide-react';
import { 
  ResponsiveContainer, 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip as ChartTooltip
} from 'recharts';
import { TRANSLATIONS, Language } from '../translations';
import { Property, Tenant, Payment, Expense, MaintenanceTask, AppNotification, UserRole, User as UserType, PaymentStatus, TaskPriority } from '../types';
import { formatCurrency, generateId, generateInvoiceNumber, getBillingMonths } from '../utils';

const translateMonthToSomali = (monthStr: string): string => {
  const [mName] = monthStr.split(' ');
  const mapping: Record<string, string> = {
    January: 'Janaayo',
    February: 'Febraayo',
    March: 'Maarso',
    April: 'Abriil',
    May: 'May',
    June: 'Juun',
    July: 'Luulyo',
    August: 'Agoosto',
    September: 'Sebtembar',
    October: 'Oktoobar',
    November: 'Nofeembar',
    December: 'Diisember'
  };
  return mapping[mName] || mName;
};

interface DashboardProps {
  currentLanguage: Language;
  currentRole: UserRole;
  properties: Property[];
  tenants: Tenant[];
  payments: Payment[];
  expenses: Expense[];
  tasks: MaintenanceTask[];
  notifications: AppNotification[];
  setActiveTab: (tab: string) => void;
  openModal: (modalType: 'invoice' | 'expense' | 'task') => void;
  onAddPayment?: (payment: Payment) => void;
  onAddExpense?: (expense: Expense) => void;
  onAddTask?: (task: MaintenanceTask) => void;
  systemUsers?: UserType[];
}

export default function Dashboard({
  currentLanguage,
  currentRole,
  properties,
  tenants,
  payments,
  expenses,
  tasks,
  notifications,
  setActiveTab,
  openModal,
  onAddPayment,
  onAddExpense,
  onAddTask,
  systemUsers
}: DashboardProps) {
  const t = TRANSLATIONS[currentLanguage];

  const todayStr = '2026-07-03';

  const labels = {
    overviewTitle: currentLanguage === 'so' ? 'Aragtida Guud ee Dayactirka' : 'Maintenance Overview',
    overviewDesc: currentLanguage === 'so' ? 'Soo koobidda hawlaha soo socda, dib-u-dhacyada, iyo codsiyada mudnaanta sare leh.' : 'A summary of upcoming tasks, overdue repairs, and high-priority maintenance requests.',
    upcomingTasks: currentLanguage === 'so' ? 'Hawlaha Soo Socda' : 'Upcoming Tasks',
    overdueRepairs: currentLanguage === 'so' ? 'Hagaajinta Dib u Dhacay' : 'Overdue Repairs',
    highPriority: currentLanguage === 'so' ? 'Mudnaanta Sare' : 'High Priority',
    noTasks: currentLanguage === 'so' ? 'Ma jiraan hawlo qorshaysan' : 'No upcoming tasks scheduled',
    noOverdue: currentLanguage === 'so' ? 'Ma jiraan hawlo dib u dhacay! Beer dhowr ah.' : 'Hooray! No overdue repairs found.',
    noHighPriority: currentLanguage === 'so' ? 'Ma jiraan hawlo mudnaan sare leh' : 'No urgent high-priority requests',
    assignedTo: currentLanguage === 'so' ? 'Loo xil-saaray' : 'Assigned to',
    due: currentLanguage === 'so' ? 'Xilliga bixinta' : 'Due',
    overdueBy: currentLanguage === 'so' ? 'Dib u dhacay' : 'Overdue by',
    days: currentLanguage === 'so' ? 'maalmood' : 'days',
    today: currentLanguage === 'so' ? 'Maanta' : 'Today',
  };

  // Get active tasks for the current user's role context
  const activeTasksForOverview = tasks.filter(task => {
    if (currentRole === 'Tenant') {
      const tenantProperty = properties.find(p => p.name.includes("Shaacoor") || p.id === 'prop-1');
      return (tenantProperty && task.propertyName === tenantProperty.name) || task.assignedToName === "Ahmed Yasin";
    }
    return true;
  });

  // 1. Upcoming Tasks (Pending or In Progress, dueDate >= today)
  const upcomingTasks = activeTasksForOverview.filter(task => 
    task.status !== 'Completed' && task.dueDate >= todayStr
  ).sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  // 2. Overdue Repairs (Pending or In Progress, dueDate < today)
  const overdueTasks = activeTasksForOverview.filter(task => 
    task.status !== 'Completed' && task.dueDate < todayStr
  ).sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  // 3. High-Priority Maintenance Requests (Pending or In Progress, priority === 'High')
  const highPriorityTasks = activeTasksForOverview.filter(task => 
    task.status !== 'Completed' && task.priority === 'High'
  ).sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  // Quick Add Modal States
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);

  // Task filter state
  const [dashboardTaskFilter, setDashboardTaskFilter] = useState<'All' | 'Pending' | 'In Progress' | 'Completed'>('All');

  // Form States - Payment
  const [payTenantId, setPayTenantId] = useState('');
  const [payAmount, setPayAmount] = useState(0);
  const [payTenantError, setPayTenantError] = useState(false);
  const [payMonth, setPayMonth] = useState(getBillingMonths()[5] || 'June 2026'); // June 2026
  const [payStatus, setPayStatus] = useState<PaymentStatus>('Paid');
  const [payDate, setPayDate] = useState('2026-06-28');

  // Form States - Expense
  const [expPropertyId, setExpPropertyId] = useState('');
  const [expCategory, setExpCategory] = useState<Expense['category']>('Electricity');
  const [expAmount, setExpAmount] = useState(100);
  const [expDate, setExpDate] = useState('2026-06-28');
  const [expDescription, setExpDescription] = useState('');

  // Form States - Task
  const [taskTitle, setTaskTitle] = useState('');
  const [taskPropertyId, setTaskPropertyId] = useState('');
  const [taskAssignedId, setTaskAssignedId] = useState('');
  const [taskPriority, setTaskPriority] = useState<TaskPriority>('Medium');
  const [taskDueDate, setTaskDueDate] = useState('2026-07-01');
  const [taskDescription, setTaskDescription] = useState('');

  // Submit Handlers
  const handleQuickPaymentSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!payTenantId) {
      setPayTenantError(true);
      return;
    }
    setPayTenantError(false);
    if (payAmount <= 0 || !onAddPayment) return;

    const tenant = tenants.find(t => t.id === payTenantId);
    const property = properties.find(p => p.id === tenant?.propertyId);

    if (tenant && property) {
      onAddPayment({
        id: generateId('pay'),
        tenantId: tenant.id,
        tenantName: tenant.name,
        propertyId: property.id,
        propertyName: property.name,
        amount: payAmount,
        date: payDate,
        status: payStatus,
        billingMonth: payMonth,
        invoiceNumber: generateInvoiceNumber()
      });
      setIsPaymentModalOpen(false);
    }
  };

  const handleQuickExpenseSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!expPropertyId || expAmount <= 0 || !expDescription || !onAddExpense) return;

    const property = properties.find(p => p.id === expPropertyId);
    if (property) {
      onAddExpense({
        id: generateId('exp'),
        propertyId: property.id,
        propertyName: property.name,
        category: expCategory,
        amount: expAmount,
        date: expDate,
        description: expDescription
      });
      setIsExpenseModalOpen(false);
    }
  };

  const handleQuickTaskSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!taskTitle || !taskPropertyId || !taskAssignedId || !onAddTask) return;

    const property = properties.find(p => p.id === taskPropertyId);
    const user = systemUsers?.find(u => u.id === taskAssignedId);

    if (property && user) {
      onAddTask({
        id: generateId('task'),
        title: taskTitle,
        propertyId: property.id,
        propertyName: property.name,
        assignedToId: user.id,
        assignedToName: user.name,
        dueDate: taskDueDate,
        status: 'Pending',
        priority: taskPriority,
        description: taskDescription
      });
      setIsTaskModalOpen(false);
    }
  };

  // Calculations based on role
  const isTenant = currentRole === 'Tenant';

  // If tenant, filter data specifically for this demo tenant (let's assume Ahmed Yasin)
  const tenantName = "Ahmed Yasin";
  const tenantProperty = properties.find(p => p.name.includes("Shaacoor") || p.id === 'prop-1'); // Ahmed's property
  const myTenant = tenants.find(ten => ten.name === tenantName);
  
  const tenantPayments = payments.filter(p => p.tenantName === tenantName);
  const tenantTasks = tasks.filter(task => task.propertyName === tenantProperty?.name || task.assignedToName === tenantName);

  // General counts (Admin/Manager)
  const totalProps = properties.length;
  const occupiedProps = properties.filter(p => p.status === 'Occupied').length;
  const vacantProps = totalProps - occupiedProps;
  const occupancyRate = totalProps > 0 ? Math.round((occupiedProps / totalProps) * 100) : 0;

  // Monthly expected rent
  const monthlyRentRevenue = properties.reduce((acc, p) => p.status === 'Occupied' ? acc + p.rentAmount : acc, 0);

  // Total logged expenses for June 2026
  const totalExpenseAmount = expenses.reduce((acc, e) => acc + e.amount, 0);

  // Active tasks
  const openTasksCount = tasks.filter(task => task.status !== 'Completed').length;

  // June 2026 rent collection progress
  const junePayments = payments.filter(p => p.billingMonth === 'June 2026');
  const rentCollectedThisMonth = junePayments.filter(p => p.status === 'Paid').reduce((acc, p) => acc + p.amount, 0);
  const totalRentBilledThisMonth = junePayments.reduce((acc, p) => acc + p.amount, 0);
  const collectionRate = totalRentBilledThisMonth > 0 ? Math.round((rentCollectedThisMonth / totalRentBilledThisMonth) * 100) : 0;

  // Maintenance tasks trend over last 6 months (Jan - Jun 2026)
  const taskMonthsList = [
    'January 2026', 'February 2026', 'March 2026', 'April 2026', 'May 2026', 'June 2026'
  ];

  const monthlyTasksData = taskMonthsList.map((monthStr, idx) => {
    const monthName = monthStr.split(' ')[0];
    const shortName = currentLanguage === 'so' ? translateMonthToSomali(monthStr) : monthName.slice(0, 3);
    
    // Count real tasks whose due date belongs to this month
    const realOpened = tasks.filter(task => {
      if (isTenant && !task.propertyName.includes("Shaacoor") && task.assignedToName !== "Ahmed Yasin") {
        return false;
      }
      const parts = task.dueDate.split('-');
      if (parts.length >= 2) {
        const year = parts[0];
        const monthNum = parseInt(parts[1], 10);
        const months = [
          'January', 'February', 'March', 'April', 'May', 'June',
          'July', 'August', 'September', 'October', 'November', 'December'
        ];
        if (monthNum >= 1 && monthNum <= 12) {
          return `${months[monthNum - 1]} ${year}` === monthStr;
        }
      }
      return false;
    }).length;

    const realClosed = tasks.filter(task => {
      if (isTenant && !task.propertyName.includes("Shaacoor") && task.assignedToName !== "Ahmed Yasin") {
        return false;
      }
      if (task.status !== 'Completed') return false;
      const parts = task.dueDate.split('-');
      if (parts.length >= 2) {
        const year = parts[0];
        const monthNum = parseInt(parts[1], 10);
        const months = [
          'January', 'February', 'March', 'April', 'May', 'June',
          'July', 'August', 'September', 'October', 'November', 'December'
        ];
        if (monthNum >= 1 && monthNum <= 12) {
          return `${months[monthNum - 1]} ${year}` === monthStr;
        }
      }
      return false;
    }).length;

    // Base mock values for historical purposes to show a continuous 6-month trend line
    const baseOpened = [3, 4, 2, 5, 3, 0];
    const baseClosed = [2, 3, 2, 4, 3, 0];

    const totalOpened = baseOpened[idx] + realOpened;
    const totalClosed = baseClosed[idx] + realClosed;

    return {
      name: shortName,
      [currentLanguage === 'so' ? 'Furan' : 'Opened']: totalOpened,
      [currentLanguage === 'so' ? 'Xidhan' : 'Closed']: totalClosed
    };
  });

  // Monthly income trends comparing 'Paid' vs 'Pending' payments over last 6 months (Jan - Jun 2026)
  const paymentMonthsList = [
    'January 2026', 'February 2026', 'March 2026', 'April 2026', 'May 2026', 'June 2026'
  ];

  const monthlyPaymentsData = paymentMonthsList.map((monthStr, idx) => {
    const monthName = monthStr.split(' ')[0];
    const shortName = currentLanguage === 'so' ? translateMonthToSomali(monthStr) : monthName.slice(0, 3);
    
    // Sum real payments for this month
    const realPaidAmount = payments
      .filter(p => p.billingMonth === monthStr && p.status === 'Paid')
      .reduce((sum, p) => sum + p.amount, 0);

    const realPendingAmount = payments
      .filter(p => p.billingMonth === monthStr && (p.status === 'Pending' || p.status === 'Overdue'))
      .reduce((sum, p) => sum + p.amount, 0);

    // Let's have a beautiful historical baseline.
    const basePaid = [3800, 4200, 4500, 4900, 5200, 0];
    const basePending = [600, 800, 400, 900, 1100, 0];

    const totalPaid = basePaid[idx] + realPaidAmount;
    const totalPending = basePending[idx] + realPendingAmount;

    return {
      name: shortName,
      paid: totalPaid,
      pending: totalPending
    };
  });

  const getActivityIconAndColor = (title: string, type: string) => {
    const lowerTitle = title.toLowerCase();
    
    if (lowerTitle.includes('property') || lowerTitle.includes('guri')) {
      return {
        icon: <Building2 className="h-4 w-4" />,
        bgColor: 'bg-indigo-50 text-indigo-600 border border-indigo-100',
        badge: currentLanguage === 'so' ? 'Guri' : 'Property'
      };
    }
    if (lowerTitle.includes('tenant') || lowerTitle.includes('macmiil') || lowerTitle.includes('kiroole')) {
      return {
        icon: <UserPlus className="h-4 w-4" />,
        bgColor: 'bg-teal-50 text-teal-600 border border-teal-100',
        badge: currentLanguage === 'so' ? 'Kiroole' : 'Tenant'
      };
    }
    if (lowerTitle.includes('rent') || lowerTitle.includes('kiro') || lowerTitle.includes('payment') || lowerTitle.includes('bixinta')) {
      return {
        icon: <Receipt className="h-4 w-4" />,
        bgColor: 'bg-emerald-50 text-emerald-600 border border-emerald-100',
        badge: currentLanguage === 'so' ? 'Lacag-bixin' : 'Payment'
      };
    }
    if (lowerTitle.includes('maintenance') || lowerTitle.includes('dayactir') || lowerTitle.includes('task') || lowerTitle.includes('hawsha')) {
      return {
        icon: <Wrench className="h-4 w-4" />,
        bgColor: 'bg-blue-50 text-blue-600 border border-blue-100',
        badge: currentLanguage === 'so' ? 'Dayactir' : 'Maintenance'
      };
    }
    if (lowerTitle.includes('expense') || lowerTitle.includes('kharash')) {
      return {
        icon: <TrendingDown className="h-4 w-4" />,
        bgColor: 'bg-rose-50 text-rose-600 border border-rose-100',
        badge: currentLanguage === 'so' ? 'Kharash' : 'Expense'
      };
    }
    if (lowerTitle.includes('alert') || lowerTitle.includes('ogeysiis') || lowerTitle.includes('warning') || type === 'alert') {
      return {
        icon: <BellRing className="h-4 w-4" />,
        bgColor: 'bg-amber-50 text-amber-600 border border-amber-100',
        badge: currentLanguage === 'so' ? 'Ogeysiis' : 'Alert'
      };
    }
    
    return {
      icon: <Clock className="h-4 w-4" />,
      bgColor: 'bg-slate-50 text-slate-600 border border-slate-100',
      badge: currentLanguage === 'so' ? 'Nidaam' : 'System'
    };
  };

  return (
    <div className="space-y-6" id="dashboard-container">
      {/* Welcome Hero Panel */}
      <div className="bg-gradient-to-r from-indigo-700 via-indigo-600 to-indigo-800 rounded-2xl p-6 text-white shadow-xl shadow-indigo-600/15 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight md:text-3xl">
            {t.welcome}, {isTenant ? 'Ahmed Yasin' : 'Mohamed Abdi'}!
          </h2>
          <p className="text-indigo-100/90 mt-1.5 text-sm max-w-xl font-sans">
            {isTenant 
              ? `${t.tenantNoAccess}` 
              : `Nidaamka Maamulka Guriga kuu sahlaya maamulka kirada, dayactirka iyo kharashyada si hufan.`}
          </p>
        </div>
        {!isTenant && (
          <div className="flex flex-wrap gap-2.5">
            {!isTenant && (
              <button
                onClick={() => {
                  setPayTenantId(tenants[0]?.id || '');
                  setPayAmount(tenants[0]?.rentAmount || 500);
                  setPayTenantError(false);
                  setIsPaymentModalOpen(true);
                }}
                className="flex items-center gap-1.5 px-4 py-2 bg-white/10 hover:bg-white/20 active:bg-white/30 text-white rounded-lg text-sm font-semibold border border-white/20 transition cursor-pointer"
                id="quick-btn-invoice"
              >
                <PlusCircle className="h-4 w-4" />
                <span>{currentLanguage === 'so' ? 'Kiri Diir Geli' : 'Quick Add Rent'}</span>
              </button>
            )}
            <button
              onClick={() => {
                setExpPropertyId(properties[0]?.id || '');
                setIsExpenseModalOpen(true);
              }}
              className="flex items-center gap-1.5 px-4 py-2 bg-white/10 hover:bg-white/20 active:bg-white/30 text-white rounded-lg text-sm font-semibold border border-white/20 transition cursor-pointer"
              id="quick-btn-expense"
            >
              <PlusCircle className="h-4 w-4" />
              <span>{currentLanguage === 'so' ? 'Qor Kharash' : 'Quick Add Expense'}</span>
            </button>
            <button
              onClick={() => {
                setTaskPropertyId(properties[0]?.id || '');
                setTaskAssignedId(systemUsers?.[0]?.id || '');
                setIsTaskModalOpen(true);
              }}
              className="flex items-center gap-1.5 px-4 py-2 bg-white/10 hover:bg-white/20 active:bg-white/30 text-white rounded-lg text-sm font-semibold border border-white/20 transition cursor-pointer"
              id="quick-btn-task"
            >
              <PlusCircle className="h-4 w-4" />
              <span>{currentLanguage === 'so' ? 'Qorshee Dayactir' : 'Quick Add Task'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Quick Add Actions Dashboard Hub Panel */}
      {!isTenant && (
        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4" id="dashboard-quick-add-hub">
          <div className="space-y-1">
            <h4 className="font-extrabold text-slate-900 text-sm tracking-tight">{currentLanguage === 'so' ? 'Tallaabooyin Degdeg Ah' : 'Quick Dashboard Add Hub'}</h4>
            <p className="text-xs text-slate-500 font-sans">Diiwaangeli kirada, kharashyada iyo dayactirka adigoo jooga Dashboard-ka.</p>
          </div>
          <div className="flex flex-wrap gap-2 w-full md:w-auto">
            {!isTenant && (
              <button
                onClick={() => {
                  setPayTenantId(tenants[0]?.id || '');
                  setPayAmount(tenants[0]?.rentAmount || 500);
                  setPayTenantError(false);
                  setIsPaymentModalOpen(true);
                }}
                className="flex-1 md:flex-initial flex items-center justify-center gap-1.5 px-4 py-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-bold transition cursor-pointer"
                id="hub-btn-payment"
              >
                <PlusCircle className="h-4 w-4 text-emerald-600" />
                <span>{currentLanguage === 'so' ? '+ Kiri Diir Geli' : '+ Rent Payment'}</span>
              </button>
            )}
            <button
              onClick={() => {
                setExpPropertyId(properties[0]?.id || '');
                setIsExpenseModalOpen(true);
              }}
              className="flex-1 md:flex-initial flex items-center justify-center gap-1.5 px-4 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 rounded-xl text-xs font-bold transition cursor-pointer"
              id="hub-btn-expense"
            >
              <PlusCircle className="h-4 w-4 text-rose-600" />
              <span>{currentLanguage === 'so' ? '+ Qor Kharash' : '+ Expense'}</span>
            </button>
            <button
              onClick={() => {
                setTaskPropertyId(properties[0]?.id || '');
                setTaskAssignedId(systemUsers?.[0]?.id || '');
                setIsTaskModalOpen(true);
              }}
              className="flex-1 md:flex-initial flex items-center justify-center gap-1.5 px-4 py-2.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-xl text-xs font-bold transition cursor-pointer"
              id="hub-btn-task"
            >
              <PlusCircle className="h-4 w-4 text-amber-600" />
              <span>{currentLanguage === 'so' ? '+ Dayactir' : '+ Task'}</span>
            </button>
          </div>
        </div>
      )}

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4" id="kpi-grid">
        {/* Card 1: Properties or Leased Property */}
        <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-xs hover:shadow-md transition duration-200">
          <div className="flex items-center justify-between">
            <p className="text-xs font-mono text-slate-500 uppercase tracking-wider">
              {isTenant ? t.propertyDetails : t.totalProperties}
            </p>
            <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
              <Building2 className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-4">
            <h3 className="text-2xl font-bold text-slate-800">
              {isTenant ? tenantProperty?.name : totalProps}
            </h3>
            <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
              {isTenant ? (
                <span>{tenantProperty?.location}</span>
              ) : (
                <>
                  <span className="font-semibold text-emerald-600">{occupiedProps} {t.occupied}</span>
                  <span className="text-slate-300">|</span>
                  <span className="font-semibold text-amber-600">{vacantProps} {t.vacant}</span>
                </>
              )}
            </p>
          </div>
        </div>

        {/* Card 2: Revenue / Rent Status */}
        <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-xs hover:shadow-md transition duration-200">
          <div className="flex items-center justify-between">
            <p className="text-xs font-mono text-slate-500 uppercase tracking-wider">
              {isTenant ? t.rent : t.monthlyRent}
            </p>
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
              <Receipt className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-4">
            <h3 className="text-2xl font-bold text-slate-800">
              {isTenant ? formatCurrency(tenantProperty?.rentAmount || 1200) : formatCurrency(monthlyRentRevenue)}
            </h3>
            <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
              {isTenant ? (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 font-mono">
                  {t.paid} (June 2026)
                </span>
              ) : (
                <>
                  <TrendingUp className="h-3.5 w-3.5 text-emerald-600" />
                  <span className="text-emerald-600 font-semibold">{occupancyRate}% {t.occupancyRate}</span>
                </>
              )}
            </p>
          </div>
        </div>

        {/* Card 3: Expenses or Next Billing Month */}
        <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-xs hover:shadow-md transition duration-200">
          <div className="flex items-center justify-between">
            <p className="text-xs font-mono text-slate-500 uppercase tracking-wider">
              {isTenant ? t.billingMonth : t.totalExpenses}
            </p>
            <div className="p-2 bg-rose-50 text-rose-600 rounded-lg">
              <Wallet className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-4">
            <h3 className="text-2xl font-bold text-slate-800">
              {isTenant ? "July 2026" : formatCurrency(totalExpenseAmount)}
            </h3>
            <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
              {isTenant ? (
                <span>Kiro bixinta xigta: July 1, 2026</span>
              ) : (
                <>
                  <TrendingDown className="h-3.5 w-3.5 text-rose-600" />
                  <span className="text-rose-600 font-semibold">{expenses.length} Transakshano</span>
                </>
              )}
            </p>
          </div>
        </div>

        {/* Card 4: Open tasks / Maintenance */}
        <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-xs hover:shadow-md transition duration-200">
          <div className="flex items-center justify-between">
            <p className="text-xs font-mono text-slate-500 uppercase tracking-wider">
              {t.activeTasks}
            </p>
            <div className="p-2 bg-amber-50 text-amber-600 rounded-lg">
              <Wrench className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-4">
            <h3 className="text-2xl font-bold text-slate-800">
              {isTenant ? tenantTasks.filter(t => t.status !== 'Completed').length : openTasksCount}
            </h3>
            <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
              <Clock className="h-3.5 w-3.5 text-amber-600" />
              <span className="text-amber-700 font-semibold">
                {isTenant ? "Hawl laguu qorsheeyey" : "U baahan fiiro gaar ah"}
              </span>
            </p>
          </div>
        </div>

        {/* Card 5: Urgent Tasks summary with directly view all button */}
        <div className="bg-white p-5 rounded-xl border border-rose-100 shadow-xs hover:shadow-md transition duration-200 flex flex-col justify-between" id="kpi-urgent-tasks-card">
          <div>
            <div className="flex items-center justify-between">
              <p className="text-xs font-mono text-slate-500 uppercase tracking-wider">
                {currentLanguage === 'so' ? 'Hawlo Degdeg ah' : 'Urgent Tasks'}
              </p>
              <div className="p-2 bg-rose-50 text-rose-600 rounded-lg">
                <AlertTriangle className="h-5 w-5 animate-pulse" />
              </div>
            </div>
            <div className="mt-4">
              <h3 className="text-2xl font-bold text-rose-700 font-sans" id="urgent-tasks-count-val">
                {isTenant 
                  ? tenantTasks.filter(t => t.priority === 'High' && t.status !== 'Completed').length 
                  : tasks.filter(t => t.priority === 'High' && t.status !== 'Completed').length
                }
              </h3>
              <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-rose-500 animate-ping inline-block" />
                <span className="text-rose-700/90 font-semibold">
                  {currentLanguage === 'so' ? 'Degdeg ah u baahan fiiro' : 'Requires immediate focus'}
                </span>
              </p>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-50">
            <button
              onClick={() => setActiveTab('tasks')}
              className="w-full py-1.5 px-3 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1 cursor-pointer"
              id="dashboard-btn-view-all-urgent"
            >
              <span>{currentLanguage === 'so' ? 'Eeg Dhammaan' : 'View All'}</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Dashboard Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Rent Progress & Recent Activities */}
        <div className="lg:col-span-2 space-y-6">
          {/* Collection Progress (Visible for Admins/Managers) */}
          {!isTenant && (
            <div className="bg-white p-6 rounded-xl border border-slate-100 shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-slate-800 text-base">{t.rentCollectionProgress}</h3>
                <span className="text-xs font-semibold bg-indigo-50 text-indigo-700 px-2.5 py-1 rounded-full font-mono">
                  June 2026
                </span>
              </div>
              <div className="space-y-4">
                <div className="flex justify-between text-sm text-slate-600">
                  <span>{formatCurrency(rentCollectedThisMonth)} of {formatCurrency(totalRentBilledThisMonth)}</span>
                  <span className="font-bold text-slate-800">{collectionRate}%</span>
                </div>
                {/* Progress bar */}
                <div className="w-full h-3.5 bg-slate-100 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 rounded-full transition-all duration-500" 
                    style={{ width: `${collectionRate}%` }}
                  />
                </div>
                {/* Stats indicators */}
                <div className="grid grid-cols-3 gap-2 text-center pt-2">
                  <div className="p-3 bg-emerald-50/50 rounded-lg border border-emerald-100/50">
                    <p className="text-[10px] uppercase font-mono text-slate-500 tracking-wider">{t.paid}</p>
                    <p className="text-base font-bold text-emerald-700 mt-0.5">
                      {formatCurrency(junePayments.filter(p => p.status === 'Paid').reduce((acc, p) => acc + p.amount, 0))}
                    </p>
                  </div>
                  <div className="p-3 bg-amber-50/50 rounded-lg border border-amber-100/50">
                    <p className="text-[10px] uppercase font-mono text-slate-500 tracking-wider">{t.pending}</p>
                    <p className="text-base font-bold text-amber-700 mt-0.5">
                      {formatCurrency(junePayments.filter(p => p.status === 'Pending').reduce((acc, p) => acc + p.amount, 0))}
                    </p>
                  </div>
                  <div className="p-3 bg-rose-50/50 rounded-lg border border-rose-100/50">
                    <p className="text-[10px] uppercase font-mono text-slate-500 tracking-wider">{t.overdue}</p>
                    <p className="text-base font-bold text-rose-700 mt-0.5">
                      {formatCurrency(junePayments.filter(p => p.status === 'Overdue').reduce((acc, p) => acc + p.amount, 0))}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Tenant specific Lease Overview */}
          {isTenant && (
            <div className="bg-white p-6 rounded-xl border border-slate-100 shadow-xs">
              <h3 className="font-bold text-slate-800 text-base mb-4">Muddada Heshiiska Kirada (Lease Overview)</h3>
              <div className="border border-slate-100 rounded-xl p-4 bg-slate-50/30 grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <p className="text-xs text-slate-500 font-mono">Bilaabida Heshiiska</p>
                  <p className="text-sm font-semibold text-slate-800 mt-1">January 10, 2025</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 font-mono">Lacag bixinta Bishii</p>
                  <p className="text-sm font-semibold text-slate-800 mt-1">$1,200 USD</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 font-mono">Heerka Heshiiska</p>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 mt-1">
                    Active / Shaqaynaya
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Maintenance Tasks Trend Line Chart */}
          <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-xs" id="dashboard-tasks-line-chart">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-4">
              <div>
                <h3 className="font-bold text-slate-800 text-sm">
                  {currentLanguage === 'so' ? 'Isbeddelka Hawlaha Dayactirka' : 'Maintenance Tasks Trend (6 Months)'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {currentLanguage === 'so' 
                    ? 'Jaantuska hawlaha la furay iyo kuwa la xidhay lixdii bilood ee la soo dhaafay.' 
                    : 'Comparison of maintenance tasks opened versus completed over the past six months.'}
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs font-semibold">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 bg-indigo-500 rounded-full" />
                  <span className="text-slate-600">{currentLanguage === 'so' ? 'La Furay' : 'Opened'}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 bg-emerald-500 rounded-full" />
                  <span className="text-slate-600">{currentLanguage === 'so' ? 'La Xidhay' : 'Closed'}</span>
                </div>
              </div>
            </div>
            <div className="h-64 w-full font-sans">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={monthlyTasksData}
                  margin={{ top: 10, right: 20, left: -20, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} allowDecimals={false} />
                  <ChartTooltip 
                    contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', boxShadow: '0 1px 2px 0 rgba(0, 0, 0, 0.05)' }}
                  />
                  <Line 
                    type="monotone" 
                    dataKey={currentLanguage === 'so' ? 'Furan' : 'Opened'} 
                    stroke="#6366f1" 
                    strokeWidth={3} 
                    activeDot={{ r: 6 }} 
                    dot={{ stroke: '#6366f1', strokeWidth: 2, r: 3, fill: '#fff' }} 
                  />
                  <Line 
                    type="monotone" 
                    dataKey={currentLanguage === 'so' ? 'Xidhan' : 'Closed'} 
                    stroke="#10b981" 
                    strokeWidth={3} 
                    activeDot={{ r: 6 }} 
                    dot={{ stroke: '#10b981', strokeWidth: 2, r: 3, fill: '#fff' }} 
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Monthly Income Trends Chart */}
          <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-xs" id="dashboard-income-trends-chart">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-4">
              <div>
                <h3 className="font-bold text-slate-800 text-sm">
                  {currentLanguage === 'so' ? 'Isbeddelka Dakhliga Bishii (La Bixiyey vs Inoo Sugan)' : 'Monthly Income Trends (Paid vs Pending)'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {currentLanguage === 'so' 
                    ? 'Aragtida guud ee dakhliga la bixiyey iyo ka xisaab ahaan inoo sugan 6-dii bilood ee u dambaysay.' 
                    : 'Overview of collected (Paid) versus outstanding (Pending) rental payments for the past 6 months.'}
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs font-semibold">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 bg-emerald-500 rounded-full" />
                  <span className="text-slate-600">{currentLanguage === 'so' ? 'La Bixiyey' : 'Paid'}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 bg-amber-500 rounded-full" />
                  <span className="text-slate-600">{currentLanguage === 'so' ? 'Inoo Sugan' : 'Pending'}</span>
                </div>
              </div>
            </div>
            <div className="h-64 w-full font-sans">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={monthlyPaymentsData}
                  margin={{ top: 10, right: 20, left: -10, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <YAxis 
                    stroke="#94a3b8" 
                    fontSize={11} 
                    tickLine={false} 
                    tickFormatter={(value) => `$${value}`}
                  />
                  <ChartTooltip 
                    contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', boxShadow: '0 1px 2px 0 rgba(0, 0, 0, 0.05)' }}
                    formatter={(value: any, name: any) => [
                      formatCurrency(Number(value)),
                      name === 'paid' 
                        ? (currentLanguage === 'so' ? 'La Bixiyey' : 'Paid') 
                        : (currentLanguage === 'so' ? 'Inoo Sugan' : 'Pending')
                    ]}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="paid" 
                    stroke="#10b981" 
                    strokeWidth={3} 
                    activeDot={{ r: 6 }} 
                    dot={{ stroke: '#10b981', strokeWidth: 2, r: 3, fill: '#fff' }} 
                  />
                  <Line 
                    type="monotone" 
                    dataKey="pending" 
                    stroke="#f59e0b" 
                    strokeWidth={3} 
                    activeDot={{ r: 6 }} 
                    dot={{ stroke: '#f59e0b', strokeWidth: 2, r: 3, fill: '#fff' }} 
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Recent Activity Logs */}
          <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-xs" id="dashboard-recent-activity-log">
            <div className="flex justify-between items-center mb-4 pb-2 border-b border-slate-100/80">
              <div>
                <h3 className="font-bold text-slate-800 text-sm">
                  {currentLanguage === 'so' ? 'Diiwaanka Dhaqdhaqaaqa dhowaan' : 'Recent System Activity'}
                </h3>
                <p className="text-[10px] text-slate-400 font-medium">
                  {currentLanguage === 'so' ? '5-tii dhacdo ee ugu dambaysay nidaamka' : 'Last 5 critical operations in the system'}
                </p>
              </div>
              <span className="px-2 py-0.5 bg-slate-100 text-slate-600 text-[9px] font-bold rounded-full font-mono uppercase tracking-wider">
                {currentLanguage === 'so' ? 'Toos' : 'Live'}
              </span>
            </div>

            <div className="space-y-2.5">
              {notifications.length === 0 ? (
                <div className="text-center py-6">
                  <p className="text-xs text-slate-400">
                    {currentLanguage === 'so' ? 'Ma jiraan hawlo dhowaan la qabtay.' : 'No recent activities recorded yet.'}
                  </p>
                </div>
              ) : (
                notifications.slice(0, 5).map((notif) => {
                  const meta = getActivityIconAndColor(notif.title, notif.type);
                  return (
                    <div 
                      key={notif.id} 
                      className="flex items-start gap-3 p-2.5 hover:bg-slate-50/80 rounded-xl transition border border-transparent hover:border-slate-100/60 group"
                    >
                      <div className={`p-2 rounded-lg shrink-0 ${meta.bgColor}`}>
                        {meta.icon}
                      </div>
                      
                      <div className="flex-1 min-w-0 space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-xs font-bold text-slate-800 truncate">
                              {notif.title}
                            </span>
                            <span className="px-1.5 py-px text-[8px] font-extrabold uppercase rounded-md tracking-wider opacity-90 shrink-0 select-none bg-slate-100 text-slate-500 font-sans">
                              {meta.badge}
                            </span>
                          </div>
                          <span className="text-[9px] font-mono font-medium text-slate-400 whitespace-nowrap shrink-0 bg-slate-50 px-1.5 py-0.5 rounded-md">
                            {notif.date}
                          </span>
                        </div>
                        
                        <p className="text-[11px] text-slate-500 leading-relaxed font-normal line-clamp-2 pr-1">
                          {notif.message}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Right 1 Col: Reminders & Shortcuts */}
        <div className="space-y-6">
          {/* Quick Actions (Admin/Manager only) */}
          {!isTenant && (
            <div className="bg-white p-6 rounded-xl border border-slate-100 shadow-xs">
              <h3 className="font-bold text-slate-800 text-base mb-4">{t.quickActions}</h3>
              <div className="grid grid-cols-1 gap-2.5">
                {!isTenant && (
                  <button
                    onClick={() => {
                      setPayTenantId(tenants[0]?.id || '');
                      setPayAmount(tenants[0]?.rentAmount || 500);
                      setPayTenantError(false);
                      setIsPaymentModalOpen(true);
                    }}
                    className="w-full flex items-center justify-between p-3.5 bg-slate-50 hover:bg-indigo-50 border border-slate-100 rounded-xl hover:border-indigo-200 transition group cursor-pointer"
                    id="shortcut-invoice"
                  >
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg group-hover:bg-indigo-100">
                        <Receipt className="h-4.5 w-4.5" />
                      </div>
                      <div className="text-left">
                        <p className="text-xs font-mono text-slate-400">Bills</p>
                        <p className="text-sm font-semibold text-slate-800">{currentLanguage === 'so' ? 'Kiri Diir Geli' : 'Quick Add Rent'}</p>
                      </div>
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-slate-400 group-hover:text-indigo-600 transition" />
                  </button>
                )}

                <button
                  onClick={() => {
                    setExpPropertyId(properties[0]?.id || '');
                    setIsExpenseModalOpen(true);
                  }}
                  className="w-full flex items-center justify-between p-3.5 bg-slate-50 hover:bg-indigo-50 border border-slate-100 rounded-xl hover:border-indigo-200 transition group cursor-pointer"
                  id="shortcut-expense"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-rose-50 text-rose-600 rounded-lg group-hover:bg-rose-100">
                      <Wallet className="h-4.5 w-4.5" />
                    </div>
                    <div className="text-left">
                      <p className="text-xs font-mono text-slate-400">Expenses</p>
                      <p className="text-sm font-semibold text-slate-800">{currentLanguage === 'so' ? 'Qor Kharash' : 'Quick Add Expense'}</p>
                    </div>
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-slate-400 group-hover:text-rose-600 transition" />
                </button>

                <button
                  onClick={() => {
                    setTaskPropertyId(properties[0]?.id || '');
                    setTaskAssignedId(systemUsers?.[0]?.id || '');
                    setIsTaskModalOpen(true);
                  }}
                  className="w-full flex items-center justify-between p-3.5 bg-slate-50 hover:bg-indigo-50 border border-slate-100 rounded-xl hover:border-indigo-200 transition group cursor-pointer"
                  id="shortcut-task"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-amber-50 text-amber-600 rounded-lg group-hover:bg-amber-100">
                      <Wrench className="h-4.5 w-4.5" />
                    </div>
                    <div className="text-left">
                      <p className="text-xs font-mono text-slate-400">Maintenance</p>
                      <p className="text-sm font-semibold text-slate-800">{currentLanguage === 'so' ? 'Qorshee Dayactir' : 'Quick Add Task'}</p>
                    </div>
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-slate-400 group-hover:text-amber-600 transition" />
                </button>
              </div>
            </div>
          )}

          {/* Upcoming Reminders */}
          <div className="bg-white p-6 rounded-xl border border-slate-100 shadow-xs">
            <h3 className="font-bold text-slate-800 text-base mb-4">{t.upcomingReminders}</h3>
            <div className="space-y-4">
              {/* Rent Reminder */}
              {isTenant ? (
                <div className="p-3.5 bg-amber-50/50 border border-amber-100 rounded-xl">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-mono text-amber-800 font-semibold uppercase">Muddada Kirooyinka</span>
                    <span className="text-[10px] bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full font-bold">1d left</span>
                  </div>
                  <p className="text-sm font-bold text-slate-800 mt-2">Bixi Kirada Villa Shaacoor</p>
                  <p className="text-xs text-slate-600 mt-0.5">Xaddiga bixinta waa $1200 USD oo ku beegan July 1, 2026.</p>
                </div>
              ) : (
                <>
                  <div className="p-3.5 bg-amber-50/50 border border-amber-100 rounded-xl">
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-mono text-amber-800 font-semibold uppercase">Dayactir High-Priority</span>
                      <span className="text-[10px] bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full font-bold">Soon</span>
                    </div>
                    <p className="text-sm font-bold text-slate-800 mt-2">Hagaaji dilaaca saqafka sare</p>
                    <p className="text-xs text-slate-600 mt-0.5">Villa Shaacoor — Waxay ku egtahay 2026-07-02.</p>
                  </div>

                  <div className="p-3.5 bg-rose-50/50 border border-rose-100 rounded-xl">
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-mono text-rose-800 font-semibold uppercase">Kiro Overdue ah</span>
                      <span className="text-[10px] bg-rose-100 text-rose-900 px-2 py-0.5 rounded-full font-bold">Urgent</span>
                    </div>
                    <p className="text-sm font-bold text-slate-800 mt-2">Aqal Daaru-Salaam - Halima Ali</p>
                    <p className="text-xs text-slate-600 mt-0.5">Biilkii bishii May 2026 oo aan la bixin ($450).</p>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Maintenance Overview Section */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm" id="maintenance-overview-section">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
              <Wrench className="h-5 w-5 text-indigo-600" />
              <span>{labels.overviewTitle}</span>
            </h3>
            <p className="text-xs text-slate-500 font-sans mt-0.5">
              {labels.overviewDesc}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Column 1: Overdue Repairs */}
          <div className="bg-slate-50/50 rounded-xl p-4 border border-slate-100 flex flex-col justify-between" id="overview-overdue-column">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 bg-rose-50 text-rose-600 rounded-lg">
                    <AlertTriangle className="h-4 w-4" />
                  </div>
                  <span className="text-xs font-bold text-slate-800">{labels.overdueRepairs}</span>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-xs font-bold font-mono ${overdueTasks.length > 0 ? 'bg-rose-100 text-rose-800' : 'bg-slate-100 text-slate-600'}`}>
                  {overdueTasks.length}
                </span>
              </div>

              {overdueTasks.length === 0 ? (
                <div className="text-center py-8">
                  <CheckCircle2 className="h-8 w-8 text-emerald-500 mx-auto mb-2" />
                  <p className="text-xs text-slate-500 font-bold">{labels.noOverdue}</p>
                </div>
              ) : (
                <div className="space-y-3 max-h-[280px] overflow-y-auto pr-1">
                  {overdueTasks.map(task => {
                    // calculate days overdue safely
                    const dueTime = new Date(task.dueDate).getTime();
                    const todayTime = new Date(todayStr).getTime();
                    const diffDays = Math.ceil((todayTime - dueTime) / (1000 * 60 * 60 * 24));
                    return (
                      <div key={task.id} className="p-3 bg-white rounded-lg border border-rose-100 hover:border-rose-300 transition duration-150 shadow-2xs">
                        <div className="flex justify-between items-start gap-1.5">
                          <h4 className="text-xs font-bold text-slate-800 line-clamp-1">{task.title}</h4>
                          <span className="shrink-0 px-1.5 py-0.5 rounded-sm text-[9px] font-bold bg-rose-50 text-rose-700 font-mono">
                            {diffDays > 0 ? `${diffDays}d ${labels.overdueBy.toLowerCase()}` : labels.today}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-500 font-medium mt-1 truncate">{task.propertyName}</p>
                        <div className="mt-2 flex items-center justify-between text-[9px] text-slate-400">
                          <span>{labels.assignedTo}: <strong className="text-slate-600 font-semibold">{task.assignedToName}</strong></span>
                          <span className="font-mono text-rose-600 font-bold">{task.dueDate}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Column 2: High-Priority Requests */}
          <div className="bg-slate-50/50 rounded-xl p-4 border border-slate-100 flex flex-col justify-between" id="overview-high-priority-column">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 bg-amber-50 text-amber-600 rounded-lg">
                    <Clock className="h-4 w-4" />
                  </div>
                  <span className="text-xs font-bold text-slate-800">{labels.highPriority}</span>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-xs font-bold font-mono ${highPriorityTasks.length > 0 ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'}`}>
                  {highPriorityTasks.length}
                </span>
              </div>

              {highPriorityTasks.length === 0 ? (
                <div className="text-center py-8">
                  <CheckCircle2 className="h-8 w-8 text-emerald-500 mx-auto mb-2" />
                  <p className="text-xs text-slate-500 font-bold">{labels.noHighPriority}</p>
                </div>
              ) : (
                <div className="space-y-3 max-h-[280px] overflow-y-auto pr-1">
                  {highPriorityTasks.map(task => {
                    const isOverdue = task.dueDate < todayStr;
                    return (
                      <div key={task.id} className={`p-3 bg-white rounded-lg border hover:border-amber-300 transition duration-150 shadow-2xs ${isOverdue ? 'border-rose-100 bg-rose-50/10' : 'border-slate-100'}`}>
                        <div className="flex justify-between items-start gap-1.5">
                          <h4 className="text-xs font-bold text-slate-800 line-clamp-1">{task.title}</h4>
                          <span className="shrink-0 px-1.5 py-0.5 rounded-sm text-[9px] font-extrabold bg-rose-600 text-white uppercase tracking-wider font-mono">
                            HIGH
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-500 font-medium mt-1 truncate">{task.propertyName}</p>
                        <div className="mt-2 flex items-center justify-between text-[9px] text-slate-400">
                          <span>{labels.assignedTo}: <strong className="text-slate-600 font-semibold">{task.assignedToName}</strong></span>
                          <span className={`font-mono font-semibold ${isOverdue ? 'text-rose-600 font-bold' : 'text-slate-500'}`}>{task.dueDate}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Column 3: Upcoming Tasks */}
          <div className="bg-slate-50/50 rounded-xl p-4 border border-slate-100 flex flex-col justify-between" id="overview-upcoming-column">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 bg-indigo-50 text-indigo-600 rounded-lg">
                    <Building2 className="h-4 w-4" />
                  </div>
                  <span className="text-xs font-bold text-slate-800">{labels.upcomingTasks}</span>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-xs font-bold font-mono ${upcomingTasks.length > 0 ? 'bg-indigo-100 text-indigo-800' : 'bg-slate-100 text-slate-600'}`}>
                  {upcomingTasks.length}
                </span>
              </div>

              {upcomingTasks.length === 0 ? (
                <div className="text-center py-8">
                  <CheckCircle2 className="h-8 w-8 text-emerald-500 mx-auto mb-2" />
                  <p className="text-xs text-slate-500 font-bold">{labels.noTasks}</p>
                </div>
              ) : (
                <div className="space-y-3 max-h-[280px] overflow-y-auto pr-1">
                  {upcomingTasks.map(task => {
                    const isToday = task.dueDate === todayStr;
                    return (
                      <div key={task.id} className="p-3 bg-white rounded-lg border border-slate-100 hover:border-indigo-300 transition duration-150 shadow-2xs">
                        <div className="flex justify-between items-start gap-1.5">
                          <h4 className="text-xs font-bold text-slate-800 line-clamp-1">{task.title}</h4>
                          <span className={`shrink-0 px-1.5 py-0.5 rounded-sm text-[9px] font-bold ${isToday ? 'bg-amber-100 text-amber-800 animate-pulse' : 'bg-indigo-50 text-indigo-700'}`}>
                            {isToday ? labels.today : task.priority}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-500 font-medium mt-1 truncate">{task.propertyName}</p>
                        <div className="mt-2 flex items-center justify-between text-[9px] text-slate-400">
                          <span>{labels.assignedTo}: <strong className="text-slate-600 font-semibold">{task.assignedToName}</strong></span>
                          <span className="font-mono text-slate-500 font-semibold">{task.dueDate}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Maintenance Tasks List Section with single-click and dropdown filters */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm" id="dashboard-tasks-section">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
              <Wrench className="h-5 w-5 text-indigo-600" />
              <span>{currentLanguage === 'so' ? 'Hawlaha Dayactirka Guryaha' : 'Maintenance Tasks Tracker'}</span>
            </h3>
            <p className="text-xs text-slate-500 font-sans mt-0.5">
              {currentLanguage === 'so' 
                ? 'La soco oo sifee xaaladda shaqooyinka dayactirka ee ka furan guryaha.' 
                : 'Monitor and filter active maintenance work orders across your properties.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Filter Dropdown */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500 md:inline hidden">
                {currentLanguage === 'so' ? 'Dooro:' : 'Filter:'}
              </span>
              <select
                value={dashboardTaskFilter}
                onChange={(e) => setDashboardTaskFilter(e.target.value as any)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-700 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                id="dashboard-task-dropdown-filter"
              >
                <option value="All">{currentLanguage === 'so' ? 'Dhammaan Xaaladaha' : 'All Statuses'}</option>
                <option value="Pending">{currentLanguage === 'so' ? 'In Sugan (Pending)' : 'Pending'}</option>
                <option value="In Progress">{currentLanguage === 'so' ? 'Socda (In Progress)' : 'In Progress'}</option>
                <option value="Completed">{currentLanguage === 'so' ? 'La Dhammeeyey (Completed)' : 'Completed'}</option>
              </select>
            </div>
          </div>
        </div>

        {/* Single-Click Filter Pills / Tabs */}
        <div className="flex flex-wrap gap-1.5 mb-5 pb-3 border-b border-slate-100" id="dashboard-task-pills">
          {(['All', 'Pending', 'In Progress', 'Completed'] as const).map((status) => {
            const count = tasks.filter(task => {
              if (isTenant && !task.propertyName.includes("Shaacoor") && task.assignedToName !== "Ahmed Yasin") {
                return false;
              }
              if (status === 'All') return true;
              return task.status === status;
            }).length;

            const isActive = dashboardTaskFilter === status;
            
            return (
              <button
                key={status}
                onClick={() => setDashboardTaskFilter(status)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  isActive 
                    ? 'bg-indigo-600 text-white shadow-xs' 
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 active:bg-slate-300'
                }`}
                id={`pill-filter-${status.toLowerCase().replace(' ', '-')}`}
              >
                <span>
                  {status === 'All' 
                    ? (currentLanguage === 'so' ? 'Dhammaan' : 'All')
                    : status === 'Pending'
                    ? (currentLanguage === 'so' ? 'In Sugan' : 'Pending')
                    : status === 'In Progress'
                    ? (currentLanguage === 'so' ? 'Socda' : 'In Progress')
                    : (currentLanguage === 'so' ? 'Dhammeeyey' : 'Completed')
                  }
                </span>
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                  isActive ? 'bg-indigo-700 text-indigo-100' : 'bg-slate-200 text-slate-600'
                }`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Filtered Tasks Grid */}
        {(() => {
          const filteredDashboardTasks = tasks.filter(task => {
            if (isTenant && !task.propertyName.includes("Shaacoor") && task.assignedToName !== "Ahmed Yasin") {
              return false;
            }
            if (dashboardTaskFilter === 'All') return true;
            return task.status === dashboardTaskFilter;
          });

          if (filteredDashboardTasks.length === 0) {
            return (
              <div className="text-center py-10 bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
                <Wrench className="h-8 w-8 text-slate-300 mx-auto mb-2" />
                <p className="text-xs font-bold text-slate-500">
                  {currentLanguage === 'so' ? 'Ma jiraan hawlo leh xaaladdan.' : 'No maintenance tasks match this status filter.'}
                </p>
                <button
                  onClick={() => setDashboardTaskFilter('All')}
                  className="mt-2 text-xs font-bold text-indigo-600 hover:underline cursor-pointer"
                >
                  {currentLanguage === 'so' ? 'Arag dhammaan' : 'Show all tasks'}
                </button>
              </div>
            );
          }

          return (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4" id="dashboard-tasks-grid">
              {filteredDashboardTasks.map((task) => (
                <div 
                  key={task.id}
                  className="bg-slate-50/50 hover:bg-white p-4 rounded-xl border border-slate-100 hover:border-slate-200 hover:shadow-xs transition duration-200 flex flex-col justify-between space-y-3"
                >
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <h4 className="font-bold text-slate-800 text-xs line-clamp-1">{task.title}</h4>
                      <p className="text-[10px] font-bold text-indigo-600 font-mono mt-0.5 uppercase tracking-wide">
                        {task.propertyName}
                      </p>
                    </div>
                    <span className={`text-[9px] font-black px-2 py-0.5 rounded-full border tracking-wide uppercase font-mono ${
                      task.priority === 'High' 
                        ? 'bg-rose-50 text-rose-700 border-rose-100' 
                        : task.priority === 'Medium' 
                        ? 'bg-amber-50 text-amber-700 border-amber-100' 
                        : 'bg-blue-50 text-blue-700 border-blue-100'
                    }`}>
                      {task.priority === 'High' 
                        ? (currentLanguage === 'so' ? 'Sare' : 'High')
                        : task.priority === 'Medium'
                        ? (currentLanguage === 'so' ? 'Dhexe' : 'Medium')
                        : (currentLanguage === 'so' ? 'Hoose' : 'Low')
                      }
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 font-sans line-clamp-2 leading-relaxed">
                    {task.description}
                  </p>

                  <div className="pt-2.5 border-t border-slate-100/60 flex items-center justify-between text-[11px] text-slate-500">
                    <span className="flex items-center gap-1">
                      <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                      <span>{currentLanguage === 'so' ? 'Loo xil saaray:' : 'Assigned:'} <strong>{task.assignedToName}</strong></span>
                    </span>
                    <div className="flex items-center gap-2">
                      <span className={`inline-flex items-center gap-1 px-1.5 py-0.2 rounded font-bold text-[9px] uppercase font-mono border ${
                        task.status === 'Completed'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
                          : task.status === 'In Progress'
                          ? 'bg-indigo-50 text-indigo-700 border-indigo-100 animate-pulse'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}>
                        {task.status === 'Completed'
                          ? (currentLanguage === 'so' ? 'Dhammaaday' : 'Completed')
                          : task.status === 'In Progress'
                          ? (currentLanguage === 'so' ? 'Socda' : 'In Progress')
                          : (currentLanguage === 'so' ? 'In Sugan' : 'Pending')
                        }
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          );
        })()}
      </div>

      {/* Quick Payment Modal */}
      {isPaymentModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center pb-4 border-b border-slate-100">
              <h3 className="font-bold text-slate-800 text-base">{currentLanguage === 'so' ? 'Diiwaangeli Lacag Kiro' : 'Quick Add Rent Payment'}</h3>
              <button 
                onClick={() => {
                  setIsPaymentModalOpen(false);
                  setPayTenantError(false);
                }}
                className="p-1 rounded bg-slate-100 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleQuickPaymentSubmit} className="space-y-4 mt-4">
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
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">Tenant / Kirayste</label>
                  <select
                    value={payTenantId}
                    onChange={(e) => {
                      const tenantId = e.target.value;
                      setPayTenantId(tenantId);
                      if (tenantId) {
                        setPayTenantError(false);
                      } else {
                        setPayTenantError(true);
                      }
                      const tenant = tenants.find(t => t.id === tenantId);
                      if (tenant) {
                        setPayAmount(tenant.rentAmount);
                      }
                    }}
                    className={`w-full px-3 py-2 bg-slate-50 border rounded-lg text-sm focus:ring-2 focus:ring-indigo-500/20 transition ${
                      payTenantError ? 'border-rose-500 focus:border-rose-500 bg-rose-50/10' : 'border-slate-200 focus:border-indigo-500'
                    }`}
                  >
                    <option value="">-- Dooro Kiraystaha --</option>
                    {tenants.map(t => {
                      const propName = properties.find(p => p.id === t.propertyId)?.name || 'N/A';
                      return (
                        <option key={t.id} value={t.id}>{t.name} ({propName})</option>
                      );
                    })}
                  </select>
                  {payTenantError && (
                    <p className="text-[11px] text-rose-500 mt-1 font-medium flex items-center gap-1">
                      <AlertTriangle className="h-3 w-3" />
                      <span>{currentLanguage === 'so' ? 'Fadlan dooro kirayste sax ah.' : 'Please select a valid tenant.'}</span>
                    </p>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">Amount / Lacagta ($ USD)</label>
                <input
                  type="number"
                  value={payAmount}
                  onChange={(e) => setPayAmount(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500/20 font-mono"
                  min="1"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">Billing Month</label>
                  <select
                    value={payMonth}
                    onChange={(e) => setPayMonth(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500/20"
                    required
                  >
                    {getBillingMonths().map(m => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">Status</label>
                  <select
                    value={payStatus}
                    onChange={(e) => setPayStatus(e.target.value as PaymentStatus)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500/20"
                    required
                  >
                    <option value="Paid">{currentLanguage === 'so' ? 'La Bixiyey' : 'Paid'}</option>
                    <option value="Pending">{currentLanguage === 'so' ? 'In Sugan' : 'Pending'}</option>
                    <option value="Overdue">{currentLanguage === 'so' ? 'Dhaafay' : 'Overdue'}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">Date</label>
                <input
                  type="date"
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500/20 font-mono"
                  required
                />
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsPaymentModalOpen(false);
                    setPayTenantError(false);
                  }}
                  className="flex-1 py-2 border border-slate-200 rounded-lg text-xs font-bold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={tenants.length === 0}
                  className={`flex-1 py-2 rounded-lg text-xs font-bold transition shadow-md cursor-pointer ${
                    tenants.length === 0 
                      ? 'bg-slate-200 text-slate-400 cursor-not-allowed shadow-none' 
                      : 'bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white'
                  }`}
                >
                  Save Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Expense Modal */}
      {isExpenseModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center pb-4 border-b border-slate-100">
              <h3 className="font-bold text-slate-800 text-base">{currentLanguage === 'so' ? 'Diiwaangeli Kharash Cusub' : 'Quick Add Expense'}</h3>
              <button 
                onClick={() => setIsExpenseModalOpen(false)}
                className="p-1 rounded bg-slate-100 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleQuickExpenseSubmit} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">Property / Guri</label>
                <select
                  value={expPropertyId}
                  onChange={(e) => setExpPropertyId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500/20"
                  required
                >
                  <option value="">-- Dooro Guriga --</option>
                  {properties.map(p => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">Category</label>
                  <select
                    value={expCategory}
                    onChange={(e) => setExpCategory(e.target.value as Expense['category'])}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500/20"
                    required
                  >
                    <option value="Electricity">Electricity</option>
                    <option value="Water">Water</option>
                    <option value="Internet">Internet</option>
                    <option value="Security">Security</option>
                    <option value="Maintenance">Maintenance</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">Amount ($ USD)</label>
                  <input
                    type="number"
                    value={expAmount}
                    onChange={(e) => setExpAmount(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500/20 font-mono"
                    min="1"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">Date</label>
                <input
                  type="date"
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500/20 font-mono"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">Description / Sharaxaad</label>
                <textarea
                  value={expDescription}
                  onChange={(e) => setExpDescription(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500/20 h-20 resize-none"
                  placeholder="Hagaajinta korontada ama biyaha..."
                  required
                />
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsExpenseModalOpen(false)}
                  className="flex-1 py-2 border border-slate-200 rounded-lg text-xs font-bold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white rounded-lg text-xs font-bold transition shadow-md cursor-pointer"
                >
                  Save Expense
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Task Modal */}
      {isTaskModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center pb-4 border-b border-slate-100">
              <h3 className="font-bold text-slate-800 text-base">{currentLanguage === 'so' ? 'Diiwaangeli Dayactir Cusub' : 'Quick Add Maintenance Task'}</h3>
              <button 
                onClick={() => setIsTaskModalOpen(false)}
                className="p-1 rounded bg-slate-100 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleQuickTaskSubmit} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">Task Title / Magaca Hawsha</label>
                <input
                  type="text"
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500/20"
                  placeholder="Hagaaji tuubada biyaha jaban..."
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">Property / Guri</label>
                <select
                  value={taskPropertyId}
                  onChange={(e) => setTaskPropertyId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500/20"
                  required
                >
                  <option value="">-- Dooro Guriga --</option>
                  {properties.map(p => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">Assign To / Loo Fasaxay</label>
                <select
                  value={taskAssignedId}
                  onChange={(e) => setTaskAssignedId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500/20"
                  required
                >
                  <option value="">-- Dooro Qofka loo xil-saaray --</option>
                  {systemUsers?.map(u => (
                    <option key={u.id} value={u.id}>{u.name} ({u.role})</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">Priority</label>
                  <select
                    value={taskPriority}
                    onChange={(e) => setTaskPriority(e.target.value as TaskPriority)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500/20"
                    required
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">Due Date</label>
                  <input
                    type="date"
                    value={taskDueDate}
                    onChange={(e) => setTaskDueDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500/20 font-mono"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">Description</label>
                <textarea
                  value={taskDescription}
                  onChange={(e) => setTaskDescription(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500/20 h-16 resize-none"
                  placeholder="Faahfaahin ku saabsan dayactirka loo baahan yahay..."
                  required
                />
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsTaskModalOpen(false)}
                  className="flex-1 py-2 border border-slate-200 rounded-lg text-xs font-bold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white rounded-lg text-xs font-bold transition shadow-md cursor-pointer"
                >
                  Save Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
