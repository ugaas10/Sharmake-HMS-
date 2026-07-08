import { 
  LayoutDashboard, 
  Building2, 
  Receipt, 
  Wallet, 
  Wrench, 
  Calendar, 
  BarChart3, 
  Menu, 
  X,
  Home,
  Users,
  Trophy,
  Settings
} from 'lucide-react';
import { TRANSLATIONS, Language } from '../translations';
import { UserRole } from '../types';

interface SidebarProps {
  currentLanguage: Language;
  currentRole: UserRole;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
  appName?: string;
}

export default function Sidebar({
  currentLanguage,
  currentRole,
  activeTab,
  setActiveTab,
  isOpen,
  setIsOpen,
  appName = 'HMS GuryoMaamul'
}: SidebarProps) {
  const t = TRANSLATIONS[currentLanguage];

  // Base navigation items
  const menuItems = [
    { id: 'dashboard', label: t.navDashboard, icon: LayoutDashboard, roles: ['Admin', 'Manager', 'Tenant'] },
    { id: 'properties', label: t.navProperties, icon: Building2, roles: ['Admin', 'Manager'] },
    { id: 'tenants', label: currentLanguage === 'so' ? 'Diiwaanka Kiraystayaasha' : 'Tenants Directory', icon: Users, roles: ['Admin', 'Manager', 'Tenant'] },
    { id: 'rent', label: t.navRent, icon: Receipt, roles: ['Admin', 'Manager', 'Tenant'] },
    { id: 'expenses', label: t.navExpenses, icon: Wallet, roles: ['Admin', 'Manager'] },
    { id: 'tasks', label: t.navTasks, icon: Wrench, roles: ['Admin', 'Manager', 'Tenant'] },
    { id: 'calendar', label: t.navCalendar, icon: Calendar, roles: ['Admin', 'Manager', 'Tenant'] },
    { id: 'games', label: currentLanguage === 'so' ? 'Ciyaaraha (Salaxa)' : 'Games (Salaxa)', icon: Trophy, roles: ['Admin', 'Manager'] },
    { id: 'reports', label: t.navReports, icon: BarChart3, roles: ['Admin', 'Manager'] },
    { id: 'settings', label: currentLanguage === 'so' ? 'Habaynta & Kaydka' : 'Settings & Backups', icon: Settings, roles: ['Admin'] },
  ];

  // Filter items based on user's role
  const allowedMenuItems = menuItems.filter(item => item.roles.includes(currentRole));

  return (
    <>
      {/* Mobile Toggle Button (Floating) */}
      <div className="md:hidden fixed top-4 left-4 z-50">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="p-2 bg-indigo-600 text-white rounded-lg shadow-md hover:bg-indigo-700 transition"
          id="btn-sidebar-toggle"
        >
          {isOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Backdrop for mobile */}
      {isOpen && (
        <div 
          className="md:hidden fixed inset-0 bg-black/40 z-40 backdrop-blur-xs"
          onClick={() => setIsOpen(false)}
          id="sidebar-backdrop"
        />
      )}

      {/* Sidebar Container */}
      <aside
        id="app-sidebar"
        className={`fixed md:sticky top-0 left-0 h-screen w-64 bg-slate-900 text-slate-100 flex flex-col z-40 transition-transform duration-300 transform 
          ${isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'} border-r border-slate-800`}
      >
        {/* Brand / Logo */}
        <div className="h-16 flex items-center px-6 border-b border-slate-800 gap-3">
          <div className="p-2 bg-indigo-600 rounded-lg text-white shadow-lg shadow-indigo-500/30">
            <Home className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-bold text-sm tracking-tight text-white leading-tight truncate max-w-[150px]" title={appName}>{appName}</h1>
            <span className="text-[10px] text-indigo-400 font-medium font-mono">GuryoMaamul v1.0</span>
          </div>
        </div>

        {/* User context card inside sidebar */}
        <div className="px-4 py-4 border-b border-slate-800/60 bg-slate-950/40">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-full bg-indigo-500/20 text-indigo-300 flex items-center justify-center font-bold text-sm border border-indigo-500/30">
              {currentRole[0]}
            </div>
            <div className="truncate">
              <p className="text-xs font-mono text-slate-400">{t.role}</p>
              <p className="text-sm font-semibold text-slate-200">
                {currentRole === 'Admin' ? t.admin : currentRole === 'Manager' ? t.manager : t.tenant}
              </p>
            </div>
          </div>
        </div>

        {/* Menu Items */}
        <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
          {allowedMenuItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                id={`nav-item-${item.id}`}
                onClick={() => {
                  setActiveTab(item.id);
                  setIsOpen(false); // Close on mobile navigation
                }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all duration-200 group
                  ${isActive 
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/10 font-semibold' 
                    : 'text-slate-400 hover:bg-slate-800/80 hover:text-slate-100'}`}
              >
                <Icon className={`h-5 w-5 transition-transform duration-200 group-hover:scale-105 
                  ${isActive ? 'text-white' : 'text-slate-400 group-hover:text-slate-200'}`} />
                <span>{item.label}</span>
                {isActive && (
                  <span className="ml-auto w-1.5 h-1.5 bg-white rounded-full" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Footer info */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/20 text-center">
          <p className="text-[10px] text-slate-500 font-mono">
            &copy; 2026 Home Management System
          </p>
        </div>
      </aside>
    </>
  );
}
