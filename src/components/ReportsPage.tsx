import { useState } from 'react';
import { 
  TrendingUp as IconTrendingUp, 
  TrendingDown as IconTrendingDown, 
  DollarSign as IconDollarSign, 
  FileSpreadsheet as IconFileSpreadsheet, 
  FileText as IconFileText, 
  Calendar as IconCalendar,
  Building as IconBuilding,
  CheckCircle2 as IconCheckCircle,
  AlertTriangle as IconAlert,
  Printer as IconPrinter,
  Eye as IconEye,
  X as IconX,
  Layers as IconLayers,
  BarChart3 as IconBarChart3,
  TrendingUp as IconTrendingUpAlt,
  TrendingDown as IconTrendingDownAlt,
  Percent as IconPercent,
  ArrowUpRight as IconArrowUpRight,
  Sparkles as IconSparkles,
  HelpCircle as IconHelpCircle,
  Hammer as IconHammer
} from 'lucide-react';
import { 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip as ChartTooltip, 
  Legend, 
  PieChart, 
  Pie, 
  Cell, 
  AreaChart, 
  Area,
  LineChart,
  Line,
  ComposedChart
} from 'recharts';
import { TRANSLATIONS, Language } from '../translations';
import { Payment, Expense, Property, UserRole } from '../types';
import { formatCurrency } from '../utils';

interface ReportsPageProps {
  currentLanguage: Language;
  currentRole: UserRole;
  payments: Payment[];
  expenses: Expense[];
  properties: Property[];
  triggerToast?: (msg: string, type: 'info' | 'success') => void;
}

const PIE_COLORS = ['#fbbf24', '#3b82f6', '#f43f5e', '#6366f1', '#10b981', '#a855f7', '#64748b'];

export default function ReportsPage({
  currentLanguage,
  currentRole,
  payments,
  expenses,
  properties,
  triggerToast
}: ReportsPageProps) {
  const t = TRANSLATIONS[currentLanguage];
  const [isPrintPreviewOpen, setIsPrintPreviewOpen] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState<string>('June 2026');
  const [chartMode, setChartMode] = useState<'composed' | 'area' | 'bar'>('composed');

  // Financial calculations
  // Paid rents total
  const grossRevenue = payments
    .filter(p => p.status === 'Paid')
    .reduce((acc, p) => acc + p.amount, 0);

  // Uncollected rents (Pending & Overdue)
  const pendingRevenue = payments
    .filter(p => p.status === 'Pending')
    .reduce((acc, p) => acc + p.amount, 0);

  const overdueRevenue = payments
    .filter(p => p.status === 'Overdue')
    .reduce((acc, p) => acc + p.amount, 0);

  // Expenses total
  const grossExpenses = expenses.reduce((acc, e) => acc + e.amount, 0);

  // Net Income
  const netIncome = grossRevenue - grossExpenses;

  // Overall Profit Margin
  const overallProfitMargin = grossRevenue > 0 
    ? Math.round((netIncome / grossRevenue) * 100) 
    : 0;

  // Chart Data 1: Property Profitability (Revenue vs Expenses per property)
  const propertyPerformanceData = properties.map(prop => {
    const propRevenue = payments
      .filter(p => p.propertyId === prop.id && p.status === 'Paid')
      .reduce((acc, p) => acc + p.amount, 0);

    const propExpenses = expenses
      .filter(e => e.propertyId === prop.id)
      .reduce((acc, e) => acc + e.amount, 0);

    return {
      name: prop.name.replace('Apartment ', '').replace('Villa ', ''),
      Revenue: propRevenue,
      Expenses: propExpenses,
      Net: propRevenue - propExpenses
    };
  });

  // Chart Data 2: Expenses by Category distribution
  const categoriesList = ['Electricity', 'Water', 'Internet', 'Security', 'Other'];
  const expensePieData = categoriesList.map((cat, idx) => {
    const total = expenses.filter(e => e.category === cat).reduce((sum, e) => sum + e.amount, 0);
    return {
      name: cat,
      value: total
    };
  }).filter(item => item.value > 0); // Hide zero categories

  // Chart Data 3: Monthly rental income versus expenses
  const monthsList = [
    'January 2026', 'February 2026', 'March 2026', 'April 2026', 'May 2026', 'June 2026'
  ];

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

  const monthlyTrendData = monthsList.map(month => {
    const rentRevenue = payments
      .filter(p => p.billingMonth === month && p.status === 'Paid')
      .reduce((acc, p) => acc + p.amount, 0);

    const monthlyExpenses = expenses
      .filter(e => {
        const parts = e.date.split('-');
        if (parts.length >= 2) {
          const year = parts[0];
          const monthNum = parseInt(parts[1], 10);
          const months = [
            'January', 'February', 'March', 'April', 'May', 'June',
            'July', 'August', 'September', 'October', 'November', 'December'
          ];
          if (monthNum >= 1 && monthNum <= 12) {
            return `${months[monthNum - 1]} ${year}` === month;
          }
        }
        return false;
      })
      .reduce((acc, e) => acc + e.amount, 0);

    return {
      name: currentLanguage === 'so' ? translateMonthToSomali(month) : month.split(' ')[0],
      fullName: month,
      Revenue: rentRevenue,
      Expenses: monthlyExpenses,
      Net: rentRevenue - monthlyExpenses
    };
  });

  // Maintenance ROI calculations
  const maintenanceRoiTrendData = monthsList.map(month => {
    const totalOperatingIncome = payments
      .filter(p => p.billingMonth === month && p.status === 'Paid')
      .reduce((acc, p) => acc + p.amount, 0);

    const maintenanceSpent = expenses
      .filter(e => {
        if (e.category !== 'Maintenance') return false;
        const parts = e.date.split('-');
        if (parts.length >= 2) {
          const year = parts[0];
          const monthNum = parseInt(parts[1], 10);
          const months = [
            'January', 'February', 'March', 'April', 'May', 'June',
            'July', 'August', 'September', 'October', 'November', 'December'
          ];
          if (monthNum >= 1 && monthNum <= 12) {
            return `${months[monthNum - 1]} ${year}` === month;
          }
        }
        return false;
      })
      .reduce((acc, e) => acc + e.amount, 0);

    const netIncomeAfterMaint = totalOperatingIncome - maintenanceSpent;
    const roiRatio = maintenanceSpent > 0 ? (totalOperatingIncome / maintenanceSpent) : 0;

    return {
      name: currentLanguage === 'so' ? translateMonthToSomali(month) : month.split(' ')[0],
      fullName: month,
      operatingIncome: totalOperatingIncome,
      maintenanceExpenditure: maintenanceSpent,
      netOperatingIncome: netIncomeAfterMaint,
      roi: roiRatio
    };
  });

  const totalMaintenanceSpent = expenses
    .filter(e => e.category === 'Maintenance')
    .reduce((acc, e) => acc + e.amount, 0);

  const totalOperatingIncomeAllTime = payments
    .filter(p => p.status === 'Paid')
    .reduce((acc, p) => acc + p.amount, 0);

  const overallRoiRatio = totalMaintenanceSpent > 0 
    ? (totalOperatingIncomeAllTime / totalMaintenanceSpent).toFixed(1) 
    : 'N/A';

  // Property-level Maintenance Efficiency calculations (Stacked Area Chart Data)
  const propertyEfficiencyData = properties.map(p => {
    const rentalIncome = payments
      .filter(pay => pay.propertyId === p.id && pay.status === 'Paid')
      .reduce((acc, pay) => acc + pay.amount, 0);

    const maintenanceCost = expenses
      .filter(exp => exp.propertyId === p.id && exp.category === 'Maintenance')
      .reduce((acc, exp) => acc + exp.amount, 0);

    const netIncome = rentalIncome - maintenanceCost;
    const efficiencyPercent = rentalIncome > 0 
      ? Math.max(0, Math.min(100, Math.round((netIncome / rentalIncome) * 100))) 
      : 100; // default to 100% efficiency if there is no income (and no cost)

    return {
      name: p.name,
      rentalIncome,
      maintenanceCost,
      netIncome: netIncome > 0 ? netIncome : 0,
      efficiency: efficiencyPercent
    };
  });

  const getExpensesForMonth = (monthStr: string) => {
    return expenses.filter(e => {
      const parts = e.date.split('-');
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
    });
  };

  const selectedMonthPayments = payments.filter(p => p.billingMonth === selectedMonth);
  const selectedMonthExpenses = getExpensesForMonth(selectedMonth);

  const selTotalInvoiced = selectedMonthPayments.reduce((acc, p) => acc + p.amount, 0);
  const selCollected = selectedMonthPayments.filter(p => p.status === 'Paid').reduce((acc, p) => acc + p.amount, 0);
  const selPending = selectedMonthPayments.filter(p => p.status === 'Pending').reduce((acc, p) => acc + p.amount, 0);
  const selOverdue = selectedMonthPayments.filter(p => p.status === 'Overdue').reduce((acc, p) => acc + p.amount, 0);

  const selCollectionRate = selTotalInvoiced > 0 ? Math.round((selCollected / selTotalInvoiced) * 100) : 0;

  const selExpenses = selectedMonthExpenses.reduce((acc, e) => acc + e.amount, 0);
  const selNet = selCollected - selExpenses;
  const selProfitMargin = selCollected > 0 ? Math.round((selNet / selCollected) * 100) : 0;

  // Category-wise expenses summary for the selected month
  const categorySummaryForSelectedMonth = categoriesList.map(cat => {
    const total = selectedMonthExpenses.filter(e => e.category === cat).reduce((sum, e) => sum + e.amount, 0);
    return { name: cat, amount: total };
  });

  const handleExportExcel = () => {
    try {
      const csvParts: string[] = [];
      
      // Document Metadata
      csvParts.push(`"NIDAAMKA MAAMULKA GURYAHA (HMS)","FINANCIAL EXPORT"`);
      csvParts.push(`"Report Period","June 2026"`);
      csvParts.push(`"Generated On","${new Date().toLocaleDateString()}"`);
      csvParts.push(`"Exported By","${currentRole}"`);
      csvParts.push(``);
      
      // Section 1: Financial Summaries
      csvParts.push(`"1. FINANCIAL KPls (SUMMARY)"`);
      csvParts.push(`"Metric","Amount (USD)","Description"`);
      csvParts.push(`"Total Revenue (Dakhliga Guud)","${grossRevenue}","Total rent collected from all occupied properties"`);
      csvParts.push(`"Total Expenses (Kharashyada Guud)","${grossExpenses}","Total expenses paid this month"`);
      csvParts.push(`"Net Income (Dakhliga Saafi ah)","${netIncome}","Remaining cash balance after expenses"`);
      csvParts.push(``);
      
      // Section 2: Billing Statuses
      csvParts.push(`"2. BILLING COLLECTIONS BREAKDOWN"`);
      csvParts.push(`"Status","Amount (USD)","Description"`);
      csvParts.push(`"Collected (Rent Paid)","${grossRevenue}","Payments cleared successfully"`);
      csvParts.push(`"Pending (Rent Uncollected)","${pendingRevenue}","Pending upcoming invoices"`);
      csvParts.push(`"Overdue (Overdue Rent)","${overdueRevenue}","Unpaid rent past deadline"`);
      csvParts.push(``);
      
      // Section 3: Property Profitability
      csvParts.push(`"3. PROPERTY PROFITABILITY DETAIL"`);
      csvParts.push(`"Property Name","Type","Total Rent Collected ($)","Total Expenses ($)","Net Profit ($)","Profit Margin"`);
      
      properties.forEach(p => {
        const rentAmount = payments
          .filter(pay => pay.propertyId === p.id && pay.status === 'Paid')
          .reduce((acc, pay) => acc + pay.amount, 0);

        const expenseAmount = expenses
          .filter(exp => exp.propertyId === p.id)
          .reduce((acc, exp) => acc + exp.amount, 0);

        const profit = rentAmount - expenseAmount;
        const margin = rentAmount > 0 ? Math.round((profit / rentAmount) * 100) : 0;
        
        const nameClean = p.name.replace(/"/g, '""');
        const typeClean = p.type.replace(/"/g, '""');
        csvParts.push(`"${nameClean}","${typeClean}",${rentAmount},${expenseAmount},${profit},"${profit >= 0 ? '+' : ''}${margin}%"`);
      });
      csvParts.push(``);
      
      // Section 4: Monthly Trends
      csvParts.push(`"4. HISTORICAL MONTHLY TRENDS"`);
      csvParts.push(`"Month","Revenue ($)","Expenses ($)","Net Profit ($)"`);
      monthlyTrendData.forEach(row => {
        csvParts.push(`"${row.name}",${row.Revenue},${row.Expenses},${row.Net}`);
      });
      csvParts.push(``);
      
      // Section 5: Expenses Categories Share
      csvParts.push(`"5. EXPENSES BY CATEGORY"`);
      csvParts.push(`"Category","Total Paid Amount (USD)"`);
      expensePieData.forEach(row => {
        csvParts.push(`"${row.name}",${row.value}`);
      });
      
      // Combine with BOM so MS Excel opens Somali accents properly
      const csvContent = "\uFEFF" + csvParts.join("\n");
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute("download", `HMS_Financial_Report_June_2026.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      
      if (triggerToast) {
        triggerToast(
          currentLanguage === 'so' 
            ? 'Warbixinta Maaliyadda Excel (CSV) ayaa guul ku soo degtay!' 
            : 'Financial Excel Report (CSV) downloaded successfully!', 
          'success'
        );
      }
    } catch (err) {
      console.error(err);
      if (triggerToast) {
        triggerToast('Error during Excel export.', 'info');
      }
    }
  };

  const handleExportPDF = () => {
    // Open Print Preview automatically
    setIsPrintPreviewOpen(true);
    
    // Trigger toast message to guide the user to select Save as PDF
    const msg = currentLanguage === 'so'
      ? 'PDF Export: Fadlan dooro "Save as PDF" qaybta Destination si aad u kaydiso warbixinta.'
      : 'PDF Export: Please choose "Save as PDF" in your print dialog destination options.';
    
    if (triggerToast) {
      triggerToast(msg, 'success');
    }
    
    // Launch standard print dialog after short delay to let modal render completely
    setTimeout(() => {
      window.print();
    }, 500);
  };

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      const rev = data.Revenue;
      const exp = data.Expenses;
      const net = data.Net;
      const margin = rev > 0 ? Math.round((net / rev) * 100) : 0;
      return (
        <div className="bg-slate-900 text-white p-3 rounded-xl shadow-xl border border-slate-800 text-xs space-y-2 font-sans min-w-[160px]">
          <p className="font-extrabold text-slate-200 border-b border-slate-800 pb-1.5 uppercase font-mono tracking-wider">
            {currentLanguage === 'so' ? translateMonthToSomali(data.fullName) : data.fullName}
          </p>
          <div className="space-y-1 text-[11px]">
            <div className="flex justify-between gap-6">
              <span className="text-slate-400 flex items-center gap-1">
                <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full" />
                {currentLanguage === 'so' ? 'Kiro' : 'Rental Income'}
              </span>
              <span className="font-bold text-emerald-400 font-mono">${rev.toLocaleString()}</span>
            </div>
            <div className="flex justify-between gap-6">
              <span className="text-slate-400 flex items-center gap-1">
                <span className="w-1.5 h-1.5 bg-rose-400 rounded-full" />
                {currentLanguage === 'so' ? 'Kharash' : 'Expenses'}
              </span>
              <span className="font-bold text-rose-400 font-mono">${exp.toLocaleString()}</span>
            </div>
            <div className="flex justify-between gap-6 border-t border-slate-800/60 pt-1.5 font-bold">
              <span className="text-slate-300 flex items-center gap-1">
                <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full" />
                {currentLanguage === 'so' ? 'Saafi' : 'Net Income'}
              </span>
              <span className={`font-mono ${net >= 0 ? 'text-indigo-400' : 'text-rose-500'}`}>
                ${net.toLocaleString()}
              </span>
            </div>
            <div className="flex justify-between gap-6 text-[10px] text-slate-400 pt-0.5">
              <span>{currentLanguage === 'so' ? 'Heerka Faa\'iidada' : 'Profit Margin'}</span>
              <span className="font-bold font-mono">{margin >= 0 ? '+' : ''}{margin}%</span>
            </div>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-6" id="reports-page">
      {/* Upper header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800 tracking-tight">{t.financialReports}</h2>
          <p className="text-sm text-slate-500 mt-0.5">La soco xisaabaadka guud ee guryaha, dakhliga saafi ah, iyo kharashyada.</p>
        </div>
        <div className="flex gap-2 shrink-0">
          <button
            onClick={() => setIsPrintPreviewOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-700 rounded-lg text-xs font-bold transition shadow-sm cursor-pointer"
            id="btn-print-preview"
          >
            <IconEye className="h-4 w-4" />
            <span>{t.printPreview}</span>
          </button>
          <button
            onClick={() => window.print()}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white rounded-lg text-xs font-bold transition shadow-sm cursor-pointer"
            id="btn-print-report"
          >
            <IconPrinter className="h-4 w-4" />
            <span>{t.printReport}</span>
          </button>
          <button
            onClick={handleExportExcel}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-lg text-xs font-bold border border-emerald-200 transition cursor-pointer"
            id="btn-export-excel"
          >
            <IconFileSpreadsheet className="h-4 w-4" />
            <span>Excel</span>
          </button>
          <button
            onClick={handleExportPDF}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-rose-50 text-rose-700 hover:bg-rose-100 rounded-lg text-xs font-bold border border-rose-200 transition cursor-pointer"
            id="btn-export-pdf"
          >
            <IconFileText className="h-4 w-4" />
            <span>PDF</span>
          </button>
        </div>
      </div>

      {/* Financial Summary Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5" id="reports-financial-kpi">
        {/* Gross Revenue card */}
        <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-mono text-slate-400 uppercase tracking-wider">{t.totalRevenue}</p>
            <h3 className="text-2xl font-black text-emerald-600 font-mono mt-1.5">{formatCurrency(grossRevenue)}</h3>
            <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
              <IconTrendingUp className="h-3 w-3 text-emerald-500" />
              <span>Dakhliga la helay oo keliya</span>
            </p>
          </div>
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-full">
            <IconDollarSign className="h-6 w-6" />
          </div>
        </div>

        {/* Gross Expenses card */}
        <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-mono text-slate-400 uppercase tracking-wider">{t.totalExpenses}</p>
            <h3 className="text-2xl font-black text-rose-600 font-mono mt-1.5">{formatCurrency(grossExpenses)}</h3>
            <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
              <IconTrendingDown className="h-3 w-3 text-rose-500" />
              <span>Kharashyada bishan la bixiyey</span>
            </p>
          </div>
          <div className="p-3 bg-rose-50 text-rose-600 rounded-full">
            <IconTrendingDown className="h-6 w-6" />
          </div>
        </div>

        {/* Net Income card */}
        <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-mono text-slate-400 uppercase tracking-wider">{t.netProfit}</p>
            <h3 className={`text-2xl font-black font-mono mt-1.5 ${netIncome >= 0 ? 'text-indigo-600' : 'text-rose-700'}`}>
              {formatCurrency(netIncome)}
            </h3>
            <p className="text-xs text-slate-500 mt-1">Dakhliga dhabta ah ee kuu haray</p>
          </div>
          <div className={`p-3 rounded-full ${netIncome >= 0 ? 'bg-indigo-50 text-indigo-600' : 'bg-rose-50 text-rose-600'}`}>
            <IconDollarSign className="h-6 w-6" />
          </div>
        </div>

        {/* Profit Margin card */}
        <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-xs flex items-center justify-between animate-fade-in">
          <div>
            <p className="text-xs font-mono text-slate-400 uppercase tracking-wider">
              {currentLanguage === 'so' ? 'Heerka Faa\'iidada' : 'Profit Margin'}
            </p>
            <h3 className={`text-2xl font-black font-mono mt-1.5 ${overallProfitMargin >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
              {overallProfitMargin}%
            </h3>
            <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
              <IconPercent className="h-3.5 w-3.5 text-emerald-500" />
              <span>{currentLanguage === 'so' ? 'Dakhli / Kharash saamiga' : 'Revenue to Expense ratio'}</span>
            </p>
          </div>
          <div className={`p-3 rounded-full ${overallProfitMargin >= 40 ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'}`}>
            <IconPercent className="h-6 w-6" />
          </div>
        </div>
      </div>

      {/* Rent collections statuses overview panel */}
      <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-xs">
        <h3 className="font-bold text-slate-800 text-sm mb-4">Shaxda Guud ee Kirooyinka (Billing Collections Breakdown)</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-center">
          <div className="p-4 bg-emerald-50/40 rounded-xl border border-emerald-100/50">
            <p className="text-xs font-mono text-slate-500 font-semibold">{t.rentCollected}</p>
            <p className="text-xl font-bold text-emerald-700 font-mono mt-1">{formatCurrency(grossRevenue)}</p>
            <span className="text-[10px] text-emerald-600 mt-0.5 inline-flex items-center gap-0.5 font-bold">
              <IconCheckCircle className="h-3 w-3" /> Paid
            </span>
          </div>

          <div className="p-4 bg-amber-50/40 rounded-xl border border-amber-100/50">
            <p className="text-xs font-mono text-slate-500 font-semibold">{t.totalPending}</p>
            <p className="text-xl font-bold text-amber-700 font-mono mt-1">{formatCurrency(pendingRevenue)}</p>
            <span className="text-[10px] text-amber-600 mt-0.5 inline-flex items-center gap-0.5 font-bold">
              <IconCalendar className="h-3 w-3" /> Uncollected / Pending
            </span>
          </div>

          <div className="p-4 bg-rose-50/40 rounded-xl border border-rose-100/50">
            <p className="text-xs font-mono text-slate-500 font-semibold">{t.totalOverdue}</p>
            <p className="text-xl font-bold text-rose-700 font-mono mt-1">{formatCurrency(overdueRevenue)}</p>
            <span className="text-[10px] text-rose-600 mt-0.5 inline-flex items-center gap-0.5 font-bold">
              <IconAlert className="h-3 w-3" /> Overdue
            </span>
          </div>
        </div>
      </div>

      {/* Interactive Financial Trends Center */}
      <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-6" id="reports-interactive-trends-center">
        {/* Header Controls */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 border-b border-slate-100 pb-5">
          <div>
            <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
              <IconLayers className="h-4 w-4 text-indigo-500" />
              <span>{currentLanguage === 'so' ? 'Isbeddelka Dhaqdhaqaaqa Maaliyadeed' : 'Interactive Financial Trend Center'}</span>
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              {currentLanguage === 'so' 
                ? 'Guji dhibic kasta oo shaxda ah si aad u eegto xogta faahfaahsan ee bishaas.' 
                : 'Click any data point on the chart or select from the dropdown to dive deep into that month\'s analytics.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
            {/* Chart Mode Toggle */}
            <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setChartMode('composed')}
                className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1 cursor-pointer ${
                  chartMode === 'composed' 
                    ? 'bg-white text-indigo-600 shadow-xs' 
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <IconLayers className="h-3.5 w-3.5" />
                <span>{currentLanguage === 'so' ? 'Isku-dhafan' : 'Composed'}</span>
              </button>
              <button
                type="button"
                onClick={() => setChartMode('bar')}
                className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1 cursor-pointer ${
                  chartMode === 'bar' 
                    ? 'bg-white text-indigo-600 shadow-xs' 
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <IconBarChart3 className="h-3.5 w-3.5" />
                <span>{currentLanguage === 'so' ? 'Khaanado' : 'Bar'}</span>
              </button>
              <button
                type="button"
                onClick={() => setChartMode('area')}
                className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1 cursor-pointer ${
                  chartMode === 'area' 
                    ? 'bg-white text-indigo-600 shadow-xs' 
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <IconTrendingUp className="h-3.5 w-3.5" />
                <span>{currentLanguage === 'so' ? 'Bedka (Area)' : 'Area'}</span>
              </button>
            </div>

            {/* Selected Month Dropdown Selector */}
            <div className="flex items-center gap-2 text-xs font-semibold ml-auto lg:ml-0">
              <span className="text-slate-500">{currentLanguage === 'so' ? 'Bisha:' : 'Month:'}</span>
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-700 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 cursor-pointer"
              >
                {monthsList.map(m => (
                  <option key={m} value={m}>
                    {currentLanguage === 'so' ? translateMonthToSomali(m) : m}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* The Chart Stage */}
        <div className="relative h-80 w-full" id="reports-dynamic-chart-stage">
          <ResponsiveContainer width="100%" height="100%">
            {chartMode === 'composed' ? (
              <ComposedChart
                data={monthlyTrendData}
                margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                onClick={(state: any) => {
                  if (state && state.activePayload && state.activePayload.length > 0) {
                    const clickedMonth = state.activePayload[0].payload.fullName;
                    if (clickedMonth) setSelectedMonth(clickedMonth);
                  }
                }}
                className="cursor-pointer"
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f8fafc" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} />
                <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} />
                <ChartTooltip content={<CustomTooltip />} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: '11px', paddingTop: '12px' }} />
                <Bar 
                  dataKey="Revenue" 
                  fill="#10b981" 
                  radius={[4, 4, 0, 0]} 
                  barSize={24}
                  name={currentLanguage === 'so' ? 'Dakhliga Kirada' : 'Rental Income'} 
                />
                <Bar 
                  dataKey="Expenses" 
                  fill="#f43f5e" 
                  radius={[4, 4, 0, 0]} 
                  barSize={24}
                  name={currentLanguage === 'so' ? 'Kharashyada' : 'Operating Expenses'} 
                />
                <Line 
                  type="monotone" 
                  dataKey="Net" 
                  stroke="#4f46e5" 
                  strokeWidth={3} 
                  dot={{ stroke: '#4f46e5', strokeWidth: 2, r: 4, fill: '#ffffff' }}
                  activeDot={{ r: 6 }}
                  name={currentLanguage === 'so' ? 'Dakhliga Saafi ah' : 'Net Income'} 
                />
              </ComposedChart>
            ) : chartMode === 'bar' ? (
              <BarChart
                data={monthlyTrendData}
                margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                onClick={(state: any) => {
                  if (state && state.activePayload && state.activePayload.length > 0) {
                    const clickedMonth = state.activePayload[0].payload.fullName;
                    if (clickedMonth) setSelectedMonth(clickedMonth);
                  }
                }}
                className="cursor-pointer"
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f8fafc" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} />
                <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} />
                <ChartTooltip content={<CustomTooltip />} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: '11px', paddingTop: '12px' }} />
                <Bar 
                  dataKey="Revenue" 
                  fill="#10b981" 
                  radius={[4, 4, 0, 0]} 
                  name={currentLanguage === 'so' ? 'Dakhliga Kirada' : 'Rental Income'} 
                />
                <Bar 
                  dataKey="Expenses" 
                  fill="#f43f5e" 
                  radius={[4, 4, 0, 0]} 
                  name={currentLanguage === 'so' ? 'Kharashyada' : 'Operating Expenses'} 
                />
              </BarChart>
            ) : (
              <AreaChart
                data={monthlyTrendData}
                margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                onClick={(state: any) => {
                  if (state && state.activePayload && state.activePayload.length > 0) {
                    const clickedMonth = state.activePayload[0].payload.fullName;
                    if (clickedMonth) setSelectedMonth(clickedMonth);
                  }
                }}
                className="cursor-pointer"
              >
                <defs>
                  <linearGradient id="interactiveRevenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.2}/>
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="interactiveExpenses" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.2}/>
                    <stop offset="95%" stopColor="#f43f5e" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f8fafc" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} />
                <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} />
                <ChartTooltip content={<CustomTooltip />} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: '11px', paddingTop: '12px' }} />
                <Area 
                  type="monotone" 
                  dataKey="Revenue" 
                  stroke="#10b981" 
                  strokeWidth={3} 
                  fillOpacity={1}
                  fill="url(#interactiveRevenue)"
                  name={currentLanguage === 'so' ? 'Dakhliga Kirada' : 'Rental Income'} 
                />
                <Area 
                  type="monotone" 
                  dataKey="Expenses" 
                  stroke="#f43f5e" 
                  strokeWidth={3} 
                  fillOpacity={1}
                  fill="url(#interactiveExpenses)"
                  name={currentLanguage === 'so' ? 'Kharashyada' : 'Operating Expenses'} 
                />
              </AreaChart>
            )}
          </ResponsiveContainer>
        </div>

        {/* Selected Month Deep-Dive Panel */}
        <div className="bg-slate-50/50 p-5 rounded-2xl border border-slate-100/80 space-y-5" id="reports-selected-month-deep-dive">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <div className="p-1.5 bg-indigo-50 text-indigo-600 rounded-lg">
                <IconCalendar className="h-4 w-4" />
              </div>
              <div>
                <h4 className="font-bold text-slate-800 text-sm">
                  {currentLanguage === 'so' ? `Xogta Faahfaahsan: ${translateMonthToSomali(selectedMonth)}` : `Deep Dive: ${selectedMonth}`}
                </h4>
                <p className="text-[11px] text-slate-500 font-medium">
                  {currentLanguage === 'so' ? 'Xisaab-xirka bisha oo dhameystiran' : 'Complete financial clearance details for the selected month'}
                </p>
              </div>
            </div>
            
            {/* Quick Net profit badge */}
            <div className={`px-3 py-1.5 rounded-xl border flex items-center gap-1.5 text-xs font-bold font-mono ${
              selNet >= 0 
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200/60' 
                : 'bg-rose-50 text-rose-800 border-rose-200/60'
            }`}>
              <span className={`w-2 h-2 rounded-full ${selNet >= 0 ? 'bg-emerald-500' : 'bg-rose-500'}`} />
              <span>{currentLanguage === 'so' ? 'Net-ka: ' : 'Net: '}</span>
              <span>{formatCurrency(selNet)}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left side: Financial Vitality Indicators (lg:col-span-5) */}
            <div className="lg:col-span-5 space-y-4">
              <h5 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider font-mono">
                {currentLanguage === 'so' ? 'Heerarka Waxqabadka' : 'Performance Indicators'}
              </h5>
              
              {/* Collection efficiency indicator */}
              <div className="bg-white p-4 rounded-xl border border-slate-100 space-y-2.5 shadow-xs">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-slate-600 flex items-center gap-1">
                    <IconPercent className="h-3.5 w-3.5 text-emerald-500" />
                    {currentLanguage === 'so' ? 'Heerka Ururinta Kirada' : 'Rent Collection Rate'}
                  </span>
                  <span className="text-emerald-600 font-bold font-mono">{selCollectionRate}%</span>
                </div>
                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-emerald-500 rounded-full transition-all duration-500" 
                    style={{ width: `${selCollectionRate}%` }}
                  />
                </div>
                <div className="flex justify-between text-[10px] text-slate-400 font-medium">
                  <span>{currentLanguage === 'so' ? 'La Ururiyey: ' : 'Collected: '} <strong className="font-mono text-slate-700">{formatCurrency(selCollected)}</strong></span>
                  <span>{currentLanguage === 'so' ? 'Wadarta: ' : 'Invoiced: '} <strong className="font-mono text-slate-700">{formatCurrency(selTotalInvoiced)}</strong></span>
                </div>
              </div>

              {/* Profit Margin indicator */}
              <div className="bg-white p-4 rounded-xl border border-slate-100 space-y-2.5 shadow-xs">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-slate-600 flex items-center gap-1">
                    <IconPercent className="h-3.5 w-3.5 text-indigo-500" />
                    {currentLanguage === 'so' ? 'Heerka Faa\'iidada Saafi ah' : 'Net Profit Margin'}
                  </span>
                  <span className={`font-bold font-mono ${selProfitMargin >= 0 ? 'text-indigo-600' : 'text-rose-600'}`}>
                    {selProfitMargin}%
                  </span>
                </div>
                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div 
                    className={`h-full rounded-full transition-all duration-500 ${selProfitMargin >= 0 ? 'bg-indigo-600' : 'bg-rose-500'}`}
                    style={{ width: `${Math.max(0, Math.min(100, selProfitMargin))}%` }}
                  />
                </div>
                <div className="flex justify-between text-[10px] text-slate-400 font-medium">
                  <span>{currentLanguage === 'so' ? 'Kharash: ' : 'Expenses: '} <strong className="font-mono text-slate-700">{formatCurrency(selExpenses)}</strong></span>
                  <span>{currentLanguage === 'so' ? 'Faa\'iido: ' : 'Profit: '} <strong className={`font-mono ${selNet >= 0 ? 'text-indigo-600' : 'text-rose-700'}`}>{formatCurrency(selNet)}</strong></span>
                </div>
              </div>

              {/* Invoiced vs Pending vs Overdue tiny pill indicators */}
              <div className="grid grid-cols-3 gap-2">
                <div className="bg-white p-2.5 rounded-lg border border-slate-100 text-center shadow-xs">
                  <p className="text-[10px] text-slate-400 font-semibold">{currentLanguage === 'so' ? 'La Bixiyey' : 'Paid'}</p>
                  <p className="text-xs font-bold text-emerald-600 font-mono mt-0.5">{formatCurrency(selCollected)}</p>
                </div>
                <div className="bg-white p-2.5 rounded-lg border border-slate-100 text-center shadow-xs">
                  <p className="text-[10px] text-slate-400 font-semibold">{currentLanguage === 'so' ? 'Sugan' : 'Pending'}</p>
                  <p className="text-xs font-bold text-amber-600 font-mono mt-0.5">{formatCurrency(selPending)}</p>
                </div>
                <div className="bg-white p-2.5 rounded-lg border border-slate-100 text-center shadow-xs">
                  <p className="text-[10px] text-slate-400 font-semibold">{currentLanguage === 'so' ? 'Dib u Dhacay' : 'Overdue'}</p>
                  <p className="text-xs font-bold text-rose-600 font-mono mt-0.5">{formatCurrency(selOverdue)}</p>
                </div>
              </div>
            </div>

            {/* Right side: Expense Breakdown & Property lists (lg:col-span-7) */}
            <div className="lg:col-span-7 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Expenses by Category list */}
                <div className="bg-white p-4 rounded-xl border border-slate-100 space-y-3 shadow-xs">
                  <h5 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider font-mono">
                    {currentLanguage === 'so' ? 'Qaybaha Kharashka' : 'Expenses Category Share'}
                  </h5>
                  {selExpenses === 0 ? (
                    <div className="text-center py-8 text-slate-400 flex flex-col items-center justify-center h-full">
                      <IconCheckCircle className="h-8 w-8 text-slate-200 mb-1" />
                      <p className="text-[11px]">{currentLanguage === 'so' ? 'Ma jiraan kharashyo bishan.' : 'No operating expenses registered.'}</p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {categorySummaryForSelectedMonth.map((cat, idx) => {
                        const pct = selExpenses > 0 ? Math.round((cat.amount / selExpenses) * 100) : 0;
                        const colors = ['bg-amber-500', 'bg-blue-500', 'bg-rose-500', 'bg-indigo-500', 'bg-emerald-500'];
                        return (
                          <div key={cat.name} className="space-y-1">
                            <div className="flex justify-between text-[11px] font-semibold">
                              <span className="text-slate-600">{cat.name}</span>
                              <span className="text-slate-800 font-mono">{formatCurrency(cat.amount)} ({pct}%)</span>
                            </div>
                            <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                              <div 
                                className={`h-full rounded-full ${colors[idx % colors.length]}`} 
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Property Rent Contribution list */}
                <div className="bg-white p-4 rounded-xl border border-slate-100 space-y-3 shadow-xs">
                  <h5 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider font-mono">
                    {currentLanguage === 'so' ? 'Kirooyinka Guryaha' : 'Rent by Property'}
                  </h5>
                  <div className="space-y-2.5 max-h-36 overflow-y-auto pr-1">
                    {properties.map(p => {
                      const propPayments = selectedMonthPayments.filter(pay => pay.propertyId === p.id);
                      const propPaid = propPayments.filter(pay => pay.status === 'Paid').reduce((acc, pay) => acc + pay.amount, 0);
                      const propPending = propPayments.filter(pay => pay.status !== 'Paid').reduce((acc, pay) => acc + pay.amount, 0);

                      return (
                        <div key={p.id} className="flex items-center justify-between text-xs border-b border-slate-50 pb-1.5 last:border-0 last:pb-0">
                          <div className="min-w-0">
                            <p className="font-bold text-slate-700 truncate">{p.name}</p>
                            <span className="text-[10px] text-slate-400 font-medium font-mono">{p.type}</span>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="font-bold text-emerald-600 font-mono">{formatCurrency(propPaid)}</p>
                            {propPending > 0 && (
                              <p className="text-[9px] text-amber-500 font-mono">+{formatCurrency(propPending)} Sugan</p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      {/* Analytics Charts split */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6" id="reports-charts-split">
        {/* Performance Chart */}
        <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-xs">
          <h3 className="font-bold text-slate-800 text-sm mb-4">Dakhliga vs Kharashyada Guryaha (Revenue vs Expenses)</h3>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={propertyPerformanceData}
                margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} />
                <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} />
                <ChartTooltip />
                <Legend iconType="circle" wrapperStyle={{ fontSize: '11px', pt: 10 }} />
                <Bar dataKey="Revenue" fill="#10b981" radius={[4, 4, 0, 0]} name="Kiro ($)" />
                <Bar dataKey="Expenses" fill="#f43f5e" radius={[4, 4, 0, 0]} name="Kharash ($)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Expenses Distribution */}
        <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-xs flex flex-col justify-between">
          <div>
            <h3 className="font-bold text-slate-800 text-sm mb-2">Qaybaha Kharashyada (Expenses Category Share)</h3>
            <p className="text-xs text-slate-500 mb-4">Warta kharashyada loo bixiyey bishan oo u qaybsan koronto, biyo, iwm.</p>
          </div>
          {expensePieData.length === 0 ? (
            <div className="text-center py-12 text-slate-400 flex-1 flex flex-col justify-center items-center">
              <IconDollarSign className="h-10 w-10 text-slate-200 mb-2" />
              <p className="text-xs">Ma jiraan kharashyo la xisaabiyey bishan.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center flex-1">
              {/* Pie element */}
              <div className="h-44 w-full flex justify-center items-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={expensePieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={70}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {expensePieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <ChartTooltip formatter={(value) => [`$${value}`, 'Amount']} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              {/* Legends with sums */}
              <div className="space-y-2">
                {expensePieData.map((entry, idx) => (
                  <div key={entry.name} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }} />
                      <span className="text-slate-600 font-semibold">{entry.name}</span>
                    </div>
                    <span className="font-bold font-mono text-slate-800">{formatCurrency(entry.value)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Maintenance Investment & ROI Dashboard */}
      <div className="bg-white p-6 rounded-xl border border-slate-100 shadow-xs space-y-6" id="reports-maintenance-roi-dashboard">
        {/* Header section with titles and description */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-50 pb-5">
          <div className="space-y-1">
            <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
              <IconHammer className="h-4.5 w-4.5 text-emerald-500" />
              <span>
                {currentLanguage === 'so' 
                  ? 'Kormeerka Maalgashiga Dayactirka & ROI' 
                  : 'Maintenance Investment & ROI Dashboard'}
              </span>
            </h3>
            <p className="text-xs text-slate-500">
              {currentLanguage === 'so'
                ? 'La soco xiriirka ka dhexeeya kharashka dayactirka iyo dakhliga guud ee dhismaha si aad u aragto ROI.'
                : 'Visualize monthly maintenance expenditures versus total operating income to evaluate return on property upkeep.'}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-emerald-700 text-xs font-bold rounded-lg border border-emerald-100/50">
            <IconSparkles className="h-3.5 w-3.5" />
            <span>{currentLanguage === 'so' ? 'Kordhinta Qiimaha Guryaha' : 'Value Preservation'}</span>
          </span>
        </div>

        {/* Bento-style metrics summaries */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-slate-50/50 p-4 rounded-xl border border-slate-100/60 flex items-center gap-3">
            <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl">
              <IconDollarSign className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[10px] text-slate-400 font-mono uppercase tracking-wider font-bold">
                {currentLanguage === 'so' ? 'Guud ahaan Dakhliga' : 'Total Operating Income'}
              </p>
              <h4 className="text-lg font-extrabold text-slate-800 font-mono mt-0.5">
                {formatCurrency(totalOperatingIncomeAllTime)}
              </h4>
              <p className="text-[10px] text-slate-500 mt-0.5">
                {currentLanguage === 'so' ? 'Wadarta kirada la ururiyey' : 'All-time collected rents'}
              </p>
            </div>
          </div>

          <div className="bg-slate-50/50 p-4 rounded-xl border border-slate-100/60 flex items-center gap-3">
            <div className="p-3 bg-amber-50 text-amber-600 rounded-xl">
              <IconHammer className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[10px] text-slate-400 font-mono uppercase tracking-wider font-bold">
                {currentLanguage === 'so' ? 'Guud ahaan Dayactirka' : 'Total Maintenance Spent'}
              </p>
              <h4 className="text-lg font-extrabold text-slate-800 font-mono mt-0.5">
                {formatCurrency(totalMaintenanceSpent)}
              </h4>
              <p className="text-[10px] text-slate-500 mt-0.5">
                {currentLanguage === 'so' ? 'Dayactirrada iyo hagaajinta' : 'Property upkeep & repairs'}
              </p>
            </div>
          </div>

          <div className="bg-indigo-900 text-white p-4 rounded-xl flex items-center gap-3 shadow-md">
            <div className="p-3 bg-indigo-800 text-indigo-300 rounded-xl">
              <IconArrowUpRight className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[10px] text-indigo-300 font-mono uppercase tracking-wider font-bold">
                {currentLanguage === 'so' ? 'Saamaynta Dayactirka' : 'Maintenance ROI Ratio'}
              </p>
              <h4 className="text-lg font-black font-mono mt-0.5">
                {overallRoiRatio !== 'N/A' ? `${overallRoiRatio}x` : 'N/A'}
              </h4>
              <p className="text-[10px] text-indigo-200 mt-0.5">
                {currentLanguage === 'so' 
                  ? 'Kiro la helay halkii $1 oo dayactir ah' 
                  : 'Collected rent per $1 maintained'}
              </p>
            </div>
          </div>
        </div>

        {/* The Recharts Line Chart Stage */}
        <div className="h-80 w-full" id="maintenance-roi-chart">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={maintenanceRoiTrendData}
              margin={{ top: 15, right: 15, left: -20, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} />
              <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} />
              <ChartTooltip
                content={({ active, payload }: any) => {
                  if (active && payload && payload.length) {
                    const data = payload[0].payload;
                    return (
                      <div className="bg-slate-900 text-white p-3 rounded-xl shadow-xl border border-slate-800 text-xs space-y-2 font-sans min-w-[170px]">
                        <p className="font-extrabold text-slate-200 border-b border-slate-800 pb-1.5 uppercase font-mono tracking-wider">
                          {data.fullName}
                        </p>
                        <div className="space-y-1 text-[11px]">
                          <div className="flex justify-between gap-6">
                            <span className="text-slate-400 flex items-center gap-1">
                              <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full" />
                              {currentLanguage === 'so' ? 'Dakhliga Guud' : 'Operating Income'}
                            </span>
                            <span className="font-bold text-indigo-400 font-mono">${data.operatingIncome.toLocaleString()}</span>
                          </div>
                          <div className="flex justify-between gap-6">
                            <span className="text-slate-400 flex items-center gap-1">
                              <span className="w-1.5 h-1.5 bg-rose-400 rounded-full" />
                              {currentLanguage === 'so' ? 'Kharashka Dayactirka' : 'Maintenance Spent'}
                            </span>
                            <span className="font-bold text-rose-400 font-mono">${data.maintenanceExpenditure.toLocaleString()}</span>
                          </div>
                          <div className="flex justify-between gap-6 border-t border-slate-800/60 pt-1.5 font-bold">
                            <span className="text-slate-300 flex items-center gap-1">
                              <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full" />
                              {currentLanguage === 'so' ? 'Saafi ah' : 'Net Op. Income'}
                            </span>
                            <span className="font-bold text-emerald-400 font-mono">${data.netOperatingIncome.toLocaleString()}</span>
                          </div>
                          <div className="flex justify-between gap-6 text-[10px] text-slate-400 pt-0.5">
                            <span>{currentLanguage === 'so' ? 'Xiriirka (Ratio)' : 'ROI Multiplier'}</span>
                            <span className="font-bold font-mono text-amber-400">{data.roi > 0 ? `${data.roi.toFixed(1)}x` : '0x'}</span>
                          </div>
                        </div>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Legend iconType="circle" wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
              <Line
                type="monotone"
                dataKey="operatingIncome"
                stroke="#4f46e5"
                strokeWidth={3}
                dot={{ stroke: '#4f46e5', strokeWidth: 2, r: 4, fill: '#ffffff' }}
                activeDot={{ r: 6 }}
                name={currentLanguage === 'so' ? 'Dakhliga Guud (Operating Income)' : 'Total Operating Income'}
              />
              <Line
                type="monotone"
                dataKey="maintenanceExpenditure"
                stroke="#ec4899"
                strokeWidth={3}
                dot={{ stroke: '#ec4899', strokeWidth: 2, r: 4, fill: '#ffffff' }}
                activeDot={{ r: 6 }}
                name={currentLanguage === 'so' ? 'Maalgashiga Dayactirka (Maintenance)' : 'Maintenance Expenditure'}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Informative advice footer */}
        <div className="p-3.5 bg-slate-50 border border-slate-100 rounded-xl flex items-start gap-2.5 text-xs text-slate-600 font-sans">
          <IconHelpCircle className="h-4 w-4 text-indigo-500 shrink-0 mt-0.5" />
          <p>
            {currentLanguage === 'so'
              ? `Falanqaynta ROI: Qiimaynta guud ee dayactirka waa ${overallRoiRatio}x, taas oo macnaheedu yahay in maalgashiga dayactirku uu si weyn u caawiyo ilaalinta tayada guryaha iyo baabi'inta khasaaraha bannaan ee kiraystayaasha.`
              : `ROI Insight: Property maintenance preserves structural health and tenant satisfaction, yielding a substantial ${overallRoiRatio}x multiplier in rent collections. Lowering maintenance can lead to increased vacancies and reduced rental yields.`}
          </p>
        </div>
      </div>

      {/* Maintenance Efficiency Dashboard */}
      <div className="bg-white p-6 rounded-xl border border-slate-100 shadow-xs space-y-6" id="reports-maintenance-efficiency-dashboard">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-50 pb-5">
          <div className="space-y-1">
            <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
              <IconSparkles className="h-4.5 w-4.5 text-indigo-500" />
              <span>
                {currentLanguage === 'so' 
                  ? 'Wax-ku-oolnimada Maalgashiga Dayactirka (Efficiency)' 
                  : 'Maintenance Efficiency & Cost-to-Income Yield'}
              </span>
            </h3>
            <p className="text-xs text-slate-500">
              {currentLanguage === 'so'
                ? 'Isku barbar dhig kharashyada dayactirka iyo dakhliga kirada ee ka soo baxa guri kasta oo hantidaada ah.'
                : 'Stacked comparison showing the proportion of rental income preserved versus upkeep costs incurred on a per-property basis.'}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-indigo-50 text-indigo-700 text-xs font-bold rounded-lg border border-indigo-100/50">
            <IconArrowUpRight className="h-3.5 w-3.5 animate-pulse" />
            <span>{currentLanguage === 'so' ? 'Wax-soo-saarka Saafi ah' : 'Net Margin Performance'}</span>
          </span>
        </div>

        {/* Dynamic Stacked Area Chart Stage */}
        <div className="h-80 w-full" id="maintenance-efficiency-chart">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={propertyEfficiencyData}
              margin={{ top: 15, right: 15, left: -20, bottom: 5 }}
            >
              <defs>
                <linearGradient id="colorNetIncome" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.4}/>
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0.0}/>
                </linearGradient>
                <linearGradient id="colorMaintenance" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.4}/>
                  <stop offset="95%" stopColor="#f43f5e" stopOpacity={0.0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} />
              <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} />
              <ChartTooltip
                content={({ active, payload }: any) => {
                  if (active && payload && payload.length) {
                    const data = payload[0].payload;
                    return (
                      <div className="bg-slate-900 text-white p-3 rounded-xl shadow-xl border border-slate-800 text-xs space-y-2 font-sans min-w-[200px]">
                        <p className="font-extrabold text-slate-200 border-b border-slate-800 pb-1.5 uppercase font-mono tracking-wider">
                          {data.name}
                        </p>
                        <div className="space-y-1 text-[11px]">
                          <div className="flex justify-between gap-6">
                            <span className="text-slate-400 flex items-center gap-1">
                              <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full" />
                              {currentLanguage === 'so' ? 'Dakhliga Guud' : 'Rental Income'}
                            </span>
                            <span className="font-bold text-indigo-400 font-mono">${data.rentalIncome.toLocaleString()}</span>
                          </div>
                          <div className="flex justify-between gap-6">
                            <span className="text-slate-400 flex items-center gap-1">
                              <span className="w-1.5 h-1.5 bg-rose-400 rounded-full" />
                              {currentLanguage === 'so' ? 'Dayactir' : 'Maintenance'}
                            </span>
                            <span className="font-bold text-rose-400 font-mono">${data.maintenanceCost.toLocaleString()}</span>
                          </div>
                          <div className="flex justify-between gap-6 border-t border-slate-800/60 pt-1.5 font-bold">
                            <span className="text-slate-300 flex items-center gap-1">
                              <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full" />
                              {currentLanguage === 'so' ? 'Saafi' : 'Net Rent'}
                            </span>
                            <span className="font-bold text-emerald-400 font-mono">${data.netIncome.toLocaleString()}</span>
                          </div>
                          <div className="flex justify-between gap-6 text-[10px] text-slate-400 pt-0.5">
                            <span>{currentLanguage === 'so' ? 'Faa\'iido %' : 'Efficiency Yield'}</span>
                            <span className="font-bold font-mono text-amber-400">{data.efficiency}%</span>
                          </div>
                        </div>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Legend iconType="circle" wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
              <Area
                type="monotone"
                dataKey="maintenanceCost"
                stackId="1"
                stroke="#f43f5e"
                fill="url(#colorMaintenance)"
                name={currentLanguage === 'so' ? 'Kharashka Dayactirka (Maintenance Cost)' : 'Maintenance Cost'}
              />
              <Area
                type="monotone"
                dataKey="netIncome"
                stackId="1"
                stroke="#10b981"
                fill="url(#colorNetIncome)"
                name={currentLanguage === 'so' ? 'Dakhliga Saafi ah (Net Income)' : 'Net Rental Income'}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Micro KPI highlights of property efficiency */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {propertyEfficiencyData.slice(0, 3).map(pe => (
            <div key={pe.name} className="p-3 bg-slate-50 border border-slate-100 rounded-xl space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-700 truncate max-w-[140px]">{pe.name}</span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  pe.efficiency > 80 
                    ? 'bg-emerald-50 text-emerald-700' 
                    : pe.efficiency > 50 
                    ? 'bg-amber-50 text-amber-700' 
                    : 'bg-rose-50 text-rose-700'
                }`}>
                  {pe.efficiency}% {currentLanguage === 'so' ? 'Hufan' : 'Yield'}
                </span>
              </div>
              <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                <div 
                  className={`h-full rounded-full transition-all duration-500 ${
                    pe.efficiency > 80 ? 'bg-emerald-500' : pe.efficiency > 50 ? 'bg-amber-500' : 'bg-rose-500'
                  }`}
                  style={{ width: `${pe.efficiency}%` }}
                />
              </div>
              <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                <span>Maint: ${pe.maintenanceCost.toLocaleString()}</span>
                <span>Net: ${pe.netIncome.toLocaleString()}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Property Profitability Detail Table */}
      <div className="bg-white rounded-xl border border-slate-100 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100">
          <h3 className="font-bold text-slate-800 text-sm">Warbixinta Faa'iidada Guryaha (Property Statement Detail)</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left" id="statement-detail-table">
            <thead>
              <tr className="bg-slate-50 text-slate-500 font-bold border-b border-slate-100 uppercase tracking-wider">
                <th className="p-4">Guriga (Property)</th>
                <th className="p-4">Nooca (Type)</th>
                <th className="p-4">Dakhliga Kirada (Total Rent Paid)</th>
                <th className="p-4">Kharashyada (Total Expenses)</th>
                <th className="p-4">Faa'iidada Saafi ah (Net Profit)</th>
                <th className="p-4">Heerka Wax soo saarka (Margin)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm text-slate-700">
              {properties.map(p => {
                const rentAmount = payments
                  .filter(pay => pay.propertyId === p.id && pay.status === 'Paid')
                  .reduce((acc, pay) => acc + pay.amount, 0);

                const expenseAmount = expenses
                  .filter(exp => exp.propertyId === p.id)
                  .reduce((acc, exp) => acc + exp.amount, 0);

                const profit = rentAmount - expenseAmount;
                const margin = rentAmount > 0 ? Math.round((profit / rentAmount) * 100) : 0;

                return (
                  <tr key={p.id} className="hover:bg-slate-50/50 transition font-sans">
                    <td className="p-4 font-bold text-slate-800 flex items-center gap-2">
                      <IconBuilding className="h-4 w-4 text-slate-400 shrink-0" />
                      <span>{p.name}</span>
                    </td>
                    <td className="p-4 text-slate-500 font-medium">
                      {p.type}
                    </td>
                    <td className="p-4 font-mono font-bold text-emerald-600">
                      {formatCurrency(rentAmount)}
                    </td>
                    <td className="p-4 font-mono text-rose-600 font-semibold">
                      {formatCurrency(expenseAmount)}
                    </td>
                    <td className={`p-4 font-mono font-black ${profit >= 0 ? 'text-indigo-600' : 'text-rose-700'}`}>
                      {formatCurrency(profit)}
                    </td>
                    <td className="p-4">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold
                        ${profit >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}
                      >
                        {profit >= 0 ? '+' : ''}{margin}%
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {isPrintPreviewOpen && (
        <div className="fixed inset-0 bg-slate-900/90 backdrop-blur-md z-50 flex flex-col" id="print-preview-modal">
          {/* Top Control Header */}
          <div className="bg-slate-800 text-white px-6 py-4 flex items-center justify-between border-b border-slate-700 shadow-md shrink-0 no-print">
            <div className="flex items-center gap-2">
              <IconEye className="h-5 w-5 text-indigo-400 animate-pulse" />
              <div>
                <h3 className="font-extrabold text-sm tracking-tight">{t.printPreview}</h3>
                <p className="text-[10px] text-slate-400 font-mono">Eegista daabacaadda ee shaqada warbixinta</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => window.print()}
                className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg transition cursor-pointer"
                id="btn-preview-modal-print"
              >
                <IconPrinter className="h-4 w-4" />
                <span>{t.printReport}</span>
              </button>
              <button
                onClick={() => setIsPrintPreviewOpen(false)}
                className="flex items-center gap-1.5 px-3 py-2 bg-slate-700 hover:bg-slate-600 text-slate-200 text-xs font-bold rounded-lg transition cursor-pointer"
                id="btn-preview-modal-close"
              >
                <IconX className="h-4 w-4" />
                <span>{t.exitPreview}</span>
              </button>
            </div>
          </div>

          {/* Document container */}
          <div className="flex-1 overflow-y-auto p-4 md:p-12 bg-slate-900/50">
            <div className="bg-white text-slate-900 mx-auto max-w-4xl shadow-2xl rounded-2xl border border-slate-200 p-8 md:p-12 space-y-8 font-sans">
              
              {/* Report Document Header */}
              <div className="border-b-2 border-slate-900 pb-5 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                  <h1 className="text-xl font-black text-slate-900 uppercase tracking-tight">NIDAAMKA MAAMULKA GURYAHA (HMS)</h1>
                  <p className="text-xs font-mono font-bold text-indigo-600 mt-1 uppercase tracking-widest">Financial Summary Report — HMS Workspace</p>
                  <p className="text-xs text-slate-500 font-medium mt-1">Generated: June 28, 2026 | Run by: {currentRole}</p>
                </div>
                <div className="text-right">
                  <span className="inline-block text-xs font-mono bg-slate-100 px-3 py-1.5 border border-slate-200 font-bold rounded">
                    STATUS: FINAL
                  </span>
                </div>
              </div>

              {/* Financial Summaries inside preview */}
              <div className="grid grid-cols-3 gap-4">
                <div className="p-4 border border-slate-200 rounded-xl bg-slate-50/50">
                  <p className="text-[10px] font-mono text-slate-500 uppercase tracking-wider font-bold">{t.totalRevenue}</p>
                  <p className="text-xl font-black text-emerald-600 font-mono mt-1">{formatCurrency(grossRevenue)}</p>
                </div>
                <div className="p-4 border border-slate-200 rounded-xl bg-slate-50/50">
                  <p className="text-[10px] font-mono text-slate-500 uppercase tracking-wider font-bold">{t.totalExpenses}</p>
                  <p className="text-xl font-black text-rose-600 font-mono mt-1">{formatCurrency(grossExpenses)}</p>
                </div>
                <div className="p-4 border border-slate-200 rounded-xl bg-indigo-50/30">
                  <p className="text-[10px] font-mono text-slate-500 uppercase tracking-wider font-bold">{t.netProfit}</p>
                  <p className="text-xl font-black text-indigo-600 font-mono mt-1">{formatCurrency(netIncome)}</p>
                </div>
              </div>

              {/* Collections stats overview */}
              <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/20">
                <h4 className="font-bold text-xs text-slate-800 mb-3 uppercase tracking-wider font-mono">Billing Collections Breakdown</h4>
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="p-2 border border-slate-100 bg-white rounded-lg">
                    <p className="text-[10px] text-slate-500 font-bold">{t.rentCollected}</p>
                    <p className="text-sm font-black text-emerald-600 font-mono mt-0.5">{formatCurrency(grossRevenue)}</p>
                  </div>
                  <div className="p-2 border border-slate-100 bg-white rounded-lg">
                    <p className="text-[10px] text-slate-500 font-bold">{t.totalPending}</p>
                    <p className="text-sm font-black text-amber-600 font-mono mt-0.5">{formatCurrency(pendingRevenue)}</p>
                  </div>
                  <div className="p-2 border border-slate-100 bg-white rounded-lg">
                    <p className="text-[10px] text-slate-500 font-bold">{t.totalOverdue}</p>
                    <p className="text-sm font-black text-rose-600 font-mono mt-0.5">{formatCurrency(overdueRevenue)}</p>
                  </div>
                </div>
              </div>

              {/* Monthly Financial Trend in preview */}
              <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/10">
                <h4 className="font-bold text-xs text-slate-800 mb-3 uppercase tracking-wider font-mono">
                  {currentLanguage === 'so' ? 'Dhaqdhaqaaqa Maaliyadeed ee Billaha ah' : 'Monthly Financial Trends'}
                </h4>
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={monthlyTrendData} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="name" stroke="#94a3b8" fontSize={9} tickLine={false} />
                      <YAxis stroke="#94a3b8" fontSize={9} tickLine={false} />
                      <Bar dataKey="Revenue" fill="#10b981" radius={[2, 2, 0, 0]} name="Rental Income" />
                      <Bar dataKey="Expenses" fill="#f43f5e" radius={[2, 2, 0, 0]} name="Expenses" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Monthly Income & Expense Trends in preview */}
              <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/10" id="print-preview-monthly-revenue-trend">
                <h4 className="font-bold text-xs text-slate-800 mb-3 uppercase tracking-wider font-mono">
                  {currentLanguage === 'so' ? 'Isbeddelka Dakhliga & Kharashka' : 'Monthly Income & Expense Trends'}
                </h4>
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={monthlyTrendData} margin={{ top: 5, right: 15, left: -25, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="name" stroke="#94a3b8" fontSize={9} tickLine={false} />
                      <YAxis stroke="#94a3b8" fontSize={9} tickLine={false} />
                      <Line 
                        type="monotone" 
                        dataKey="Revenue" 
                        stroke="#4f46e5" 
                        strokeWidth={2} 
                        dot={{ stroke: '#4f46e5', strokeWidth: 1.5, r: 3, fill: '#fff' }} 
                        name={currentLanguage === 'so' ? 'Dakhliga Kirada' : 'Rental Income'}
                      />
                      <Line 
                        type="monotone" 
                        dataKey="Expenses" 
                        stroke="#f43f5e" 
                        strokeWidth={2} 
                        dot={{ stroke: '#f43f5e', strokeWidth: 1.5, r: 3, fill: '#fff' }} 
                        name={currentLanguage === 'so' ? 'Kharashyada' : 'Expenses'}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Performance Charts in preview */}
              <div className="grid grid-cols-2 gap-6">
                <div className="border border-slate-200 rounded-xl p-4">
                  <h4 className="font-bold text-xs text-slate-800 mb-4 uppercase tracking-wider font-mono">Revenue vs Expenses</h4>
                  <div className="h-48 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={propertyPerformanceData} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis dataKey="name" stroke="#94a3b8" fontSize={9} tickLine={false} />
                        <YAxis stroke="#94a3b8" fontSize={9} tickLine={false} />
                        <Bar dataKey="Revenue" fill="#10b981" radius={[2, 2, 0, 0]} name="Kiro ($)" />
                        <Bar dataKey="Expenses" fill="#f43f5e" radius={[2, 2, 0, 0]} name="Kharash ($)" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="border border-slate-200 rounded-xl p-4 flex flex-col justify-between">
                  <h4 className="font-bold text-xs text-slate-800 mb-2 uppercase tracking-wider font-mono">Expenses Category Share</h4>
                  {expensePieData.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-8">Ma jiraan kharashyo.</p>
                  ) : (
                    <div className="flex items-center gap-4 flex-1">
                      <div className="h-32 w-32 shrink-0">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={expensePieData}
                              cx="50%"
                              cy="50%"
                              innerRadius={30}
                              outerRadius={45}
                              paddingAngle={3}
                              dataKey="value"
                            >
                              {expensePieData.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                              ))}
                            </Pie>
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="space-y-1.5 flex-1 min-w-0">
                        {expensePieData.slice(0, 5).map((entry, idx) => (
                          <div key={entry.name} className="flex items-center justify-between text-[10px]">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }} />
                              <span className="text-slate-600 font-medium truncate">{entry.name}</span>
                            </div>
                            <span className="font-bold font-mono text-slate-800 shrink-0">{formatCurrency(entry.value)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Profitability statement details in preview */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="bg-slate-50 p-3 border-b border-slate-200">
                  <h4 className="font-bold text-xs text-slate-800 uppercase tracking-wider font-mono">Property Profitability Statement</h4>
                </div>
                <table className="w-full text-left text-[11px]">
                  <thead>
                    <tr className="bg-slate-100 text-slate-600 font-bold border-b border-slate-200 font-mono">
                      <th className="p-3">Property Name</th>
                      <th className="p-3">Rent Collected</th>
                      <th className="p-3">Total Expenses</th>
                      <th className="p-3">Net Profit</th>
                      <th className="p-3">Margin</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {properties.map(p => {
                      const rentAmount = payments
                        .filter(pay => pay.propertyId === p.id && pay.status === 'Paid')
                        .reduce((acc, pay) => acc + pay.amount, 0);

                      const expenseAmount = expenses
                        .filter(exp => exp.propertyId === p.id)
                        .reduce((acc, exp) => acc + exp.amount, 0);

                      const profit = rentAmount - expenseAmount;
                      const margin = rentAmount > 0 ? Math.round((profit / rentAmount) * 100) : 0;

                      return (
                        <tr key={p.id} className="font-sans">
                          <td className="p-3 font-bold text-slate-800">{p.name}</td>
                          <td className="p-3 font-mono font-bold text-emerald-600">{formatCurrency(rentAmount)}</td>
                          <td className="p-3 font-mono text-rose-600 font-semibold">{formatCurrency(expenseAmount)}</td>
                          <td className={`p-3 font-mono font-black ${profit >= 0 ? 'text-indigo-600' : 'text-rose-700'}`}>{formatCurrency(profit)}</td>
                          <td className="p-3">
                            <span className={`inline-block px-1.5 py-0.5 rounded-md font-semibold text-[10px]
                              ${profit >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}
                            >
                              {profit >= 0 ? '+' : ''}{margin}%
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Signatures / Footer */}
              <div className="pt-8 border-t border-slate-200 flex justify-between items-end text-xs text-slate-400 font-mono">
                <div>
                  <p>Prepared by: System Administrator</p>
                  <p className="mt-1">Date: June 28, 2026</p>
                </div>
                <div className="text-right">
                  <div className="border-b border-slate-300 w-32 h-8 mx-auto md:mr-0" />
                  <p className="mt-1">Authorized Signature</p>
                </div>
              </div>

            </div>
          </div>
        </div>
      )}
    </div>
  );
}
