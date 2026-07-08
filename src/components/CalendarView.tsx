import { useState } from 'react';
import { 
  Calendar, 
  ChevronLeft, 
  ChevronRight, 
  Clock, 
  Receipt, 
  Wrench,
  CheckCircle2,
  CalendarDays
} from 'lucide-react';
import { TRANSLATIONS, Language } from '../translations';
import { MaintenanceTask, Payment, UserRole } from '../types';
import { formatCurrency } from '../utils';

interface CalendarViewProps {
  currentLanguage: Language;
  currentRole: UserRole;
  tasks: MaintenanceTask[];
  payments: Payment[];
}

interface CalendarEvent {
  id: string;
  type: 'rent' | 'task';
  title: string;
  dateStr: string; // "YYYY-MM-DD"
  status: string;
  amountOrPriority: string;
}

export default function CalendarView({
  currentLanguage,
  currentRole,
  tasks,
  payments
}: CalendarViewProps) {
  const t = TRANSLATIONS[currentLanguage];
  const isTenant = currentRole === 'Tenant';

  // Standard static calendar view for July 2026 (since current timestamp is 2026-07-07)
  const [currentYear, setCurrentYear] = useState(2026);
  const [currentMonth, setCurrentMonth] = useState(6); // 0-indexed, so 6 = July

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  // Helper: Get number of days in a month
  const getDaysInMonth = (year: number, month: number) => {
    return new Date(year, month + 1, 0).getDate();
  };

  // Helper: Get starting weekday (0-6)
  const getStartDayOfMonth = (year: number, month: number) => {
    return new Date(year, month, 1).getDay();
  };

  const daysCount = getDaysInMonth(currentYear, currentMonth);
  const startDay = getStartDayOfMonth(currentYear, currentMonth);

  // Compile all events in the selected month
  const getEvents = (): CalendarEvent[] => {
    const list: CalendarEvent[] = [];

    // Filter payments for this month
    payments.forEach(pay => {
      // If tenant, filter to Ahmed Yasin only
      if (isTenant && pay.tenantName !== 'Ahmed Yasin') return;

      const dateObj = new Date(pay.date);
      if (dateObj.getFullYear() === currentYear && dateObj.getMonth() === currentMonth) {
        list.push({
          id: pay.id,
          type: 'rent',
          title: `Kiro: ${pay.propertyName} (${pay.tenantName})`,
          dateStr: pay.date,
          status: pay.status,
          amountOrPriority: formatCurrency(pay.amount)
        });
      }
    });

    // Filter tasks
    tasks.forEach(task => {
      // If tenant, filter tasks
      if (isTenant && !task.propertyName.includes("Shaacoor") && task.assignedToName !== "Ahmed Yasin") return;

      const dateObj = new Date(task.dueDate);
      if (dateObj.getFullYear() === currentYear && dateObj.getMonth() === currentMonth) {
        list.push({
          id: task.id,
          type: 'task',
          title: `Dayactir: ${task.title}`,
          dateStr: task.dueDate,
          status: task.status,
          amountOrPriority: task.priority
        });
      }
    });

    return list;
  };

  const monthEvents = getEvents();

  // Highlight selected date state (defaults to today, July 7)
  const [selectedDayNum, setSelectedDayNum] = useState<number | null>(7);

  const selectedDateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(selectedDayNum || 7).padStart(2, '0')}`;
  
  const selectedDayEvents = monthEvents.filter(e => {
    const dNum = parseInt(e.dateStr.split('-')[2]);
    return dNum === selectedDayNum;
  });

  // Navigate months
  const handlePrevMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear(currentYear - 1);
    } else {
      setCurrentMonth(currentMonth - 1);
    }
    setSelectedDayNum(1);
  };

  const handleNextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear(currentYear + 1);
    } else {
      setCurrentMonth(currentMonth + 1);
    }
    setSelectedDayNum(1);
  };

  // Generate day grid cells
  const gridCells = [];
  // Empty slots before starting weekday
  for (let i = 0; i < startDay; i++) {
    gridCells.push(<div key={`empty-${i}`} className="h-16 md:h-20 bg-slate-50/50 border border-slate-100" />);
  }

  // Days list
  for (let day = 1; day <= daysCount; day++) {
    const formattedDate = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const dayEvents = monthEvents.filter(e => {
      const dNum = parseInt(e.dateStr.split('-')[2]);
      return dNum === day;
    });

    const isSelected = selectedDayNum === day;
    const isToday = currentYear === 2026 && currentMonth === 6 && day === 7; // July 7, 2026 is today in metadata

    gridCells.push(
      <button
        key={`day-${day}`}
        onClick={() => setSelectedDayNum(day)}
        className={`h-16 md:h-20 p-2 border border-slate-100 text-left flex flex-col justify-between items-start transition cursor-pointer relative
          ${isSelected ? 'bg-indigo-50/50 border-indigo-200' : 'bg-white hover:bg-slate-50'}
          ${isToday ? 'ring-2 ring-indigo-500/20 bg-indigo-50/20' : ''}`}
      >
        <span className={`text-xs font-bold leading-none rounded-full w-5 h-5 flex items-center justify-center
          ${isToday ? 'bg-indigo-600 text-white font-mono' : 'text-slate-700 font-mono'}
          ${isSelected && !isToday ? 'bg-slate-200' : ''}`}
        >
          {day}
        </span>

        {/* Event dots/indicators */}
        <div className="flex gap-1.5 flex-wrap w-full mt-1.5 overflow-hidden">
          {dayEvents.slice(0, 3).map(e => (
            <span 
              key={e.id} 
              className={`w-1.5 h-1.5 rounded-full shrink-0
                ${e.type === 'rent' ? 'bg-emerald-500' : 'bg-amber-500'}`}
              title={e.title}
            />
          ))}
          {dayEvents.length > 3 && (
            <span className="text-[9px] font-bold text-slate-400 font-mono">+{dayEvents.length - 3}</span>
          )}
        </div>
      </button>
    );
  }

  return (
    <div className="space-y-6" id="calendar-view">
      {/* Upper header */}
      <div>
        <h2 className="text-xl font-bold text-slate-800 tracking-tight">{t.navCalendar}</h2>
        <p className="text-sm text-slate-500 mt-0.5">Xusuusiyayaasha iyo dhacdooyinka taariikhda bixinta kirada iyo hawlaha dayactirka.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Left 3 columns: The Interactive Grid */}
        <div className="lg:col-span-3 bg-white p-5 rounded-2xl border border-slate-100 shadow-xs space-y-4">
          {/* Month Navigator bar */}
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
              <CalendarDays className="h-5 w-5 text-indigo-500" />
              <span>{monthNames[currentMonth]} {currentYear}</span>
            </h3>
            <div className="flex items-center gap-1">
              <button 
                onClick={handlePrevMonth}
                className="p-1.5 hover:bg-slate-100 rounded-lg transition"
              >
                <ChevronLeft className="h-5 w-5 text-slate-600" />
              </button>
              <button
                onClick={() => {
                  setCurrentYear(2026);
                  setCurrentMonth(6);
                  setSelectedDayNum(7);
                }}
                className="px-2.5 py-1 text-xs font-semibold bg-indigo-50 text-indigo-600 rounded-md hover:bg-indigo-100 transition"
              >
                Today
              </button>
              <button 
                onClick={handleNextMonth}
                className="p-1.5 hover:bg-slate-100 rounded-lg transition"
              >
                <ChevronRight className="h-5 w-5 text-slate-600" />
              </button>
            </div>
          </div>

          {/* Weekday headers */}
          <div className="grid grid-cols-7 gap-px text-center text-xs font-bold font-mono text-slate-400 uppercase py-1">
            <span>Sun</span>
            <span>Mon</span>
            <span>Tue</span>
            <span>Wed</span>
            <span>Thu</span>
            <span>Fri</span>
            <span>Sat</span>
          </div>

          {/* Monthly grid */}
          <div className="grid grid-cols-7 gap-px bg-slate-100 rounded-xl overflow-hidden border border-slate-100 shadow-inner">
            {gridCells}
          </div>

          {/* Color Guides */}
          <div className="flex gap-4 items-center justify-start text-xs pt-2 text-slate-500">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              <span>Kiro bixin (Rent Schedule)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
              <span>Dayactir / Hawlo (Maintenance Work)</span>
            </div>
          </div>
        </div>

        {/* Right 1 column: Selected Day Events Sidebar panel */}
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs flex flex-col justify-between">
          <div className="space-y-4">
            <div className="pb-3 border-b border-slate-100">
              <h4 className="font-extrabold text-slate-800 text-sm">Dhacdooyinka Maalinta</h4>
              <p className="text-xs font-mono text-indigo-600 mt-1">{selectedDateStr}</p>
            </div>

            <div className="space-y-3 overflow-y-auto max-h-[350px]">
              {selectedDayEvents.length === 0 ? (
                <div className="text-center py-8 text-slate-400">
                  <Clock className="h-8 w-8 text-slate-300 mx-auto mb-2" />
                  <p className="text-xs font-semibold">Waxba kuma qorsheysna maalintan.</p>
                </div>
              ) : (
                selectedDayEvents.map(e => (
                  <div 
                    key={e.id}
                    className={`p-3 rounded-xl border flex flex-col justify-between space-y-2
                      ${e.type === 'rent' ? 'bg-emerald-50/40 border-emerald-100/60' : 'bg-amber-50/40 border-amber-100/60'}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider
                        ${e.type === 'rent' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}
                      >
                        {e.type === 'rent' ? <Receipt className="h-3 w-3" /> : <Wrench className="h-3 w-3" />}
                        {e.type}
                      </span>

                      <span className="text-[10px] font-mono font-bold text-slate-500">{e.amountOrPriority}</span>
                    </div>

                    <p className="text-xs font-bold text-slate-800 line-clamp-2 leading-snug">{e.title}</p>
                    
                    <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono pt-1">
                      <span>Status:</span>
                      <span className={`font-semibold ${e.status === 'Paid' || e.status === 'Completed' ? 'text-emerald-600' : 'text-amber-600'}`}>
                        {e.status}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 text-center text-[10px] text-slate-400 font-mono">
            HMS Calendar Module July 2026
          </div>
        </div>
      </div>
    </div>
  );
}
