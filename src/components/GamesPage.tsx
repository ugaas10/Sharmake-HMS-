import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  Trophy, Clock, Users, CreditCard, QrCode, Shield, CheckCircle2,
  PlusCircle, Trash2, Edit3, Save, X, Star, Zap, Activity,
  BarChart3, Calendar, AlertTriangle, RefreshCw, ChevronRight,
  ChevronDown, ArrowRight, Play, Pause, StopCircle, TimerReset,
  ArrowUpRight, Wallet, Receipt, Ticket, Settings, Info,
  Monitor, Smartphone, Globe, Lock, Unlock, Eye, EyeOff,
  ScanLine, Package, Building2, TrendingUp, Download, Send
} from 'lucide-react';
import { Language } from '../translations';
import { Property, UserRole } from '../types';

// ─── Local Types ───────────────────────────────────────────────────────────
type SubSystemTab = 'schedule' | 'membership' | 'payments' | 'handover' | 'scoreboard' | 'ecosystem';

interface ScheduleSlot {
  id: string;
  time: string;
  defaultTeam: string;
  duration: string;
  status: 'Scheduled' | 'Playing' | 'Completed' | 'Cancelled';
  actualTeamName: string;
  isPaid: boolean;
}

interface Membership {
  id: string;
  name: string;
  team: string;
  tier: 'Elite' | 'Pro' | 'Basic';
  joinedDate: string;
  status: 'Active' | 'Inactive';
}

interface PaymentRecord {
  id: string;
  teamName: string;
  amount: number;
  timeSlot: string;
  date: string;
  type: 'Cash' | 'E-Wallet' | 'Zaad' | 'eDahab' | 'EvcPlus';
  status: 'Paid' | 'Pending';
}

// ─── Props ─────────────────────────────────────────────────────────────────
interface GamesPageProps {
  currentLanguage: Language;
  currentRole: UserRole;
  properties: Property[];
  onUpdateProperties: (props: Property[]) => void;
  triggerToast: (msg: string, type?: 'info' | 'success') => void;
}

function generateId(prefix = 'id') {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 9999)}`;
}

export default function GamesPage({
  currentLanguage,
  currentRole,
  properties,
  onUpdateProperties,
  triggerToast,
}: GamesPageProps) {
  const isSo = currentLanguage === 'so';

  // ─── Salaxa properties ────────────────────────────────────────────────
  const salaxaProperties = properties.filter(p => p.type === 'Salaxa');
  const [selectedSalaxaId, setSelectedSalaxaId] = useState<string>('');
  const selectedSalaxa = salaxaProperties.find(p => p.id === selectedSalaxaId) || salaxaProperties[0];

  useEffect(() => {
    if (salaxaProperties.length > 0 && !selectedSalaxaId) {
      setSelectedSalaxaId(salaxaProperties[0].id);
    }
  }, [salaxaProperties, selectedSalaxaId]);

  function isAdmin() {
    return currentRole === 'Admin';
  }

  // ─── Tab ──────────────────────────────────────────────────────────────
  const [activeSystemTab, setActiveSystemTab] = useState<SubSystemTab>('schedule');

  // Inline editing states
  const [editingRuleIndex, setEditingRuleIndex] = useState<number | null>(null);
  const [editingRuleText, setEditingRuleText] = useState<string>('');
  const [editingSlotId, setEditingSlotId] = useState<string | null>(null);
  const [editingSlotTeam, setEditingSlotTeam] = useState<string>('');

  // ─── Schedule Slots ───────────────────────────────────────────────────
  const [scheduleSlots, setScheduleSlots] = useState<ScheduleSlot[]>([
    { id: '1', time: '6:00 AM – 7:00 AM', defaultTeam: isSo ? 'Kooxda A' : 'Team A', duration: isSo ? '1 saac' : '1 hr', status: 'Scheduled', actualTeamName: '', isPaid: false },
    { id: '2', time: '7:00 AM – 8:00 AM', defaultTeam: isSo ? 'Kooxda B' : 'Team B', duration: isSo ? '1 saac' : '1 hr', status: 'Scheduled', actualTeamName: '', isPaid: false },
    { id: '3', time: '8:00 AM – 9:00 AM', defaultTeam: isSo ? 'Kooxda C' : 'Team C', duration: isSo ? '1 saac' : '1 hr', status: 'Scheduled', actualTeamName: '', isPaid: false },
    { id: '4', time: '4:00 PM – 5:00 PM', defaultTeam: isSo ? 'Kooxda D' : 'Team D', duration: isSo ? '1 saac' : '1 hr', status: 'Scheduled', actualTeamName: '', isPaid: false },
    { id: '5', time: '5:00 PM – 6:00 PM', defaultTeam: isSo ? 'Kooxda E' : 'Team E', duration: isSo ? '1 saac' : '1 hr', status: 'Scheduled', actualTeamName: '', isPaid: false },
    { id: '6', time: '6:00 PM – 7:00 PM', defaultTeam: isSo ? 'Kooxda F' : 'Team F', duration: isSo ? '1 saac' : '1 hr', status: 'Scheduled', actualTeamName: '', isPaid: false },
    { id: '7', time: '7:00 PM – 8:00 PM', defaultTeam: isSo ? 'Kooxda G' : 'Team G', duration: isSo ? '1 saac' : '1 hr', status: 'Scheduled', actualTeamName: '', isPaid: false },
    { id: '8', time: '8:00 PM – 9:00 PM', defaultTeam: isSo ? 'Kooxda H' : 'Team H', duration: isSo ? '1 saac' : '1 hr', status: 'Scheduled', actualTeamName: '', isPaid: false },
  ]);

  const [newSlotTime, setNewSlotTime] = useState('');
  const [newSlotTeam, setNewSlotTeam] = useState('');
  const [newSlotDuration, setNewSlotDuration] = useState(isSo ? '1 saac' : '1 hr');
  const [isAddSlotOpen, setIsAddSlotOpen] = useState(false);

  const [arenaRules, setArenaRules] = useState<string[]>([
    isSo ? 'Koox kasta waxay leedahay 1 saac oo ciyaar ah.' : 'Each team has exactly 1 hour of field time.',
    isSo ? 'Kooxdu waa inay timaaddaa 15 daqiiqo ka hor waqtigeeda si loo hubiyo xubnaha.' : 'Teams must arrive at least 15 minutes before their scheduled slot to prepare.',
    isSo ? 'Waqtiga oo dhaafa looma oggola haddii ay jirto koox kale oo sugaysa.' : 'No overtime play is permitted if there is another scheduled team waiting.',
    isSo ? 'Lacagta waa in la bixiyaa ka hor gelitaanka garoonka (EVC Plus ama Zaad).' : 'Rental fees must be fully settled prior to arena entry (EVC Plus or Zaad).'
  ]);
  const [newRuleText, setNewRuleText] = useState('');

  // Online Booking Form State
  const [bookingTime, setBookingTime] = useState('5:00 PM – 6:00 PM');
  const [bookingTeam, setBookingTeam] = useState('');
  const [bookingPhone, setBookingPhone] = useState('');
  const [bookingPaymentType, setBookingPaymentType] = useState<'Zaad' | 'eDahab' | 'Cash' | 'EvcPlus'>('EvcPlus');
  const [generatedQRValue, setGeneratedQRValue] = useState<string | null>(null);
  const [evcOtpStep, setEvcOtpStep] = useState(false);
  const [evcOtpCode, setEvcOtpCode] = useState('');

  // Membership
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberTeam, setNewMemberTeam] = useState('');
  const [newMemberTier, setNewMemberTier] = useState<'Elite' | 'Pro' | 'Basic'>('Pro');
  const [memberSearch, setMemberSearch] = useState('');

  const [selectedInvoice, setSelectedInvoice] = useState<PaymentRecord | null>(null);

  // Ecosystem Web/App simulation
  const [simulatedWebsiteBookingTime, setSimulatedWebsiteBookingTime] = useState('5:00 PM – 6:00 PM');
  const [simulatedWebsiteTeam, setSimulatedWebsiteTeam] = useState('');
  const [simulatedWebsitePhone, setSimulatedWebsitePhone] = useState('');
  const [simulatedWebsiteStep, setSimulatedWebsiteStep] = useState<'form' | 'otp' | 'success'>('form');
  const [simulatedOtpCode, setSimulatedOtpCode] = useState('');
  const [simulatedMobileTab, setSimulatedMobileTab] = useState<'home' | 'pass' | 'live'>('home');

  // QR Scanner
  const [qrScanInput, setQrScanInput] = useState('');
  const [scannedResult, setScannedResult] = useState<{ success: boolean; message: string } | null>(null);

  // Attendance
  const [attendanceRecords, setAttendanceRecords] = useState<Record<string, string[]>>({});
  const [tempPlayerName, setTempPlayerName] = useState('');
  const [attendanceSlot, setAttendanceSlot] = useState('');

  // Payments
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [payAmount, setPayAmount] = useState('25');
  const [payTeam, setPayTeam] = useState('');
  const [paySlot, setPaySlot] = useState('5:00 PM – 6:00 PM');
  const [payType, setPayType] = useState<'Cash' | 'E-Wallet' | 'Zaad' | 'eDahab' | 'EvcPlus'>('EvcPlus');

  // Handovers
  const [handovers, setHandovers] = useState<{ id: string; amount: number; phone: string; receiver: string; status: string; date: string }[]>([]);
  const [handoverAmount, setHandoverAmount] = useState('');
  const [handoverPhone, setHandoverPhone] = useState('');
  const [handoverReceiver, setHandoverReceiver] = useState(isSo ? 'Salaxa Corporate Main' : 'Salaxa Corporate Main');
  const [isHandoverModalOpen, setIsHandoverModalOpen] = useState(false);
  const [handoverStep, setHandoverStep] = useState<'form' | 'ussd' | 'processing' | 'success'>('form');
  const [handoverPin, setHandoverPin] = useState('');
  const [latestHandoverId, setLatestHandoverId] = useState('');

  const totalCashCollected = useMemo(() => {
    return payments
      .filter(p => p.type === 'Cash' && p.status === 'Paid')
      .reduce((acc, p) => acc + p.amount, 0);
  }, [payments]);

  const totalCashHandedOver = useMemo(() => {
    return handovers
      .filter(h => h.status === 'Completed')
      .reduce((acc, h) => acc + h.amount, 0);
  }, [handovers]);

  const netArenaCashAvailable = useMemo(() => {
    return Math.max(0, totalCashCollected - totalCashHandedOver);
  }, [totalCashCollected, totalCashHandedOver]);

  // Scoreboard
  const [activeScoreboard, setActiveScoreboard] = useState({
    homeTeam: '',
    awayTeam: '',
    homeScore: 0,
    awayScore: 0,
    timeLeft: 3600,
    isRunning: false,
    matchLogs: [] as { time: string; event: string; type: string }[]
  });

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    if (activeScoreboard.isRunning) {
      timer = setInterval(() => {
        setActiveScoreboard(prev => {
          if (prev.timeLeft <= 0) {
            clearInterval(timer!);
            return { ...prev, isRunning: false, timeLeft: 0 };
          }
          return { ...prev, timeLeft: prev.timeLeft - 1 };
        });
      }, 1000);
    }
    return () => { if (timer) clearInterval(timer); };
  }, [activeScoreboard.isRunning]);

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const logMatchEvent = (event: string, type: string) => {
    const elapsed = 3600 - activeScoreboard.timeLeft;
    const m = Math.floor(elapsed / 60).toString().padStart(2, '0');
    const s = (elapsed % 60).toString().padStart(2, '0');
    setActiveScoreboard(prev => ({
      ...prev,
      matchLogs: [{ time: `${m}:${s}`, event, type }, ...prev.matchLogs]
    }));
  };

  // ─── Actions ──────────────────────────────────────────────────────────

  const handleAddSlot = () => {
    if (!newSlotTime.trim() || !newSlotTeam.trim()) return;
    const slot: ScheduleSlot = {
      id: generateId('slot'),
      time: newSlotTime.trim(),
      defaultTeam: newSlotTeam.trim(),
      duration: newSlotDuration,
      status: 'Scheduled',
      actualTeamName: '',
      isPaid: false,
    };
    setScheduleSlots(prev => [...prev, slot]);
    setNewSlotTime('');
    setNewSlotTeam('');
    setIsAddSlotOpen(false);
    triggerToast(isSo ? 'Wakhtiga cusub waa lagu daray!' : 'New slot added!', 'success');
  };

  const handleDeleteSlot = (id: string) => {
    setScheduleSlots(prev => prev.filter(s => s.id !== id));
    triggerToast(isSo ? 'Wakhtiga waa la tirtirtay.' : 'Slot removed.', 'info');
  };

  const handleUpdateSlotStatus = (id: string, status: ScheduleSlot['status']) => {
    setScheduleSlots(prev => prev.map(s => s.id === id ? { ...s, status } : s));
  };

  const handleMarkPaid = (id: string) => {
    setScheduleSlots(prev => prev.map(s => s.id === id ? { ...s, isPaid: true } : s));
    triggerToast(isSo ? 'Lacagta waa la xaqiijiyey!' : 'Payment confirmed!', 'success');
  };

  const handleAddRule = () => {
    if (!newRuleText.trim()) return;
    setArenaRules(prev => [...prev, newRuleText.trim()]);
    setNewRuleText('');
  };

  const handleDeleteRule = (index: number) => {
    setArenaRules(prev => prev.filter((_, i) => i !== index));
  };

  const handleSaveRule = (index: number) => {
    if (!editingRuleText.trim()) return;
    setArenaRules(prev => prev.map((r, i) => i === index ? editingRuleText.trim() : r));
    setEditingRuleIndex(null);
    setEditingRuleText('');
  };

  const handleBookingSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingTeam.trim() || !bookingPhone.trim()) return;
    if (bookingPaymentType === 'EvcPlus') {
      const otp = Math.floor(100000 + Math.random() * 900000).toString();
      setEvcOtpCode(otp);
      setEvcOtpStep(true);
      triggerToast(isSo ? `EVC OTP: ${otp} (taleefankaaga)` : `EVC OTP sent: ${otp}`, 'info');
      return;
    }
    const qrVal = `SALAXA-BOOKING|${bookingTeam}|${bookingTime}|${bookingPhone}|${Date.now()}`;
    setGeneratedQRValue(qrVal);
    const slot = scheduleSlots.find(s => s.time === bookingTime);
    if (slot) {
      setScheduleSlots(prev => prev.map(s => s.id === slot.id ? { ...s, actualTeamName: bookingTeam, isPaid: true } : s));
    }
    triggerToast(isSo ? 'Dalabka waa la xaqiijiyey!' : 'Booking confirmed!', 'success');
  };

  const handleEvcOtpConfirm = () => {
    const qrVal = `SALAXA-BOOKING|${bookingTeam}|${bookingTime}|${bookingPhone}|${Date.now()}`;
    setGeneratedQRValue(qrVal);
    setEvcOtpStep(false);
    const slot = scheduleSlots.find(s => s.time === bookingTime);
    if (slot) {
      setScheduleSlots(prev => prev.map(s => s.id === slot.id ? { ...s, actualTeamName: bookingTeam, isPaid: true } : s));
    }
    triggerToast(isSo ? 'EVC Plus waa la xaqiijiyey!' : 'EVC Plus payment confirmed!', 'success');
  };

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemberName.trim() || !newMemberTeam.trim()) return;
    const m: Membership = {
      id: generateId('MEM'),
      name: newMemberName.trim(),
      team: newMemberTeam.trim(),
      tier: newMemberTier,
      joinedDate: new Date().toISOString().split('T')[0],
      status: 'Active',
    };
    setMemberships(prev => [m, ...prev]);
    setNewMemberName('');
    setNewMemberTeam('');
    triggerToast(isSo ? 'Xubin cusub waa lagu daray!' : 'New member added!', 'success');
  };

  const registerNewPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTeam.trim() || !payAmount) return;
    const p: PaymentRecord = {
      id: generateId('PAY'),
      teamName: payTeam.trim(),
      amount: parseFloat(payAmount),
      timeSlot: paySlot,
      date: new Date().toISOString().split('T')[0],
      type: payType as PaymentRecord['type'],
      status: 'Paid',
    };
    setPayments(prev => [p, ...prev]);
    const slot = scheduleSlots.find(s => s.time === paySlot);
    if (slot) setScheduleSlots(prev => prev.map(s => s.id === slot.id ? { ...s, isPaid: true, actualTeamName: payTeam.trim() } : s));
    setPayTeam('');
    triggerToast(isSo ? 'Lacagta waa la diiwaangaliyey!' : 'Payment registered!', 'success');
  };

  const handleHandoverSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!handoverAmount || !handoverPhone.trim()) return;
    setHandoverStep('ussd');
  };

  const handleHandoverConfirmPin = () => {
    if (!handoverPin.trim()) return;
    setHandoverStep('processing');
    setTimeout(() => {
      const id = generateId('HND');
      setLatestHandoverId(id);
      setHandovers(prev => [{
        id,
        amount: parseFloat(handoverAmount),
        phone: handoverPhone,
        receiver: handoverReceiver,
        status: 'Completed',
        date: new Date().toISOString().split('T')[0],
      }, ...prev]);
      setHandoverStep('success');
      triggerToast(isSo ? 'Xawaaladda waa lagu guuleystay!' : 'Handover completed!', 'success');
    }, 2000);
  };

  const handleQrScan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!qrScanInput.trim()) return;
    if (qrScanInput.startsWith('SALAXA-BOOKING|')) {
      const parts = qrScanInput.split('|');
      setScannedResult({ success: true, message: isSo ? `✅ Galitaanka waa la ansixiyey — Kooxda: ${parts[1]}, Wakhtiga: ${parts[2]}` : `✅ Entry approved — Team: ${parts[1]}, Slot: ${parts[2]}` });
    } else {
      setScannedResult({ success: false, message: isSo ? '❌ QR koodhka waa khalad ama wuu dhacay.' : '❌ Invalid or expired QR code.' });
    }
  };

  const handleAddAttendance = () => {
    if (!tempPlayerName.trim() || !attendanceSlot) return;
    setAttendanceRecords(prev => {
      const existing = prev[attendanceSlot] || [];
      if (existing.includes(tempPlayerName.trim())) return prev;
      return { ...prev, [attendanceSlot]: [...existing, tempPlayerName.trim()] };
    });
    setTempPlayerName('');
    triggerToast(isSo ? 'Ciyaaryahanka waa lagu daray!' : 'Player checked in!', 'success');
  };

  // Simulated website booking
  const handleSimWebsiteBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!simulatedWebsiteTeam.trim() || !simulatedWebsitePhone.trim()) return;
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    setSimulatedOtpCode(otp);
    setSimulatedWebsiteStep('otp');
    triggerToast(isSo ? `OTP koodhka: ${otp}` : `OTP code sent: ${otp}`, 'info');
  };

  const handleSimWebsiteOtpConfirm = () => {
    setSimulatedWebsiteStep('success');
    triggerToast(isSo ? 'Dalabka websiteka waa la xaqiijiyey!' : 'Website booking confirmed!', 'success');
  };

  // Property teams management
  const handleAddTeamToProperty = (propertyId: string, teamName: string) => {
    const prop = properties.find(p => p.id === propertyId);
    if (!prop) return;
    const existing = prop.teams || [];
    if (existing.includes(teamName.trim())) {
      triggerToast(isSo ? `Kooxda "${teamName.trim()}" mar hore ayay diiwaangashneyd!` : `Team "${teamName.trim()}" is already registered!`, 'info');
      return;
    }
    const updated = { ...prop, teams: [...existing, teamName.trim()] };
    onUpdateProperties(properties.map(p => p.id === propertyId ? updated : p));
    triggerToast(isSo ? 'Kooxda waa lagu daray!' : 'Team added!', 'success');
  };

  const handleRemoveTeamFromProperty = (propertyId: string, teamName: string) => {
    const prop = properties.find(p => p.id === propertyId);
    if (!prop) return;
    const updated = { ...prop, teams: (prop.teams || []).filter(t => t !== teamName) };
    onUpdateProperties(properties.map(p => p.id === propertyId ? updated : p));
    triggerToast(isSo ? 'Kooxda waa laga saaray.' : 'Team removed.', 'info');
  };

  const handleToggleMatch = (propertyId: string) => {
    const prop = properties.find(p => p.id === propertyId);
    if (!prop) return;
    const updated = { ...prop, isMatchActive: !prop.isMatchActive };
    onUpdateProperties(properties.map(p => p.id === propertyId ? updated : p));
    triggerToast(updated.isMatchActive ? (isSo ? 'Ciyaarta waa la bilaabeeyay!' : 'Match started!') : (isSo ? 'Ciyaarta waa la joojieyay.' : 'Match paused.'), 'success');
  };

  // ─── Render ───────────────────────────────────────────────────────────

  if (salaxaProperties.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center space-y-4">
        <div className="w-20 h-20 bg-amber-50 dark:bg-amber-900/20 rounded-full flex items-center justify-center border border-amber-100 dark:border-amber-800/30">
          <Trophy className="h-10 w-10 text-amber-500" />
        </div>
        <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100">
          {isSo ? 'Ma jiro Garoon Salaxa oo diiwaangashan' : 'No Salaxa Arena Registered'}
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md">
          {isSo
            ? 'Si aad u isticmaasho nidaamkan, marka hore ku dar guri nooca "Salaxa" ah ee qaybta Guryaha.'
            : 'To use this module, first add a property of type "Salaxa" in the Properties section.'}
        </p>
      </div>
    );
  }

  const tabItems: { id: SubSystemTab; label: string; icon: React.ElementType }[] = [
    { id: 'schedule', label: isSo ? 'Jadwalka' : 'Schedule', icon: Calendar },
    { id: 'membership', label: isSo ? 'Xubinnimada' : 'Membership', icon: Users },
    { id: 'payments', label: isSo ? 'Lacagaha' : 'Payments', icon: CreditCard },
    { id: 'handover', label: isSo ? 'Xawaaladda' : 'Cash Handover', icon: Wallet },
    { id: 'scoreboard', label: isSo ? 'Dhibcaha' : 'Scoreboard', icon: Activity },
    { id: 'ecosystem', label: isSo ? 'Nidaamka' : 'Ecosystem', icon: Globe },
  ];

  const statusColors: Record<string, string> = {
    Scheduled: 'bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300',
    Playing: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
    Completed: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
    Cancelled: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300',
  };

  const tierColors: Record<string, string> = {
    Elite: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
    Pro: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300',
    Basic: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Trophy className="h-6 w-6 text-amber-500" />
            {isSo ? 'Maamulka Garoonka Salaxa' : 'Salaxa Arena Management'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {isSo ? 'Jadwal, lacago, xubnaha, iyo dhibcaha joogta ah' : 'Schedule, payments, memberships & live scoreboard'}
          </p>
        </div>
        {salaxaProperties.length > 1 && (
          <select
            value={selectedSalaxaId}
            onChange={e => setSelectedSalaxaId(e.target.value)}
            className="text-sm border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {salaxaProperties.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        )}
      </div>

      {/* Sub tabs */}
      <div className="flex gap-1 flex-wrap bg-slate-100 dark:bg-slate-800/50 p-1 rounded-xl">
        {tabItems.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveSystemTab(tab.id)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-all ${
              activeSystemTab === tab.id
                ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
            }`}
          >
            <tab.icon className="h-3.5 w-3.5" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* ── Schedule Tab ── */}
      {activeSystemTab === 'schedule' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Slots */}
          <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <Clock className="h-4 w-4 text-indigo-500" />
                {isSo ? 'Jadwalka Maanta' : "Today's Schedule"}
              </h3>
              <button
                onClick={() => setIsAddSlotOpen(v => !v)}
                className="flex items-center gap-1.5 text-xs px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-medium transition"
              >
                <PlusCircle className="h-3.5 w-3.5" />
                {isSo ? 'Wakhti Cusub' : 'Add Slot'}
              </button>
            </div>

            {isAddSlotOpen && (
              <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex flex-wrap gap-2 items-end">
                <div>
                  <label className="text-xs text-slate-500 dark:text-slate-400 block mb-1">{isSo ? 'Wakhti' : 'Time'}</label>
                  <input value={newSlotTime} onChange={e => setNewSlotTime(e.target.value)} placeholder="e.g. 9:00 AM – 10:00 AM" className="text-sm border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1.5 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 w-44" />
                </div>
                <div>
                  <label className="text-xs text-slate-500 dark:text-slate-400 block mb-1">{isSo ? 'Kooxda' : 'Team'}</label>
                  <input value={newSlotTeam} onChange={e => setNewSlotTeam(e.target.value)} placeholder={isSo ? 'Magaca kooxda' : 'Team name'} className="text-sm border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1.5 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 w-36" />
                </div>
                <button onClick={handleAddSlot} className="flex items-center gap-1.5 text-xs px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-medium transition">
                  <Save className="h-3.5 w-3.5" /> {isSo ? 'Kaydi' : 'Save'}
                </button>
                <button onClick={() => setIsAddSlotOpen(false)} className="text-xs px-3 py-1.5 bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 rounded-lg transition">
                  {isSo ? 'Jooji' : 'Cancel'}
                </button>
              </div>
            )}

            <div className="divide-y divide-slate-50 dark:divide-slate-800">
              {scheduleSlots.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">{isSo ? 'Ma jiraan wakhtiyada.' : 'No slots yet. Add one above.'}</p>
              ) : scheduleSlots.map(slot => (
                <div key={slot.id} className="px-5 py-3 flex flex-wrap items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">{slot.time}</span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${statusColors[slot.status]}`}>{slot.status}</span>
                      {slot.isPaid && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">✓ {isSo ? 'Bixi' : 'Paid'}</span>}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {slot.actualTeamName || slot.defaultTeam} · {slot.duration}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {!slot.isPaid && (
                      <button onClick={() => handleMarkPaid(slot.id)} className="text-[10px] px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-800/30 transition font-medium">
                        {isSo ? 'Xaqiiji Lacag' : 'Mark Paid'}
                      </button>
                    )}
                    <select
                      value={slot.status}
                      onChange={e => handleUpdateSlotStatus(slot.id, e.target.value as ScheduleSlot['status'])}
                      className="text-[10px] border border-slate-200 dark:border-slate-700 rounded-lg px-1.5 py-1 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none"
                    >
                      {['Scheduled', 'Playing', 'Completed', 'Cancelled'].map(s => <option key={s}>{s}</option>)}
                    </select>
                    {isAdmin() && (
                      <button onClick={() => handleDeleteSlot(slot.id)} className="p-1 text-slate-400 hover:text-rose-500 transition">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Arena Rules + Booking */}
          <div className="space-y-4">
            {/* Rules */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm">
              <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-800">
                <h3 className="font-semibold text-slate-800 dark:text-slate-100 text-sm flex items-center gap-2">
                  <Shield className="h-4 w-4 text-indigo-500" />
                  {isSo ? 'Xeerarka Garoonka' : 'Arena Rules'}
                </h3>
              </div>
              <div className="px-4 py-3 space-y-2">
                {arenaRules.map((rule, idx) => (
                  <div key={idx} className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-400">
                    {editingRuleIndex === idx ? (
                      <>
                        <input value={editingRuleText} onChange={e => setEditingRuleText(e.target.value)} className="flex-1 border border-indigo-300 dark:border-indigo-700 rounded-lg px-2 py-1 text-xs bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none" />
                        <button onClick={() => handleSaveRule(idx)} className="text-emerald-600 hover:text-emerald-700"><Save className="h-3.5 w-3.5" /></button>
                        <button onClick={() => setEditingRuleIndex(null)} className="text-slate-400 hover:text-slate-600"><X className="h-3.5 w-3.5" /></button>
                      </>
                    ) : (
                      <>
                        <span className="mt-0.5 shrink-0 text-indigo-400">•</span>
                        <span className="flex-1">{rule}</span>
                        <button onClick={() => { setEditingRuleIndex(idx); setEditingRuleText(rule); }} className="text-slate-300 hover:text-indigo-500 transition"><Edit3 className="h-3 w-3" /></button>
                        <button onClick={() => handleDeleteRule(idx)} className="text-slate-300 hover:text-rose-500 transition"><Trash2 className="h-3 w-3" /></button>
                      </>
                    )}
                  </div>
                ))}
                <div className="flex gap-1.5 mt-2 pt-2 border-t border-slate-50 dark:border-slate-800">
                  <input
                    value={newRuleText}
                    onChange={e => setNewRuleText(e.target.value)}
                    placeholder={isSo ? 'Xeer cusub...' : 'New rule...'}
                    className="flex-1 text-xs border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1.5 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    onKeyDown={e => e.key === 'Enter' && handleAddRule()}
                  />
                  <button onClick={handleAddRule} className="px-2 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg transition text-xs">
                    <PlusCircle className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Quick Booking */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm">
              <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-800">
                <h3 className="font-semibold text-slate-800 dark:text-slate-100 text-sm flex items-center gap-2">
                  <Ticket className="h-4 w-4 text-indigo-500" />
                  {isSo ? 'Dalabka Degdegga' : 'Quick Booking'}
                </h3>
              </div>
              <form onSubmit={handleBookingSubmit} className="px-4 py-3 space-y-2.5">
                {generatedQRValue ? (
                  <div className="text-center py-4 space-y-2">
                    <CheckCircle2 className="h-10 w-10 text-emerald-500 mx-auto" />
                    <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">{isSo ? 'Dalabka waa la xaqiijiyey!' : 'Booking confirmed!'}</p>
                    <p className="text-[10px] text-slate-400 break-all">{generatedQRValue}</p>
                    <button type="button" onClick={() => { setGeneratedQRValue(null); setBookingTeam(''); setBookingPhone(''); }} className="text-xs text-indigo-600 hover:underline">{isSo ? 'Dalab cusub' : 'New booking'}</button>
                  </div>
                ) : evcOtpStep ? (
                  <div className="space-y-2">
                    <p className="text-xs text-slate-500 dark:text-slate-400">{isSo ? 'Geli koodhka OTP ee EVC Plus' : 'Enter EVC Plus OTP code'}</p>
                    <input value={evcOtpCode} onChange={e => setEvcOtpCode(e.target.value)} placeholder="123456" className="w-full text-sm border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-center tracking-widest font-mono" maxLength={6} />
                    <button type="button" onClick={handleEvcOtpConfirm} className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold transition">{isSo ? 'Xaqiiji' : 'Confirm'}</button>
                  </div>
                ) : (
                  <>
                    <div>
                      <label className="text-xs text-slate-500 dark:text-slate-400 block mb-1">{isSo ? 'Wakhti' : 'Slot'}</label>
                      <select value={bookingTime} onChange={e => setBookingTime(e.target.value)} className="w-full text-sm border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1.5 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500">
                        {scheduleSlots.map(s => <option key={s.id} value={s.time}>{s.time}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs text-slate-500 dark:text-slate-400 block mb-1">{isSo ? 'Kooxda' : 'Team'}</label>
                      <input value={bookingTeam} onChange={e => setBookingTeam(e.target.value)} required placeholder={isSo ? 'Magaca kooxda' : 'Team name'} className="w-full text-sm border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1.5 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                    </div>
                    <div>
                      <label className="text-xs text-slate-500 dark:text-slate-400 block mb-1">{isSo ? 'Telefoonka' : 'Phone'}</label>
                      <input value={bookingPhone} onChange={e => setBookingPhone(e.target.value)} required placeholder="06xxxxxxx" className="w-full text-sm border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1.5 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                    </div>
                    <div>
                      <label className="text-xs text-slate-500 dark:text-slate-400 block mb-1">{isSo ? 'Habka Lacag Bixinta' : 'Payment Method'}</label>
                      <select value={bookingPaymentType} onChange={e => setBookingPaymentType(e.target.value as typeof bookingPaymentType)} className="w-full text-sm border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1.5 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500">
                        {['EvcPlus', 'Zaad', 'eDahab', 'Cash'].map(m => <option key={m}>{m}</option>)}
                      </select>
                    </div>
                    <button type="submit" className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5" /> {isSo ? 'Xaqiiji Dalabka' : 'Confirm Booking'}
                    </button>
                  </>
                )}
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ── Membership Tab ── */}
      {activeSystemTab === 'membership' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <Star className="h-4 w-4 text-amber-500" />
                {isSo ? 'Diiwaanka Xubnaha' : 'Member Registry'}
              </h3>
              <input
                value={memberSearch}
                onChange={e => setMemberSearch(e.target.value)}
                placeholder={isSo ? 'Raadi xubin...' : 'Search member...'}
                className="text-xs border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 w-40"
              />
            </div>
            <div className="divide-y divide-slate-50 dark:divide-slate-800">
              {memberships.filter(m => m.name.toLowerCase().includes(memberSearch.toLowerCase()) || m.team.toLowerCase().includes(memberSearch.toLowerCase())).length === 0 ? (
                <p className="text-xs text-slate-400 py-10 text-center">{isSo ? 'Ma jiraan xubnaha.' : 'No members yet.'}</p>
              ) : memberships
                  .filter(m => m.name.toLowerCase().includes(memberSearch.toLowerCase()) || m.team.toLowerCase().includes(memberSearch.toLowerCase()))
                  .map(m => (
                <div key={m.id} className="px-5 py-3 flex items-center gap-3">
                  <div className="h-9 w-9 rounded-full bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-300 flex items-center justify-center font-bold text-sm">{m.name[0]}</div>
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">{m.name}</p>
                    <p className="text-xs text-slate-400">{m.team} · {m.joinedDate}</p>
                  </div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${tierColors[m.tier]}`}>{m.tier}</span>
                  <button onClick={() => setMemberships(prev => prev.filter(x => x.id !== m.id))} className="text-slate-300 hover:text-rose-500 transition"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-semibold text-slate-800 dark:text-slate-100 text-sm">{isSo ? 'Ku Dar Xubin' : 'Add Member'}</h3>
            </div>
            <form onSubmit={handleAddMember} className="px-4 py-4 space-y-3">
              <div>
                <label className="text-xs text-slate-500 dark:text-slate-400 block mb-1">{isSo ? 'Magaca' : 'Full Name'}</label>
                <input required value={newMemberName} onChange={e => setNewMemberName(e.target.value)} className="w-full text-sm border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1.5 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div>
                <label className="text-xs text-slate-500 dark:text-slate-400 block mb-1">{isSo ? 'Kooxda' : 'Team'}</label>
                <input required value={newMemberTeam} onChange={e => setNewMemberTeam(e.target.value)} className="w-full text-sm border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1.5 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div>
                <label className="text-xs text-slate-500 dark:text-slate-400 block mb-1">{isSo ? 'Heerka' : 'Tier'}</label>
                <select value={newMemberTier} onChange={e => setNewMemberTier(e.target.value as Membership['tier'])} className="w-full text-sm border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1.5 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500">
                  {['Elite', 'Pro', 'Basic'].map(t => <option key={t}>{t}</option>)}
                </select>
              </div>
              <button type="submit" className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold transition">{isSo ? 'Ku Dar' : 'Add Member'}</button>
            </form>
          </div>
        </div>
      )}

      {/* ── Payments Tab ── */}
      {activeSystemTab === 'payments' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-indigo-500" />
                {isSo ? 'Taariikhda Lacagaha' : 'Payment History'}
              </h3>
            </div>
            <div className="divide-y divide-slate-50 dark:divide-slate-800">
              {payments.length === 0 ? (
                <p className="text-xs text-slate-400 py-10 text-center">{isSo ? 'Ma jiraan lacago la diiwaangaliyey.' : 'No payments yet.'}</p>
              ) : payments.map(p => (
                <div key={p.id} className="px-5 py-3 flex items-center gap-3">
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">{p.teamName}</p>
                    <p className="text-xs text-slate-400">{p.timeSlot} · {p.date} · {p.type}</p>
                  </div>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">${p.amount}</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300 font-bold">{p.status}</span>
                  <button onClick={() => setSelectedInvoice(p)} className="text-slate-300 hover:text-indigo-500 transition"><Receipt className="h-3.5 w-3.5" /></button>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-semibold text-slate-800 dark:text-slate-100 text-sm">{isSo ? 'Diiwaangeli Lacag' : 'Register Payment'}</h3>
            </div>
            <form onSubmit={registerNewPayment} className="px-4 py-4 space-y-3">
              <div>
                <label className="text-xs text-slate-500 dark:text-slate-400 block mb-1">{isSo ? 'Kooxda' : 'Team'}</label>
                <input required value={payTeam} onChange={e => setPayTeam(e.target.value)} className="w-full text-sm border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1.5 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div>
                <label className="text-xs text-slate-500 dark:text-slate-400 block mb-1">{isSo ? 'Qiimaha ($)' : 'Amount ($)'}</label>
                <input required type="number" min="1" value={payAmount} onChange={e => setPayAmount(e.target.value)} className="w-full text-sm border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1.5 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div>
                <label className="text-xs text-slate-500 dark:text-slate-400 block mb-1">{isSo ? 'Wakhti' : 'Slot'}</label>
                <select value={paySlot} onChange={e => setPaySlot(e.target.value)} className="w-full text-sm border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1.5 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500">
                  {scheduleSlots.map(s => <option key={s.id} value={s.time}>{s.time}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-500 dark:text-slate-400 block mb-1">{isSo ? 'Habka' : 'Method'}</label>
                <select value={payType} onChange={e => setPayType(e.target.value as typeof payType)} className="w-full text-sm border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1.5 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500">
                  {['EvcPlus', 'Zaad', 'eDahab', 'Cash'].map(m => <option key={m}>{m}</option>)}
                </select>
              </div>
              <button type="submit" className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold transition">{isSo ? 'Diiwaangeli' : 'Register'}</button>
            </form>

            {/* QR Check-in */}
            <div className="px-4 pb-4 border-t border-slate-100 dark:border-slate-800 pt-4">
              <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2 flex items-center gap-1.5"><ScanLine className="h-3.5 w-3.5 text-indigo-500" />{isSo ? 'Skan QR' : 'QR Scan Entry'}</h4>
              <form onSubmit={handleQrScan} className="flex gap-1.5">
                <input value={qrScanInput} onChange={e => setQrScanInput(e.target.value)} placeholder="QR value..." className="flex-1 text-xs border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1.5 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-indigo-500" />
                <button type="submit" className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs transition"><ScanLine className="h-3.5 w-3.5" /></button>
              </form>
              {scannedResult && (
                <div className={`mt-2 p-2.5 rounded-lg text-xs font-medium ${scannedResult.success ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300' : 'bg-rose-50 text-rose-700 dark:bg-rose-900/20 dark:text-rose-300'}`}>
                  {scannedResult.message}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Cash Handover Tab ── */}
      {activeSystemTab === 'handover' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Summary cards */}
          <div className="lg:col-span-3 grid grid-cols-3 gap-4">
            {[
              { label: isSo ? 'Xaaladda Cash' : 'Total Cash Collected', value: `$${totalCashCollected}`, color: 'text-emerald-600' },
              { label: isSo ? 'Xawaaladaha' : 'Total Handed Over', value: `$${totalCashHandedOver}`, color: 'text-indigo-600' },
              { label: isSo ? 'Cash Dheereeyay' : 'Net Available Cash', value: `$${netArenaCashAvailable}`, color: 'text-amber-600' },
            ].map(c => (
              <div key={c.label} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-4 shadow-sm">
                <p className="text-xs text-slate-500 dark:text-slate-400">{c.label}</p>
                <p className={`text-2xl font-bold mt-1 ${c.color}`}>{c.value}</p>
              </div>
            ))}
          </div>

          <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <Send className="h-4 w-4 text-indigo-500" />
                {isSo ? 'Taariikhda Xawaaladaha' : 'Handover History'}
              </h3>
            </div>
            <div className="divide-y divide-slate-50 dark:divide-slate-800">
              {handovers.length === 0 ? (
                <p className="text-xs text-slate-400 py-10 text-center">{isSo ? 'Ma jiraan xawaaladaha.' : 'No handovers yet.'}</p>
              ) : handovers.map(h => (
                <div key={h.id} className="px-5 py-3 flex items-center gap-3">
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">{h.receiver}</p>
                    <p className="text-xs text-slate-400">{h.phone} · {h.date}</p>
                  </div>
                  <span className="font-bold text-indigo-600 dark:text-indigo-400">${h.amount}</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300 font-bold">{h.status}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm p-4 space-y-3">
            <h3 className="font-semibold text-slate-800 dark:text-slate-100 text-sm flex items-center gap-2"><Wallet className="h-4 w-4 text-indigo-500" />{isSo ? 'Xawaalad Cusub' : 'New Handover'}</h3>

            {isHandoverModalOpen ? (
              <>
                {handoverStep === 'form' && (
                  <form onSubmit={handleHandoverSubmit} className="space-y-2.5">
                    <div>
                      <label className="text-xs text-slate-500 dark:text-slate-400 block mb-1">{isSo ? 'Qaddarka ($)' : 'Amount ($)'}</label>
                      <input required type="number" min="1" value={handoverAmount} onChange={e => setHandoverAmount(e.target.value)} className="w-full text-sm border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1.5 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                    </div>
                    <div>
                      <label className="text-xs text-slate-500 dark:text-slate-400 block mb-1">{isSo ? 'Nambarka Telefoonka' : 'Phone Number'}</label>
                      <input required value={handoverPhone} onChange={e => setHandoverPhone(e.target.value)} className="w-full text-sm border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1.5 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                    </div>
                    <div>
                      <label className="text-xs text-slate-500 dark:text-slate-400 block mb-1">{isSo ? 'Qaabilaha' : 'Receiver'}</label>
                      <input value={handoverReceiver} onChange={e => setHandoverReceiver(e.target.value)} className="w-full text-sm border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1.5 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                    </div>
                    <button type="submit" className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold transition">{isSo ? 'Xigta' : 'Next'}</button>
                  </form>
                )}
                {handoverStep === 'ussd' && (
                  <div className="space-y-3">
                    <p className="text-xs text-slate-500 dark:text-slate-400">{isSo ? `Geli PIN-ka si aad u xaqiijiso xawaaladda $${handoverAmount}` : `Enter PIN to confirm $${handoverAmount} handover`}</p>
                    <input type="password" maxLength={4} value={handoverPin} onChange={e => setHandoverPin(e.target.value)} placeholder="••••" className="w-full text-center text-xl border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-2 bg-white dark:bg-slate-800 tracking-widest font-mono text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                    <button onClick={handleHandoverConfirmPin} className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold transition">{isSo ? 'Xaqiiji' : 'Confirm'}</button>
                  </div>
                )}
                {handoverStep === 'processing' && (
                  <div className="py-6 text-center space-y-2">
                    <RefreshCw className="h-8 w-8 text-indigo-500 mx-auto animate-spin" />
                    <p className="text-xs text-slate-500 dark:text-slate-400">{isSo ? 'Xawaaladda waa la diraa...' : 'Processing handover...'}</p>
                  </div>
                )}
                {handoverStep === 'success' && (
                  <div className="py-4 text-center space-y-2">
                    <CheckCircle2 className="h-10 w-10 text-emerald-500 mx-auto" />
                    <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">{isSo ? 'Xawaaladda waa lagu guuleystay!' : 'Handover successful!'}</p>
                    <p className="text-[10px] text-slate-400">{latestHandoverId}</p>
                    <button onClick={() => { setIsHandoverModalOpen(false); setHandoverStep('form'); setHandoverAmount(''); setHandoverPhone(''); setHandoverPin(''); }} className="text-xs text-indigo-600 hover:underline">{isSo ? 'Xawaalad Cusub' : 'New Handover'}</button>
                  </div>
                )}
              </>
            ) : (
              <button onClick={() => setIsHandoverModalOpen(true)} className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-semibold transition flex items-center justify-center gap-2">
                <Send className="h-4 w-4" /> {isSo ? 'Bilow Xawaaladda' : 'Start Handover'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* ── Scoreboard Tab ── */}
      {activeSystemTab === 'scoreboard' && (
        <div className="space-y-5">
          {/* Timer + Score */}
          <div className="bg-gradient-to-br from-slate-900 to-indigo-950 text-white rounded-2xl p-6 shadow-lg">
            <div className="grid grid-cols-3 gap-4 items-center text-center">
              <div className="space-y-1">
                <input
                  value={activeScoreboard.homeTeam}
                  onChange={e => setActiveScoreboard(prev => ({ ...prev, homeTeam: e.target.value }))}
                  placeholder={isSo ? 'Kooxda Guri' : 'Home Team'}
                  className="w-full text-center text-lg font-bold bg-transparent border-b border-white/20 focus:outline-none focus:border-indigo-400 text-white placeholder:text-white/30"
                />
                <div className="text-5xl font-black text-white">{activeScoreboard.homeScore}</div>
                <div className="flex gap-1 justify-center">
                  <button onClick={() => { setActiveScoreboard(p => ({ ...p, homeScore: p.homeScore + 1 })); logMatchEvent(isSo ? `Gool! Kooxda Guri (${activeScoreboard.homeTeam})` : `Goal! ${activeScoreboard.homeTeam}`, 'goal'); }} className="px-2 py-0.5 bg-emerald-500 hover:bg-emerald-400 rounded text-xs font-bold transition">+1</button>
                  <button onClick={() => setActiveScoreboard(p => ({ ...p, homeScore: Math.max(0, p.homeScore - 1) }))} className="px-2 py-0.5 bg-white/10 hover:bg-white/20 rounded text-xs transition">-1</button>
                </div>
              </div>
              <div className="space-y-2">
                <div className="text-3xl font-mono font-bold text-indigo-300">{formatTime(activeScoreboard.timeLeft)}</div>
                <div className="flex gap-1 justify-center">
                  <button onClick={() => setActiveScoreboard(p => ({ ...p, isRunning: !p.isRunning }))} className={`p-2 rounded-lg transition ${activeScoreboard.isRunning ? 'bg-amber-500 hover:bg-amber-400' : 'bg-emerald-500 hover:bg-emerald-400'}`}>
                    {activeScoreboard.isRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  </button>
                  <button onClick={() => setActiveScoreboard(p => ({ ...p, timeLeft: 3600, isRunning: false }))} className="p-2 bg-white/10 hover:bg-white/20 rounded-lg transition"><TimerReset className="h-4 w-4" /></button>
                  <button onClick={() => setActiveScoreboard(p => ({ ...p, homeScore: 0, awayScore: 0, timeLeft: 3600, isRunning: false, matchLogs: [] }))} className="p-2 bg-white/10 hover:bg-white/20 rounded-lg transition"><RefreshCw className="h-4 w-4" /></button>
                </div>
              </div>
              <div className="space-y-1">
                <input
                  value={activeScoreboard.awayTeam}
                  onChange={e => setActiveScoreboard(prev => ({ ...prev, awayTeam: e.target.value }))}
                  placeholder={isSo ? 'Kooxda Martida' : 'Away Team'}
                  className="w-full text-center text-lg font-bold bg-transparent border-b border-white/20 focus:outline-none focus:border-indigo-400 text-white placeholder:text-white/30"
                />
                <div className="text-5xl font-black text-white">{activeScoreboard.awayScore}</div>
                <div className="flex gap-1 justify-center">
                  <button onClick={() => { setActiveScoreboard(p => ({ ...p, awayScore: p.awayScore + 1 })); logMatchEvent(isSo ? `Gool! Kooxda Martida (${activeScoreboard.awayTeam})` : `Goal! ${activeScoreboard.awayTeam}`, 'goal'); }} className="px-2 py-0.5 bg-emerald-500 hover:bg-emerald-400 rounded text-xs font-bold transition">+1</button>
                  <button onClick={() => setActiveScoreboard(p => ({ ...p, awayScore: Math.max(0, p.awayScore - 1) }))} className="px-2 py-0.5 bg-white/10 hover:bg-white/20 rounded text-xs transition">-1</button>
                </div>
              </div>
            </div>

            {/* Event log buttons */}
            <div className="mt-4 flex flex-wrap gap-2 justify-center">
              {[
                { label: isSo ? 'Kaadh Huruud' : 'Yellow Card', type: 'card', icon: '🟨' },
                { label: isSo ? 'Kaadh Cas' : 'Red Card', type: 'card', icon: '🟥' },
                { label: isSo ? 'Bilowga' : 'Kickoff', type: 'start', icon: '⚽' },
                { label: isSo ? 'Korsaley' : 'Corner', type: 'corner', icon: '🚩' },
              ].map(ev => (
                <button key={ev.label} onClick={() => logMatchEvent(`${ev.icon} ${ev.label}`, ev.type)} className="text-[11px] px-3 py-1.5 bg-white/10 hover:bg-white/20 rounded-lg transition font-medium">
                  {ev.icon} {ev.label}
                </button>
              ))}
            </div>
          </div>

          {/* Match log */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-semibold text-slate-800 dark:text-slate-100 text-sm">{isSo ? 'Dhacdooyinka Ciyaarta' : 'Match Log'}</h3>
            </div>
            <div className="divide-y divide-slate-50 dark:divide-slate-800 max-h-64 overflow-y-auto">
              {activeScoreboard.matchLogs.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">{isSo ? 'Ma jiraan dhacdooyin.' : 'No events logged yet.'}</p>
              ) : activeScoreboard.matchLogs.map((log, i) => (
                <div key={i} className="px-5 py-2.5 flex items-center gap-3">
                  <span className="text-[10px] font-mono text-indigo-500 dark:text-indigo-400 w-10">{log.time}</span>
                  <span className="text-xs text-slate-600 dark:text-slate-400">{log.event}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Attendance */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-semibold text-slate-800 dark:text-slate-100 text-sm flex items-center gap-2">
                <Users className="h-4 w-4 text-indigo-500" />
                {isSo ? 'Xaashida Xudhuudka' : 'Attendance Sheet'}
              </h3>
            </div>
            <div className="px-4 py-3 space-y-3">
              <div className="flex gap-2 flex-wrap">
                <select value={attendanceSlot} onChange={e => setAttendanceSlot(e.target.value)} className="text-xs border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1.5 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none">
                  <option value="">{isSo ? 'Dooro Wakhti...' : 'Select slot...'}</option>
                  {scheduleSlots.map(s => <option key={s.id} value={s.id}>{s.time} — {s.actualTeamName || s.defaultTeam}</option>)}
                </select>
                <input value={tempPlayerName} onChange={e => setTempPlayerName(e.target.value)} placeholder={isSo ? 'Magaca ciyaaryahanka...' : 'Player name...'} className="flex-1 text-xs border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1.5 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500" onKeyDown={e => e.key === 'Enter' && handleAddAttendance()} />
                <button onClick={handleAddAttendance} className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs transition"><PlusCircle className="h-3.5 w-3.5" /></button>
              </div>
              {(Object.entries(attendanceRecords) as [string, string[]][]).map(([slotId, players]) => {
                const s = scheduleSlots.find(sl => sl.id === slotId);
                return (
                  <div key={slotId} className="space-y-1">
                    <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{s?.time || slotId} — {s?.actualTeamName || s?.defaultTeam}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {players.map((p, i) => (
                        <span key={i} className="text-[10px] px-2 py-0.5 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-300 rounded-full border border-indigo-100 dark:border-indigo-800/30">{p}</span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ── Ecosystem Tab ── */}
      {activeSystemTab === 'ecosystem' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Simulated Website */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2">
              <Globe className="h-4 w-4 text-indigo-500" />
              <h3 className="font-semibold text-slate-800 dark:text-slate-100 text-sm">{isSo ? 'Websiteka Salaxa' : 'Salaxa Website (Simulated)'}</h3>
            </div>
            <div className="p-4">
              {simulatedWebsiteStep === 'form' && (
                <form onSubmit={handleSimWebsiteBook} className="space-y-3">
                  <p className="text-xs text-slate-500 dark:text-slate-400">{isSo ? 'Ku qor sida ay isticmaalayaashu u dalbadaan online.' : 'Simulate how players book online.'}</p>
                  <select value={simulatedWebsiteBookingTime} onChange={e => setSimulatedWebsiteBookingTime(e.target.value)} className="w-full text-sm border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-2 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500">
                    {scheduleSlots.map(s => <option key={s.id} value={s.time}>{s.time}</option>)}
                  </select>
                  <input required value={simulatedWebsiteTeam} onChange={e => setSimulatedWebsiteTeam(e.target.value)} placeholder={isSo ? 'Magaca kooxda' : 'Team name'} className="w-full text-sm border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-2 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                  <input required value={simulatedWebsitePhone} onChange={e => setSimulatedWebsitePhone(e.target.value)} placeholder="06xxxxxxx" className="w-full text-sm border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-2 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                  <button type="submit" className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-semibold transition">{isSo ? 'Dalbado' : 'Book Now'}</button>
                </form>
              )}
              {simulatedWebsiteStep === 'otp' && (
                <div className="space-y-3">
                  <p className="text-xs text-slate-500 dark:text-slate-400">{isSo ? `OTP koodhka: ${simulatedOtpCode} (taleefankaaga)` : `OTP code: ${simulatedOtpCode} (sent to your phone)`}</p>
                  <input value={simulatedOtpCode} onChange={e => setSimulatedOtpCode(e.target.value)} placeholder="123456" className="w-full text-center text-xl border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-2 bg-white dark:bg-slate-800 tracking-widest font-mono text-slate-800 dark:text-slate-100 focus:outline-none" maxLength={6} />
                  <button onClick={handleSimWebsiteOtpConfirm} className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-semibold transition">{isSo ? 'Xaqiiji' : 'Confirm OTP'}</button>
                </div>
              )}
              {simulatedWebsiteStep === 'success' && (
                <div className="py-6 text-center space-y-2">
                  <CheckCircle2 className="h-12 w-12 text-emerald-500 mx-auto" />
                  <p className="font-semibold text-emerald-600 dark:text-emerald-400">{isSo ? 'Dalabka waa la xaqiijiyey!' : 'Booking confirmed!'}</p>
                  <p className="text-xs text-slate-400">{simulatedWebsiteTeam} · {simulatedWebsiteBookingTime}</p>
                  <button onClick={() => { setSimulatedWebsiteStep('form'); setSimulatedWebsiteTeam(''); setSimulatedWebsitePhone(''); }} className="text-xs text-indigo-600 hover:underline">{isSo ? 'Dalab cusub' : 'New booking'}</button>
                </div>
              )}
            </div>
          </div>

          {/* Mobile App preview */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2">
              <Smartphone className="h-4 w-4 text-indigo-500" />
              <h3 className="font-semibold text-slate-800 dark:text-slate-100 text-sm">{isSo ? 'Mobile App' : 'Mobile App (Preview)'}</h3>
            </div>
            <div className="p-4 flex flex-col items-center gap-3">
              <div className="w-48 h-80 bg-slate-900 rounded-2xl border-4 border-slate-700 flex flex-col overflow-hidden shadow-xl">
                {/* App header */}
                <div className="bg-indigo-600 px-3 py-2 text-white text-center">
                  <p className="text-xs font-bold">🏆 Salaxa App</p>
                </div>
                {/* Tabs */}
                <div className="flex bg-slate-800 border-b border-slate-700">
                  {(['home', 'pass', 'live'] as const).map(tab => (
                    <button key={tab} onClick={() => setSimulatedMobileTab(tab)} className={`flex-1 py-1 text-[9px] font-semibold transition ${simulatedMobileTab === tab ? 'text-indigo-300 border-b-2 border-indigo-400' : 'text-slate-500'}`}>
                      {tab === 'home' ? '🏠' : tab === 'pass' ? '🎫' : '📺'} {tab.charAt(0).toUpperCase() + tab.slice(1)}
                    </button>
                  ))}
                </div>
                {/* Content */}
                <div className="flex-1 bg-slate-900 p-2 overflow-hidden">
                  {simulatedMobileTab === 'home' && (
                    <div className="space-y-1.5">
                      <p className="text-[10px] text-indigo-300 font-semibold">{isSo ? 'Wakhtiyada Maanta' : "Today's Slots"}</p>
                      {scheduleSlots.slice(0, 4).map(s => (
                        <div key={s.id} className="text-[8px] text-slate-300 bg-slate-800 rounded p-1 flex justify-between">
                          <span>{s.time}</span>
                          <span className={s.isPaid ? 'text-emerald-400' : 'text-amber-400'}>{s.isPaid ? '✓' : '○'}</span>
                        </div>
                      ))}
                      {scheduleSlots.length === 0 && <p className="text-[8px] text-slate-500">{isSo ? 'Ma jiraan wakhtiyada.' : 'No slots.'}</p>}
                    </div>
                  )}
                  {simulatedMobileTab === 'pass' && (
                    <div className="text-center space-y-1">
                      <p className="text-[10px] text-indigo-300 font-semibold">{isSo ? 'Kartadaada' : 'Your Pass'}</p>
                      <div className="bg-indigo-600 rounded-lg p-2 text-white">
                        <p className="text-[9px] font-bold">{memberships[0]?.name || '—'}</p>
                        <p className="text-[8px] opacity-70">{memberships[0]?.tier || '—'}</p>
                      </div>
                      <p className="text-[8px] text-slate-500">{memberships.length === 0 ? (isSo ? 'Ma xubin ahaato' : 'No membership') : `${memberships.length} ${isSo ? 'xubnood' : 'members'}`}</p>
                    </div>
                  )}
                  {simulatedMobileTab === 'live' && (
                    <div className="text-center space-y-1">
                      <p className="text-[10px] text-indigo-300 font-semibold">🔴 Live</p>
                      <div className="bg-slate-800 rounded-lg p-2">
                        <p className="text-[9px] text-white font-bold">{activeScoreboard.homeScore} : {activeScoreboard.awayScore}</p>
                        <p className="text-[8px] text-slate-400">{activeScoreboard.homeTeam || '?'} vs {activeScoreboard.awayTeam || '?'}</p>
                        <p className="text-[8px] text-indigo-300 font-mono">{formatTime(activeScoreboard.timeLeft)}</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
              <p className="text-[10px] text-slate-400 text-center max-w-xs">{isSo ? 'Simulation-ka mobile app-ka waxay muujinaysaa sida ciyaartooydu u isticmaalaan xaaladaha kala duwan.' : 'This mobile app preview simulates how players interact with the system.'}</p>
            </div>
          </div>
        </div>
      )}

      {/* Invoice modal */}
      {selectedInvoice && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => setSelectedInvoice(null)}>
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl p-6 w-full max-w-sm space-y-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2"><Receipt className="h-5 w-5 text-indigo-500" />{isSo ? 'Rasiidka' : 'Invoice'}</h3>
              <button onClick={() => setSelectedInvoice(null)} className="text-slate-400 hover:text-slate-600"><X className="h-5 w-5" /></button>
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-slate-500">{isSo ? 'ID' : 'ID'}</span><span className="font-mono text-xs">{selectedInvoice.id}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">{isSo ? 'Kooxda' : 'Team'}</span><span className="font-semibold">{selectedInvoice.teamName}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">{isSo ? 'Wakhti' : 'Slot'}</span><span>{selectedInvoice.timeSlot}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">{isSo ? 'Habka' : 'Method'}</span><span>{selectedInvoice.type}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">{isSo ? 'Taariikhda' : 'Date'}</span><span>{selectedInvoice.date}</span></div>
              <div className="flex justify-between border-t pt-2 border-slate-100 dark:border-slate-800"><span className="font-bold text-slate-700 dark:text-slate-200">{isSo ? 'Wadarta' : 'Total'}</span><span className="font-black text-emerald-600 dark:text-emerald-400 text-lg">${selectedInvoice.amount}</span></div>
            </div>
            <button onClick={() => setSelectedInvoice(null)} className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-semibold transition">{isSo ? 'Xir' : 'Close'}</button>
          </div>
        </div>
      )}
    </div>
  );
}
