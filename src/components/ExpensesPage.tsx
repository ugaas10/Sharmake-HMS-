import React, { useState } from 'react';
import { 
  Wallet, 
  Search, 
  Plus, 
  Tag, 
  Trash2, 
  Calendar, 
  X,
  PieChart,
  Lightbulb,
  Droplet,
  Hammer,
  Wifi,
  Shield,
  Brush,
  MoreHorizontal
} from 'lucide-react';
import { TRANSLATIONS, Language } from '../translations';
import { Expense, Property, UserRole } from '../types';
import { formatCurrency, generateId } from '../utils';

interface ExpensesPageProps {
  currentLanguage: Language;
  currentRole: UserRole;
  expenses: Expense[];
  properties: Property[];
  onAddExpense: (expense: Expense) => void;
  onDeleteExpense: (id: string) => void;
}

const CATEGORY_COLORS = {
  Electricity: 'bg-amber-100 text-amber-800 border-amber-200 text-amber-600',
  Water: 'bg-blue-100 text-blue-800 border-blue-200 text-blue-600',
  Internet: 'bg-indigo-100 text-indigo-800 border-indigo-200 text-indigo-600',
  Security: 'bg-purple-100 text-purple-800 border-purple-200 text-purple-600',
  Maintenance: 'bg-emerald-100 text-emerald-800 border-emerald-200 text-emerald-600',
  Other: 'bg-slate-100 text-slate-800 border-slate-200 text-slate-600'
};

const CATEGORY_ICONS = {
  Electricity: Lightbulb,
  Water: Droplet,
  Internet: Wifi,
  Security: Shield,
  Maintenance: Hammer,
  Other: MoreHorizontal
};

export default function ExpensesPage({
  currentLanguage,
  currentRole,
  expenses,
  properties,
  onAddExpense,
  onDeleteExpense
}: ExpensesPageProps) {
  const t = TRANSLATIONS[currentLanguage];
  const isManager = currentRole === 'Manager';

  // State
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('All');
  const [filterProperty, setFilterProperty] = useState<string>('All');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // Form States
  const [formPropertyId, setFormPropertyId] = useState('');
  const [formCategory, setFormCategory] = useState<Expense['category']>('Electricity');
  const [formAmount, setFormAmount] = useState(100);
  const [formDate, setFormDate] = useState('2026-06-28');
  const [formDescription, setFormDescription] = useState('');

  // Calculations: Category Summary totals
  const categoriesList: Expense['category'][] = ['Electricity', 'Water', 'Internet', 'Security', 'Maintenance', 'Other'];
  
  const categoryTotals = categoriesList.reduce((acc, cat) => {
    const total = expenses.filter(e => e.category === cat).reduce((sum, e) => sum + e.amount, 0);
    acc[cat] = total;
    return acc;
  }, {} as Record<Expense['category'], number>);

  const overallExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);

  // Handle Save Expense
  const handleSaveExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formPropertyId || formAmount <= 0 || !formDescription) return;

    const property = properties.find(p => p.id === formPropertyId);
    if (property) {
      onAddExpense({
        id: generateId('exp'),
        propertyId: property.id,
        propertyName: property.name,
        category: formCategory,
        amount: formAmount,
        date: formDate,
        description: formDescription
      });
      setIsModalOpen(false);
      // Reset
      setFormDescription('');
      setFormAmount(100);
    }
  };

  // Filtered list
  const filteredExpenses = expenses.filter(exp => {
    const matchesSearch = exp.description.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          exp.propertyName.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = filterCategory === 'All' || exp.category === filterCategory;
    const matchesProperty = filterProperty === 'All' || exp.propertyId === filterProperty;
    return matchesSearch && matchesCategory && matchesProperty;
  });

  return (
    <div className="space-y-6" id="expenses-page">
      {/* Upper header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800 tracking-tight">{t.expensesManagement}</h2>
          <p className="text-sm text-slate-500 mt-0.5">Diiwaangeli oo la soco kharashyada biilasha guryaha ee kala duwan.</p>
        </div>
        <button
          onClick={() => {
            setFormPropertyId(properties[0]?.id || '');
            setIsModalOpen(true);
          }}
          className="flex items-center gap-1.5 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white rounded-xl text-sm font-semibold transition shadow-md shadow-indigo-600/10 cursor-pointer"
          id="btn-log-expense"
        >
          <Plus className="h-4.5 w-4.5" />
          <span>{t.logNewExpense}</span>
        </button>
      </div>

      {/* Category Breakdown Widgets */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6" id="expenses-breakdown">
        {/* Breakdown Panel */}
        <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-xs md:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
              <PieChart className="h-4 w-4 text-indigo-500" />
              {t.expenseBreakdown}
            </h3>
            <span className="text-xs font-bold text-slate-700 font-mono">
              Warta: {formatCurrency(overallExpenses)}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {categoriesList.map(cat => {
              const amount = categoryTotals[cat];
              const percentage = overallExpenses > 0 ? Math.round((amount / overallExpenses) * 100) : 0;
              const IconComponent = CATEGORY_ICONS[cat];
              const colorClasses = CATEGORY_COLORS[cat];
              
              return (
                <div key={cat} className="p-3 bg-slate-50 border border-slate-100 rounded-xl flex flex-col justify-between">
                  <div className="flex justify-between items-start">
                    <div className={`p-1.5 rounded-lg ${colorClasses.split(' ')[0]} ${colorClasses.split(' ')[3]}`}>
                      <IconComponent className="h-4 w-4" />
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 font-semibold">{percentage}%</span>
                  </div>
                  <div className="mt-4">
                    <p className="text-[10px] font-bold text-slate-500 truncate">{cat}</p>
                    <p className="text-sm font-extrabold text-slate-800 font-mono mt-0.5">{formatCurrency(amount)}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Quick Facts Card */}
        <div className="bg-gradient-to-br from-indigo-900 to-slate-900 p-6 rounded-xl text-white shadow-md flex flex-col justify-between">
          <div>
            <span className="text-[10px] font-bold text-indigo-300 tracking-wider uppercase font-mono">Talooyin iyo Falanqayn</span>
            <h4 className="text-lg font-bold mt-2 leading-snug">Hagaajinta Kharashyada</h4>
            <p className="text-xs text-indigo-200/80 mt-2 font-sans leading-relaxed">
              Bishan kharashka korontada ayaa kor u kacay 15%. Fadlan hubi in dhammaan guryaha vacant-ka ah ay damisan yihiin qalabka korontada.
            </p>
          </div>
          <div className="pt-4 border-t border-white/10 text-xs text-indigo-300 font-semibold font-mono flex justify-between items-center">
            <span>Overall overhead:</span>
            <span className="text-white text-sm font-bold">{formatCurrency(overallExpenses)}</span>
          </div>
        </div>
      </div>

      {/* Filter and Search */}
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
            id="expense-search-input"
          />
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-2.5 w-full md:w-auto">
          {/* Category Filter */}
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 transition"
            id="expense-category-filter"
          >
            <option value="All">{t.all} Categories</option>
            {categoriesList.map(cat => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>

          {/* Property Filter */}
          <select
            value={filterProperty}
            onChange={(e) => setFilterProperty(e.target.value)}
            className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 transition"
            id="expense-property-filter"
          >
            <option value="All">{t.all} Properties</option>
            {properties.map(p => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Expenses List */}
      <div className="bg-white rounded-xl border border-slate-100 shadow-xs overflow-hidden">
        <table className="w-full text-left border-collapse" id="expenses-table">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-100 text-xs font-bold text-slate-500 uppercase tracking-wider">
              <th className="p-4">{t.category}</th>
              <th className="p-4">{t.propertyDetails}</th>
              <th className="p-4">{t.description}</th>
              <th className="p-4">{t.date}</th>
              <th className="p-4">{t.amount}</th>
              <th className="p-4 text-right">{t.actions}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm text-slate-700">
            {filteredExpenses.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-slate-400">
                  <Wallet className="h-10 w-10 mx-auto text-slate-300 mb-2" />
                  No expenses recorded.
                </td>
              </tr>
            ) : (
              filteredExpenses.map((exp) => {
                const IconComp = CATEGORY_ICONS[exp.category];
                const colorClasses = CATEGORY_COLORS[exp.category];
                return (
                  <tr key={exp.id} className="hover:bg-slate-50/50 transition">
                    <td className="p-4">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border
                        ${colorClasses}`}
                      >
                        <IconComp className="h-3.5 w-3.5" />
                        <span>{exp.category}</span>
                      </span>
                    </td>
                    <td className="p-4">
                      <p className="font-semibold text-slate-800">{exp.propertyName}</p>
                    </td>
                    <td className="p-4 text-slate-600 truncate max-w-xs" title={exp.description}>
                      {exp.description}
                    </td>
                    <td className="p-4 text-xs font-mono text-slate-500">
                      {exp.date}
                    </td>
                    <td className="p-4 font-bold text-slate-800 font-mono">
                      {formatCurrency(exp.amount)}
                    </td>
                    <td className="p-4 text-right">
                      <button
                        onClick={() => setDeleteConfirmId(exp.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                        title={t.delete}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Log Expense Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-xs" id="log-expense-modal">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl overflow-hidden border border-slate-100 flex flex-col">
            <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
              <h3 className="font-bold text-slate-800 text-lg">{t.logNewExpense}</h3>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveExpense} className="p-5 space-y-4">
              {/* Select Property */}
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                  {t.selectProperty} *
                </label>
                <select
                  required
                  value={formPropertyId}
                  onChange={(e) => setFormPropertyId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
                  id="form-exp-property"
                >
                  <option value="" disabled>-- Dooro Guriga --</option>
                  {properties.map(p => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>

              {/* Category & Amount */}
              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                    {t.expenseCategory}
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as Expense['category'])}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
                    id="form-exp-category"
                  >
                    {categoriesList.map(cat => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>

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
                    id="form-exp-amount"
                  />
                </div>
              </div>

              {/* Expense Date */}
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                  {t.date}
                </label>
                <input
                  type="date"
                  value={formDate}
                  onChange={(e) => setFormDate(e.target.value)}
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition font-mono"
                  id="form-exp-date"
                />
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                  {t.description} *
                </label>
                <textarea
                  required
                  rows={3}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
                  placeholder="Macluumaadka kharashka (e.g., Bilaalka korontada)..."
                  id="form-exp-desc"
                />
              </div>

              {/* Actions */}
              <div className="pt-4 flex justify-end gap-2.5 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-50 text-sm font-semibold rounded-lg transition"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white text-sm font-semibold rounded-lg transition shadow-md shadow-indigo-600/10"
                  id="btn-exp-save-submit"
                >
                  {t.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Expense Delete Confirmation Modal */}
      {deleteConfirmId && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 transition duration-200" id="expense-delete-confirm-modal">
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
                  ? 'Tirtirista kharashkan waa mid joogto ah oo aan dib loo celin karin.' 
                  : 'Permanently deleting this expense is irreversible and will remove this log record.'}
              </p>
            </div>
            <div className="flex w-full gap-2.5 pt-2">
              <button
                onClick={() => setDeleteConfirmId(null)}
                className="flex-1 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
                id="btn-delete-expense-cancel"
              >
                {currentLanguage === 'so' ? 'Ka noqo' : 'Cancel'}
              </button>
              <button
                onClick={() => {
                  if (deleteConfirmId) {
                    onDeleteExpense(deleteConfirmId);
                    setDeleteConfirmId(null);
                  }
                }}
                className="flex-1 py-2 bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white rounded-xl text-xs font-bold transition shadow-md cursor-pointer"
                id="btn-delete-expense-confirm"
              >
                {currentLanguage === 'so' ? 'Haa, Tirtir' : 'Yes, Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
