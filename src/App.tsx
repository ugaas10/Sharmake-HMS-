import { useState, useEffect, useCallback } from 'react';
import { motion } from 'motion/react';
import { 
  Languages, 
  Bell, 
  User, 
  Check, 
  Home, 
  Menu, 
  Sparkles,
  Info,
  CheckCircle2,
  X,
  Shield,
  Briefcase,
  AlertTriangle,
  Sun,
  Moon,
  Eye,
  EyeOff,
  Mail,
  Phone,
  ArrowLeft,
  Lock,
  Smartphone,
  Fingerprint,
  Loader2
} from 'lucide-react';
import { TRANSLATIONS, Language } from './translations';
import { 
  User as UserType,
  Property, 
  Tenant, 
  Payment, 
  Expense, 
  MaintenanceTask, 
  AppNotification, 
  UserRole,
  PaymentStatus,
  TaskStatus,
  TaskPriority
} from './types';
import { 
  hasSupabaseConfig, 
  fetchCollectionFromSupabase, 
  syncItemToSupabase 
} from './lib/supabase';
import { 
  loadFromStorage, 
  saveToStorage, 
  generateId, 
  generateInvoiceNumber 
} from './utils';
import {
  isWebAuthnSupported,
  isPlatformAuthenticatorAvailable,
  hasPasskeyRegistered,
  registerPasskey,
  authenticatePasskey,
} from './lib/webauthn';
import { sendNotification } from './lib/supabase';
import { 
  INITIAL_PROPERTIES, 
  INITIAL_TENANTS, 
  INITIAL_PAYMENTS, 
  INITIAL_EXPENSES, 
  INITIAL_TASKS, 
  INITIAL_NOTIFICATIONS,
  INITIAL_USERS
} from './initialData';

// Modular Pages
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import PropertiesPage from './components/PropertiesPage';
import TenantsPage from './components/TenantsPage';
import RentPage from './components/RentPage';
import ExpensesPage from './components/ExpensesPage';
import TasksPage from './components/TasksPage';
import CalendarView from './components/CalendarView';
import ReportsPage from './components/ReportsPage';
import GamesPage from './components/GamesPage';
import SettingsPage from './components/SettingsPage';

interface PasswordStrengthResult {
  entropy: number;
  label: string;
  somaliLabel: string;
  colorClass: string;
  bgClass: string;
  score: number; // 0 to 5
}

function calculatePasswordEntropy(password: string): PasswordStrengthResult {
  if (!password) {
    return {
      entropy: 0,
      label: 'None',
      somaliLabel: 'Eber',
      colorClass: 'text-slate-400',
      bgClass: 'bg-slate-200',
      score: 0
    };
  }
  
  let poolSize = 0;
  if (/[a-z]/.test(password)) poolSize += 26;
  if (/[A-Z]/.test(password)) poolSize += 26;
  if (/[0-9]/.test(password)) poolSize += 10;
  if (/[^a-zA-Z0-9]/.test(password)) poolSize += 33; // standard ASCII symbols
  
  const length = password.length;
  // Entropy H = L * log2(R)
  const entropy = length > 0 && poolSize > 0 ? Math.round(length * Math.log2(poolSize)) : 0;
  
  let label = 'Very Weak';
  let somaliLabel = 'Aad u tabar yar';
  let colorClass = 'text-rose-500';
  let bgClass = 'bg-rose-500';
  let score = 1;
  
  if (entropy >= 80) {
    label = 'Very Strong';
    somaliLabel = 'Aad u adag';
    colorClass = 'text-emerald-600';
    bgClass = 'bg-emerald-500';
    score = 5;
  } else if (entropy >= 60) {
    label = 'Strong';
    somaliLabel = 'Adag';
    colorClass = 'text-green-500';
    bgClass = 'bg-green-500';
    score = 4;
  } else if (entropy >= 36) {
    label = 'Fair';
    somaliLabel = 'Dhex-dhexaad';
    colorClass = 'text-amber-500';
    bgClass = 'bg-amber-500';
    score = 3;
  } else if (entropy >= 28) {
    label = 'Weak';
    somaliLabel = 'Tabar yar';
    colorClass = 'text-orange-500';
    bgClass = 'bg-orange-500';
    score = 2;
  }
  
  return { entropy, label, somaliLabel, colorClass, bgClass, score };
}

export default function App() {
  // 1. App Configuration States (Language & Role)
  const [currentLanguage, setCurrentLanguage] = useState<Language>('en');
  const [currentRole, setCurrentRole] = useState<UserRole>('Admin');
  const [pendingRole, setPendingRole] = useState<UserRole | null>(null);
  const [passwordInput, setPasswordInput] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [showPasswordState, setShowPasswordState] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [incorrectAttempts, setIncorrectAttempts] = useState(0);
  const [showHintText, setShowHintText] = useState(false);

  // Password Recovery States
  const [recoveryStep, setRecoveryStep] = useState<'none' | 'channel' | 'sending' | 'sent' | 'resetting' | 'success'>('none');
  const [recoveryChannel, setRecoveryChannel] = useState<'email' | 'sms' | null>(null);
  const [recoveryCode, setRecoveryCode] = useState('');
  const [verificationInput, setVerificationInput] = useState('');
  const [recoveryError, setRecoveryError] = useState<string | null>(null);
  const [newResetPassword, setNewResetPassword] = useState('');
  const [confirmResetPassword, setConfirmResetPassword] = useState('');
  const [showResetPasswordState, setShowResetPasswordState] = useState(false);
  const [showConfirmResetPasswordState, setShowConfirmResetPasswordState] = useState(false);

  // Biometric Login States
  const [isBiometricAuthenticating, setIsBiometricAuthenticating] = useState(false);
  const [biometricAuthState, setBiometricAuthState] = useState<'idle' | 'scanning' | 'success' | 'failed'>('idle');
  const [biometricError, setBiometricError] = useState<string | null>(null);
  const [webAuthnSupported, setWebAuthnSupported] = useState(false);
  const [platformAuthAvailable, setPlatformAuthAvailable] = useState(false);

  // SMS 2FA Login States
  const [isTwoFactorVerifying, setIsTwoFactorVerifying] = useState(false);
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [twoFactorInput, setTwoFactorInput] = useState('');
  const [twoFactorError, setTwoFactorError] = useState<string | null>(null);
  const [twoFactorSending, setTwoFactorSending] = useState(false);

  // Theme Mode ('light' | 'dark')
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    return loadFromStorage<'light' | 'dark'>('theme', 'light');
  });

  // Toggle Theme helper
  const toggleTheme = () => {
    setTheme(prev => (prev === 'light' ? 'dark' : 'light'));
  };

  // Sync theme with HTML DOM and storage
  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    saveToStorage('theme', theme);
  }, [theme]);

  const cancelRoleChange = useCallback(() => {
    setPendingRole(null);
    setPasswordInput('');
    setPasswordError(null);
    setSelectedUserId('');
    setShowPasswordState(false);
    setIncorrectAttempts(0);
    setShowHintText(false);
    
    // Clear recovery states
    setRecoveryStep('none');
    setRecoveryChannel(null);
    setRecoveryCode('');
    setVerificationInput('');
    setRecoveryError(null);
    setNewResetPassword('');
    setConfirmResetPassword('');
    setShowResetPasswordState(false);
    setShowConfirmResetPasswordState(false);

    // Clear biometric states
    setIsBiometricAuthenticating(false);
    setBiometricAuthState('idle');

    // Clear SMS 2FA states
    setIsTwoFactorVerifying(false);
    setTwoFactorCode('');
    setTwoFactorInput('');
    setTwoFactorError(null);
    setTwoFactorSending(false);
  }, []);

  // Keyboard support: Escape key closes the Role Change Confirmation Modal
  useEffect(() => {
    // Check WebAuthn support on mount
    setWebAuthnSupported(isWebAuthnSupported());
    isPlatformAuthenticatorAvailable().then(setPlatformAuthAvailable);
  }, []);

  useEffect(() => {
    if (!pendingRole) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        cancelRoleChange();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [pendingRole, cancelRoleChange]);

  // 2. Database/Collections States
  const [properties, setProperties] = useState<Property[]>([]);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [tasks, setTasks] = useState<MaintenanceTask[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [users, setUsers] = useState<UserType[]>([]);
  const [appName, setAppName] = useState<string>(() => {
    return loadFromStorage<string>('appName', 'HMS GuryoMaamul');
  });
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  // Toast / Status Alerts
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastType, setToastType] = useState<'info' | 'success'>('info');

  // Load from Supabase or fallback to Local Storage
  useEffect(() => {
    async function loadData() {
      if (hasSupabaseConfig()) {
        setIsSyncing(true);
        try {
          const dbProps = await fetchCollectionFromSupabase('properties');
          const dbTenants = await fetchCollectionFromSupabase('tenants');
          const dbPayments = await fetchCollectionFromSupabase('payments');
          const dbExpenses = await fetchCollectionFromSupabase('expenses');
          const dbTasks = await fetchCollectionFromSupabase('tasks');
          const dbNotifications = await fetchCollectionFromSupabase('notifications');
          const dbUsers = await fetchCollectionFromSupabase('users');

          if (dbProps) {
            setProperties(dbProps);
            saveToStorage('properties', dbProps);
          }
          if (dbTenants) {
            setTenants(dbTenants);
            saveToStorage('tenants', dbTenants);
          }
          if (dbPayments) {
            setPayments(dbPayments);
            saveToStorage('payments', dbPayments);
          }
          if (dbExpenses) {
            setExpenses(dbExpenses);
            saveToStorage('expenses', dbExpenses);
          }
          if (dbTasks) {
            setTasks(dbTasks);
            saveToStorage('tasks', dbTasks);
          }
          if (dbNotifications) {
            setNotifications(dbNotifications);
            saveToStorage('notifications', dbNotifications);
          }
          if (dbUsers && dbUsers.length > 0) {
            setUsers(dbUsers);
            saveToStorage('users', dbUsers);
          } else {
            // If users table is empty, load system defaults
            setUsers(loadFromStorage<UserType[]>('users', INITIAL_USERS));
          }
          setIsSyncing(false);
          return;
        } catch (err) {
          console.error('[Supabase Initial Load Error]:', err);
        }
      }

      // Offline Fallback
      setProperties(loadFromStorage<Property[]>('properties', INITIAL_PROPERTIES));
      const loadedTenants = loadFromStorage<Tenant[]>('tenants', INITIAL_TENANTS);
      const sanitizedTenants = loadedTenants.map(t => {
        const defaultTenant = INITIAL_TENANTS.find(it => it.id === t.id);
        return {
          ...t,
          documents: t.documents && t.documents.length > 0 ? t.documents : (defaultTenant?.documents || [])
        };
      });
      setTenants(sanitizedTenants);
      setPayments(loadFromStorage<Payment[]>('payments', INITIAL_PAYMENTS));
      const loadedExpenses = loadFromStorage<any[]>('expenses', INITIAL_EXPENSES);
      const filteredLoadedExpenses = loadedExpenses.filter(e => (e.category as string) !== 'Maintenance' && (e.category as string) !== 'Cleaning') as Expense[];
      setExpenses(filteredLoadedExpenses);
      setTasks(loadFromStorage<MaintenanceTask[]>('tasks', INITIAL_TASKS));
      setNotifications(loadFromStorage<AppNotification[]>('notifications', INITIAL_NOTIFICATIONS));
      setUsers(loadFromStorage<UserType[]>('users', INITIAL_USERS));
      setIsSyncing(false);
    }

    loadData();
  }, []);

  // Sync state changes to storage & Supabase
  const updateProperties = (newProps: Property[]) => {
    const oldProps = [...properties];
    setProperties(newProps);
    saveToStorage('properties', newProps);
    syncItemToSupabase('properties', oldProps, newProps);
  };

  const updateTenants = (newTenants: Tenant[]) => {
    const oldTenants = [...tenants];
    setTenants(newTenants);
    saveToStorage('tenants', newTenants);
    syncItemToSupabase('tenants', oldTenants, newTenants);
  };

  const updatePayments = (newPayments: Payment[]) => {
    const oldPayments = [...payments];
    setPayments(newPayments);
    saveToStorage('payments', newPayments);
    syncItemToSupabase('payments', oldPayments, newPayments);
  };

  const updateExpenses = (newExpenses: Expense[]) => {
    const oldExpenses = [...expenses];
    setExpenses(newExpenses);
    saveToStorage('expenses', newExpenses);
    syncItemToSupabase('expenses', oldExpenses, newExpenses);
  };

  const updateTasks = (newTasks: MaintenanceTask[]) => {
    const oldTasks = [...tasks];
    setTasks(newTasks);
    saveToStorage('tasks', newTasks);
    syncItemToSupabase('tasks', oldTasks, newTasks);
  };

  const updateNotifications = (newNotifs: AppNotification[]) => {
    const oldNotifs = [...notifications];
    setNotifications(newNotifs);
    saveToStorage('notifications', newNotifs);
    syncItemToSupabase('notifications', oldNotifs, newNotifs);
  };

  const updateUsers = (newUsers: UserType[]) => {
    const oldUsers = [...users];
    setUsers(newUsers);
    saveToStorage('users', newUsers);
    syncItemToSupabase('users', oldUsers, newUsers);
  };

  const updateAppName = (name: string) => {
    setAppName(name);
    saveToStorage('appName', name);
  };

  // Export full system backup snapshot
  const handleExportBackup = () => {
    return {
      version: "1.0",
      properties,
      tenants,
      payments,
      expenses,
      tasks,
      notifications,
      users,
      appName
    };
  };

  // Validate and restore system backup
  const handleImportBackup = (data: any): boolean => {
    if (!data || typeof data !== 'object') return false;
    
    // Check that primary tables are arrays if they are provided
    const primaryTables = ['properties', 'tenants', 'payments', 'expenses', 'tasks', 'users'];
    for (const table of primaryTables) {
      if (table in data && !Array.isArray(data[table])) {
        return false;
      }
    }

    // Set and save each collection to trigger storage writing
    if (data.properties) updateProperties(data.properties);
    if (data.tenants) updateTenants(data.tenants);
    if (data.payments) updatePayments(data.payments);
    if (data.expenses) updateExpenses(data.expenses);
    if (data.tasks) updateTasks(data.tasks);
    if (data.notifications) updateNotifications(data.notifications);
    if (data.users) {
      setUsers(data.users);
      saveToStorage('users', data.users);
    }
    if (data.appName) {
      setAppName(data.appName);
      saveToStorage('appName', data.appName);
    }

    return true;
  };

  // Factory reset to initial datasets
  const handleResetAllData = () => {
    // Clear all hms_ local storage items
    const keysToRemove = [
      'hms_properties', 'hms_tenants', 'hms_payments', 'hms_expenses', 
      'hms_tasks', 'hms_notifications', 'hms_users', 'hms_appName', 'hms_theme'
    ];
    keysToRemove.forEach(k => localStorage.removeItem(k));

    // Reset components live React states
    setProperties(INITIAL_PROPERTIES);
    setTenants(INITIAL_TENANTS);
    setPayments(INITIAL_PAYMENTS);
    setExpenses(INITIAL_EXPENSES.filter(e => (e.category as string) !== 'Maintenance' && (e.category as string) !== 'Cleaning'));
    setTasks(INITIAL_TASKS);
    setNotifications(INITIAL_NOTIFICATIONS);
    setUsers(INITIAL_USERS);
    setAppName('HMS GuryoMaamul');
  };

  // Helper Toast trigger
  const triggerToast = (msg: string, type: 'info' | 'success' = 'info') => {
    setToastMessage(msg);
    setToastType(type);
    setTimeout(() => {
      setToastMessage(null);
    }, 4500);
  };

  // Role Swapper alert
  const initiateRoleChange = (role: UserRole) => {
    if (role === currentRole) return;
    setPendingRole(role);
    setPasswordInput('');
    setPasswordError(null);
    setShowPasswordState(false);
    setIncorrectAttempts(0);
    setShowHintText(false);
    
    // Clear recovery states
    setRecoveryStep('none');
    setRecoveryChannel(null);
    setRecoveryCode('');
    setVerificationInput('');
    setRecoveryError(null);
    setNewResetPassword('');
    setConfirmResetPassword('');
    setShowResetPasswordState(false);
    setShowConfirmResetPasswordState(false);
    
    // Find users of this role to pre-select
    const usersForRole = users.filter(u => u.role === role);
    if (usersForRole.length > 0) {
      setSelectedUserId(usersForRole[0].id);
    } else {
      setSelectedUserId('');
    }
  };

  const handleRoleChange = (role: UserRole) => {
    setCurrentRole(role);
    setIsSidebarOpen(false);
    
    // Auto shift tabs if restricted
    if (role === 'Tenant') {
      if (activeTab === 'properties' || activeTab === 'expenses' || activeTab === 'reports' || activeTab === 'settings') {
        setActiveTab('dashboard');
      }
    } else if (role === 'Manager') {
      if (activeTab === 'settings') {
        setActiveTab('dashboard');
      }
    }

    const selectedUserObj = users.find(u => u.id === selectedUserId);
    const welcomeName = selectedUserObj ? selectedUserObj.name : (role === 'Tenant' ? 'Ahmed Yasin' : 'Mohamed Abdi');
    const roleString = role === 'Admin' ? 'Admin' : role === 'Manager' ? (currentLanguage === 'so' ? 'Maareeye' : 'Manager') : (currentLanguage === 'so' ? 'Kirayste' : 'Tenant');
    
    const text = currentLanguage === 'so'
      ? `Doorka waa la beddelay: ${roleString} (${welcomeName}).`
      : `Permission level loaded: ${roleString} (${welcomeName}).`;
    
    triggerToast(text, 'success');
  };

  const confirmRoleChange = () => {
    if (!pendingRole) return;
    
    // Find the selected user
    const userToAuth = users.find(u => u.id === selectedUserId);
    if (!userToAuth) {
      setPasswordError(currentLanguage === 'so' ? 'Fadlan dooro isticmaale sax ah!' : 'Please select a valid user!');
      return;
    }
    
    // Check password
    if (userToAuth.password !== passwordInput) {
      setIncorrectAttempts(prev => prev + 1);
      setPasswordError(currentLanguage === 'so' ? 'Maftuuxa (Erayga sirta ah) waa khalad!' : 'Incorrect password!');
      return;
    }
    
    if (userToAuth.twoFactorEnabled) {
      // Generate a mock 6-digit verification code
      const code = Math.floor(100000 + Math.random() * 900000).toString();
      setTwoFactorCode(code);
      setTwoFactorInput('');
      setTwoFactorError(null);
      setIsTwoFactorVerifying(true);
      setTwoFactorSending(true);

      // Send real SMS notification
      sendNotification({
        type: 'SMS',
        to: userToAuth.phone || '',
        message: currentLanguage === 'so'
          ? `Sharmake HMS: Koodhkaaga 2FA xaqiijinta waa ${code}. Wuxuu dhacaa 5 daqiiqo gudahood.`
          : `Sharmake HMS: Your 2FA verification code is ${code}. Expires in 5 minutes.`,
      }).then(sent => {
        setTwoFactorSending(false);
        triggerToast(
          currentLanguage === 'so'
            ? `Koodhka xaqiijinta waxaa ${sent ? 'si dhabta ah' : '(simulation)'} loo diray ${userToAuth.phone}.`
            : `2FA code ${sent ? 'sent' : 'simulated'} to ${userToAuth.phone}. ${!sent ? `(Code: ${code})` : ''}`,
          'success'
        );
      });
      return;
    }
    
    handleRoleChange(pendingRole);
    setPendingRole(null);
    setPasswordInput('');
    setPasswordError(null);
    setSelectedUserId('');
    setIncorrectAttempts(0);
    setShowHintText(false);
  };

  const confirmTwoFactorAuth = () => {
    if (!pendingRole) return;
    
    if (twoFactorInput !== twoFactorCode) {
      setTwoFactorError(
        currentLanguage === 'so'
          ? 'Koodhka SMS 2FA ee aad gelisay waa khaldan yahay!'
          : 'The SMS 2FA code you entered is incorrect!'
      );
      return;
    }

    handleRoleChange(pendingRole);
    setPendingRole(null);
    setPasswordInput('');
    setPasswordError(null);
    setSelectedUserId('');
    setIncorrectAttempts(0);
    setShowHintText(false);
    setIsTwoFactorVerifying(false);
    setTwoFactorCode('');
    setTwoFactorInput('');
    setTwoFactorError(null);
  };

  const handleBiometricAuthenticate = async (userId: string) => {
    const userToAuth = users.find(u => u.id === userId);
    if (!userToAuth || !userToAuth.biometricEnabled) return;

    setIsBiometricAuthenticating(true);
    setBiometricAuthState('scanning');
    setBiometricError(null);

    try {
      if (webAuthnSupported && hasPasskeyRegistered(userId)) {
        // Real WebAuthn authentication
        await authenticatePasskey({ userHandle: userId });
      } else {
        // Simulated 2-second scan (WebAuthn not enrolled or unsupported)
        await new Promise(res => setTimeout(res, 2000));
      }

      setBiometricAuthState('success');
      setTimeout(() => {
        handleRoleChange(userToAuth.role);
        setPendingRole(null);
        setPasswordInput('');
        setPasswordError(null);
        setSelectedUserId('');
        setIsBiometricAuthenticating(false);
        setBiometricAuthState('idle');
        setBiometricError(null);
      }, 1000);
    } catch (err: any) {
      setBiometricAuthState('failed');
      setBiometricError(err.message || 'Biometric authentication failed.');
      setTimeout(() => {
        setIsBiometricAuthenticating(false);
        setBiometricAuthState('idle');
      }, 2500);
    }
  };

  // Helper methods to mask user contact info for high fidelity feel
  const maskEmail = (email?: string) => {
    if (!email) return '***@hms.com';
    const parts = email.split('@');
    if (parts.length < 2) return '***@hms.com';
    const [local, domain] = parts;
    if (local.length <= 2) return `${local}***@${domain}`;
    return `${local.slice(0, 2)}***${local.slice(-1)}@${domain}`;
  };

  const maskPhone = (phone?: string) => {
    if (!phone) return '+252 61 *** ****';
    const clean = phone.trim();
    if (clean.length <= 6) return '***-***';
    return `${clean.slice(0, 4)} ${clean.slice(4, 6)} *** ${clean.slice(-4)}`;
  };

  // Password Recovery Handlers
  const handleStartRecovery = () => {
    const user = users.find(u => u.id === selectedUserId);
    if (!user) {
      setPasswordError(currentLanguage === 'so' ? 'Fadlan dooro isticmaale sax ah!' : 'Please select a valid user!');
      return;
    }
    setRecoveryStep('channel');
    setRecoveryError(null);
  };

  const handleSendRecoveryCode = (channel: 'email' | 'sms') => {
    setRecoveryChannel(channel);
    setRecoveryStep('sending');
    setRecoveryError(null);
    
    // Generate a 6-digit verification code
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    setRecoveryCode(code);
    
    setTimeout(() => {
      setRecoveryStep('sent');
      const user = users.find(u => u.id === selectedUserId);
      const userContact = channel === 'email' ? (user?.email || '') : (user?.phone || '');
      const toastMsg = currentLanguage === 'so' 
        ? `Koodka dib u habaynta waxaa loo diray (${channel.toUpperCase()}): ${userContact}`
        : `Recovery code sent via ${channel.toUpperCase()} to ${userContact}`;
      triggerToast(toastMsg, 'success');
    }, 1500);
  };

  const handleVerifyRecoveryCode = () => {
    if (!verificationInput || verificationInput.trim() !== recoveryCode) {
      setRecoveryError(currentLanguage === 'so' ? 'Koodhka aad gelisay waa khaldan yahay!' : 'The verification code you entered is incorrect!');
      return;
    }
    setRecoveryStep('resetting');
    setRecoveryError(null);
  };

  const handleResetPasswordConfirm = () => {
    const isMinLength = newResetPassword.length >= 6;
    const hasUppercase = /[A-Z]/.test(newResetPassword);
    const hasDigit = /[0-9]/.test(newResetPassword);
    const hasSpecial = /[!@#$%^&*(),.?":{}|<>_+\-=\[\]]/.test(newResetPassword);

    if (!isMinLength) {
      setRecoveryError(currentLanguage === 'so' ? 'Furaha sirta ah waa inuu ugu yaraan ka koobnaado 6 xaraf!' : 'Password must be at least 6 characters long!');
      return;
    }
    if (!hasUppercase) {
      setRecoveryError(currentLanguage === 'so' ? 'Furaha sirta ah waa inuu ku jiro ugu yaraan hal xaraf oo weyn (A-Z)!' : 'Password must contain at least one uppercase letter (A-Z)!');
      return;
    }
    if (!hasDigit) {
      setRecoveryError(currentLanguage === 'so' ? 'Furaha sirta ah waa inuu ku jiro ugu yaraan hal lambar (0-9)!' : 'Password must contain at least one digit (0-9)!');
      return;
    }
    if (!hasSpecial) {
      setRecoveryError(currentLanguage === 'so' ? 'Furaha sirta ah waa inuu ku jiro ugu yaraan hal astaamo gaar ah (tusaale: !@#$%)!' : 'Password must contain at least one special character (e.g., !@#$%)!');
      return;
    }
    if (newResetPassword !== confirmResetPassword) {
      setRecoveryError(currentLanguage === 'so' ? 'Fureyaasha sirta ah isma laha!' : 'Passwords do not match!');
      return;
    }

    // Update user password in React state and Storage
    const updatedUsers = users.map(u => {
      if (u.id === selectedUserId) {
        return { ...u, password: newResetPassword };
      }
      return u;
    });

    setUsers(updatedUsers);
    saveToStorage('users', updatedUsers);
    
    setRecoveryStep('success');
    setRecoveryError(null);
    
    triggerToast(
      currentLanguage === 'so' ? 'Furaha sirta ah si guul leh ayaa loo beddelay!' : 'Password reset successfully!',
      'success'
    );
  };

  const handleBackToLoginWithNewPassword = () => {
    // Pre-fill login input with the newly reset password
    setPasswordInput(newResetPassword);
    
    // Clear recovery states
    setRecoveryStep('none');
    setRecoveryChannel(null);
    setRecoveryCode('');
    setVerificationInput('');
    setRecoveryError(null);
    setNewResetPassword('');
    setConfirmResetPassword('');
    setShowResetPasswordState(false);
    setShowConfirmResetPasswordState(false);
  };

  // ----------------------------------------------------
  // COLLECTION OPERATIONS & Handlers
  // ----------------------------------------------------

  // Properties operations
  const handleAddProperty = (prop: Property) => {
    updateProperties([prop, ...properties]);
    triggerToast(currentLanguage === 'en' ? 'Property added successfully!' : 'Guriga si guul leh ayaa loo diiwangeliyey!', 'success');

    // Generate system notification
    const newNotif: AppNotification = {
      id: generateId('notif'),
      title: currentLanguage === 'en' ? 'New Property Registered' : 'Guri Cusub oo la Diiwaangeliyey',
      message: `${prop.name} (${prop.type}) located at ${prop.location} has been added to the system.`,
      date: new Date().toISOString().split('T')[0],
      read: false,
      type: 'info'
    };
    updateNotifications([newNotif, ...notifications]);
  };

  const handleEditProperty = (editedProp: Property) => {
    const updated = properties.map(p => p.id === editedProp.id ? editedProp : p);
    updateProperties(updated);
    triggerToast(currentLanguage === 'en' ? 'Property updated!' : 'Guriga waa la cusboonaysiiyey!', 'success');
  };

  const handleDeleteProperty = (id: string) => {
    const updated = properties.filter(p => p.id !== id);
    updateProperties(updated);
    triggerToast(currentLanguage === 'en' ? 'Property deleted!' : 'Guriga waa la tirtiray!', 'info');
  };

  // Tenants operations
  const handleAddTenant = (tenant: Tenant) => {
    updateTenants([tenant, ...tenants]);
  };

  const handleEditTenant = (edited: Tenant) => {
    const updated = tenants.map(t => t.id === edited.id ? edited : t);
    updateTenants(updated);
  };

  const handleDeleteTenant = (id: string) => {
    const updated = tenants.filter(t => t.id !== id);
    updateTenants(updated);
  };

  // Rent / Billing operations
  const handleAddPayment = (pay: Payment) => {
    updatePayments([pay, ...payments]);
    triggerToast(currentLanguage === 'en' ? 'Rent payment recorded!' : 'Lacagta kirada si guul leh ayaa loo qoray!', 'success');

    // Create notifications array to batch them
    const newNotifs: AppNotification[] = [];

    // Add general record notification
    const mainNotif: AppNotification = {
      id: generateId('notif'),
      title: currentLanguage === 'en' ? 'Rent Recorded' : 'Kiro la Bixiyey',
      message: `${pay.tenantName} paid ${pay.amount} for ${pay.propertyName} (${pay.billingMonth}).`,
      date: new Date().toISOString().split('T')[0],
      read: false,
      type: 'success'
    };
    newNotifs.push(mainNotif);

    // If bill is created as Pending or Overdue, send automated SMS/Email alerts
    if (pay.status === 'Pending' || pay.status === 'Overdue') {
      const alertType = pay.status === 'Overdue' ? 'Overdue Alert' : 'New Rent Invoice Alert';
      const alertMsg = currentLanguage === 'en'
        ? `[Auto Alert] SMS & Email dispatched to ${pay.tenantName}: Rent of $${pay.amount} for ${pay.propertyName} is ${pay.status.toLowerCase()}. Please pay promptly.`
        : `[Ogeysiis Toos ah] SMS & Email loo diray ${pay.tenantName}: Kirada Guriga ${pay.propertyName} oo dhan $${pay.amount} bishaan ${pay.billingMonth} waa ${pay.status === 'Pending' ? 'diyaar' : 'dib-u-dhac'}.`;
      
      const alertNotif: AppNotification = {
        id: generateId('notif'),
        title: currentLanguage === 'en' ? `Auto-Alert Sent (${pay.status})` : `Ogeysiis Toos ah oo la Diray`,
        message: alertMsg,
        date: new Date().toISOString().split('T')[0],
        read: false,
        type: 'info'
      };
      newNotifs.push(alertNotif);
    }

    updateNotifications([...newNotifs, ...notifications]);
  };

  const handleUpdatePaymentStatus = (id: string, status: PaymentStatus) => {
    const originalPayment = payments.find(p => p.id === id);
    const updated = payments.map(p => p.id === id ? { ...p, status } : p);
    updatePayments(updated);
    triggerToast(currentLanguage === 'en' ? 'Payment status updated!' : 'Heerka bixinta waa la baddelay!', 'success');

    const newNotifs: AppNotification[] = [];

    // General status change notification
    const changeNotif: AppNotification = {
      id: generateId('notif'),
      title: currentLanguage === 'en' ? 'Payment Status Updated' : 'Heerka Bixinta la Cusboonaysiiyey',
      message: `${originalPayment?.tenantName} - Invoice ${originalPayment?.invoiceNumber} is now ${status}.`,
      date: new Date().toISOString().split('T')[0],
      read: false,
      type: status === 'Paid' ? 'success' : status === 'Pending' ? 'warning' : 'alert'
    };
    newNotifs.push(changeNotif);

    // Auto alert transmission if updated to Overdue
    if (status === 'Overdue' && originalPayment) {
      const alertMsg = currentLanguage === 'en'
        ? `[Auto Overdue Alert] Urgent SMS/Email sent to ${originalPayment.tenantName}: Rent bill ${originalPayment.invoiceNumber} of $${originalPayment.amount} is overdue!`
        : `[Ogeysiis Degdeg ah] SMS & Email ogeysiis ah ayaa loo diray ${originalPayment.tenantName}: Biilka kirada ee ${originalPayment.invoiceNumber} oo dhan $${originalPayment.amount} wuu dib u dhacay!`;

      const alertNotif: AppNotification = {
        id: generateId('notif'),
        title: currentLanguage === 'en' ? 'Urgent Overdue Alert Sent' : 'Ogeysiis Degdeg ah oo la Diray',
        message: alertMsg,
        date: new Date().toISOString().split('T')[0],
        read: false,
        type: 'alert'
      };
      newNotifs.push(alertNotif);
    }

    updateNotifications([...newNotifs, ...notifications]);
  };

  const handleDeletePayment = (id: string) => {
    const updated = payments.filter(p => p.id !== id);
    updatePayments(updated);
    triggerToast(currentLanguage === 'en' ? 'Payment invoice removed!' : 'Invois-ka waa la tirtiray!', 'info');
  };

  const handleAddPayments = (newPayments: Payment[]) => {
    updatePayments([...newPayments, ...payments]);
    triggerToast(currentLanguage === 'en' ? `Successfully generated ${newPayments.length} pending rent bills!` : `Si guul leh loo soo saaray ${newPayments.length} biilal kireed oo dhiman!`, 'success');
    
    const newNotif: AppNotification = {
      id: generateId('notif'),
      title: currentLanguage === 'en' ? 'Batch Billing Cycle Completed' : 'Dufcadda Biilasha waa la Soo Saaray',
      message: `Generated ${newPayments.length} pending billing invoices for this cycle.`,
      date: new Date().toISOString().split('T')[0],
      read: false,
      type: 'success'
    };
    updateNotifications([newNotif, ...notifications]);
  };

  // Expenses operations
  const handleAddExpense = (exp: Expense) => {
    updateExpenses([exp, ...expenses]);
    triggerToast(currentLanguage === 'en' ? 'Expense logged successfully!' : 'Kharashka si guul leh ayaa loo qoray!', 'success');

    // Add notification
    const newNotif: AppNotification = {
      id: generateId('notif'),
      title: currentLanguage === 'en' ? 'New Expense Logged' : 'Kharash Cusub oo la Diiwaangeliyey',
      message: `Logged $${exp.amount} for ${exp.category} at ${exp.propertyName}.`,
      date: new Date().toISOString().split('T')[0],
      read: false,
      type: 'warning'
    };
    updateNotifications([newNotif, ...notifications]);
  };

  const handleDeleteExpense = (id: string) => {
    const updated = expenses.filter(e => e.id !== id);
    updateExpenses(updated);
    triggerToast(currentLanguage === 'en' ? 'Expense removed!' : 'Kharashka waa la tirtiray!', 'info');
  };

  // Tasks & Maintenance operations
  const handleAddTask = (task: MaintenanceTask) => {
    updateTasks([task, ...tasks]);
    triggerToast(currentLanguage === 'en' ? 'Maintenance task scheduled!' : 'Hawsha dayactirka waa la qorsheeyey!', 'success');

    // Add notification
    const newNotif: AppNotification = {
      id: generateId('notif'),
      title: currentLanguage === 'en' ? 'New Maintenance Scheduled' : 'Dayactir Cusub',
      message: `${task.title} has been assigned to ${task.assignedToName} at ${task.propertyName}.`,
      date: new Date().toISOString().split('T')[0],
      read: false,
      type: 'info'
    };
    updateNotifications([newNotif, ...notifications]);
  };

  const handleUpdateTask = (updatedTask: MaintenanceTask) => {
    const updated = tasks.map(t => t.id === updatedTask.id ? updatedTask : t);
    updateTasks(updated);
    triggerToast(
      currentLanguage === 'en' ? 'Maintenance task details updated!' : 'Faahfaahinta hawsha dayactirka waa la cusboonaysiiyey!',
      'success'
    );
  };

  const handleUpdateTaskStatus = (id: string, status: TaskStatus) => {
    const task = tasks.find(t => t.id === id);
    const updated = tasks.map(t => t.id === id ? { ...t, status } : t);
    updateTasks(updated);
    triggerToast(currentLanguage === 'en' ? `Task status: ${status}!` : `Heerka hawshu waa: ${status}!`, 'success');

    if (task) {
      const newNotif: AppNotification = {
        id: generateId('notif'),
        title: currentLanguage === 'en' ? 'Task Status Updated' : 'Heerka Hawsha la Cusboonaysiiyey',
        message: currentLanguage === 'en' 
          ? `Task "${task.title}" at ${task.propertyName} is now "${status}".`
          : `Hawsha "${task.title}" ee ${task.propertyName} hadda waa "${status === 'Completed' ? 'La Dhamaystiray' : status === 'In Progress' ? 'Gacanta Baa Lagu Hayaa' : 'Waa Sugaysaa'}".`,
        date: new Date().toISOString().split('T')[0],
        read: false,
        type: status === 'Completed' ? 'success' : 'info'
      };
      updateNotifications([newNotif, ...notifications]);
    }
  };

  const handleUpdateTaskPriority = (id: string, priority: TaskPriority) => {
    const updated = tasks.map(t => t.id === id ? { ...t, priority } : t);
    updateTasks(updated);
    triggerToast(currentLanguage === 'en' ? 'Priority updated!' : 'Ahmiyadda waa la baddelay!', 'success');
  };

  const handleDeleteTask = (id: string) => {
    const updated = tasks.filter(t => t.id !== id);
    updateTasks(updated);
    triggerToast(currentLanguage === 'en' ? 'Task deleted!' : 'Hawsha waa la tirtiray!', 'info');
  };

  // Notification cleanups
  const handleMarkAllNotificationsRead = () => {
    const updated = notifications.map(notif => ({ ...notif, read: true }));
    updateNotifications(updated);
    triggerToast(currentLanguage === 'en' ? 'All notifications read' : 'Dhammaan ogeysiisyada waa la akhriyey', 'info');
  };

  // Render correct child component based on Active Tab
  const renderTabContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return (
          <Dashboard
            currentLanguage={currentLanguage}
            currentRole={currentRole}
            properties={properties}
            tenants={tenants}
            payments={payments}
            expenses={expenses}
            tasks={tasks}
            notifications={notifications}
            setActiveTab={setActiveTab}
            openModal={(type) => {
              if (type === 'invoice') setActiveTab('rent');
              if (type === 'expense') setActiveTab('expenses');
              if (type === 'task') setActiveTab('tasks');
            }}
            onAddPayment={handleAddPayment}
            onAddExpense={handleAddExpense}
            onAddTask={handleAddTask}
            systemUsers={INITIAL_USERS}
          />
        );
      case 'properties':
        if (currentRole === 'Tenant') return <div className="p-8 text-center text-rose-600 font-bold">{TRANSLATIONS[currentLanguage].tenantNoAccess}</div>;
        return (
          <PropertiesPage
            currentLanguage={currentLanguage}
            currentRole={currentRole}
            properties={properties}
            tenants={tenants}
            tasks={tasks}
            onAddProperty={handleAddProperty}
            onEditProperty={handleEditProperty}
            onDeleteProperty={handleDeleteProperty}
            onAddNotification={(notif) => updateNotifications([notif, ...notifications])}
            triggerToast={triggerToast}
          />
        );
      case 'tenants':
        return (
          <TenantsPage
            currentLanguage={currentLanguage}
            currentRole={currentRole}
            tenants={tenants}
            properties={properties}
            onAddTenant={handleAddTenant}
            onEditTenant={handleEditTenant}
            onDeleteTenant={handleDeleteTenant}
            onAddNotification={(notif) => updateNotifications([notif, ...notifications])}
            triggerToast={triggerToast}
          />
        );
      case 'rent':
        return (
          <RentPage
            currentLanguage={currentLanguage}
            currentRole={currentRole}
            payments={payments}
            tenants={tenants}
            properties={properties}
            onAddPayment={handleAddPayment}
            onAddPayments={handleAddPayments}
            onUpdatePaymentStatus={handleUpdatePaymentStatus}
            onDeletePayment={handleDeletePayment}
          />
        );
      case 'expenses':
        if (currentRole === 'Tenant') return <div className="p-8 text-center text-rose-600 font-bold">{TRANSLATIONS[currentLanguage].tenantNoAccess}</div>;
        return (
          <ExpensesPage
            currentLanguage={currentLanguage}
            currentRole={currentRole}
            expenses={expenses}
            properties={properties}
            onAddExpense={handleAddExpense}
            onDeleteExpense={handleDeleteExpense}
          />
        );
      case 'tasks':
        return (
          <TasksPage
            currentLanguage={currentLanguage}
            currentRole={currentRole}
            tasks={tasks}
            properties={properties}
            systemUsers={users}
            onAddTask={handleAddTask}
            onUpdateTask={handleUpdateTask}
            onUpdateTaskStatus={handleUpdateTaskStatus}
            onUpdateTaskPriority={handleUpdateTaskPriority}
            onDeleteTask={handleDeleteTask}
            triggerToast={triggerToast}
          />
        );
      case 'calendar':
        return (
          <CalendarView
            currentLanguage={currentLanguage}
            currentRole={currentRole}
            tasks={tasks}
            payments={payments}
          />
        );
      case 'reports':
        if (currentRole === 'Tenant') return <div className="p-8 text-center text-rose-600 font-bold">{TRANSLATIONS[currentLanguage].tenantNoAccess}</div>;
        return (
          <ReportsPage
            currentLanguage={currentLanguage}
            currentRole={currentRole}
            payments={payments}
            expenses={expenses}
            properties={properties}
            triggerToast={triggerToast}
          />
        );

      case 'games':
        if (currentRole === 'Tenant') {
          return (
            <div className="p-8 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-xs max-w-2xl mx-auto space-y-4 my-8">
              <div className="w-16 h-16 bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 rounded-full flex items-center justify-center mx-auto border border-red-100 dark:border-red-900/30">
                <AlertTriangle className="h-8 w-8" />
              </div>
              <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100">
                {currentLanguage === 'so' ? 'Gelitaanka Waa Reebban Yahay' : 'Access Denied'}
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {currentLanguage === 'so' 
                  ? 'Qaybtan ciyaaraha iyo maamulka garoonka Salaxa waxaa oggolaansho u leh oo keliya Maamulayaasha (Admin) iyo Maareeyayaasha (Manager).'
                  : 'This games and Salaxa Arena management section is accessible only by Admins and Managers.'}
              </p>
            </div>
          );
        }
        return (
          <GamesPage
            currentLanguage={currentLanguage}
            currentRole={currentRole}
            properties={properties}
            onUpdateProperties={updateProperties}
            triggerToast={triggerToast}
          />
        );

      case 'settings':
        if (currentRole !== 'Admin') {
          return (
            <div className="p-8 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-xs max-w-2xl mx-auto space-y-4 my-8">
              <div className="w-16 h-16 bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 rounded-full flex items-center justify-center mx-auto border border-red-100 dark:border-red-900/30">
                <AlertTriangle className="h-8 w-8" />
              </div>
              <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100">
                {currentLanguage === 'so' ? 'Gelitaanka Waa Reebban Yahay' : 'Access Denied'}
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {currentLanguage === 'so' 
                  ? 'Qaybta habaynta iyo koobiyeynta xogta waxaa oggolaansho u leh oo keliya Maamulayaasha ugu sareeya (Admin).'
                  : 'Only administrators with the Admin role can access the configuration, user database, and backup section.'}
              </p>
            </div>
          );
        }
        return (
          <SettingsPage
            currentLanguage={currentLanguage}
            currentRole={currentRole}
            users={users}
            onUpdateUsers={updateUsers}
            onExportData={handleExportBackup}
            onImportData={handleImportBackup}
            onResetData={handleResetAllData}
            triggerToast={triggerToast}
            theme={theme}
            onToggleTheme={toggleTheme}
            appName={appName}
            onUpdateAppName={updateAppName}
          />
        );
      default:
        return <div className="p-8">Page Not Found</div>;
    }
  };

  const t = TRANSLATIONS[currentLanguage];

  return (
    <div className="flex bg-slate-50 min-h-screen text-slate-800 antialiased" id="hms-root-layout">
      {/* Sidebar Navigation */}
      <Sidebar
        currentLanguage={currentLanguage}
        currentRole={currentRole}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        isOpen={isSidebarOpen}
        setIsOpen={setIsSidebarOpen}
        appName={appName}
      />

      {/* Main Content Pane */}
      <div className="flex-1 flex flex-col min-w-0">
        
        {/* Top Header */}
        <header className="h-16 bg-white border-b border-slate-100 px-6 flex items-center justify-between sticky top-0 z-30 no-print shadow-xs" id="app-header">
          
          {/* Logo representation on mobile, or padding spacing */}
          <div className="flex items-center gap-3 md:pl-0 pl-12">
            <span className="hidden md:flex text-xs font-mono font-bold bg-indigo-50 text-indigo-700 px-2.5 py-1 rounded-full uppercase">
              HMS Workspace
            </span>
            {isSyncing && (
              <span className="flex items-center gap-1.5 text-xs text-indigo-600 font-semibold animate-pulse">
                <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
                {currentLanguage === 'so' ? 'Wala isku dubaridayaa...' : 'Syncing...'}
              </span>
            )}
          </div>

          {/* Quick controls group */}
          <div className="flex items-center gap-4">
            
            {/* Language Switcher */}
            <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-lg border border-slate-200">
              <Languages className="h-4 w-4 text-slate-500 ml-1" />
              <button
                onClick={() => setCurrentLanguage('en')}
                className={`px-2.5 py-1 text-xs font-bold rounded-md transition cursor-pointer
                  ${currentLanguage === 'en' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
              >
                EN
              </button>
              <button
                onClick={() => setCurrentLanguage('so')}
                className={`px-2.5 py-1 text-xs font-bold rounded-md transition cursor-pointer
                  ${currentLanguage === 'so' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
              >
                SO
              </button>
            </div>

            {/* Theme Toggle Button */}
            <button
              onClick={toggleTheme}
              className="p-1.5 bg-slate-100 rounded-lg border border-slate-200 hover:bg-slate-200 text-slate-500 hover:text-slate-700 transition cursor-pointer flex items-center justify-center shrink-0"
              title={currentLanguage === 'so' ? 'Badal qaabka habeenka/maalinta' : 'Switch between Dark and Light mode'}
              id="global-theme-toggle"
            >
              {theme === 'light' ? (
                <Moon className="h-4.5 w-4.5 text-indigo-600" />
              ) : (
                <Sun className="h-4.5 w-4.5 text-amber-500 animate-spin-slow" />
              )}
            </button>

            {/* Role Swapper Dropdown (Testing panel element) */}
            <div className="flex flex-col items-stretch bg-indigo-50/50 p-1.5 rounded-lg border border-indigo-100 max-w-[170px]">
              <motion.div 
                key={currentRole}
                initial={{ scale: 0.9, opacity: 0.8 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 500, damping: 15 }}
                className="flex items-center gap-1.5 w-full pl-1"
              >
                {currentRole === 'Admin' ? (
                  <Shield className="h-3.5 w-3.5 text-indigo-600 flex-shrink-0 animate-pulse" />
                ) : currentRole === 'Manager' ? (
                  <Briefcase className="h-3.5 w-3.5 text-indigo-600 flex-shrink-0" />
                ) : (
                  <User className="h-3.5 w-3.5 text-indigo-600 flex-shrink-0" />
                )}
                <select
                  value={currentRole}
                  onChange={(e) => initiateRoleChange(e.target.value as UserRole)}
                  className="text-xs font-bold text-indigo-800 bg-transparent focus:outline-hidden cursor-pointer w-full"
                  id="role-swapper-dropdown"
                >
                  <option value="Admin">Admin</option>
                  <option value="Manager">Manager</option>
                  <option value="Tenant">Tenant</option>
                </select>
              </motion.div>
              
              {/* Dynamic Permissions Helper Text */}
              <motion.div 
                key={`${currentRole}-${currentLanguage}`}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, ease: "easeOut" }}
                className="text-[9px] text-indigo-600/90 font-medium leading-normal mt-1 border-t border-indigo-100/60 pt-1"
              >
                {currentRole === 'Admin' ? (
                  currentLanguage === 'so' ? 'Admin: Wuxuu xakameyn karaa guryaha, kiraystayaasha, biilasha & warbixinada.' : 'Admin: Full access to manage properties, tenants, rents, expenses, and reports.'
                ) : currentRole === 'Manager' ? (
                  currentLanguage === 'so' ? 'Manager: Wuxuu arki karaa warbixinada, guryaha, iyo kharashyada.' : 'Manager: Access to properties, expenses, tasks, and financial summaries.'
                ) : (
                  currentLanguage === 'so' ? 'Tenant: Kaliya wuxuu arki karaa xogtiisa gaarka ah iyo biilashiisa.' : 'Tenant: Read-only access to rent payments, invoices, and assigned tasks.'
                )}
              </motion.div>
            </div>

            {/* Quick Notification indicator count */}
            <div className="relative group">
              <button 
                onClick={handleMarkAllNotificationsRead}
                className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-500 hover:text-slate-700 transition relative cursor-pointer"
                title={t.markAllRead}
              >
                <Bell className="h-5 w-5" />
                {notifications.some(n => !n.read) && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-rose-500 rounded-full animate-pulse" />
                )}
              </button>
            </div>

            {/* User Profile display */}
            <div className="flex items-center gap-2 border-l border-slate-200 pl-4">
              <div className="h-8.5 w-8.5 rounded-full bg-indigo-600 text-white flex items-center justify-center font-bold text-xs shadow-md shadow-indigo-600/10">
                {currentRole === 'Tenant' ? 'AY' : 'MA'}
              </div>
              <div className="hidden lg:block text-left">
                <p className="text-xs font-bold leading-none text-slate-800">
                  {currentRole === 'Tenant' ? 'Ahmed Yasin' : 'Mohamed Abdi'}
                </p>
                <p className="text-[10px] font-mono text-slate-400 mt-0.5 uppercase tracking-wider">{currentRole}</p>
              </div>
            </div>

          </div>
        </header>

        {/* Dynamic Toast banner notifications */}
        {toastMessage && (
          <div className="fixed bottom-6 right-6 z-50 animate-bounce no-print" id="toast-banner">
            <div className={`p-4 rounded-xl shadow-lg border flex items-center gap-3 max-w-sm
              ${toastType === 'success' 
                ? 'bg-emerald-50 border-emerald-100 text-emerald-800 shadow-emerald-500/10' 
                : 'bg-indigo-50 border-indigo-100 text-indigo-800 shadow-indigo-500/10'}`}
            >
              {toastType === 'success' ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />
              ) : (
                <Info className="h-5 w-5 text-indigo-500 shrink-0" />
              )}
              <p className="text-xs font-semibold leading-normal">{toastMessage}</p>
              <button onClick={() => setToastMessage(null)} className="p-0.5 hover:bg-black/5 rounded-full">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Main interactive page panel */}
        <main className="flex-1 p-6 overflow-y-auto max-w-7xl w-full mx-auto" id="main-content-area">
          {renderTabContent()}
        </main>

        {/* Role Change Confirmation Modal */}
        {pendingRole && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-[9999] no-print">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="bg-white rounded-xl shadow-2xl border border-slate-100 max-w-md w-full overflow-hidden"
              id="role-confirmation-modal"
            >
              <div className="p-6">
                {isBiometricAuthenticating ? (
                  <div className="py-12 flex flex-col items-center justify-center text-center space-y-6">
                    <div className="relative w-20 h-20 flex items-center justify-center">
                      <Loader2 className="h-20 w-20 animate-spin text-indigo-400 absolute opacity-35" />
                      <div className="p-4 bg-indigo-50 text-indigo-600 rounded-full animate-pulse flex items-center justify-center">
                        <Fingerprint className="h-10 w-10" />
                      </div>
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-800">
                        {biometricAuthState === 'scanning' 
                          ? (currentLanguage === 'so' ? 'Faro-baaris Amni ah...' : 'Scanning Fingerprint Sensor...') 
                          : (currentLanguage === 'so' ? 'Aqoonsiga waa lagu guuleystay!' : 'Biometric Verified Successfully!')}
                      </h4>
                      <p className="text-xs text-slate-400 mt-1.5">
                        {biometricAuthState === 'scanning'
                          ? (currentLanguage === 'so' ? 'Fadlan saar fartaada akhristaha' : 'Place registered finger on sensor')
                          : (currentLanguage === 'so' ? 'Ku soo galaya nidaamka...' : 'Signing in to permission level...')}
                      </p>
                    </div>
                  </div>
                ) : isTwoFactorVerifying ? (
                  <div className="space-y-4 text-left">
                    <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                      <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
                        <Smartphone className="h-5 w-5 animate-pulse" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">
                          {currentLanguage === 'so' ? 'SMS Labo-Geeri (2FA) Xaqiijin' : 'SMS Two-Factor Authentication'}
                        </h3>
                        <p className="text-[11px] text-slate-400">
                          {currentLanguage === 'so' ? 'Talaabada xaqiijinta labaad ee amniga' : 'Second-step security verification'}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-3.5">
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {currentLanguage === 'so' 
                          ? `Koodh xaqiijin ah oo ka kooban 6 xaraf ayaa loo diray taleefankaaga: ${
                              users.find(u => u.id === selectedUserId)?.phone || '—'
                            }.`
                          : `A 6-digit verification code has been sent to your registered phone: ${
                              users.find(u => u.id === selectedUserId)?.phone || '—'
                            }.`}
                      </p>

                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-700 block">
                          {currentLanguage === 'so' ? 'Geli Koodhka SMS:' : 'Enter 6-Digit SMS Code:'}
                        </label>
                        <div className="relative">
                          <input
                            type="text"
                            maxLength={6}
                            value={twoFactorInput}
                            onChange={(e) => {
                              setTwoFactorInput(e.target.value.replace(/\D/g, ''));
                              setTwoFactorError(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                confirmTwoFactorAuth();
                              }
                            }}
                            placeholder="e.g. 123456"
                            className="w-full text-xs font-mono tracking-widest text-center font-bold text-slate-800 bg-white border border-slate-200 rounded-lg py-3 focus:outline-hidden focus:border-indigo-500"
                            autoFocus
                          />
                        </div>
                      </div>

                      {twoFactorSending && (
                        <div className="flex items-center justify-center gap-2 text-[10px] text-indigo-600 font-medium py-1 animate-pulse">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>
                            {currentLanguage === 'so' ? 'Koodhka ayaa loo soo dirayaa taleefankaaga...' : 'Delivering SMS verification code...'}
                          </span>
                        </div>
                      )}

                      {!twoFactorSending && (
                        <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                          <span>{currentLanguage === 'so' ? 'Maanad helin koodhka?' : 'Didn\'t receive the code?'}</span>
                          <button
                            type="button"
                            onClick={() => {
                              const userToAuth = users.find(u => u.id === selectedUserId);
                              if (userToAuth) {
                                setTwoFactorSending(true);
                                setTwoFactorError(null);
                                const code = Math.floor(100000 + Math.random() * 900000).toString();
                                setTwoFactorCode(code);
                                setTimeout(() => {
                                  setTwoFactorSending(false);
                                  triggerToast(
                                    currentLanguage === 'so'
                                      ? `SMS 2FA: Koodhka xaqiijinta cusub waxaa loo diray taleefankaaga: ${userToAuth.phone || '—'}. (Koodhka cusub waa ${code})`
                                      : `SMS 2FA: A new verification code was sent to: ${userToAuth.phone || '—'}. (Code: ${code})`,
                                    'success'
                                  );
                                }, 1200);
                              }
                            }}
                            className="font-bold text-indigo-600 hover:underline cursor-pointer"
                          >
                            {currentLanguage === 'so' ? 'Dib u dir SMS' : 'Resend Code'}
                          </button>
                        </div>
                      )}

                      {twoFactorError && (
                        <div className="p-2.5 bg-red-50 text-red-700 text-xs font-medium rounded-lg border border-red-100 flex items-center gap-2">
                          <span className="w-1.5 h-1.5 bg-red-600 rounded-full" />
                          {twoFactorError}
                        </div>
                      )}
                    </div>
                  </div>
                ) : recoveryStep === 'none' ? (
                  <>
                    {/* Header with Icon */}
                    <div className="flex items-start gap-4">
                      <div className="p-3 bg-amber-50 rounded-lg text-amber-600 shrink-0">
                        <AlertTriangle className="h-6 w-6" />
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-slate-900">
                          {currentLanguage === 'so' ? 'Xaqiiji Bedelaada Doorka' : 'Confirm Role Switch'}
                        </h3>
                        <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                          {currentLanguage === 'so' 
                            ? `Ma hubtaa inaad rabto inaad u badasho heerka doorkaaga ${pendingRole === 'Admin' ? 'Admin' : pendingRole === 'Manager' ? 'Manager' : 'Tenant'}?` 
                            : `Are you sure you want to change your permission level to ${pendingRole}?`}
                        </p>
                      </div>
                    </div>

                    {/* Role Specific Details Box */}
                    <div className="mt-4 p-4 bg-slate-50 rounded-lg border border-slate-100">
                      <p className="text-xs font-semibold text-slate-700">
                        {currentLanguage === 'so' ? 'Isbeddelka Awoodaha:' : 'Impacted Capabilities:'}
                      </p>
                      <ul className="mt-2 space-y-1.5 text-[11px] text-slate-600 list-disc list-inside">
                        {pendingRole === 'Admin' && (
                          currentLanguage === 'so' ? (
                            <>
                              <li>Awood buuxda oo maamul oo dhamaystiran.</li>
                              <li>Wax ka baddelka, diiwaangelinta & tirtiridda guryaha.</li>
                              <li>Soo saarista iyo daabacaada warbixinada maaliyada.</li>
                            </>
                          ) : (
                            <>
                              <li>Full administrative authority.</li>
                              <li>Add, edit, and delete properties, tenants, and logs.</li>
                              <li>Generate and export financial analytics files.</li>
                            </>
                          )
                        )}
                        {pendingRole === 'Manager' && (
                          currentLanguage === 'so' ? (
                            <>
                              <li>Maareynta guryaha, kharashyada, iyo hawlaha.</li>
                              <li>Ma laha awood tirtiris xogta muhiimka ah si looga fogaado khalad.</li>
                              <li>Maamulidda canshuuraadka iyo kiraystayaasha.</li>
                            </>
                          ) : (
                            <>
                              <li>Read-write access to properties and maintenance.</li>
                              <li>Delete privileges are restricted to protect integrity.</li>
                              <li>Manage tenants and log operating expenses.</li>
                            </>
                          )
                        )}
                        {pendingRole === 'Tenant' && (
                          currentLanguage === 'so' ? (
                            <>
                              <li>Akhris kaliya (Read-only) ee biilasha kirada.</li>
                              <li>Eegista qolalka iyo hawlaha loo xil-saaray.</li>
                              <li>Warbixinada iyo diiwaangelinta guryaha ma heli karo.</li>
                            </>
                          ) : (
                            <>
                              <li>Read-only view of rental payments and leases.</li>
                              <li>Track assigned maintenance tickets and update status.</li>
                              <li>No visibility over overall financial report databases.</li>
                            </>
                          )
                        )}
                      </ul>
                    </div>

                    {/* User Credentials Check Form */}
                    <div className="mt-4 pt-4 border-t border-slate-100 space-y-4 text-left">
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-700 block">
                          {currentLanguage === 'so' ? 'Dooro Koontada Isticmaalaha:' : 'Select User Account:'}
                        </label>
                        <select
                          value={selectedUserId}
                          onChange={(e) => {
                            setSelectedUserId(e.target.value);
                            setPasswordError(null);
                          }}
                          className="w-full text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg p-2.5 focus:outline-hidden focus:border-indigo-500 cursor-pointer"
                        >
                          {users.filter(u => u.role === pendingRole).map(u => (
                            <option key={u.id} value={u.id}>
                              {u.name} ({u.email})
                            </option>
                          ))}
                          {users.filter(u => u.role === pendingRole).length === 0 && (
                            <option value="">
                              {currentLanguage === 'so' ? 'Ma jiro isticmaale loo diiwangeliyey doorkan' : 'No user registered for this role'}
                            </option>
                          )}
                        </select>
                      </div>

                      {/* Biometric quick-access if enabled */}
                      {selectedUserId && users.find(u => u.id === selectedUserId)?.biometricEnabled && (
                        <div className={`bg-indigo-50/50 p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
                          biometricAuthState === 'failed'
                            ? 'border-rose-200 bg-rose-50'
                            : biometricAuthState === 'success'
                            ? 'border-emerald-200 bg-emerald-50'
                            : 'border-indigo-100/50'
                        }`}>
                          <div className="flex items-center gap-2.5">
                            <div className={`p-2 rounded-lg text-white ${
                              biometricAuthState === 'failed' ? 'bg-rose-600' :
                              biometricAuthState === 'success' ? 'bg-emerald-600' : 'bg-indigo-600'
                            }`}>
                              <Fingerprint className="h-4 w-4" />
                            </div>
                            <div>
                              <p className="text-xs font-bold text-slate-900 leading-tight">
                                {biometricAuthState === 'failed'
                                  ? (currentLanguage === 'so' ? 'Far-baaridu waa ku guul-dareysatay' : 'Biometric Failed')
                                  : biometricAuthState === 'success'
                                  ? (currentLanguage === 'so' ? 'Waa la xaqiijiyey!' : 'Verified!')
                                  : (currentLanguage === 'so' ? 'Faro-baaris Amni ah' : 'Secure Biometric Login')}
                              </p>
                              <p className="text-[10px] font-medium mt-0.5 text-slate-500">
                                {biometricAuthState === 'failed' && biometricError
                                  ? biometricError
                                  : webAuthnSupported && hasPasskeyRegistered(selectedUserId)
                                  ? (currentLanguage === 'so' ? 'Passkey waa diyaar – biometric ku gal' : 'Passkey enrolled – tap to authenticate')
                                  : (currentLanguage === 'so' ? 'Simulation mode – aan WebAuthn la diiwangelinin' : 'Simulation mode – no passkey enrolled yet')}
                              </p>
                            </div>
                          </div>
                          <div className="flex gap-2 shrink-0">
                            {webAuthnSupported && !hasPasskeyRegistered(selectedUserId) && (
                              <button
                                type="button"
                                onClick={async () => {
                                  const u = users.find(x => x.id === selectedUserId);
                                  if (!u) return;
                                  try {
                                    await registerPasskey({ userId: u.id, userName: u.email, userDisplayName: u.name });
                                    triggerToast(currentLanguage === 'so' ? 'Passkey si guul leh ayaa loo diiwangeliyey!' : 'Passkey registered successfully!', 'success');
                                  } catch (err: any) {
                                    triggerToast(err.message || 'Passkey registration failed', 'info');
                                  }
                                }}
                                className="px-2.5 py-1.5 bg-slate-700 hover:bg-slate-800 text-white text-[10px] font-bold rounded-lg transition flex items-center gap-1 cursor-pointer"
                              >
                                + {currentLanguage === 'so' ? 'Diiwaangeli' : 'Register'}
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={isBiometricAuthenticating}
                              onClick={() => handleBiometricAuthenticate(selectedUserId)}
                              className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-[10px] font-bold rounded-lg shadow-sm hover:shadow-indigo-100 transition flex items-center gap-1.5 cursor-pointer"
                            >
                              <Fingerprint className={`h-3.5 w-3.5 ${biometricAuthState === 'scanning' ? 'animate-pulse' : ''}`} />
                              {biometricAuthState === 'scanning'
                                ? (currentLanguage === 'so' ? 'Scanning...' : 'Scanning...')
                                : (currentLanguage === 'so' ? 'Geli Farta' : 'Use Biometric')}
                            </button>
                          </div>
                        </div>
                      )}

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-bold text-slate-700 block">
                            {currentLanguage === 'so' ? 'Geli Erayga Sirta ah (Password):' : 'Enter Password:'}
                          </label>
                          {users.filter(u => u.role === pendingRole).length > 0 && selectedUserId && (
                            <button
                              type="button"
                              onClick={handleStartRecovery}
                              className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                            >
                              {currentLanguage === 'so' ? 'Ma ilowday furaha?' : 'Forgot Password?'}
                            </button>
                          )}
                        </div>
                        <div className="relative">
                          <input
                            type={showPasswordState ? 'text' : 'password'}
                            value={passwordInput}
                            onChange={(e) => {
                              setPasswordInput(e.target.value);
                              setPasswordError(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                confirmRoleChange();
                              }
                            }}
                            placeholder={currentLanguage === 'so' ? 'Maftuuxa / Erayga sirta ah' : 'Enter account password'}
                            className="w-full text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg pl-3 pr-10 py-2.5 focus:outline-hidden focus:border-indigo-500"
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={() => setShowPasswordState(!showPasswordState)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition"
                          >
                            {showPasswordState ? (
                              <EyeOff className="h-4 w-4" />
                            ) : (
                              <Eye className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      {passwordError && (
                        <div className="space-y-2">
                          <div className="p-2.5 bg-red-50 text-red-700 text-xs font-medium rounded-lg border border-red-100 flex items-center gap-2">
                            <span className="w-1.5 h-1.5 bg-red-600 rounded-full" />
                            {passwordError}
                          </div>
                          
                          {incorrectAttempts >= 3 && users.find(u => u.id === selectedUserId)?.passwordHint && (
                            <div className="p-2.5 bg-amber-50 border border-amber-100 rounded-lg text-xs space-y-1.5">
                              <div className="flex items-center justify-between">
                                <span className="font-semibold text-amber-800">
                                  {currentLanguage === 'so' ? 'Miyaad u baahan tahay Tilmaam?' : 'Forgot Password / Need a Hint?'}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setShowHintText(!showHintText)}
                                  className="text-[10px] font-bold text-indigo-600 hover:underline cursor-pointer"
                                >
                                  {showHintText 
                                    ? (currentLanguage === 'so' ? 'Qari' : 'Hide Hint') 
                                    : (currentLanguage === 'so' ? 'Muuji' : 'Show Hint')}
                                </button>
                              </div>
                              
                              {showHintText && (
                                <p className="text-[11px] text-amber-700 leading-normal font-medium bg-white/50 p-2 rounded-md border border-amber-100/50">
                                  💡 {users.find(u => u.id === selectedUserId)?.passwordHint}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="space-y-4 text-left">
                    {/* Recovery flow header */}
                    <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                      <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
                        <Shield className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">
                          {currentLanguage === 'so' ? 'Soo Ceshada Furaha Sirta ah' : 'Secure Password Recovery'}
                        </h3>
                        <p className="text-[11px] text-slate-400">
                          {currentLanguage === 'so' ? 'Nidaamka xaqiijinta labada gees' : 'Multi-channel identity verification'}
                        </p>
                      </div>
                    </div>

                    {/* Step Content */}
                    {recoveryStep === 'channel' && (
                      <div className="space-y-3">
                        <p className="text-xs text-slate-600 leading-relaxed">
                          {currentLanguage === 'so' 
                            ? `Dooro halka laguugu soo dirayo koodka xaqiijinta si loo beddelo furaha sirta ah ee ${users.find(u => u.id === selectedUserId)?.name || ''}:`
                            : `Choose how you want to receive your temporary verification code for ${users.find(u => u.id === selectedUserId)?.name || ''}:`}
                        </p>
                        
                        <div className="grid grid-cols-1 gap-2.5 mt-2">
                          {/* Email Option */}
                          <button
                            type="button"
                            onClick={() => handleSendRecoveryCode('email')}
                            className="flex items-center gap-3.5 p-3.5 rounded-xl border border-slate-200 hover:border-indigo-500 hover:bg-indigo-50/20 text-left transition cursor-pointer group"
                          >
                            <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-lg group-hover:bg-indigo-100 transition">
                              <Mail className="h-4.5 w-4.5" />
                            </div>
                            <div>
                              <p className="text-xs font-bold text-slate-800">
                                {currentLanguage === 'so' ? 'Ku hel Email' : 'Send via Email Address'}
                              </p>
                              <p className="text-[10px] text-slate-400 font-mono mt-0.5">
                                {maskEmail(users.find(u => u.id === selectedUserId)?.email)}
                              </p>
                            </div>
                          </button>

                          {/* SMS Option */}
                          <button
                            type="button"
                            onClick={() => handleSendRecoveryCode('sms')}
                            className="flex items-center gap-3.5 p-3.5 rounded-xl border border-slate-200 hover:border-indigo-500 hover:bg-indigo-50/20 text-left transition cursor-pointer group"
                          >
                            <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-lg group-hover:bg-indigo-100 transition">
                              <Smartphone className="h-4.5 w-4.5" />
                            </div>
                            <div>
                              <p className="text-xs font-bold text-slate-800">
                                {currentLanguage === 'so' ? 'Ku hel SMS (Taleefan)' : 'Send via SMS Text Message'}
                              </p>
                              <p className="text-[10px] text-slate-400 font-mono mt-0.5">
                                {maskPhone(users.find(u => u.id === selectedUserId)?.phone)}
                              </p>
                            </div>
                          </button>
                        </div>
                      </div>
                    )}

                    {recoveryStep === 'sending' && (
                      <div className="py-8 flex flex-col items-center justify-center text-center space-y-3">
                        <div className="w-12 h-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                        <div>
                          <p className="text-xs font-bold text-slate-800">
                            {currentLanguage === 'so' ? 'Koodhka ayaa loo dirayaa...' : 'Generating secure code...'}
                          </p>
                          <p className="text-[11px] text-slate-400 mt-1">
                            {currentLanguage === 'so' ? 'Fadlan sug dhowr ilbiriqsi' : 'Simulating network transmission...'}
                          </p>
                        </div>
                      </div>
                    )}

                    {recoveryStep === 'sent' && (
                      <div className="space-y-4">
                        {/* Live device notification simulator */}
                        <div className="bg-slate-950 text-slate-100 p-4 rounded-xl shadow-inner border border-slate-800 font-sans space-y-2.5 relative overflow-hidden">
                          <div className="absolute top-0 right-0 px-2 py-0.5 bg-indigo-600 text-[8px] font-mono rounded-bl uppercase tracking-widest font-bold text-white">
                            {currentLanguage === 'so' ? 'Qalabka ku-dayashada' : 'Simulated Device'}
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                            <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider font-mono">
                              {recoveryChannel === 'sms' ? (currentLanguage === 'so' ? 'SMS cusub' : 'Incoming SMS') : (currentLanguage === 'so' ? 'Email cusub' : 'New Email Received')}
                            </span>
                          </div>
                          <div className="flex gap-3 bg-white/5 p-3 rounded-lg border border-white/10">
                            {recoveryChannel === 'sms' ? (
                              <Smartphone className="h-5 w-5 text-indigo-400 shrink-0 mt-0.5" />
                            ) : (
                              <Mail className="h-5 w-5 text-indigo-400 shrink-0 mt-0.5" />
                            )}
                            <div className="text-xs">
                              <p className="font-bold text-white leading-none">
                                {recoveryChannel === 'sms' ? 'HMS-Alerts' : 'security@hms.com'}
                              </p>
                              <p className="text-slate-300 mt-1.5 leading-relaxed font-medium select-all">
                                {recoveryChannel === 'sms' ? (
                                  currentLanguage === 'so' 
                                    ? `Koodhkaaga xaqiijinta ee GuryoMaamul waa ${recoveryCode}. Fadlan ha la wadaagin qofna.`
                                    : `Your GuryoMaamul verification code is ${recoveryCode}. Please do not share this code with anyone.`
                                ) : (
                                  currentLanguage === 'so'
                                    ? `Maamulka Guryaha: Adeegso koodkan dib-u-dejinta: ${recoveryCode} si aad u bedesho furahaaga.`
                                    : `HMS Recovery: Use reset code: ${recoveryCode} to change your system password.`
                                )}
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* Input code form */}
                        <div className="space-y-1.5">
                          <label className="text-xs font-bold text-slate-700 block">
                            {currentLanguage === 'so' ? 'Geli Koodka Xaqiijinta (6 Lambar):' : 'Enter 6-Digit Verification Code:'}
                          </label>
                          <input
                            type="text"
                            maxLength={6}
                            value={verificationInput}
                            onChange={(e) => {
                              setVerificationInput(e.target.value.replace(/\D/g, ''));
                              setRecoveryError(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                handleVerifyRecoveryCode();
                              }
                            }}
                            placeholder="------"
                            className="w-full text-center text-lg font-bold tracking-[0.5em] text-slate-800 bg-white border border-slate-200 rounded-lg p-2.5 focus:outline-hidden focus:border-indigo-500"
                            autoFocus
                          />
                        </div>

                        {recoveryError && (
                          <div className="p-2.5 bg-red-50 text-red-700 text-xs font-medium rounded-lg border border-red-100 flex items-center gap-2">
                            <span className="w-1.5 h-1.5 bg-red-600 rounded-full" />
                            {recoveryError}
                          </div>
                        )}
                      </div>
                    )}

                    {recoveryStep === 'resetting' && (
                      <div className="space-y-3">
                        <p className="text-xs text-slate-500 leading-relaxed mb-1">
                          {currentLanguage === 'so' 
                            ? 'Fadlan dooro fure cusub oo adag oo ammaan ah.'
                            : 'Please choose a strong and secure new password.'}
                        </p>
                        
                        <div className="space-y-3">
                          {/* New Password */}
                          <div className="space-y-1.5">
                            <label className="text-xs font-bold text-slate-700 block">
                              {currentLanguage === 'so' ? 'Furaha Cusub:' : 'New Password:'}
                            </label>
                            <div className="relative">
                              <input
                                type={showResetPasswordState ? 'text' : 'password'}
                                value={newResetPassword}
                                onChange={(e) => {
                                  setNewResetPassword(e.target.value);
                                  setRecoveryError(null);
                                }}
                                placeholder={currentLanguage === 'so' ? 'Ugu yaraan 6 xaraf' : 'Minimum 6 characters'}
                                className="w-full text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg pl-3 pr-10 py-2.5 focus:outline-hidden focus:border-indigo-500"
                                autoFocus
                              />
                              <button
                                type="button"
                                onClick={() => setShowResetPasswordState(!showResetPasswordState)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition"
                              >
                                {showResetPasswordState ? (
                                  <EyeOff className="h-4 w-4" />
                                ) : (
                                  <Eye className="h-4 w-4" />
                                )}
                              </button>
                            </div>

                            {/* Visual Strength Meter */}
                            {newResetPassword && (() => {
                              const strength = calculatePasswordEntropy(newResetPassword);
                              return (
                                <div className="mt-2.5 p-3 bg-slate-50 border border-slate-200/60 rounded-xl space-y-2 animate-fade-in">
                                  <div className="flex items-center justify-between">
                                    <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider">
                                      {currentLanguage === 'so' ? 'Awoodda Furaha:' : 'Password Strength:'}
                                    </span>
                                    <div className="flex items-center gap-1.5">
                                      <span className={`text-xs font-extrabold uppercase ${strength.colorClass}`}>
                                        {currentLanguage === 'so' ? strength.somaliLabel : strength.label}
                                      </span>
                                      <span className="text-[10px] text-slate-400 font-mono">
                                        ({strength.entropy} bits)
                                      </span>
                                    </div>
                                  </div>
                                  
                                  {/* Multi-segment/Continuous Visual Bar */}
                                  <div className="grid grid-cols-5 gap-1">
                                    {[1, 2, 3, 4, 5].map((i) => {
                                      const isActive = strength.score >= i;
                                      return (
                                        <div
                                          key={i}
                                          className={`h-1.5 rounded-sm transition-all duration-300 ${
                                            isActive ? strength.bgClass : 'bg-slate-200'
                                          }`}
                                        />
                                      );
                                    })}
                                  </div>

                                  {/* Educational Tip / Crack Time */}
                                  <div className="flex items-start gap-1.5 text-[10px] text-slate-500 leading-snug animate-pulse">
                                    <Sparkles className="h-3.5 w-3.5 text-indigo-500 shrink-0 mt-0.5" />
                                    <span>
                                      {currentLanguage === 'so' 
                                        ? `Eentrobi (${strength.entropy} bits). ${
                                            strength.score >= 4 
                                              ? 'Waa fure sir ah oo aad u xoogan oo adag in la jabsado!' 
                                              : 'Kudar xarfo waaweyn, tirooyin iyo calaamado si aad u xoojiso.'
                                          }`
                                        : `Entropy (${strength.entropy} bits). ${
                                            strength.score >= 4 
                                              ? 'Extremely secure and very hard to brute-force!' 
                                              : 'Mix uppercase, numbers, and symbols to boost complexity.'
                                          }`}
                                    </span>
                                  </div>
                                </div>
                              );
                            })()}

                            {/* Password requirements visual indicator */}
                            <div className="mt-2.5 p-3 bg-slate-50 border border-slate-200/60 rounded-xl space-y-1.5 text-[11px]">
                              <p className="font-bold text-slate-500 mb-1">
                                {currentLanguage === 'so' ? 'Shuruudaha Furaha Sirta ah:' : 'Password Requirements:'}
                              </p>
                              
                              {/* Min Length */}
                              <div className="flex items-center gap-2">
                                <span className={`w-1.5 h-1.5 rounded-full ${newResetPassword.length >= 6 ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                                <span className={newResetPassword.length >= 6 ? 'text-emerald-700 font-semibold' : 'text-slate-500'}>
                                  {currentLanguage === 'so' ? 'Ugu yaraan 6 xaraf' : 'At least 6 characters'}
                                </span>
                              </div>

                              {/* Uppercase */}
                              <div className="flex items-center gap-2">
                                <span className={`w-1.5 h-1.5 rounded-full ${/[A-Z]/.test(newResetPassword) ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                                <span className={/[A-Z]/.test(newResetPassword) ? 'text-emerald-700 font-semibold' : 'text-slate-500'}>
                                  {currentLanguage === 'so' ? 'Ugu yaraan hal xaraf oo weyn (A-Z)' : 'At least one uppercase letter (A-Z)'}
                                </span>
                              </div>

                              {/* Digit */}
                              <div className="flex items-center gap-2">
                                <span className={`w-1.5 h-1.5 rounded-full ${/[0-9]/.test(newResetPassword) ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                                <span className={/[0-9]/.test(newResetPassword) ? 'text-emerald-700 font-semibold' : 'text-slate-500'}>
                                  {currentLanguage === 'so' ? 'Ugu yaraan hal lambar (0-9)' : 'At least one digit (0-9)'}
                                </span>
                              </div>

                              {/* Special Char */}
                              <div className="flex items-center gap-2">
                                <span className={`w-1.5 h-1.5 rounded-full ${/[!@#$%^&*(),.?":{}|<>_+\-=\[\]]/.test(newResetPassword) ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                                <span className={/[!@#$%^&*(),.?":{}|<>_+\-=\[\]]/.test(newResetPassword) ? 'text-emerald-700 font-semibold' : 'text-slate-500'}>
                                  {currentLanguage === 'so' ? 'Ugu yaraan hal astaamo gaar ah (tusaale: !@#$%)' : 'At least one special character (e.g. !@#$%)'}
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Confirm Password */}
                          <div className="space-y-1.5">
                            <label className="text-xs font-bold text-slate-700 block">
                              {currentLanguage === 'so' ? 'Xaqiiji Furaha Cusub:' : 'Confirm New Password:'}
                            </label>
                            <div className="relative">
                              <input
                                type={showConfirmResetPasswordState ? 'text' : 'password'}
                                value={confirmResetPassword}
                                onChange={(e) => {
                                  setConfirmResetPassword(e.target.value);
                                  setRecoveryError(null);
                                }}
                                placeholder={currentLanguage === 'so' ? 'Ku celi furaha' : 'Repeat password'}
                                className="w-full text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg pl-3 pr-10 py-2.5 focus:outline-hidden focus:border-indigo-500"
                              />
                              <button
                                type="button"
                                onClick={() => setShowConfirmResetPasswordState(!showConfirmResetPasswordState)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition"
                              >
                                {showConfirmResetPasswordState ? (
                                  <EyeOff className="h-4 w-4" />
                                ) : (
                                  <Eye className="h-4 w-4" />
                                )}
                              </button>
                            </div>
                          </div>
                        </div>

                        {recoveryError && (
                          <div className="p-2.5 bg-red-50 text-red-700 text-xs font-medium rounded-lg border border-red-100 flex items-center gap-2">
                            <span className="w-1.5 h-1.5 bg-red-600 rounded-full" />
                            {recoveryError}
                          </div>
                        )}
                      </div>
                    )}

                    {recoveryStep === 'success' && (
                      <div className="py-6 flex flex-col items-center justify-center text-center space-y-4">
                        <div className="w-14 h-14 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center border border-emerald-100 animate-bounce">
                          <CheckCircle2 className="h-8 w-8" />
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-slate-800">
                            {currentLanguage === 'so' ? 'Furaha Waa La Beddelay!' : 'Password Reset Successfully!'}
                          </h4>
                          <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                            {currentLanguage === 'so'
                              ? 'Furahaaga cusub hadda waa la kaydiyey. Waxaad haysataa fursad aad si toos ah ugu gasho adigoo adeegsanaya furahaaga cusub.'
                              : 'Your new password is now active and stored securely. You can now use it to instantly sign in.'}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Action Buttons Footer */}
              <div className="bg-slate-50 px-6 py-4 flex items-center justify-end gap-3 border-t border-slate-100">
                {isTwoFactorVerifying ? (
                  <>
                    <button
                      onClick={() => {
                        setIsTwoFactorVerifying(false);
                        setTwoFactorCode('');
                        setTwoFactorInput('');
                        setTwoFactorError(null);
                      }}
                      className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 bg-white border border-slate-200 rounded-lg shadow-xs hover:bg-slate-50 transition cursor-pointer"
                    >
                      {currentLanguage === 'so' ? 'Ku Noqo' : 'Back'}
                    </button>
                    <button
                      onClick={confirmTwoFactorAuth}
                      disabled={twoFactorSending}
                      className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs hover:shadow-indigo-100 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {currentLanguage === 'so' ? 'Xaqiiji Koodhka' : 'Verify & Complete'}
                    </button>
                  </>
                ) : recoveryStep === 'none' ? (
                  <>
                    <button
                      onClick={cancelRoleChange}
                      className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 bg-white border border-slate-200 rounded-lg shadow-xs hover:bg-slate-50 transition cursor-pointer"
                    >
                      {currentLanguage === 'so' ? 'Iska daa' : 'Cancel'}
                    </button>
                    <button
                      onClick={confirmRoleChange}
                      className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs hover:shadow-indigo-100 transition cursor-pointer"
                    >
                      {currentLanguage === 'so' ? 'Xaqiiji & Soo gal' : 'Verify & Log In'}
                    </button>
                  </>
                ) : (
                  <>
                    {recoveryStep === 'channel' && (
                      <button
                        type="button"
                        onClick={() => setRecoveryStep('none')}
                        className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 bg-white border border-slate-200 rounded-lg transition cursor-pointer flex items-center gap-1.5"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        {currentLanguage === 'so' ? 'Ku laabo' : 'Back to Login'}
                      </button>
                    )}
                    
                    {recoveryStep === 'sent' && (
                      <>
                        <button
                          type="button"
                          onClick={() => setRecoveryStep('channel')}
                          className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 bg-white border border-slate-200 rounded-lg transition cursor-pointer"
                        >
                          {currentLanguage === 'so' ? 'Dooro Qayb Kale' : 'Change Channel'}
                        </button>
                        <button
                          type="button"
                          onClick={handleVerifyRecoveryCode}
                          className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition cursor-pointer"
                        >
                          {currentLanguage === 'so' ? 'Xaqiiji Koodka' : 'Verify Code'}
                        </button>
                      </>
                    )}

                    {recoveryStep === 'resetting' && (
                      <>
                        <button
                          type="button"
                          onClick={() => setRecoveryStep('sent')}
                          className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 bg-white border border-slate-200 rounded-lg transition cursor-pointer"
                        >
                          {currentLanguage === 'so' ? 'Ku laabo koodka' : 'Back'}
                        </button>
                        <button
                          type="button"
                          onClick={handleResetPasswordConfirm}
                          className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition cursor-pointer"
                        >
                          {currentLanguage === 'so' ? 'Kaydi Furaha' : 'Save Password'}
                        </button>
                      </>
                    )}

                    {recoveryStep === 'success' && (
                      <button
                        type="button"
                        onClick={handleBackToLoginWithNewPassword}
                        className="px-5 py-2.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-md hover:shadow-emerald-100 transition cursor-pointer flex items-center gap-1.5"
                      >
                        <Check className="h-3.5 w-3.5" />
                        {currentLanguage === 'so' ? 'Soo gal adoo furahan adeegsanaya' : 'Log In with New Password'}
                      </button>
                    )}
                  </>
                )}
              </div>
            </motion.div>
          </div>
        )}
        
      </div>
    </div>
  );
}
