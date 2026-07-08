import React, { useState, useRef, useEffect } from 'react';
import { 
  Settings, 
  Database, 
  Users, 
  Download, 
  Upload, 
  RefreshCw, 
  Plus, 
  Lock, 
  Edit3, 
  Trash2, 
  Check, 
  Eye, 
  EyeOff, 
  Info,
  Shield,
  Briefcase,
  User,
  Key,
  Fingerprint,
  Loader2,
  Smartphone
} from 'lucide-react';
import { User as UserType, UserRole } from '../types';
import { generateId } from '../utils';

interface SettingsPageProps {
  currentLanguage: 'en' | 'so';
  currentRole: UserRole;
  users: UserType[];
  onUpdateUsers: (newUsers: UserType[]) => void;
  // Backup/Restore handlers
  onExportData: () => any;
  onImportData: (data: any) => boolean;
  onResetData: () => void;
  triggerToast: (msg: string, type: 'info' | 'success') => void;
  // Theme controls
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  // App-wide name setting
  appName: string;
  onUpdateAppName: (name: string) => void;
}

export default function SettingsPage({
  currentLanguage,
  currentRole,
  users,
  onUpdateUsers,
  onExportData,
  onImportData,
  onResetData,
  triggerToast,
  theme,
  onToggleTheme,
  appName,
  onUpdateAppName
}: SettingsPageProps) {
  const isSo = currentLanguage === 'so';
  
  // Tab states
  const [activeTab, setActiveTab] = useState<'general' | 'backup' | 'users'>('general');

  // General settings state
  const [tempAppName, setTempAppName] = useState(appName);
  const [currency, setCurrency] = useState<'USD' | 'SOS'>(() => {
    return (localStorage.getItem('hms_currency') as 'USD' | 'SOS') || 'USD';
  });

  // User management state
  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const [showEditUserModal, setShowEditUserModal] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState<UserType | null>(null);

  // New/Edit User Form State
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formRole, setFormRole] = useState<UserRole>('Tenant');
  const [formPassword, setFormPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [formPasswordHint, setFormPasswordHint] = useState('');

  // Password reset specific
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Backup file inputs ref
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Biometric login toggle specific
  const [biometricScanningUser, setBiometricScanningUser] = useState<UserType | null>(null);
  const [biometricStep, setBiometricStep] = useState<'idle' | 'scanning' | 'complete'>('idle');

  const handleToggleBiometric = (user: UserType) => {
    if (user.biometricEnabled) {
      const updatedUsers = users.map(u => 
        u.id === user.id ? { ...u, biometricEnabled: false } : u
      );
      onUpdateUsers(updatedUsers);
      triggerToast(
        isSo 
          ? `Biometric login waxaa laga damiyey: ${user.name}` 
          : `Biometric login has been disabled for ${user.name}`,
        'success'
      );
    } else {
      setBiometricScanningUser(user);
      setBiometricStep('scanning');
      
      setTimeout(() => {
        setBiometricStep('complete');
        const updatedUsers = users.map(u => 
          u.id === user.id ? { ...u, biometricEnabled: true } : u
        );
        onUpdateUsers(updatedUsers);
        triggerToast(
          isSo 
            ? `Diiwaangalinta biometric-ga waa lagu guulaystay: ${user.name}` 
            : `Biometric ID successfully registered for ${user.name}`,
          'success'
        );
        
        setTimeout(() => {
          setBiometricScanningUser(null);
          setBiometricStep('idle');
        }, 1200);
      }, 2000);
    }
  };

  const handleToggle2FA = (user: UserType) => {
    const isEnabled = !user.twoFactorEnabled;
    const updatedUsers = users.map(u => 
      u.id === user.id ? { ...u, twoFactorEnabled: isEnabled } : u
    );
    onUpdateUsers(updatedUsers);
    triggerToast(
      isSo 
        ? (isEnabled 
            ? `SMS 2FA waxaa loo fasaxay: ${user.name}` 
            : `SMS 2FA waxaa laga damiyey: ${user.name}`)
        : (isEnabled 
            ? `SMS-based 2FA has been enabled for ${user.name}` 
            : `SMS-based 2FA has been disabled for ${user.name}`),
      'success'
    );
  };

  // Sync temp app name when appName prop updates
  useEffect(() => {
    setTempAppName(appName);
  }, [appName]);

  // Handle saving general settings
  const handleSaveGeneral = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateAppName(tempAppName);
    localStorage.setItem('hms_currency', currency);
    triggerToast(
      isSo ? 'GuryoMaamul: Habaynta guud waa la keydiyey!' : 'Branding & Currency settings saved successfully!',
      'success'
    );
  };

  // Export Backup File Handler
  const handleDownloadBackup = () => {
    try {
      const backupData = onExportData();
      const dataStr = JSON.stringify(backupData, null, 2);
      const dataUri = 'data:application/json;charset=utf-8,' + encodeURIComponent(dataStr);
      
      const exportFileDefaultName = `hms_backup_${new Date().toISOString().split('T')[0]}.json`;
      
      const linkElement = document.createElement('a');
      linkElement.setAttribute('href', dataUri);
      linkElement.setAttribute('download', exportFileDefaultName);
      linkElement.click();
      
      triggerToast(
        isSo ? 'Warbixinta kaydka (Backup) si guul leh ayaa loo soo dhashay!' : 'Database backup exported and downloaded successfully!',
        'success'
      );
    } catch (err) {
      console.error(err);
      triggerToast(
        isSo ? 'Waan ka xunnahay, qalad ayaa ka dhacay soo dejinta backup-ka.' : 'Error generating backup file.',
        'info'
      );
    }
  };

  // Import/Restore Backup File Handler
  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileReader = new FileReader();
    const file = e.target.files?.[0];
    if (!file) return;

    fileReader.onload = (event) => {
      try {
        const result = event.target?.result as string;
        const parsedData = JSON.parse(result);
        
        // Call parent restore operation
        const success = onImportData(parsedData);
        if (success) {
          triggerToast(
            isSo ? 'Dhammaan macluumaadka si guul leh ayaa loo soo celiyey (Restored)!' : 'System backup restored successfully!',
            'success'
          );
          // Reload the browser window to reflect the imported backup state
          setTimeout(() => {
            window.location.reload();
          }, 1500);
        } else {
          triggerToast(
            isSo ? 'Qalad: Qaab-dhismeedka faylka backup-ku ma saxna.' : 'Validation failed: Invalid backup file structure.',
            'info'
          );
        }
      } catch (err) {
        triggerToast(
          isSo ? 'Qalad: Fadlan dooro fayl sax ah oo JSON ah.' : 'Failed to parse JSON file.',
          'info'
        );
      }
    };
    fileReader.readAsText(file);
  };

  // Reset System with Double Confirmation
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const handleResetSystem = () => {
    onResetData();
    triggerToast(
      isSo ? 'Nidaamka waxaa lagu soo celiyey sidii hore (Factory Reset)!' : 'System has been reset to initial factory settings!',
      'success'
    );
    setShowResetConfirm(false);
    setTimeout(() => {
      window.location.reload();
    }, 1500);
  };

  // Add User
  const handleAddUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formEmail.trim() || !formPassword.trim()) {
      triggerToast(isSo ? 'Fadlan buuxi meelaha loo baahan yahay!' : 'Please fill all required fields!', 'info');
      return;
    }

    const newUser: UserType = {
      id: generateId('usr'),
      name: formName,
      email: formEmail,
      phone: formPhone,
      role: formRole,
      password: formPassword,
      passwordHint: formPasswordHint,
      twoFactorEnabled: false
    };

    onUpdateUsers([newUser, ...users]);
    triggerToast(
      isSo ? `Xubin cusub (${formName}) si guul leh ayaa loo daray!` : `User "${formName}" created successfully!`,
      'success'
    );
    
    // Clear state
    setFormName('');
    setFormEmail('');
    setFormPhone('');
    setFormRole('Tenant');
    setFormPassword('');
    setFormPasswordHint('');
    setShowAddUserModal(false);
  };

  // Edit User details
  const handleOpenEditUser = (user: UserType) => {
    setSelectedUser(user);
    setFormName(user.name);
    setFormEmail(user.email);
    setFormPhone(user.phone || '');
    setFormRole(user.role);
    setFormPasswordHint(user.passwordHint || '');
    setShowEditUserModal(true);
  };

  const handleEditUserSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;

    const updatedUsers = users.map(u => {
      if (u.id === selectedUser.id) {
        return {
          ...u,
          name: formName,
          email: formEmail,
          phone: formPhone,
          role: formRole,
          passwordHint: formPasswordHint
        };
      }
      return u;
    });

    onUpdateUsers(updatedUsers);
    triggerToast(
      isSo ? 'Xogta xubinta waa la cusboonaysiiyey!' : 'User account updated successfully!',
      'success'
    );
    setFormPasswordHint('');
    setShowEditUserModal(false);
    setSelectedUser(null);
  };

  // Password reset submission
  const handleOpenPasswordReset = (user: UserType) => {
    setSelectedUser(user);
    setNewPassword('');
    setConfirmPassword('');
    setShowPasswordModal(true);
  };

  const handlePasswordResetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;

    const isMinLength = newPassword.length >= 6;
    const hasUppercase = /[A-Z]/.test(newPassword);
    const hasDigit = /[0-9]/.test(newPassword);
    const hasSpecial = /[!@#$%^&*(),.?":{}|<>_+\-=\[\]]/.test(newPassword);

    if (!isMinLength) {
      triggerToast(isSo ? 'Furaha sirta ah waa inuu ugu yaraan ka koobnaado 6 xaraf!' : 'Password must be at least 6 characters long!', 'info');
      return;
    }
    if (!hasUppercase) {
      triggerToast(isSo ? 'Furaha sirta ah waa inuu ku jiro ugu yaraan hal xaraf oo weyn (A-Z)!' : 'Password must contain at least one uppercase letter (A-Z)!', 'info');
      return;
    }
    if (!hasDigit) {
      triggerToast(isSo ? 'Furaha sirta ah waa inuu ku jiro ugu yaraan hal lambar (0-9)!' : 'Password must contain at least one digit (0-9)!', 'info');
      return;
    }
    if (!hasSpecial) {
      triggerToast(isSo ? 'Furaha sirta ah waa inuu ku jiro ugu yaraan hal astaamo gaar ah (tusaale: !@#$%)!' : 'Password must contain at least one special character (e.g., !@#$%)!', 'info');
      return;
    }
    if (newPassword !== confirmPassword) {
      triggerToast(isSo ? 'Fureyaasha sirta ah isma laha!' : 'Passwords do not match!', 'info');
      return;
    }

    const updatedUsers = users.map(u => {
      if (u.id === selectedUser.id) {
        return { ...u, password: newPassword };
      }
      return u;
    });

    onUpdateUsers(updatedUsers);
    triggerToast(
      isSo ? `Furaha sirta ah ee ${selectedUser.name} si guul leh ayaa loo beddelay!` : `Password for ${selectedUser.name} updated successfully!`,
      'success'
    );
    setShowPasswordModal(false);
    setSelectedUser(null);
  };

  // Delete User Account
  const handleDeleteUser = (userId: string, userName: string) => {
    if (userId === 'usr-admin-1') {
      triggerToast(isSo ? 'Ma tirtiri kartid maamulaha koowaad (Main Admin)!' : 'You cannot delete the primary Admin account!', 'info');
      return;
    }
    const updated = users.filter(u => u.id !== userId);
    onUpdateUsers(updated);
    triggerToast(
      isSo ? `Xubinta ${userName} waa la tirtiray!` : `User "${userName}" has been deleted.`,
      'info'
    );
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 animate-fade-in" id="settings-page-wrapper">
      
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-5">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100 tracking-tight flex items-center gap-2">
            <Settings className="h-6 w-6 text-indigo-600 dark:text-indigo-400" />
            {isSo ? 'Maamulka & Habaynta Nidaamka' : 'System Settings & Control Panel'}
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            {isSo 
              ? 'Maamul guryaha, kaydka biilasha, furayaasha sirta ah ee isticmaalayaasha, iyo ku celinta xogta.' 
              : 'Configure custom branding, backup database states, and manage user login credentials.'}
          </p>
        </div>

        {/* Info Panel Badge */}
        <div className="flex items-center gap-2 px-3 py-1 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 rounded-full text-xs font-mono font-semibold self-start md:self-center border border-indigo-100 dark:border-indigo-900/30">
          <Shield className="h-3.5 w-3.5" />
          {isSo ? 'Oggolaanshaha: Admin Kaliya' : 'Role Constraint: Admin-Only Area'}
        </div>
      </div>

      {/* Settings Navigation Tabs */}
      <div className="bg-white dark:bg-slate-900 p-2 rounded-xl border border-slate-200/60 dark:border-slate-800/80 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setActiveTab('general')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-lg transition cursor-pointer ${
              activeTab === 'general'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/40'
            }`}
          >
            <Settings className="h-4 w-4" />
            {isSo ? 'Habaynta Guud' : 'General Configuration'}
          </button>

          <button
            onClick={() => setActiveTab('backup')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-lg transition cursor-pointer ${
              activeTab === 'backup'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/40'
            }`}
          >
            <Database className="h-4 w-4" />
            {isSo ? 'Kaydka Macluumaadka (Backup)' : 'Backup & Data Storage'}
          </button>

          <button
            onClick={() => setActiveTab('users')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-lg transition cursor-pointer ${
              activeTab === 'users'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/40'
            }`}
          >
            <Users className="h-4 w-4" />
            {isSo ? 'Isticmaalayaasha & Furayaasha' : 'User Profiles & Passwords'}
          </button>
        </div>
      </div>

      {/* TAB CONTENT PANEL */}
      <div className="grid grid-cols-1 gap-6">

        {/* TAB 1: GENERAL SYSTEM SETTINGS */}
        {activeTab === 'general' && (
          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-xs space-y-6">
            <div className="border-b border-slate-50 dark:border-slate-800/80 pb-3">
              <h3 className="font-bold text-slate-800 dark:text-slate-100 text-sm flex items-center gap-2">
                <Settings className="h-4.5 w-4.5 text-indigo-600 dark:text-indigo-400" />
                {isSo ? 'Astaamaha & Magaca Codsiga' : 'Branding & Localization Settings'}
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {isSo ? 'Wax ka baddel magaca nidaamka iyo cutubyada lacagta ee guryaha.' : 'Customize custom application titles and select your primary system currency.'}
              </p>
            </div>

            <form onSubmit={handleSaveGeneral} className="space-y-5 max-w-2xl">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                
                {/* App Name */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-400">
                    {isSo ? 'Magaca Codsiga' : 'Application Name'}
                  </label>
                  <input
                    type="text"
                    required
                    value={tempAppName}
                    onChange={(e) => setTempAppName(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 text-slate-800 dark:text-slate-100"
                    placeholder="HMS GuryoMaamul"
                  />
                </div>

                {/* Currency preference */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-400">
                    {isSo ? 'Nooca Lacagta (Currency)' : 'System Currency Representation'}
                  </label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as 'USD' | 'SOS')}
                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 text-slate-800 dark:text-slate-100"
                  >
                    <option value="USD">USD ($) - US Dollar</option>
                    <option value="SOS">SOS (Sh.So.) - Somali Shilling</option>
                  </select>
                </div>

                {/* Theme mode quick selector */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-400">
                    {isSo ? 'Midabka Nidaamka' : 'Visual System Interface'}
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => theme === 'dark' && onToggleTheme()}
                      className={`flex-1 py-2 rounded-lg border text-xs font-semibold cursor-pointer flex items-center justify-center gap-1.5 ${
                        theme === 'light' 
                          ? 'bg-indigo-50 border-indigo-300 text-indigo-700' 
                          : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-500'
                      }`}
                    >
                      <span>☀️ {isSo ? 'Maalin (Light)' : 'Light Mode'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => theme === 'light' && onToggleTheme()}
                      className={`flex-1 py-2 rounded-lg border text-xs font-semibold cursor-pointer flex items-center justify-center gap-1.5 ${
                        theme === 'dark' 
                          ? 'bg-indigo-900/30 border-indigo-700 text-indigo-300' 
                          : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-500'
                      }`}
                    >
                      <span>🌙 {isSo ? 'Habeen (Dark)' : 'Dark Mode'}</span>
                    </button>
                  </div>
                </div>

                {/* Active Language */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-400">
                    {isSo ? 'Luuqadda Hadda' : 'Current Language Selection'}
                  </label>
                  <div className="py-2 px-3 border border-slate-150 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 rounded-lg text-xs font-bold text-slate-700 dark:text-slate-300">
                    🌐 {isSo ? 'Soomaali (SO) - Riix batoonka sare si aad u badasho' : 'English (EN) - Use top bar to switch'}
                  </div>
                </div>

              </div>

              <div className="pt-3">
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg shadow-sm transition cursor-pointer"
                >
                  {isSo ? 'Keydi Isbeddelada' : 'Save System Settings'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* TAB 2: DATABASE BACKUP & DATA STORAGE */}
        {activeTab === 'backup' && (
          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-xs space-y-6">
            <div className="border-b border-slate-50 dark:border-slate-800 pb-3">
              <h3 className="font-bold text-slate-800 dark:text-slate-100 text-sm flex items-center gap-2">
                <Database className="h-4.5 w-4.5 text-indigo-600 dark:text-indigo-400" />
                {isSo ? 'Soo-deynta & Soo-celinta Macluumaadka' : 'Database Storage, Backup & Migration Tool'}
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {isSo 
                  ? 'Keydi ama soo rar dhamaan macluumaadka guryaha, kirada, qandaraasada, kharashyada iyo ogeysiisyada nidaamka si looga fogaado khasaare.' 
                  : 'Download offline backup snapshots of your system data or restore state from a previously saved JSON file.'}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              
              {/* Option 1: Export Snapshot */}
              <div className="p-5 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-150 dark:border-slate-800/80 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <div className="h-9 w-9 rounded-lg bg-indigo-100 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 flex items-center justify-center">
                    <Download className="h-5 w-5" />
                  </div>
                  <h4 className="font-bold text-slate-800 dark:text-slate-100 text-xs">
                    {isSo ? '1. Soo Dag Kaadhka Kaydka (Export)' : '1. Export Data Backup'}
                  </h4>
                  <p className="text-[11px] text-slate-500 leading-normal">
                    {isSo 
                      ? 'Ku soo dejiso dhammaan xogta guryaha, biilasha, heshiisyada, hawlaha, iyo diiwaanka xubnaha hal fayl oo nooca JSON ah.'
                      : 'Download a full, self-contained JSON backup of your current application state. You can save this file securely.'}
                  </p>
                </div>
                <button
                  onClick={handleDownloadBackup}
                  className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg shadow-sm transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                  {isSo ? 'Soo dejiso Backup .JSON' : 'Download JSON Backup'}
                </button>
              </div>

              {/* Option 2: Import / Restore */}
              <div className="p-5 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-150 dark:border-slate-800/80 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <div className="h-9 w-9 rounded-lg bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
                    <Upload className="h-5 w-5" />
                  </div>
                  <h4 className="font-bold text-slate-800 dark:text-slate-100 text-xs">
                    {isSo ? '2. Soo Rer Backup (Import)' : '2. Restore System Backup'}
                  </h4>
                  <p className="text-[11px] text-slate-500 leading-normal">
                    {isSo 
                      ? 'U soo rur faylkaagii hore ee backup-ka si aad u soo celiso dhammaan guryaha, kiraystayaasha iyo biilashoodii goor kasta.'
                      : 'Load a previously saved JSON snapshot. Note: This will safely overwrite your current live data and refresh the workspace.'}
                  </p>
                </div>
                
                <div>
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleImportBackup}
                    accept=".json"
                    className="hidden"
                  />
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg shadow-sm transition flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="h-4 w-4" />
                    {isSo ? 'Soo Rer Faylka JSON' : 'Upload & Restore Backup'}
                  </button>
                </div>
              </div>

              {/* Option 3: Factory Reset */}
              <div className="p-5 bg-rose-50/20 dark:bg-rose-950/10 rounded-xl border border-rose-100 dark:border-rose-900/30 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <div className="h-9 w-9 rounded-lg bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 flex items-center justify-center">
                    <RefreshCw className="h-5 w-5" />
                  </div>
                  <h4 className="font-bold text-slate-800 dark:text-slate-100 text-xs text-rose-700 dark:text-rose-400">
                    {isSo ? '3. Soo Celi Warshaddii (Reset)' : '3. Factory Reset & Wipe'}
                  </h4>
                  <p className="text-[11px] text-slate-500 leading-normal">
                    {isSo 
                      ? 'Ka tirtir dhammaan xogta isbeddellada oo dib ugu celi nidaamka sidii loogu talagalay (Factory Reset) ee ku bilaabmay.'
                      : 'Irreversibly wipe all current data, reset all custom edits, and restore the original clean pre-populated demo database.'}
                  </p>
                </div>

                {showResetConfirm ? (
                  <div className="space-y-2">
                    <p className="text-[10px] text-rose-600 dark:text-rose-400 font-bold text-center">
                      ⚠️ {isSo ? 'Ma hubtaa? Diiwaannada waa la tirtiri doonaa!' : 'Are you absolutely sure? All progress will be lost!'}
                    </p>
                    <div className="flex gap-2">
                      <button
                        onClick={handleResetSystem}
                        className="flex-1 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold rounded-md transition cursor-pointer"
                      >
                        {isSo ? 'Hubaal tirtir' : 'Yes, Reset'}
                      </button>
                      <button
                        onClick={() => setShowResetConfirm(false)}
                        className="flex-1 py-1.5 bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-bold rounded-md transition cursor-pointer"
                      >
                        {isSo ? 'Ka Noqo' : 'Cancel'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    onClick={() => setShowResetConfirm(true)}
                    className="w-full py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-lg shadow-sm transition flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="h-4 w-4" />
                    {isSo ? 'Nadiifi Nidaamka (Reset)' : 'Factory System Wipe'}
                  </button>
                )}
              </div>

            </div>

            {/* Storage Info Bar */}
            <div className="bg-slate-50 dark:bg-slate-950 p-4 rounded-xl border border-slate-150 dark:border-slate-800/80 text-xs text-slate-500 dark:text-slate-400 leading-relaxed flex items-start gap-2.5">
              <Info className="h-4.5 w-4.5 text-indigo-500 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-slate-700 dark:text-slate-300">{isSo ? 'Ogeysiis Amniga & Kaydinta LocalStorage:' : 'Important Storage Mechanism & Privacy Notice:'}</span>
                <p className="mt-1">
                  {isSo 
                    ? 'Codsigaan wuxuu dhammaan macluumaadka si toos ah ugu dhex-kaydiyaa biraawsarkaaga adoo adeegsanaya local-storage-ka aaladdaada. Si aad xogta ugu beddesho qalab kale ama aad u samaysato koobbi badbaado ah, fadlan isticmaal batoonka sare ee soo-dejinta (Export) si joogto ah.'
                    : 'This application stores all persistent records directly on your local device client-side via LocalStorage. Clearing your browser cache or switching devices will wipe records unless you export snapshots to back up your hard work regularly.'}
                </p>
              </div>
            </div>

          </div>
        )}

        {/* TAB 3: USER PROFILES & PASSWORDS */}
        {activeTab === 'users' && (
          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-xs space-y-5">
            <div className="border-b border-slate-50 dark:border-slate-800 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-slate-800 dark:text-slate-100 text-sm flex items-center gap-2">
                  <Users className="h-4.5 w-4.5 text-indigo-600 dark:text-indigo-400" />
                  {isSo ? 'Maamulka Isticmaalayaasha Nidaamka' : 'System User Accounts & Login Credentials'}
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {isSo ? 'Diiwaangeli xubnaha, u qoondee doorarka, iyo baddel furayaasha sirta ah ee guryaha maamula.' : 'View current users (Admins, Managers, Tenants), update details, and change their login passwords.'}
                </p>
              </div>

              {/* Add user button */}
              <button
                onClick={() => {
                  setFormName('');
                  setFormEmail('');
                  setFormPhone('');
                  setFormRole('Tenant');
                  setFormPassword('');
                  setShowPassword(false);
                  setShowAddUserModal(true);
                }}
                className="flex items-center gap-1 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition cursor-pointer self-start sm:self-center"
              >
                <Plus className="h-4 w-4" />
                {isSo ? 'Ku Dar Xubin Cusub' : 'Add New Account'}
              </button>
            </div>

            {/* List of active users */}
            <div className="overflow-x-auto rounded-xl border border-slate-100 dark:border-slate-800">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-100 dark:border-slate-800 text-slate-500 font-mono text-[10px] uppercase">
                    <th className="p-3 font-semibold">{isSo ? 'Macluumaadka Xubinta' : 'User Information'}</th>
                    <th className="p-3 font-semibold">{isSo ? 'Farriinta (Email)' : 'Email / Login'}</th>
                    <th className="p-3 font-semibold">{isSo ? 'Taleefanka' : 'Phone Number'}</th>
                    <th className="p-3 font-semibold">{isSo ? 'Doorka Nidaamka' : 'Access Level Role'}</th>
                    <th className="p-3 font-semibold text-center">{isSo ? 'Faro-baaris' : 'Biometric'}</th>
                    <th className="p-3 font-semibold text-center">SMS 2FA</th>
                    <th className="p-3 font-semibold text-center">{isSo ? 'Furaha Hadda' : 'Credentials'}</th>
                    <th className="p-3 font-semibold text-right">{isSo ? 'Falka' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                  {users.map((u) => {
                    return (
                      <tr key={u.id} className="hover:bg-slate-50/40 dark:hover:bg-slate-800/10 transition-colors">
                        
                        {/* Name and avatar */}
                        <td className="p-3 font-medium text-slate-800 dark:text-slate-100 flex items-center gap-2.5">
                          <div className="h-8.5 w-8.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center font-bold text-xs shrink-0 border border-slate-200/40 dark:border-slate-700">
                            {u.name.split(' ').map(n => n[0]).join('')}
                          </div>
                          <div>
                            <p className="font-bold text-slate-900 dark:text-slate-100">{u.name}</p>
                            <p className="text-[10px] text-slate-400 font-mono">{u.id}</p>
                          </div>
                        </td>

                        {/* Email / Username */}
                        <td className="p-3 font-medium">{u.email}</td>

                        {/* Phone */}
                        <td className="p-3 font-mono text-slate-500 dark:text-slate-400">{u.phone || '—'}</td>

                        {/* Role tag */}
                        <td className="p-3">
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            u.role === 'Admin'
                              ? 'bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-400 border border-indigo-150 dark:border-indigo-900'
                              : u.role === 'Manager'
                                ? 'bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-400 border border-amber-150 dark:border-amber-900'
                                : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800'
                          }`}>
                            {u.role === 'Admin' ? (
                              <Shield className="h-3 w-3 shrink-0" />
                            ) : u.role === 'Manager' ? (
                              <Briefcase className="h-3 w-3 shrink-0" />
                            ) : (
                              <User className="h-3 w-3 shrink-0" />
                            )}
                            {u.role}
                          </span>
                        </td>

                        {/* Biometric Toggle switch */}
                        <td className="p-3 text-center">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleToggleBiometric(u)}
                              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${
                                u.biometricEnabled ? 'bg-indigo-600' : 'bg-slate-200 dark:bg-slate-800'
                              }`}
                              title={isSo ? 'Badal doorbidida biometric-ga' : 'Toggle biometric preference'}
                            >
                              <span
                                className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs ring-0 transition duration-200 ease-in-out ${
                                  u.biometricEnabled ? 'translate-x-4' : 'translate-x-0'
                                }`}
                              />
                            </button>
                            {u.biometricEnabled && (
                              <Fingerprint className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                            )}
                          </div>
                        </td>

                        {/* SMS 2FA Toggle switch */}
                        <td className="p-3 text-center">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleToggle2FA(u)}
                              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${
                                u.twoFactorEnabled ? 'bg-indigo-600' : 'bg-slate-200 dark:bg-slate-800'
                              }`}
                              title={isSo ? 'Badal doorbidida SMS 2FA' : 'Toggle SMS 2FA preference'}
                            >
                              <span
                                className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs ring-0 transition duration-200 ease-in-out ${
                                  u.twoFactorEnabled ? 'translate-x-4' : 'translate-x-0'
                                }`}
                              />
                            </button>
                            {u.twoFactorEnabled && (
                              <Smartphone className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                            )}
                          </div>
                        </td>

                        {/* Password indicator */}
                        <td className="p-3 text-center">
                          <div className="flex items-center justify-center gap-1 bg-slate-50 dark:bg-slate-950/60 px-2 py-1 rounded-md border border-slate-200/50 dark:border-slate-800 w-max mx-auto font-mono text-[11px] text-slate-500">
                            <Lock className="h-3 w-3 text-slate-400 shrink-0" />
                            <span>{u.password ? '••••••' : 'Not Set'}</span>
                          </div>
                          {u.passwordHint && (
                            <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1 max-w-[130px] mx-auto truncate" title={u.passwordHint}>
                              {isSo ? 'Tilmaam: ' : 'Hint: '}{u.passwordHint}
                            </p>
                          )}
                        </td>

                        {/* Action buttons */}
                        <td className="p-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            
                            {/* Reset Password Button */}
                            <button
                              onClick={() => handleOpenPasswordReset(u)}
                              className="p-1.5 text-indigo-600 hover:text-indigo-800 dark:text-indigo-400 dark:hover:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950 rounded transition cursor-pointer"
                              title={isSo ? 'Beddel Furaha' : 'Reset / Change Password'}
                            >
                              <Key className="h-3.5 w-3.5" />
                            </button>

                            {/* Edit Button */}
                            <button
                              onClick={() => handleOpenEditUser(u)}
                              className="p-1.5 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded transition cursor-pointer"
                              title={isSo ? 'Wax ka baddel' : 'Edit details'}
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>

                            {/* Delete Button */}
                            <button
                              onClick={() => handleDeleteUser(u.id, u.name)}
                              disabled={u.id === 'usr-admin-1'}
                              className={`p-1.5 rounded transition cursor-pointer ${
                                u.id === 'usr-admin-1'
                                  ? 'text-slate-300 dark:text-slate-700 cursor-not-allowed'
                                  : 'text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950'
                              }`}
                              title={isSo ? 'Tirtir' : 'Delete user'}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>

                          </div>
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

      {/* ---------------------------------------------------------------------- */}
      {/* ADD USER DIALOG MODAL */}
      {/* ---------------------------------------------------------------------- */}
      {showAddUserModal && (
        <div className="fixed inset-0 bg-black/60 z-50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full border border-slate-100 dark:border-slate-800 shadow-xl overflow-hidden animate-scale-up">
            <div className="p-5 border-b border-slate-50 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-950/20">
              <h3 className="font-bold text-slate-800 dark:text-slate-100 text-sm flex items-center gap-2">
                <Plus className="h-4.5 w-4.5 text-indigo-600 dark:text-indigo-400" />
                {isSo ? 'Diiwaangeli Isticmaale Cusub' : 'Register New User Account'}
              </h3>
              <button 
                onClick={() => setShowAddUserModal(false)}
                className="p-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-full text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
              >
                <XIcon className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAddUser} className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400">{isSo ? 'Magaca Isticmaalaha' : 'Full Name'}</label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. Abdirahman Ali"
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 text-slate-800 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-400">{isSo ? 'Email / login' : 'Email Address'}</label>
                  <input
                    type="email"
                    required
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    placeholder="name@hms.com"
                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 text-slate-800 dark:text-slate-100"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-400">{isSo ? 'Taleefan' : 'Phone Number'}</label>
                  <input
                    type="text"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    placeholder="+252 61..."
                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 text-slate-800 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400">{isSo ? 'Doorka Gelitaanka' : 'Access Role'}</label>
                <select
                  value={formRole}
                  onChange={(e) => setFormRole(e.target.value as UserRole)}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 text-slate-800 dark:text-slate-100"
                >
                  <option value="Admin">Admin</option>
                  <option value="Manager">Manager</option>
                  <option value="Tenant">Tenant</option>
                </select>
              </div>

              {/* Password field */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400">{isSo ? 'Furaha Sirta ah (Password)' : 'Login Password'}</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={formPassword}
                    onChange={(e) => setFormPassword(e.target.value)}
                    placeholder="Minimum 4 characters"
                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg pl-3 pr-10 py-2 text-xs focus:ring-1 focus:ring-indigo-500 text-slate-800 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 focus:outline-hidden"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {/* Password Hint field */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400">
                  {isSo ? 'Tilmaamaha Furaha Sirta ah' : 'Password Hint (Non-sensitive)'}
                </label>
                <input
                  type="text"
                  value={formPasswordHint}
                  onChange={(e) => setFormPasswordHint(e.target.value)}
                  placeholder={isSo ? 'Tusaale: Magaca kooxdaada' : 'e.g. Favorite sports team'}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 text-slate-800 dark:text-slate-100"
                />
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddUserModal(false)}
                  className="flex-1 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg text-xs font-bold transition cursor-pointer"
                >
                  {isSo ? 'Ka Noqo' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition cursor-pointer shadow-sm"
                >
                  {isSo ? 'Kudar Xubinta' : 'Register User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ---------------------------------------------------------------------- */}
      {/* EDIT USER INFO DIALOG MODAL */}
      {/* ---------------------------------------------------------------------- */}
      {showEditUserModal && (
        <div className="fixed inset-0 bg-black/60 z-50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full border border-slate-100 dark:border-slate-800 shadow-xl overflow-hidden animate-scale-up">
            <div className="p-5 border-b border-slate-50 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-950/20">
              <h3 className="font-bold text-slate-800 dark:text-slate-100 text-sm flex items-center gap-2">
                <Edit3 className="h-4.5 w-4.5 text-indigo-600 dark:text-indigo-400" />
                {isSo ? 'Wax ka baddel Xogta' : 'Edit User Account Information'}
              </h3>
              <button 
                onClick={() => setShowEditUserModal(false)}
                className="p-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-full text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
              >
                <XIcon className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleEditUserSubmit} className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400">{isSo ? 'Magaca Isticmaalaha' : 'Full Name'}</label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 text-slate-800 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-400">{isSo ? 'Email / login' : 'Email Address'}</label>
                  <input
                    type="email"
                    required
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 text-slate-800 dark:text-slate-100"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-400">{isSo ? 'Taleefan' : 'Phone Number'}</label>
                  <input
                    type="text"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 text-slate-800 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400">{isSo ? 'Doorka Gelitaanka' : 'Access Role'}</label>
                <select
                  value={formRole}
                  onChange={(e) => setFormRole(e.target.value as UserRole)}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 text-slate-800 dark:text-slate-100"
                  disabled={selectedUser?.id === 'usr-admin-1'}
                >
                  <option value="Admin">Admin</option>
                  <option value="Manager">Manager</option>
                  <option value="Tenant">Tenant</option>
                </select>
              </div>

              {/* Password Hint field */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400">
                  {isSo ? 'Tilmaamaha Furaha Sirta ah' : 'Password Hint (Non-sensitive)'}
                </label>
                <input
                  type="text"
                  value={formPasswordHint}
                  onChange={(e) => setFormPasswordHint(e.target.value)}
                  placeholder={isSo ? 'Tusaale: Magaca kooxdaada' : 'e.g. Favorite sports team'}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 text-slate-800 dark:text-slate-100"
                />
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowEditUserModal(false)}
                  className="flex-1 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg text-xs font-bold transition cursor-pointer"
                >
                  {isSo ? 'Ka Noqo' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition cursor-pointer shadow-sm"
                >
                  {isSo ? 'Keydi Xogta' : 'Update Info'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ---------------------------------------------------------------------- */}
      {/* RESET/CHANGE PASSWORD MODAL */}
      {/* ---------------------------------------------------------------------- */}
      {showPasswordModal && (
        <div className="fixed inset-0 bg-black/60 z-50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-sm w-full border border-slate-100 dark:border-slate-800 shadow-xl overflow-hidden animate-scale-up">
            <div className="p-5 border-b border-slate-50 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-950/20">
              <h3 className="font-bold text-slate-800 dark:text-slate-100 text-sm flex items-center gap-2">
                <Key className="h-4.5 w-4.5 text-indigo-600 dark:text-indigo-400" />
                {isSo ? 'Baddel Furaha Sirta ah' : 'Change Password Credentials'}
              </h3>
              <button 
                onClick={() => setShowPasswordModal(false)}
                className="p-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-full text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
              >
                <XIcon className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handlePasswordResetSubmit} className="p-5 space-y-4">
              <div className="bg-slate-50 dark:bg-slate-950 p-3 rounded-lg border border-slate-100 dark:border-slate-800 text-xs text-slate-500 leading-normal">
                {isSo ? (
                  <span>Bedelidda furaha: <b className="text-slate-700 dark:text-slate-300">{selectedUser?.name}</b></span>
                ) : (
                  <span>Updating credentials for: <b className="text-slate-700 dark:text-slate-300">{selectedUser?.name}</b></span>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400">{isSo ? 'Furaha Sirta ah ee Cusub' : 'New Security Password'}</label>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={isSo ? 'Ugu yaraan 6 xaraf' : 'Minimum 6 characters'}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 text-slate-800 dark:text-slate-100"
                />

                {/* Password requirements visual indicator */}
                <div className="mt-2 p-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-150 dark:border-slate-800/80 rounded-xl space-y-1.5 text-[11px]">
                  <p className="font-bold text-slate-500 dark:text-slate-400 mb-0.5">
                    {isSo ? 'Shuruudaha Furaha Sirta ah:' : 'Password Requirements:'}
                  </p>
                  
                  {/* Min Length */}
                  <div className="flex items-center gap-2">
                    <span className={`w-1.5 h-1.5 rounded-full ${newPassword.length >= 6 ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'}`} />
                    <span className={newPassword.length >= 6 ? 'text-emerald-700 dark:text-emerald-400 font-semibold' : 'text-slate-500 dark:text-slate-400'}>
                      {isSo ? 'Ugu yaraan 6 xaraf' : 'At least 6 characters'}
                    </span>
                  </div>

                  {/* Uppercase */}
                  <div className="flex items-center gap-2">
                    <span className={`w-1.5 h-1.5 rounded-full ${/[A-Z]/.test(newPassword) ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'}`} />
                    <span className={/[A-Z]/.test(newPassword) ? 'text-emerald-700 dark:text-emerald-400 font-semibold' : 'text-slate-500 dark:text-slate-400'}>
                      {isSo ? 'Ugu yaraan hal xaraf oo weyn (A-Z)' : 'At least one uppercase letter (A-Z)'}
                    </span>
                  </div>

                  {/* Digit */}
                  <div className="flex items-center gap-2">
                    <span className={`w-1.5 h-1.5 rounded-full ${/[0-9]/.test(newPassword) ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'}`} />
                    <span className={/[0-9]/.test(newPassword) ? 'text-emerald-700 dark:text-emerald-400 font-semibold' : 'text-slate-500 dark:text-slate-400'}>
                      {isSo ? 'Ugu yaraan hal lambar (0-9)' : 'At least one digit (0-9)'}
                    </span>
                  </div>

                  {/* Special Char */}
                  <div className="flex items-center gap-2">
                    <span className={`w-1.5 h-1.5 rounded-full ${/[!@#$%^&*(),.?":{}|<>_+\-=\[\]]/.test(newPassword) ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'}`} />
                    <span className={/[!@#$%^&*(),.?":{}|<>_+\-=\[\]]/.test(newPassword) ? 'text-emerald-700 dark:text-emerald-400 font-semibold' : 'text-slate-500 dark:text-slate-400'}>
                      {isSo ? 'Ugu yaraan hal astaamo gaar ah (tusaale: !@#$%)' : 'At least one special character (e.g. !@#$%)'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400">{isSo ? 'Hubi Furaha Sirta ah' : 'Confirm New Password'}</label>
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat new password"
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 text-slate-800 dark:text-slate-100"
                />
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPasswordModal(false)}
                  className="flex-1 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg text-xs font-bold transition cursor-pointer"
                >
                  {isSo ? 'Ka Noqo' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition cursor-pointer shadow-sm"
                >
                  {isSo ? 'Cusboonaysii' : 'Save Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ---------------------------------------------------------------------- */}
      {/* MOCK BIOMETRIC REGISTRATION SCANNING MODAL */}
      {/* ---------------------------------------------------------------------- */}
      {biometricScanningUser && (
        <div className="fixed inset-0 bg-black/60 z-50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-sm w-full border border-slate-100 dark:border-slate-800 shadow-xl overflow-hidden p-6 text-center space-y-6 animate-scale-up">
            <div className="mx-auto w-16 h-16 rounded-full bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-150 dark:border-indigo-900/30 flex items-center justify-center">
              {biometricStep === 'scanning' ? (
                <div className="relative w-10 h-10 flex items-center justify-center">
                  <Loader2 className="h-10 w-10 animate-spin text-indigo-400 dark:text-indigo-500 absolute" />
                  <Fingerprint className="h-7 w-7 text-indigo-600 dark:text-indigo-400 animate-pulse relative" />
                </div>
              ) : (
                <Check className="h-8 w-8 text-emerald-500 animate-bounce" />
              )}
            </div>

            <div className="space-y-2">
              <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                {isSo ? 'Diiwaangalinta Aqoonsiga Faro-baarista' : 'Biometric ID Registration'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed px-2">
                {biometricStep === 'scanning' ? (
                  isSo 
                    ? `Fadlan farta dhig akhristaha faro-baarista si loo diiwaangaliyo aqoonsiga ${biometricScanningUser.name}...`
                    : `Please place finger on the scanner sensor to register biometric authentication for ${biometricScanningUser.name}...`
                ) : (
                  isSo
                    ? `Faro-baarista waa lagu guuleystay! Aqoonsiga biometric-ga hadda waa firfircoon yahay.`
                    : `Biometric scan completed successfully! Security preference flag has been updated.`
                )}
              </p>
            </div>

            {biometricStep === 'scanning' && (
              <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden relative">
                <div className="absolute top-0 left-0 h-full bg-indigo-600 rounded-full transition-all duration-2000 ease-out w-full" />
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  );
}

// Simple internal icon representing closure
function XIcon({ className }: { className?: string }) {
  return (
    <svg 
      xmlns="http://www.w3.org/2000/svg" 
      fill="none" 
      viewBox="0 0 24 24" 
      strokeWidth={2} 
      stroke="currentColor" 
      className={className}
    >
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
    </svg>
  );
}
