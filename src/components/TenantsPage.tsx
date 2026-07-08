import { useState, FormEvent, useRef, useEffect } from 'react';
import { 
  Users, 
  UserPlus, 
  Search, 
  Trash2, 
  Edit3, 
  X, 
  Phone, 
  Mail, 
  FileText, 
  Download, 
  Upload, 
  Send, 
  MessageSquare, 
  AlertTriangle, 
  Clock, 
  CheckCircle,
  Eye,
  Plus,
  History,
  Smartphone,
  Camera,
  Video,
  VideoOff,
  RefreshCw,
  Sparkles
} from 'lucide-react';
import { TRANSLATIONS, Language } from '../translations';
import { Tenant, Property, UserRole, AppNotification } from '../types';
import { formatCurrency, generateId } from '../utils';
import { sendNotification, uploadFileToSupabase } from '../lib/supabase';

interface TenantsPageProps {
  currentLanguage: Language;
  currentRole: UserRole;
  tenants: Tenant[];
  properties: Property[];
  onAddTenant: (tenant: Tenant) => void;
  onEditTenant: (tenant: Tenant) => void;
  onDeleteTenant: (id: string) => void;
  onAddNotification: (notif: AppNotification) => void;
  triggerToast: (msg: string, type: 'info' | 'success') => void;
}

interface AlertLog {
  id: string;
  tenantName: string;
  type: 'SMS' | 'Email';
  templateName: string;
  message: string;
  date: string;
  status: 'Sent' | 'Delivered';
}

export default function TenantsPage({
  currentLanguage,
  currentRole,
  tenants,
  properties,
  onAddTenant,
  onEditTenant,
  onDeleteTenant,
  onAddNotification,
  triggerToast
}: TenantsPageProps) {
  const t = TRANSLATIONS[currentLanguage];
  const isTenantRole = currentRole === 'Tenant';
  const isManager = currentRole === 'Manager';

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Active' | 'Inactive'>('All');

  // Modal form states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTenant, setEditingTenant] = useState<Tenant | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // Camera Scan and Viewer States
  const [scanTenant, setScanTenant] = useState<Tenant | null>(null);
  const [scanCallback, setScanCallback] = useState<((filename: string, base64: string) => void) | null>(null);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [scanDocName, setScanDocName] = useState('');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [viewDocImage, setViewDocImage] = useState<string | null>(null);
  const [viewDocName, setViewDocName] = useState('');

  // Form inputs
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formPropertyId, setFormPropertyId] = useState('');
  const [formRentAmount, setFormRentAmount] = useState(500);
  const [formStartDate, setFormStartDate] = useState('2026-06-28');
  const [formStatus, setFormStatus] = useState<'Active' | 'Inactive'>('Active');
  const [formLeaseContract, setFormLeaseContract] = useState('12-Month Lease Agreement');
  const [formDocuments, setFormDocuments] = useState<string[]>([]);
  const [formNotes, setFormNotes] = useState('');

  // New Doc mock upload input
  const [newDocName, setNewDocName] = useState('');

  // Alert Center States
  const [isAlertModalOpen, setIsAlertModalOpen] = useState(false);
  const [alertTenant, setAlertTenant] = useState<Tenant | null>(null);
  const [alertType, setAlertType] = useState<'SMS' | 'Email'>('SMS');
  const [alertTemplate, setAlertTemplate] = useState<'Due' | 'Overdue' | 'Custom'>('Due');
  const [customMessage, setCustomMessage] = useState('');
  const [alertHistory, setAlertHistory] = useState<AlertLog[]>([]);

  const [activeSubTab, setActiveSubTab] = useState<'directory' | 'alerts'>('directory');
  const [isSendingAlert, setIsSendingAlert] = useState(false);

  // Handle open modal for Add
  const handleOpenAddModal = () => {
    setEditingTenant(null);
    setFormName('');
    setFormEmail('');
    setFormPhone('');
    setFormPropertyId(properties[0]?.id || '');
    setFormRentAmount(properties[0]?.rentAmount || 500);
    setFormStartDate(new Date().toISOString().split('T')[0]);
    setFormStatus('Active');
    setFormLeaseContract('12-Month Lease Agreement');
    setFormDocuments(['Signed_Agreement.pdf', 'National_ID_Scan.pdf']);
    setFormNotes('');
    setIsModalOpen(true);
  };

  // Handle open modal for Edit
  const handleOpenEditModal = (tenant: Tenant) => {
    setEditingTenant(tenant);
    setFormName(tenant.name);
    setFormEmail(tenant.email);
    setFormPhone(tenant.phone);
    setFormPropertyId(tenant.propertyId);
    setFormRentAmount(tenant.rentAmount);
    setFormStartDate(tenant.startDate);
    setFormStatus(tenant.status);
    setFormLeaseContract(tenant.leaseContract || '12-Month Lease Agreement');
    setFormDocuments(tenant.documents || []);
    setFormNotes(tenant.notes || '');
    setIsModalOpen(true);
  };

  // Form Submit Action
  const handleSaveTenant = (e: FormEvent) => {
    e.preventDefault();
    if (!formName || !formEmail || !formPhone || !formPropertyId) {
      triggerToast(currentLanguage === 'so' ? 'Fadlan buuxi meelaha muhiimka ah' : 'Please fill in required fields', 'info');
      return;
    }

    const tenantData: Tenant = {
      id: editingTenant ? editingTenant.id : generateId('ten'),
      name: formName,
      email: formEmail,
      phone: formPhone,
      propertyId: formPropertyId,
      rentAmount: formRentAmount,
      startDate: formStartDate,
      status: formStatus,
      leaseContract: formLeaseContract,
      documents: formDocuments,
      notes: formNotes
    };

    if (editingTenant) {
      onEditTenant(tenantData);
      triggerToast(currentLanguage === 'so' ? 'Xogta kiraystaha waa la cusboonaysiiyey!' : 'Tenant details updated successfully!', 'success');
    } else {
      onAddTenant(tenantData);
      triggerToast(currentLanguage === 'so' ? 'Kirayste cusub ayaa lagu daray!' : 'New tenant registered successfully!', 'success');
    }

    setIsModalOpen(false);
  };

  // --- Camera Scan Handlers ---
  useEffect(() => {
    let activeStream: MediaStream | null = null;

    async function startCamera() {
      if (isCameraActive) {
        setCameraError(null);
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }
          });
          activeStream = stream;
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            videoRef.current.play().catch(err => {
              console.error("Video play failed:", err);
            });
          }
        } catch (err: any) {
          console.error("Camera access failed:", err);
          setCameraError(
            currentLanguage === 'so'
              ? "Kamarada waa la xiray ama ma heli karno fasax. Waxaad isticmaali kartaa 'Simulate Scan' fallback."
              : "Camera blocked or inaccessible. Please grant camera permission or use the 'Simulate Scan' fallback."
          );
          setIsCameraActive(false);
        }
      }
    }

    if (isCameraActive) {
      startCamera();
    } else {
      if (videoRef.current && videoRef.current.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach(track => track.stop());
        videoRef.current.srcObject = null;
      }
    }

    return () => {
      if (activeStream) {
        activeStream.getTracks().forEach(track => track.stop());
      }
    };
  }, [isCameraActive, currentLanguage]);

  const handleCapture = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (video && canvas) {
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        // Draw the current video frame
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        // Add an elegant watermark to prove real system capture
        ctx.font = "bold 14px monospace";
        ctx.fillStyle = "rgba(79, 70, 229, 0.6)";
        ctx.fillText("HMS SECURE DOCUMENT SCANNER", 15, canvas.height - 35);
        ctx.font = "10px monospace";
        ctx.fillStyle = "rgba(100, 116, 139, 0.6)";
        ctx.fillText(`SCANNED: ${new Date().toLocaleString()}`, 15, canvas.height - 20);

        const dataUrl = canvas.toDataURL('image/png');
        setCapturedImage(dataUrl);
        setIsCameraActive(false);
      }
    }
  };

  const handleSimulateScan = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      canvas.width = 800;
      canvas.height = 1100; // Standard A4 ratio
      const ctx = canvas.getContext('2d');
      if (ctx) {
        // White background paper
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Subtle paper textures or margins
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1;
        ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);

        // Document Borders
        ctx.strokeStyle = '#4f46e5';
        ctx.lineWidth = 3;
        ctx.strokeRect(30, 30, canvas.width - 60, canvas.height - 60);

        // Header Banner
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(35, 35, canvas.width - 70, 120);
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1;
        ctx.strokeRect(35, 35, canvas.width - 70, 120);

        // Header Title
        ctx.fillStyle = '#1e293b';
        ctx.font = 'bold 24px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('RESIDENTIAL LEASE AGREEMENT', canvas.width / 2, 85);
        
        ctx.fillStyle = '#64748b';
        ctx.font = '12px monospace';
        ctx.fillText('HOME MANAGEMENT SYSTEM (HMS) SECURE SCANNER', canvas.width / 2, 115);
        ctx.fillText(`DOCUMENT ID: SCAN-${generateId('').toUpperCase()}`, canvas.width / 2, 135);

        // Left Alignment for body text
        ctx.textAlign = 'left';

        // Section 1: Parties
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 16px sans-serif';
        ctx.fillText('1. PARTIES & PROPERTY DETAILS', 60, 200);

        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(60, 210);
        ctx.lineTo(canvas.width - 60, 210);
        ctx.stroke();

        const tenantName = scanTenant ? scanTenant.name : formName || 'New Tenant';
        const rentAmount = scanTenant ? scanTenant.rentAmount : formRentAmount || 500;
        const targetPropId = scanTenant ? scanTenant.propertyId : formPropertyId;
        const propertyName = properties.find(p => p.id === targetPropId)?.name || 'Premium Property';
        const startDateStr = scanTenant ? scanTenant.startDate : formStartDate || new Date().toISOString().split('T')[0];

        ctx.fillStyle = '#334155';
        ctx.font = '14px sans-serif';
        ctx.fillText(`This lease is entered into between HMS LANDLORD L.L.C. and the Tenant:`, 60, 240);
        ctx.font = 'bold 14px sans-serif';
        ctx.fillStyle = '#4f46e5';
        ctx.fillText(`Tenant Name: ${tenantName}`, 80, 270);
        ctx.fillText(`Premises Name: ${propertyName}`, 80, 295);
        ctx.fillText(`Commencement Date: ${startDateStr}`, 80, 320);

        // Section 2: Financials
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 16px sans-serif';
        ctx.fillText('2. RENTAL PAYMENTS & TERMS', 60, 380);

        ctx.beginPath();
        ctx.moveTo(60, 390);
        ctx.lineTo(canvas.width - 60, 390);
        ctx.stroke();

        ctx.fillStyle = '#334155';
        ctx.font = '14px sans-serif';
        ctx.fillText(`The Tenant agrees to pay the agreed monthly rent rate to the Landlord:`, 60, 420);
        ctx.font = 'bold 14px sans-serif';
        ctx.fillStyle = '#10b981';
        ctx.fillText(`Monthly Rent: $${rentAmount} USD`, 80, 450);
        ctx.fillStyle = '#334155';
        ctx.fillText(`Due Date: First (1st) day of every calendar month.`, 80, 475);
        ctx.fillText(`Term Duration: Twelve (12) Months Fixed Contract`, 80, 500);

        // Legal Clauses (simulated lines)
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 16px sans-serif';
        ctx.fillText('3. STANDARD COVENANTS & CLAUSES', 60, 560);
        ctx.beginPath();
        ctx.moveTo(60, 570);
        ctx.lineTo(canvas.width - 60, 570);
        ctx.stroke();

        ctx.fillStyle = '#64748b';
        ctx.font = 'italic 12px sans-serif';
        const clauses = [
          "a. Use of Premises: The Tenant shall use the property strictly as a private residential dwelling and for no other purposes.",
          "b. Maintenance & Repairs: The Tenant shall keep the premises in a clean, hygienic, and sanitary condition.",
          "c. Alterations: Tenant shall not make any structural updates, painting, or remodeling without written consent.",
          "d. Right of Entry: Landlord reserves the right of entry for emergency repairs or inspect upon 24-hour notice.",
          "e. Late Fees: Payments delayed beyond the fifth (5th) of the month are subject to automatic 10% penalty logs.",
          "f. Subletting: Subletting the premises or assigning this lease agreement is strictly prohibited."
        ];
        clauses.forEach((line, index) => {
          ctx.fillText(line, 60, 600 + index * 25);
        });

        // Signatures Section
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 16px sans-serif';
        ctx.fillText('4. SIGNATURES & VALIDATION', 60, 800);
        ctx.beginPath();
        ctx.moveTo(60, 810);
        ctx.lineTo(canvas.width - 60, 810);
        ctx.stroke();

        // Landlord Sign Line
        ctx.fillStyle = '#334155';
        ctx.font = '12px sans-serif';
        ctx.fillText('LANDLORD REPRESENTATIVE:', 60, 840);
        ctx.beginPath();
        ctx.moveTo(60, 890);
        ctx.lineTo(300, 890);
        ctx.stroke();
        ctx.fillStyle = '#64748b';
        ctx.fillText('Mohamed Abdi (Maamule)', 60, 910);

        ctx.font = 'italic 20px serif';
        ctx.fillStyle = '#1e3a8a';
        ctx.fillText('Mohamed Abdi', 80, 880);

        // Tenant Sign Line
        ctx.fillStyle = '#334155';
        ctx.font = '12px sans-serif';
        ctx.fillText('LESSEE (TENANT):', 450, 840);
        ctx.beginPath();
        ctx.moveTo(450, 890);
        ctx.lineTo(canvas.width - 60, 890);
        ctx.stroke();
        ctx.fillStyle = '#64748b';
        ctx.fillText(`${tenantName} (Kirayste)`, 450, 910);

        ctx.font = 'italic 20px serif';
        ctx.fillStyle = '#1e3a8a';
        ctx.fillText(tenantName, 470, 880);

        // Seal / Rubber stamp
        ctx.strokeStyle = 'rgba(16, 185, 129, 0.7)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(canvas.width - 150, 750, 65, 0, 2 * Math.PI);
        ctx.stroke();
        
        ctx.fillStyle = 'rgba(16, 185, 129, 0.7)';
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('HMS SCANNED', canvas.width - 150, 735);
        ctx.fillText('APPROVED', canvas.width - 150, 755);
        
        ctx.font = '9px monospace';
        ctx.fillText(new Date().toISOString().split('T')[0], canvas.width - 150, 775);

        // Output image
        const dataUrl = canvas.toDataURL('image/png');
        setCapturedImage(dataUrl);
        setIsCameraActive(false);
      }
    }
  };

  const handleResetScan = () => {
    setCapturedImage(null);
    setCameraError(null);
    setIsCameraActive(true);
  };

  const handleSaveScannedDoc = () => {
    if (!capturedImage) return;

    const cleanDocName = scanDocName.trim() || `Lease_Scan_${Date.now()}`;
    const fileName = cleanDocName.endsWith('.png') ? cleanDocName : `${cleanDocName}.png`;

    if (scanCallback) {
      scanCallback(fileName, capturedImage);
    } else if (scanTenant) {
      const updatedDocs = [...(scanTenant.documents || []), fileName];
      
      const updatedTenant: Tenant = {
        ...scanTenant,
        documents: updatedDocs
      };

      onEditTenant(updatedTenant);
      localStorage.setItem(`scanned_doc_${fileName}`, capturedImage);

      // Create system notification
      const newNotif: AppNotification = {
        id: generateId('notif'),
        title: currentLanguage === 'so' ? 'Dukumiinti Cusub oo la Skaan-gareeyey' : 'New Lease Scanned',
        message: `Lease contract document "${fileName}" scanned & attached to tenant folder of ${scanTenant.name}.`,
        date: new Date().toISOString().split('T')[0],
        read: false,
        type: 'info'
      };
      onAddNotification(newNotif);

      triggerToast(
        currentLanguage === 'so'
          ? `Dukumiintiga "${fileName}" waa la skaan-gareeyey si guul leh!`
          : `Lease document "${fileName}" scanned and attached successfully!`,
        'success'
      );
    }

    // Reset and close
    setScanTenant(null);
    setScanCallback(null);
    setIsCameraActive(false);
    setCapturedImage(null);
    setCameraError(null);
  };

  const handleOpenScanFromForm = () => {
    setScanDocName(`Lease_Scan_${new Date().toISOString().split('T')[0]}`);
    setScanCallback(() => async (filename: string, base64: string) => {
      // Upload to Supabase Storage (or localStorage fallback)
      const path = `documents/${filename}`;
      const url = await uploadFileToSupabase(path, base64);
      setFormDocuments(prev => [...prev, filename]);
      // Store the resolved URL for later retrieval
      localStorage.setItem(`scanned_doc_${filename}`, url.startsWith('local://') ? base64 : url);
      triggerToast(currentLanguage === 'so' ? 'Waa la skaan-gareeyey dukumiintiga' : 'Lease document scanned & uploaded', 'success');
    });
    setScanTenant(null);
    setIsCameraActive(true);
  };

  // Add document handler
  const handleAddDocument = (e: FormEvent) => {
    e.preventDefault();
    if (!newDocName) return;
    const cleanDocName = newDocName.trim().endsWith('.pdf') ? newDocName.trim() : `${newDocName.trim()}.pdf`;
    setFormDocuments([...formDocuments, cleanDocName]);
    setNewDocName('');
    triggerToast(currentLanguage === 'so' ? 'Dukumiinti cusub ayaa lagu daray' : 'New document uploaded', 'success');
  };

  // Remove document handler
  const handleRemoveDoc = (index: number) => {
    const updated = formDocuments.filter((_, i) => i !== index);
    setFormDocuments(updated);
  };

  // Trigger alert sending simulation
  const handleOpenAlertModal = (tenant: Tenant) => {
    setAlertTenant(tenant);
    setAlertType('SMS');
    setAlertTemplate('Due');
    setCustomMessage('');
    setIsAlertModalOpen(true);
  };

  // Get alert body preview based on selected template
  const getAlertMessageBody = () => {
    if (!alertTenant) return '';
    const propName = properties.find(p => p.id === alertTenant.propertyId)?.name || 'Property';
    
    if (alertTemplate === 'Due') {
      return currentLanguage === 'so' 
        ? `Ku: ${alertTenant.name}, waxaa kuu soo baxay biilkii bishaan ee guriga ${propName} oo dhan $${alertTenant.rentAmount}. Fadlan bixi ka hor 1-da bisha. Mahadsanid.`
        : `Dear ${alertTenant.name}, your rent invoice of $${alertTenant.rentAmount} for ${propName} is ready for payment. Please settle before the 1st. Thank you.`;
    } else if (alertTemplate === 'Overdue') {
      return currentLanguage === 'so'
        ? `GURMAD/DIGNIIN: Ku: ${alertTenant.name}, biilkii kirada Guriga ${propName} oo dhan $${alertTenant.rentAmount} waa uu dib u dhacay (Overdue). Fadlan bixi sida ugu dhakhsaha badan.`
        : `URGENT NOTICE: Dear ${alertTenant.name}, your rent payment of $${alertTenant.rentAmount} for ${propName} is overdue. Please settle this immediately.`;
    } else {
      return customMessage || (currentLanguage === 'so' ? 'Ku: [Magaca], Farriin guud oo ku saabsan Guriga.' : 'Dear Tenant, General message regarding your lease.');
    }
  };

  // Send the alert – real API call with simulation fallback
  const handleSendAlertSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!alertTenant) return;

    setIsSendingAlert(true);
    const finalMessage = getAlertMessageBody();

    // Attempt real notification via backend API
    const destination = alertType === 'SMS' ? alertTenant.phone : alertTenant.email;
    const sent = await sendNotification({
      type: alertType,
      to: destination,
      subject: alertType === 'Email' ? `HMS Notification – ${alertTenant.name}` : undefined,
      message: finalMessage,
    });

    setIsSendingAlert(false);

    // Create a new log entry
    const newLog: AlertLog = {
      id: generateId('log'),
      tenantName: alertTenant.name,
      type: alertType,
      templateName: alertTemplate === 'Due' ? 'Rent Due Alert' : alertTemplate === 'Overdue' ? 'Overdue Alert' : 'Custom Message',
      message: finalMessage,
      date: new Date().toISOString().split('T')[0],
      status: alertType === 'SMS' ? 'Delivered' : 'Sent'
    };

    setAlertHistory([newLog, ...alertHistory]);

    // Send a real AppNotification
    const systemNotif: AppNotification = {
      id: generateId('notif'),
      title: alertType === 'SMS'
        ? (currentLanguage === 'so' ? 'Farriin SMS ah oo la diray' : 'SMS Alert Sent')
        : (currentLanguage === 'so' ? 'Email Ogeysiis oo la diray' : 'Email Notification Sent'),
      message: `${alertType} ${sent ? '✅ real delivery' : '🔵 simulated'} → ${alertTenant.name} (${destination}): "${finalMessage.substring(0, 50)}..."`,
      date: new Date().toISOString().split('T')[0],
      read: false,
      type: 'info'
    };

    onAddNotification(systemNotif);

    triggerToast(
      currentLanguage === 'so'
        ? `Ogeysiis ${alertType} ah ${sent ? 'si dhabta ah' : '(simulation)'} ayaa loo diray ${alertTenant.name}!`
        : `${alertType} alert ${sent ? 'sent' : '(simulated)'} to ${alertTenant.name}!`,
      'success'
    );

    setIsAlertModalOpen(false);
  };

  // Filter tenants list
  const filteredTenants = tenants.filter(t => {
    // If the logged in user is a Tenant, only show their own record!
    if (isTenantRole && t.email !== 'ahmed@hms.com' && t.name !== 'Ahmed Yasin') {
      return false;
    }

    const matchesSearch = t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          t.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          t.phone.includes(searchQuery);
    const matchesStatus = statusFilter === 'All' || t.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6" id="tenants-view-container">
      {/* Upper header section */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-100 pb-5">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight" id="tenants-title">
            {currentLanguage === 'so' ? 'Diiwaanka & Maamulka Kiraystayaasha' : 'Tenants Personal Records'}
          </h2>
          <p className="text-sm text-slate-500 font-sans mt-1">
            {currentLanguage === 'so' 
              ? 'Maamul xogta rasmiga ah, taleefannada, heshiiska kirada, dukumiintiyada, iyo dirista fariimaha SMS/Email.'
              : 'Manage tenant folders, personal data, signed contracts, documents, and dispatch instant SMS/Email alerts.'}
          </p>
        </div>

        {!isTenantRole && (
          <button
            onClick={handleOpenAddModal}
            className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white rounded-xl text-sm font-bold transition shadow-md cursor-pointer shrink-0"
            id="btn-add-tenant"
          >
            <UserPlus className="h-4.5 w-4.5" />
            <span>{currentLanguage === 'so' ? 'Kudar Kirayste' : 'Register Tenant'}</span>
          </button>
        )}
      </div>

      {/* Navigation Subtabs for Alerts Logs vs Directory */}
      <div className="flex border-b border-slate-200">
        <button
          onClick={() => setActiveSubTab('directory')}
          className={`px-5 py-3 text-sm font-bold border-b-2 transition flex items-center gap-2 cursor-pointer
            ${activeSubTab === 'directory' 
              ? 'border-indigo-600 text-indigo-600' 
              : 'border-transparent text-slate-500 hover:text-slate-800'}`}
        >
          <Users className="h-4 w-4" />
          <span>{currentLanguage === 'so' ? 'Galalka Kiraystayaasha' : 'Tenants Folders'}</span>
        </button>
        <button
          onClick={() => setActiveSubTab('alerts')}
          className={`px-5 py-3 text-sm font-bold border-b-2 transition flex items-center gap-2 cursor-pointer
            ${activeSubTab === 'alerts' 
              ? 'border-indigo-600 text-indigo-600' 
              : 'border-transparent text-slate-500 hover:text-slate-800'}`}
        >
          <History className="h-4 w-4" />
          <span>{currentLanguage === 'so' ? 'Taariikhda Ogeysiisyada' : 'Alert Dispatch History'}</span>
          <span className="bg-amber-100 text-amber-800 text-[10px] px-1.5 py-0.5 rounded-full font-mono font-bold">
            {alertHistory.length}
          </span>
        </button>
      </div>

      {activeSubTab === 'alerts' ? (
        /* Alerts Logs Panel */
        <div className="bg-white border border-slate-200/80 rounded-2xl shadow-sm overflow-hidden" id="alerts-history-panel">
          <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/40">
            <div>
              <h3 className="font-bold text-slate-800 text-sm">{currentLanguage === 'so' ? 'Ogeysiisyadii Kiraystayaasha Loo Diray' : 'Dispatched SMS/Email Transmission Log'}</h3>
              <p className="text-xs text-slate-400 font-sans mt-0.5">Diiwaanka fariimaha la bixiyey iyo kuwa overdue noqday.</p>
            </div>
            <span className="text-xs font-mono text-slate-400 bg-white border border-slate-200 px-2.5 py-1 rounded-lg">System Active</span>
          </div>

          <div className="divide-y divide-slate-100">
            {alertHistory.length === 0 ? (
              <div className="p-8 text-center text-slate-400 font-sans">
                No alerts have been sent out yet.
              </div>
            ) : (
              alertHistory.map((log) => (
                <div key={log.id} className="p-5 hover:bg-slate-50/50 transition flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="space-y-2 max-w-2xl">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-slate-800 text-sm">{log.tenantName}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider font-mono
                        ${log.type === 'SMS' ? 'bg-indigo-100 text-indigo-800' : 'bg-emerald-100 text-emerald-800'}`}>
                        {log.type}
                      </span>
                      <span className="text-xs text-slate-400 font-mono">{log.templateName}</span>
                    </div>
                    <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-100 font-sans whitespace-pre-line leading-relaxed">
                      {log.message}
                    </p>
                  </div>
                  <div className="md:text-right shrink-0 flex md:flex-col items-center md:items-end justify-between md:justify-start gap-2">
                    <span className="text-xs font-mono text-slate-400">{log.date}</span>
                    <span className="flex items-center gap-1 text-xs text-emerald-600 font-bold">
                      <CheckCircle className="h-3.5 w-3.5" />
                      {log.status === 'Delivered' ? (currentLanguage === 'so' ? 'La Gaarsiiyey' : 'Delivered') : (currentLanguage === 'so' ? 'La Diray' : 'Sent')}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        /* Directory List Tab */
        <>
          {/* Filters and search panel */}
          <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-sm flex flex-col md:flex-row gap-3 items-center justify-between" id="tenants-filters-bar">
            {/* Search */}
            <div className="relative w-full md:max-w-md">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder={currentLanguage === 'so' ? 'Ku baadh Magac, Email ama Taleefan...' : 'Search by tenant name, email, phone...'}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                id="search-tenants-input"
              />
            </div>

            {/* Status Filter */}
            <div className="flex gap-2 w-full md:w-auto overflow-x-auto shrink-0">
              <button
                onClick={() => setStatusFilter('All')}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer shrink-0
                  ${statusFilter === 'All' 
                    ? 'bg-slate-900 border-slate-900 text-white shadow-xs' 
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'}`}
              >
                {currentLanguage === 'so' ? 'Dhammaan' : 'All Tenants'}
              </button>
              <button
                onClick={() => setStatusFilter('Active')}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer shrink-0
                  ${statusFilter === 'Active' 
                    ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs' 
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'}`}
              >
                {currentLanguage === 'so' ? 'Kuwada Deggan (Active)' : 'Active Lease'}
              </button>
              <button
                onClick={() => setStatusFilter('Inactive')}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer shrink-0
                  ${statusFilter === 'Inactive' 
                    ? 'bg-rose-600 border-rose-600 text-white shadow-xs' 
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'}`}
              >
                {currentLanguage === 'so' ? 'Hore u baxay (Inactive)' : 'Inactive'}
              </button>
            </div>
          </div>

          {/* Tenants Bento/Cards Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6" id="tenants-cards-grid">
            {filteredTenants.length === 0 ? (
              <div className="col-span-full bg-white border border-slate-200/80 rounded-2xl p-12 text-center" id="empty-tenants-box">
                <Users className="h-12 w-12 text-slate-300 mx-auto mb-4" />
                <p className="font-bold text-slate-700">{currentLanguage === 'so' ? 'Ma jiro kiraystayaal la helay' : 'No tenants found'}</p>
                <p className="text-xs text-slate-400 mt-1">Iskuday inaad badasho baaritaankaaga ama kudar kirayste cusub.</p>
              </div>
            ) : (
              filteredTenants.map((tenant) => {
                const property = properties.find(p => p.id === tenant.propertyId);
                return (
                  <div 
                    key={tenant.id} 
                    className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-sm hover:shadow-md transition duration-200 flex flex-col justify-between gap-5 relative group"
                    id={`tenant-card-${tenant.id}`}
                  >
                    {/* Header info */}
                    <div className="flex justify-between items-start gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <h3 className="font-extrabold text-slate-800 text-base">{tenant.name}</h3>
                          <span className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase font-mono tracking-wider
                            ${tenant.status === 'Active' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-500'}`}>
                            {tenant.status}
                          </span>
                        </div>
                        <p className="text-xs font-mono text-slate-400">ID: {tenant.id}</p>
                      </div>

                      {/* Quick send message/alert button & Edit/Delete actions */}
                      <div className="flex gap-1">
                        {!isTenantRole && (
                          <button
                            onClick={() => handleOpenAlertModal(tenant)}
                            className="p-2 bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-100 rounded-lg text-xs font-bold flex items-center gap-1 transition cursor-pointer"
                            title="Dir Fariin Ogeysiis (SMS/Email)"
                          >
                            <Send className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">{currentLanguage === 'so' ? 'Ogeysii' : 'Send Alert'}</span>
                          </button>
                        )}
                        
                        {!isTenantRole && (
                          <div className="flex items-center bg-slate-50 border border-slate-100 rounded-lg p-0.5">
                            <button
                              onClick={() => handleOpenEditModal(tenant)}
                              className="p-1.5 hover:bg-white text-slate-500 hover:text-indigo-600 rounded transition cursor-pointer"
                              title="Edit"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => setDeleteConfirmId(tenant.id)}
                              className="p-1.5 hover:bg-white text-slate-500 hover:text-rose-600 rounded transition cursor-pointer"
                              title="Delete"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Quick contacts block */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-slate-50/50 p-3 rounded-xl border border-slate-100">
                      <div className="flex items-center gap-2 text-slate-600">
                        <Phone className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        <span className="font-mono">{tenant.phone}</span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-600 truncate">
                        <Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        <span className="truncate font-mono">{tenant.email}</span>
                      </div>
                    </div>

                    {/* Rent & Contract details */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                      <div>
                        <span className="block text-[10px] text-slate-400 font-mono uppercase tracking-wider">Property leased</span>
                        <span className="font-bold text-slate-800 text-xs truncate block">{property ? property.name : 'Unknown'}</span>
                        <span className="text-[10px] text-slate-400 font-sans block truncate">{property ? property.location : ''}</span>
                      </div>
                      <div>
                        <span className="block text-[10px] text-slate-400 font-mono uppercase tracking-wider">Rent amount</span>
                        <span className="font-extrabold text-indigo-700 text-xs block">{formatCurrency(tenant.rentAmount)}</span>
                        <span className="text-[10px] text-slate-400 font-mono block">bishiiba (monthly)</span>
                      </div>
                      <div>
                        <span className="block text-[10px] text-slate-400 font-mono uppercase tracking-wider">Lease contract</span>
                        <span className="font-semibold text-slate-700 text-xs block truncate" title={tenant.leaseContract}>
                          {tenant.leaseContract || '12-Month Standard'}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono block">Laga bilaabo: {tenant.startDate}</span>
                      </div>
                    </div>

                    {/* Signed Documents folder block */}
                    <div className="border-t border-slate-100 pt-3">
                      <div className="flex justify-between items-center mb-2">
                        <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                          <FileText className="h-3 w-3" />
                          <span>{currentLanguage === 'so' ? 'Dukumiintiyada Heshiiska (Documents Folder)' : 'Lease Documents & Attachments'}</span>
                        </h4>

                        {!isTenantRole && (
                          <button
                            onClick={() => {
                              setScanTenant(tenant);
                              setScanDocName(`Lease_Scan_${tenant.name.replace(/\s+/g, '_')}`);
                              setScanCallback(null);
                              setIsCameraActive(true);
                            }}
                            className="flex items-center gap-1 px-1.5 py-0.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 rounded text-[9px] font-bold border border-indigo-100 transition cursor-pointer"
                            title={currentLanguage === 'so' ? 'Skaan garee heshiiska' : 'Scan contract document'}
                          >
                            <Camera className="h-2.5 w-2.5" />
                            <span>{currentLanguage === 'so' ? 'Skaan' : 'Scan'}</span>
                          </button>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {tenant.documents && tenant.documents.length > 0 ? (
                          tenant.documents.map((doc, idx) => {
                            const isScanned = localStorage.getItem(`scanned_doc_${doc}`) !== null;
                            return (
                              <div 
                                key={idx}
                                className="flex items-center gap-1.5 px-2.5 py-1 bg-white border border-slate-200 hover:border-slate-300 rounded-lg text-[10px] font-mono text-slate-600 transition shadow-xs"
                              >
                                <FileText className={`h-3 w-3 ${isScanned ? 'text-indigo-500' : 'text-slate-400'} shrink-0`} />
                                <span className="max-w-[120px] truncate">{doc}</span>
                                {isScanned && (
                                  <button
                                    onClick={(e) => {
                                      e.preventDefault();
                                      const storedImage = localStorage.getItem(`scanned_doc_${doc}`);
                                      if (storedImage) {
                                        setViewDocImage(storedImage);
                                        setViewDocName(doc);
                                      }
                                    }}
                                    className="text-slate-400 hover:text-indigo-600 shrink-0 ml-1 cursor-pointer"
                                    title={currentLanguage === 'so' ? 'Fiiri dukumiintiga la skaan-gareeyey' : 'View scanned image'}
                                  >
                                    <Eye className="h-3 w-3" />
                                  </button>
                                )}
                                <a 
                                  href={isScanned ? localStorage.getItem(`scanned_doc_${doc}`) || '#' : '#'}
                                  download={doc}
                                  onClick={(e) => {
                                    if (!isScanned) {
                                      e.preventDefault();
                                      triggerToast(currentLanguage === 'so' ? `La soo dejiyey ${doc}` : `Downloaded file ${doc}`, 'success');
                                    }
                                  }}
                                  className="text-slate-400 hover:text-slate-800 shrink-0 ml-1"
                                >
                                  <Download className="h-3 w-3" />
                                </a>
                              </div>
                            );
                          })
                        ) : (
                          <span className="text-[10px] text-slate-400 italic">No documents attached to folder.</span>
                        )}
                      </div>
                    </div>

                    {/* Notes block */}
                    {tenant.notes && (
                      <div className="text-[10.5px] text-slate-500 italic bg-amber-50/40 p-2 border border-amber-100/30 rounded-lg">
                        <strong>Notes:</strong> {tenant.notes}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </>
      )}

      {/* Edit/Add Tenant Modal popup form */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-200 overflow-y-auto max-h-[90vh]">
            <div className="flex justify-between items-center pb-4 border-b border-slate-100">
              <h3 className="font-bold text-slate-800 text-base">
                {editingTenant 
                  ? (currentLanguage === 'so' ? 'Wax Ka Beddel Kiraystaha' : 'Edit Tenant Profile & Lease')
                  : (currentLanguage === 'so' ? 'Diiwaangeli Kirayste Cusub' : 'Register New Tenant Folder')}
              </h3>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-lg bg-slate-100 text-slate-400 hover:text-slate-700 transition cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveTenant} className="space-y-4 mt-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">Full Name *</label>
                  <input
                    type="text"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500/20"
                    placeholder="Ahmed Yasin"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">Phone Number *</label>
                  <input
                    type="text"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500/20 font-mono"
                    placeholder="+252 63..."
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">Email Address *</label>
                <input
                  type="email"
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500/20 font-mono"
                  placeholder="name@domain.com"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">Property Lease *</label>
                  <select
                    value={formPropertyId}
                    onChange={(e) => {
                      const propId = e.target.value;
                      setFormPropertyId(propId);
                      const prop = properties.find(p => p.id === propId);
                      if (prop) {
                        setFormRentAmount(prop.rentAmount);
                      }
                    }}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500/20"
                    required
                  >
                    <option value="">-- Select Leased Property --</option>
                    {properties.map(p => (
                      <option key={p.id} value={p.id}>{p.name} (${p.rentAmount}/mo)</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">Rent Amount ($ USD)</label>
                  <input
                    type="number"
                    value={formRentAmount}
                    onChange={(e) => setFormRentAmount(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500/20 font-mono"
                    min="10"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">Lease Start Date</label>
                  <input
                    type="date"
                    value={formStartDate}
                    onChange={(e) => setFormStartDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500/20 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">Lease Status</label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as 'Active' | 'Inactive')}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500/20"
                  >
                    <option value="Active">{currentLanguage === 'so' ? 'Kuwada Deggan (Active)' : 'Active Lease'}</option>
                    <option value="Inactive">{currentLanguage === 'so' ? 'Inactive' : 'Inactive'}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">Contract / Agreement Title</label>
                <input
                  type="text"
                  value={formLeaseContract}
                  onChange={(e) => setFormLeaseContract(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500/20"
                  placeholder="e.g., 1-Year Commercial Lease"
                />
              </div>

              {/* Document Manager Block in Modal */}
              <div className="border border-slate-100 p-3 rounded-xl bg-slate-50/50 space-y-3">
                <span className="block text-xs font-bold text-slate-600 uppercase tracking-wider">Document attachments (.pdf)</span>
                
                {/* Upload box */}
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newDocName}
                    onChange={(e) => setNewDocName(e.target.value)}
                    placeholder="e.g. Identity_Card_Scan"
                    className="flex-1 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleAddDocument}
                    className="px-3 py-1.5 bg-slate-800 hover:bg-slate-950 text-white rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Upload</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenScanFromForm}
                    className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer shrink-0"
                    title={currentLanguage === 'so' ? 'Ku skaan garee kamarada' : 'Scan with camera'}
                  >
                    <Camera className="h-3.5 w-3.5" />
                    <span>Scan</span>
                  </button>
                </div>

                {/* List of attachments inside modal */}
                <div className="flex flex-wrap gap-1">
                  {formDocuments.map((doc, idx) => (
                    <div 
                      key={idx}
                      className="flex items-center gap-1.5 px-2 py-1 bg-white border border-slate-200 rounded-lg text-[10px] font-mono text-slate-600"
                    >
                      <span>{doc}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveDoc(idx)}
                        className="text-rose-500 hover:text-rose-700 p-0.5"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">Notes / Remarks</label>
                <textarea
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500/20 h-16 resize-none"
                  placeholder="Dukumiintiyo dheeri ah ama faahfaahin muhiim ah..."
                />
              </div>

              <div className="flex gap-2.5 pt-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-2.5 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white rounded-xl text-xs font-bold transition shadow-md cursor-pointer"
                >
                  {currentLanguage === 'so' ? 'Keydi Xogta' : 'Save Tenant Folder'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Alert Center / Send Notification Modal Popup */}
      {isAlertModalOpen && alertTenant && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-3xl w-full p-6 shadow-2xl border border-slate-100 flex flex-col lg:flex-row gap-6">
            
            {/* Form configuration side */}
            <div className="flex-1 space-y-4">
              <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                <div>
                  <span className="text-[10px] font-bold text-amber-600 uppercase tracking-wider font-mono">Transmission Hub</span>
                  <h3 className="font-extrabold text-slate-900 text-base">
                    {currentLanguage === 'so' ? 'Dir Ogeysiis / Alert' : 'Dispatch Alert Notice'}
                  </h3>
                </div>
                <button 
                  onClick={() => setIsAlertModalOpen(false)}
                  className="lg:hidden p-1 rounded-lg bg-slate-100 text-slate-400 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSendAlertSubmit} className="space-y-4">
                {/* Channel Select */}
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">Choose Channel</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setAlertType('SMS')}
                      className={`py-2 px-3 rounded-xl border font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer
                        ${alertType === 'SMS' 
                          ? 'bg-indigo-600 border-indigo-600 text-white shadow-md' 
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'}`}
                    >
                      <Smartphone className="h-4 w-4" />
                      <span>SMS Alert</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setAlertType('Email')}
                      className={`py-2 px-3 rounded-xl border font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer
                        ${alertType === 'Email' 
                          ? 'bg-indigo-600 border-indigo-600 text-white shadow-md' 
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'}`}
                    >
                      <Mail className="h-4 w-4" />
                      <span>Email Alert</span>
                    </button>
                  </div>
                </div>

                {/* Templates Selector */}
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">Alert Template</label>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setAlertTemplate('Due')}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition cursor-pointer
                        ${alertTemplate === 'Due' ? 'bg-amber-100 border-amber-200 text-amber-800' : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'}`}
                    >
                      Rent Due / Biil Cusub
                    </button>
                    <button
                      type="button"
                      onClick={() => setAlertTemplate('Overdue')}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition cursor-pointer
                        ${alertTemplate === 'Overdue' ? 'bg-rose-100 border-rose-200 text-rose-800' : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'}`}
                    >
                      Overdue / Digniin Dib u Dhac
                    </button>
                    <button
                      type="button"
                      onClick={() => setAlertTemplate('Custom')}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition cursor-pointer
                        ${alertTemplate === 'Custom' ? 'bg-indigo-100 border-indigo-200 text-indigo-800' : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'}`}
                    >
                      General Custom Message
                    </button>
                  </div>
                </div>

                {/* Custom message text-area */}
                {alertTemplate === 'Custom' && (
                  <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">Enter Custom Message *</label>
                    <textarea
                      value={customMessage}
                      onChange={(e) => setCustomMessage(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs h-24 focus:ring-2 focus:ring-indigo-500/20"
                      placeholder={currentLanguage === 'so' ? 'Ku qor farriinta halkan...' : 'Type your message body...'}
                      required
                    />
                  </div>
                )}

                {/* Target Information summary */}
                <div className="bg-slate-50 border border-slate-200/60 p-3 rounded-xl space-y-1 text-xs">
                  <p className="text-slate-500 font-sans"><strong className="text-slate-700">Recipient:</strong> {alertTenant.name}</p>
                  <p className="text-slate-500 font-mono"><strong className="text-slate-700">Destination:</strong> {alertType === 'SMS' ? alertTenant.phone : alertTenant.email}</p>
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsAlertModalOpen(false)}
                    className="flex-1 py-2.5 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white rounded-xl text-xs font-bold transition shadow-md flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>{currentLanguage === 'so' ? 'Giri & Dir Ogeysiis' : 'Transmit Live Alert'}</span>
                  </button>
                </div>
              </form>
            </div>

            {/* Simulated Live Visual Device Preview Panel */}
            <div className="w-full lg:w-[280px] bg-slate-950 rounded-3xl p-4 flex flex-col justify-between border-4 border-slate-800 shadow-xl self-center" id="device-mockup">
              <div className="flex justify-between items-center text-[10px] text-slate-500 font-mono pb-2.5 border-b border-slate-900">
                <span>SIMNET</span>
                <span>10:35 AM</span>
                <span>84% ⚡</span>
              </div>

              {alertType === 'SMS' ? (
                /* SMS Message Preview */
                <div className="my-6 space-y-4 flex-1 flex flex-col justify-end">
                  <div className="text-center">
                    <span className="inline-block bg-slate-900 px-2.5 py-1 rounded-full text-[9px] text-slate-400 font-mono">
                      Today
                    </span>
                  </div>
                  <div className="bg-indigo-600 text-white text-[11px] p-3 rounded-2xl rounded-tr-none max-w-[90%] self-end shadow-xs leading-relaxed font-sans">
                    {getAlertMessageBody()}
                  </div>
                  <div className="text-[9px] text-slate-500 text-right font-mono pr-1">
                    Delivered via SMS Gateway
                  </div>
                </div>
              ) : (
                /* Email Preview */
                <div className="my-4 flex-1 flex flex-col justify-start space-y-3 bg-white p-3 rounded-xl text-slate-800">
                  <div className="border-b border-slate-100 pb-2 text-[9px]">
                    <p className="font-bold text-slate-700 truncate">From: billing@hms.com</p>
                    <p className="text-slate-400 truncate">To: {alertTenant.email}</p>
                    <p className="font-extrabold text-slate-800 mt-1 truncate">Subject: Urgent Notice Alert</p>
                  </div>
                  <p className="text-[10px] text-slate-600 leading-normal font-sans whitespace-pre-wrap flex-1 overflow-y-auto max-h-[160px]">
                    {getAlertMessageBody()}
                  </p>
                  <div className="border-t border-slate-100 pt-1.5 text-center text-[8px] text-slate-400 font-mono uppercase">
                    Unsubscribe &bull; GuryoMaamul LLC
                  </div>
                </div>
              )}

              <div className="h-1.5 w-16 bg-slate-800 rounded-full mx-auto mt-2 shrink-0" />
            </div>

          </div>
        </div>
      )}

      {/* Tenant Delete Confirmation Modal */}
      {deleteConfirmId && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 transition duration-200" id="tenant-delete-confirm-modal">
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
                  ? 'Tirtirista diiwaanka kiraystahan waa mid joogto ah oo aan dib loo celin karin.' 
                  : 'Permanently deleting this tenant record is irreversible and will remove all their contract details.'}
              </p>
            </div>
            <div className="flex w-full gap-2.5 pt-2">
              <button
                onClick={() => setDeleteConfirmId(null)}
                className="flex-1 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
                id="btn-delete-tenant-cancel"
              >
                {currentLanguage === 'so' ? 'Ka noqo' : 'Cancel'}
              </button>
              <button
                onClick={() => {
                  onDeleteTenant(deleteConfirmId);
                  setDeleteConfirmId(null);
                }}
                className="flex-1 py-2 bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white rounded-xl text-xs font-bold transition shadow-md cursor-pointer"
                id="btn-delete-tenant-confirm"
              >
                {currentLanguage === 'so' ? 'Haa, Tirtir' : 'Yes, Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Camera Document Scanner Modal */}
      {(scanTenant || scanCallback) && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-slate-100 flex flex-col gap-4 relative overflow-hidden">
            
            {/* Modal Header */}
            <div className="flex justify-between items-center pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Camera className="h-5 w-5 text-indigo-600 animate-pulse" />
                <div>
                  <h3 className="font-extrabold text-slate-900 text-base">
                    {currentLanguage === 'so' ? 'Skaanerka Dukumiintiyada' : 'Secure Lease Document Scanner'}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {scanTenant 
                      ? `${currentLanguage === 'so' ? 'U skaan-garee:' : 'Scanning for:'} ${scanTenant.name}` 
                      : (currentLanguage === 'so' ? 'U skaan-garee kirayste cusub' : 'Scanning for new tenant lease folder')}
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setScanTenant(null);
                  setScanCallback(null);
                  setIsCameraActive(false);
                  setCapturedImage(null);
                  setCameraError(null);
                }}
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 transition cursor-pointer"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            {/* Main content viewport */}
            <div className="relative bg-slate-950 rounded-2xl overflow-hidden aspect-[4/3] md:aspect-[16/10] flex items-center justify-center border-2 border-slate-900 group">
              
              {/* Invisible Canvas for snap capture/simulations */}
              <canvas ref={canvasRef} className="hidden" />

              {/* View 1: Active camera video stream */}
              {isCameraActive && !capturedImage && (
                <div className="w-full h-full relative">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                  
                  {/* Scanner guide framing overlay */}
                  <div className="absolute inset-0 border-[32px] border-black/50 pointer-events-none flex items-center justify-center">
                    <div className="w-[85%] h-[85%] border-2 border-dashed border-indigo-400 relative">
                      {/* Scanning visual crosshairs */}
                      <div className="absolute -top-1 -left-1 w-4 h-4 border-t-4 border-l-4 border-indigo-500" />
                      <div className="absolute -top-1 -right-1 w-4 h-4 border-t-4 border-r-4 border-indigo-500" />
                      <div className="absolute -bottom-1 -left-1 w-4 h-4 border-b-4 border-l-4 border-indigo-500" />
                      <div className="absolute -bottom-1 -right-1 w-4 h-4 border-b-4 border-r-4 border-indigo-500" />
                      
                      {/* Laser scanner guide animation */}
                      <div className="absolute left-0 right-0 h-0.5 bg-indigo-500/80 shadow-[0_0_8px_rgba(99,102,241,0.8)] animate-bounce" style={{ top: '10%' }} />
                    </div>
                  </div>

                  <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-slate-900/80 backdrop-blur-xs px-3 py-1.5 rounded-full text-[10px] text-white/90 flex items-center gap-1.5 font-mono">
                    <span className="w-2 h-2 bg-emerald-500 rounded-full animate-ping" />
                    <span>LIVE VIEWPORT</span>
                  </div>
                </div>
              )}

              {/* View 2: Captured image review */}
              {capturedImage && (
                <div className="w-full h-full relative flex items-center justify-center bg-slate-900 p-2">
                  <img
                    src={capturedImage}
                    alt="Captured Scan Preview"
                    className="max-w-full max-h-full object-contain rounded-lg border border-slate-800 shadow-xl"
                  />
                  <div className="absolute top-3 right-3 bg-indigo-600 text-white text-[10px] font-bold px-2.5 py-1 rounded-lg shadow-md font-mono">
                    CAPTURED SCAN
                  </div>
                </div>
              )}

              {/* View 3: Inactive camera / fallback/ permissions blocked */}
              {!isCameraActive && !capturedImage && (
                <div className="text-center p-6 space-y-4 max-w-sm">
                  <div className="h-16 w-16 bg-slate-900 rounded-full flex items-center justify-center text-slate-500 mx-auto border border-slate-800">
                    <VideoOff className="h-8 w-8" />
                  </div>
                  <div className="space-y-1.5">
                    <p className="font-bold text-slate-300 text-sm">
                      {cameraError ? (currentLanguage === 'so' ? 'Fariinta Kamarada' : 'Camera Restriction') : (currentLanguage === 'so' ? 'Kamaradu Diyaar Ma Aha' : 'Camera Feed Offline')}
                    </p>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      {cameraError || (currentLanguage === 'so' 
                        ? 'Click "Start Camera" si aad u fasaxdo kamarada ama "Simulate Scan" si aad u tijaabiso nidaamka si automatic ah.' 
                        : 'Click "Start Camera" to initiate live feed, or use "Simulate Scan" to test secure document generation inside this sandboxed container.')}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Document Name input */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider">
                {currentLanguage === 'so' ? 'Magaca Dukumiintiga Skaan-ka ah' : 'Scanned Document Name'}
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={scanDocName}
                  onChange={(e) => setScanDocName(e.target.value)}
                  placeholder="e.g. signed_lease_agreement_page1"
                  className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                />
                <span className="bg-slate-100 px-3 py-2 border border-slate-200 rounded-xl text-slate-500 text-sm font-mono flex items-center select-none">
                  .png
                </span>
              </div>
            </div>

            {/* Actions Footer */}
            <div className="flex flex-col sm:flex-row justify-between items-center gap-3 pt-3 border-t border-slate-100">
              
              {/* Left Side: Start Camera or Simulate fallback triggers */}
              <div className="flex gap-2 w-full sm:w-auto">
                {!isCameraActive && !capturedImage && (
                  <button
                    onClick={() => setIsCameraActive(true)}
                    className="flex-1 sm:flex-none px-4 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer animate-in fade-in"
                  >
                    <Video className="h-4 w-4" />
                    <span>{currentLanguage === 'so' ? 'Daar Kamarada' : 'Start Camera'}</span>
                  </button>
                )}
                
                {!capturedImage && (
                  <button
                    onClick={handleSimulateScan}
                    className="flex-1 sm:flex-none px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
                    title="Simulates standard scan with legal document template"
                  >
                    <Sparkles className="h-4 w-4 text-indigo-600" />
                    <span>{currentLanguage === 'so' ? 'Dhal Skaan' : 'Simulate Scan'}</span>
                  </button>
                )}
              </div>

              {/* Right Side: Capture, Save, Retake, Cancel actions */}
              <div className="flex gap-2 w-full sm:w-auto justify-end">
                {isCameraActive && !capturedImage && (
                  <button
                    onClick={handleCapture}
                    className="w-full sm:w-auto px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white rounded-xl text-xs font-bold transition shadow-md flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Camera className="h-4 w-4" />
                    <span>{currentLanguage === 'so' ? 'Skaan Garee' : 'Capture Scan'}</span>
                  </button>
                )}

                {capturedImage && (
                  <>
                    <button
                      onClick={handleResetScan}
                      className="flex-1 sm:flex-none px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-600 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className="h-4 w-4" />
                      <span>{currentLanguage === 'so' ? 'Hore u celi' : 'Retake'}</span>
                    </button>
                    <button
                      onClick={handleSaveScannedDoc}
                      className="flex-1 sm:flex-none px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white rounded-xl text-xs font-bold transition shadow-md flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle className="h-4 w-4" />
                      <span>{currentLanguage === 'so' ? 'Keydi Dukumiintiga' : 'Save & Attach'}</span>
                    </button>
                  </>
                )}
              </div>

            </div>
          </div>
        </div>
      )}

      {/* Lightbox Viewer for Scanned Documents */}
      {viewDocImage && (
        <div className="fixed inset-0 bg-slate-900/95 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-slate-900 text-white rounded-3xl max-w-2xl w-full p-5 shadow-2xl border border-slate-800/80 flex flex-col gap-4 relative max-h-[92vh] overflow-hidden">
            
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <div>
                <h3 className="font-extrabold text-white text-base tracking-tight font-sans">
                  {viewDocName || 'Scanned Document View'}
                </h3>
                <p className="text-[10px] text-slate-400 font-mono">HMS Secure Cloud Vault Persistence Layer</p>
              </div>
              <button
                onClick={() => {
                  setViewDocImage(null);
                  setViewDocName('');
                }}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition cursor-pointer"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            <div className="flex-1 bg-slate-950 rounded-2xl overflow-y-auto p-2 border border-slate-800 flex items-center justify-center">
              <img
                src={viewDocImage}
                alt="High-resolution Document Scan"
                className="max-w-full max-h-[60vh] object-contain rounded-lg"
              />
            </div>

            <div className="flex justify-between items-center text-xs text-slate-400 pt-2 border-t border-slate-800">
              <span className="font-mono text-[10px]">FORMAT: PNG DATAURI (LOSSLESS)</span>
              <a
                href={viewDocImage}
                download={viewDocName || 'HMS_Scanned_Document.png'}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-md"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{currentLanguage === 'so' ? 'La soo deg' : 'Download Scan'}</span>
              </a>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
