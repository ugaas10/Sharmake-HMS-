import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Wrench, 
  Search, 
  Plus, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  User, 
  Trash2, 
  Calendar, 
  X,
  TrendingUp,
  SlidersHorizontal,
  MapPin,
  Map,
  Filter,
  Layers,
  Sparkles,
  Info,
  Camera,
  Image,
  Video,
  VideoOff,
  RotateCcw,
  Eye,
  Upload,
  Mic,
  MicOff,
  Pencil
} from 'lucide-react';
import { TRANSLATIONS, Language } from '../translations';
import { MaintenanceTask, TaskStatus, TaskPriority, Property, User as UserType, UserRole } from '../types';
import { generateId } from '../utils';
import { 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  PieChart, 
  Pie, 
  Cell 
} from 'recharts';

interface TasksPageProps {
  currentLanguage: Language;
  currentRole: UserRole;
  tasks: MaintenanceTask[];
  properties: Property[];
  systemUsers: UserType[];
  onAddTask: (task: MaintenanceTask) => void;
  onUpdateTask?: (task: MaintenanceTask) => void;
  onUpdateTaskStatus: (id: string, status: TaskStatus) => void;
  onUpdateTaskPriority: (id: string, priority: TaskPriority) => void;
  onDeleteTask: (id: string) => void;
  triggerToast?: (msg: string, type: 'info' | 'success') => void;
}

const MOCK_ISSUE_PHOTOS = [
  {
    name: 'Tubo Jaban (Leaking Pipe)',
    url: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&q=80&w=600',
    emoji: '🚰'
  },
  {
    name: 'Daaqad Jabtay (Broken Glass)',
    url: 'https://images.unsplash.com/photo-1508873696983-2df519f0397e?auto=format&fit=crop&q=80&w=600',
    emoji: '🪟'
  },
  {
    name: 'Koronto Khaldan (Short Circuit)',
    url: 'https://images.unsplash.com/photo-1498084393753-b411b2d26b34?auto=format&fit=crop&q=80&w=600',
    emoji: '⚡'
  },
  {
    name: 'Derbi Dillaacay (Wall Crack)',
    url: 'https://images.unsplash.com/photo-1590069261209-f8e9b8642343?auto=format&fit=crop&q=80&w=600',
    emoji: '🧱'
  },
  {
    name: 'Quful xun (Lock Issue)',
    url: 'https://images.unsplash.com/photo-1510519138101-570d1dca3d66?auto=format&fit=crop&q=80&w=600',
    emoji: '🔑'
  }
];

const PRIORITY_BADGES = {
  High: 'bg-rose-50 text-rose-700 border-rose-100',
  Medium: 'bg-amber-50 text-amber-700 border-amber-100',
  Low: 'bg-blue-50 text-blue-700 border-blue-100'
};

const STATUS_COLORS = {
  Pending: 'bg-slate-100 text-slate-600',
  'In Progress': 'bg-indigo-50 text-indigo-700 border border-indigo-100',
  Completed: 'bg-emerald-50 text-emerald-700 border border-emerald-100'
};

const PROPERTY_COORDINATES: Record<string, { x: string; y: string; region: string }> = {
  'prop-1': { x: '35%', y: '35%', region: 'Hargeisa' },
  'prop-2': { x: '68%', y: '68%', region: 'Mogadishu' },
  'prop-3': { x: '78%', y: '72%', region: 'Mogadishu' },
};

const getDeadlineStatus = (dueDateStr: string, status: TaskStatus, currentLanguage: 'en' | 'so') => {
  if (status === 'Completed') {
    return {
      type: 'completed',
      label: currentLanguage === 'so' ? 'Waa la dhameeyay' : 'Completed',
      daysLabel: currentLanguage === 'so' ? 'Hawshu waa dhammaatay' : 'Task is done',
      className: 'border-l-4 border-l-emerald-500 bg-emerald-50/10 hover:bg-emerald-50/20',
      badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-100',
      iconColor: 'text-emerald-600',
      daysLeft: 0
    };
  }
  
  try {
    const due = new Date(dueDateStr);
    const today = new Date('2026-07-04');
    
    due.setHours(0,0,0,0);
    today.setHours(0,0,0,0);
    
    const diffTime = due.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays < 0) {
      return {
        type: 'overdue',
        label: currentLanguage === 'so' ? 'Waa la Daahay!' : 'Overdue!',
        daysLabel: currentLanguage === 'so' ? `${Math.abs(diffDays)} maalmood ayaa laga soo gudbay` : `${Math.abs(diffDays)} days overdue`,
        className: 'border-l-4 border-l-rose-500 bg-rose-50/5 hover:bg-rose-50/10',
        badgeClass: 'bg-rose-50 text-rose-700 border-rose-100',
        iconColor: 'text-rose-600',
        daysLeft: diffDays
      };
    } else if (diffDays === 0) {
      return {
        type: 'due-today',
        label: currentLanguage === 'so' ? 'Maanta ku eg!' : 'Due Today!',
        daysLabel: currentLanguage === 'so' ? 'Maanta ayaa ugu dambaysa' : 'Due by end of today',
        className: 'border-l-4 border-l-amber-500 bg-amber-50/5 hover:bg-amber-50/10 animate-pulse',
        badgeClass: 'bg-amber-50 text-amber-700 border-amber-100',
        iconColor: 'text-amber-600',
        daysLeft: diffDays
      };
    } else if (diffDays <= 2) {
      return {
        type: 'approaching',
        label: currentLanguage === 'so' ? 'Soo dhow!' : 'Approaching!',
        daysLabel: currentLanguage === 'so' ? `${diffDays} maalmood ayaa ku hadhay` : `${diffDays} days left`,
        className: 'border-l-4 border-l-orange-500 bg-orange-50/5 hover:bg-orange-50/10',
        badgeClass: 'bg-orange-50 text-orange-700 border-orange-100',
        iconColor: 'text-orange-600',
        daysLeft: diffDays
      };
    } else {
      return {
        type: 'ontrack',
        label: currentLanguage === 'so' ? 'Xilliga ku habboon' : 'On Track',
        daysLabel: currentLanguage === 'so' ? `${diffDays} maalmood ayaa dhiman` : `${diffDays} days left`,
        className: 'border-l-4 border-l-slate-200 hover:border-l-indigo-400',
        badgeClass: 'bg-slate-50 text-slate-700 border-slate-100',
        iconColor: 'text-slate-500',
        daysLeft: diffDays
      };
    }
  } catch (e) {
    return {
      type: 'unknown',
      label: '',
      daysLabel: '',
      className: '',
      badgeClass: '',
      iconColor: '',
      daysLeft: 999
    };
  }
};

export default function TasksPage({
  currentLanguage,
  currentRole,
  tasks,
  properties,
  systemUsers,
  onAddTask,
  onUpdateTask,
  onUpdateTaskStatus,
  onUpdateTaskPriority,
  onDeleteTask,
  triggerToast
}: TasksPageProps) {
  const t = TRANSLATIONS[currentLanguage];
  const isTenant = currentRole === 'Tenant';
  const isManager = currentRole === 'Manager';

  // Filters state
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<TaskStatus | 'All'>('All');
  const [filterPriority, setFilterPriority] = useState<TaskPriority | 'All'>('All');
  const [filterDeadline, setFilterDeadline] = useState<'All' | 'Overdue' | 'Approaching' | 'On Track'>('All');
  
  // Map visualization states
  const [showMapView, setShowMapView] = useState(true);
  const [showAnalyticsView, setShowAnalyticsView] = useState(true);
  const [selectedPropertyId, setSelectedPropertyId] = useState<string | null>(null);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // Form States
  const [formTitle, setFormTitle] = useState('');
  const [formPropertyId, setFormPropertyId] = useState('');
  const [formAssignedId, setFormAssignedId] = useState('');
  const [formPriority, setFormPriority] = useState<TaskPriority>('Medium');
  const [formDueDate, setFormDueDate] = useState('2026-07-01');
  const [formDescription, setFormDescription] = useState('');

  // Edit Form States
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<MaintenanceTask | null>(null);
  const [editFormTitle, setEditFormTitle] = useState('');
  const [editFormPropertyId, setEditFormPropertyId] = useState('');
  const [editFormAssignedId, setEditFormAssignedId] = useState('');
  const [editFormPriority, setEditFormPriority] = useState<TaskPriority>('Medium');
  const [editFormDueDate, setEditFormDueDate] = useState('');
  const [editFormDescription, setEditFormDescription] = useState('');
  const [editAttachedPhoto, setEditAttachedPhoto] = useState('');

  // Photo & Camera States
  const [attachedPhoto, setAttachedPhoto] = useState<string>('');
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  // Lightbox for viewing full size photo
  const [selectedLightboxPhoto, setSelectedLightboxPhoto] = useState<{ url: string; title: string } | null>(null);

  // Voice dictation / Speech recognition states
  const [isListening, setIsListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(true);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    // @ts-ignore
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSpeechSupported(false);
    }
  }, []);

  const toggleListening = () => {
    // @ts-ignore
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      if (triggerToast) {
        triggerToast(
          currentLanguage === 'so'
            ? 'Codsiga hadalka (Speech Recognition) laguma taageerayo biraawsarkaaga ama halkan.'
            : 'Speech Recognition is not supported in this browser.',
          'info'
        );
      }
      return;
    }

    if (isListening) {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      setIsListening(false);
    } else {
      try {
        const recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = false;
        
        // Use Somali language tag for Somali language, English for English language
        recognition.lang = currentLanguage === 'so' ? 'so-SO' : 'en-US';

        recognition.onstart = () => {
          setIsListening(true);
          if (triggerToast) {
            triggerToast(
              currentLanguage === 'so' 
                ? 'Makaroofoonka waa daaran yahay... Fadlan hadal hadda' 
                : 'Microphone is active! Please speak now...',
              'success'
            );
          }
        };

        recognition.onresult = (event: any) => {
          const result = event.results[0][0].transcript;
          if (result) {
            setFormDescription(prev => prev + (prev ? ' ' : '') + result);
            if (triggerToast) {
              triggerToast(
                currentLanguage === 'so'
                  ? `La qoray: "${result}"`
                  : `Dictated: "${result}"`,
                'success'
              );
            }
          }
        };

        recognition.onerror = (event: any) => {
          console.error("Speech recognition error:", event.error);
          setIsListening(false);
          if (event.error === 'not-allowed') {
            if (triggerToast) {
              triggerToast(
                currentLanguage === 'so'
                  ? 'Oggolaanshaha makaroofoonka waa la diiday. Fadlan u oggolow barowsarka.'
                  : 'Microphone access denied. Please allow microphone permission in your browser.',
                'info'
              );
            }
          } else {
            if (triggerToast) {
              triggerToast(
                currentLanguage === 'so' ? `Cillad: ${event.error}` : `Error: ${event.error}`,
                'info'
              );
            }
          }
        };

        recognition.onend = () => {
          setIsListening(false);
        };

        recognitionRef.current = recognition;
        recognition.start();
      } catch (err: any) {
        console.error("Error starting speech recognition:", err);
        setIsListening(false);
      }
    }
  };

  const startCamera = async () => {
    setCameraError(null);
    setIsCameraActive(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false
      });
      setCameraStream(stream);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(err => console.error("Error playing video:", err));
      }
    } catch (err: any) {
      console.error("Camera access error:", err);
      setCameraError(
        currentLanguage === 'so'
          ? 'Kamirada dhabta ah lama heli karo (Fadlan isticmaal sawirada diyaarka ah ama soo rar)'
          : 'Real camera not accessible (Please use simulator or upload/choose below)'
      );
    }
  };

  const stopCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach(track => track.stop());
      setCameraStream(null);
    }
    setIsCameraActive(false);
  };

  const capturePhoto = () => {
    if (videoRef.current) {
      const video = videoRef.current;
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg');
        setAttachedPhoto(dataUrl);
        stopCamera();
        if (triggerToast) {
          triggerToast(
            currentLanguage === 'so' ? 'Sawirka si guul leh ayaa loo qaaday!' : 'Photo captured successfully!',
            'success'
          );
        }
      }
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string') {
          setAttachedPhoto(reader.result);
          if (triggerToast) {
            triggerToast(
              currentLanguage === 'so' ? 'Sawirka waa la soo roray!' : 'Image uploaded successfully!',
              'success'
            );
          }
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // Handle Save Task
  const handleSaveTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle || !formPropertyId || !formAssignedId) return;

    const property = properties.find(p => p.id === formPropertyId);
    const user = systemUsers.find(u => u.id === formAssignedId);

    if (property && user) {
      onAddTask({
        id: generateId('task'),
        title: formTitle,
        propertyId: property.id,
        propertyName: property.name,
        assignedToId: user.id,
        assignedToName: user.name,
        dueDate: formDueDate,
        status: 'Pending',
        priority: formPriority,
        description: formDescription,
        photoUrl: attachedPhoto || undefined
      });
      setIsModalOpen(false);
      // Reset
      setFormTitle('');
      setFormDescription('');
      setAttachedPhoto('');
    }
  };

  const handleOpenEditModal = (task: MaintenanceTask) => {
    setEditingTask(task);
    setEditFormTitle(task.title);
    setEditFormPropertyId(task.propertyId);
    setEditFormAssignedId(task.assignedToId);
    setEditFormPriority(task.priority);
    setEditFormDueDate(task.dueDate);
    setEditFormDescription(task.description || '');
    setEditAttachedPhoto(task.photoUrl || '');
    setIsEditModalOpen(true);
  };

  const handleUpdateTaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTask || !editFormTitle || !editFormPropertyId || !editFormAssignedId) return;

    const property = properties.find(p => p.id === editFormPropertyId);
    const user = systemUsers.find(u => u.id === editFormAssignedId);

    if (property && user && onUpdateTask) {
      onUpdateTask({
        ...editingTask,
        title: editFormTitle,
        propertyId: property.id,
        propertyName: property.name,
        assignedToId: user.id,
        assignedToName: user.name,
        dueDate: editFormDueDate,
        priority: editFormPriority,
        description: editFormDescription,
        photoUrl: editAttachedPhoto || undefined
      });
      setIsEditModalOpen(false);
      setEditingTask(null);
    }
  };

  const handleEditFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string') {
          setEditAttachedPhoto(reader.result);
          if (triggerToast) {
            triggerToast(
              currentLanguage === 'so' ? 'Sawirka waa la soo roray!' : 'Image uploaded successfully!',
              'success'
            );
          }
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleDownloadICS = (task: MaintenanceTask) => {
    // task.dueDate is in YYYY-MM-DD format (e.g. "2026-07-01")
    const dateStr = task.dueDate.replace(/-/g, '');
    const dtStart = `${dateStr}T090000`;
    const dtEnd = `${dateStr}T100000`;
    
    // Stable timestamp
    const now = new Date();
    const year = now.getUTCFullYear();
    const month = String(now.getUTCMonth() + 1).padStart(2, '0');
    const day = String(now.getUTCDate()).padStart(2, '0');
    const hours = String(now.getUTCHours()).padStart(2, '0');
    const minutes = String(now.getUTCMinutes()).padStart(2, '0');
    const seconds = String(now.getUTCSeconds()).padStart(2, '0');
    const dtStamp = `${year}${month}${day}T${hours}${minutes}${seconds}Z`;

    const cleanDescription = (task.description || '')
      .replace(/\\/g, '\\\\')
      .replace(/,/g, '\\,')
      .replace(/;/g, '\\;')
      .replace(/\n/g, '\\n');

    const cleanTitle = task.title
      .replace(/\\/g, '\\\\')
      .replace(/,/g, '\\,')
      .replace(/;/g, '\\;');

    const cleanLocation = (task.propertyName || '')
      .replace(/\\/g, '\\\\')
      .replace(/,/g, '\\,')
      .replace(/;/g, '\\;');

    const icsLines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//GuryoMaamul//Maintenance Tasks//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      `UID:${task.id}-${dtStamp}@guryomaamul.com`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART;TZID=Africa/Mogadishu:${dtStart}`,
      `DTEND;TZID=Africa/Mogadishu:${dtEnd}`,
      `SUMMARY:${cleanTitle}`,
      `DESCRIPTION:${cleanDescription}\\n\\nAssigned To: ${task.assignedToName}\\nPriority: ${task.priority}\\nStatus: ${task.status}`,
      `LOCATION:${cleanLocation}`,
      'STATUS:CONFIRMED',
      'SEQUENCE:0',
      'END:VEVENT',
      'END:VCALENDAR'
    ];

    const icsString = icsLines.join('\r\n');
    const blob = new Blob([icsString], { type: 'text/calendar;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${task.title.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_task.ics`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    if (triggerToast) {
      triggerToast(
        currentLanguage === 'so' 
          ? 'Faylka Kalandarka (.ics) waa la soo dejiyay! Waxaad hadda ku dhoofsan kartaa Google Calendar.' 
          : 'Calendar (.ics) file downloaded! You can now import it to Google Calendar.',
        'success'
      );
    }
  };

  // Filtered tasks
  // Tenant only sees tasks belonging to "Villa Shaacoor" (their assigned property) or assigned specifically to them
  const filteredTasks = tasks.filter(task => {
    if (isTenant && !task.propertyName.includes("Shaacoor") && task.assignedToName !== "Ahmed Yasin") {
      return false;
    }
    const matchesSearch = task.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          task.propertyName.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          task.assignedToName.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = filterStatus === 'All' || task.status === filterStatus;
    const matchesPriority = filterPriority === 'All' || task.priority === filterPriority;
    const matchesPropertyMap = !selectedPropertyId || task.propertyId === selectedPropertyId;

    let matchesDeadline = true;
    if (filterDeadline !== 'All') {
      const deadline = getDeadlineStatus(task.dueDate, task.status, currentLanguage);
      if (filterDeadline === 'Overdue') {
        matchesDeadline = deadline.type === 'overdue' || deadline.type === 'due-today';
      } else if (filterDeadline === 'Approaching') {
        matchesDeadline = deadline.type === 'approaching';
      } else if (filterDeadline === 'On Track') {
        matchesDeadline = deadline.type === 'ontrack' || task.status === 'Completed';
      }
    }

    return matchesSearch && matchesStatus && matchesPriority && matchesPropertyMap && matchesDeadline;
  });

  // Calculate cluster stats for each property for map visualization
  const propertyClusters = properties.map(property => {
    const propertyTasks = tasks.filter(task => {
      if (isTenant && !task.propertyName.includes("Shaacoor") && task.assignedToName !== "Ahmed Yasin") {
        return false;
      }
      return task.propertyId === property.id;
    });

    const pending = propertyTasks.filter(t => t.status === 'Pending').length;
    const inProgress = propertyTasks.filter(t => t.status === 'In Progress').length;
    const completed = propertyTasks.filter(t => t.status === 'Completed').length;
    const activeTasks = pending + inProgress;
    const highPriority = propertyTasks.filter(t => t.priority === 'High' && t.status !== 'Completed').length;

    return {
      property,
      tasksCount: propertyTasks.length,
      pending,
      inProgress,
      completed,
      activeTasks,
      highPriority,
      tasks: propertyTasks
    };
  });

  return (
    <div className="space-y-6" id="tasks-page">
      {/* Upper header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800 tracking-tight">{t.tasksMaintenance}</h2>
          <p className="text-sm text-slate-500 mt-0.5">La soco hawlaha nadiifinta iyo dayactirada guryaha.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              setShowMapView(!showMapView);
            }}
            className={`flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition shadow-xs cursor-pointer border ${
              showMapView 
                ? 'bg-slate-800 text-white border-slate-700 hover:bg-slate-700' 
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
            id="btn-toggle-task-map"
          >
            <Map className="h-4 w-4" />
            <span>{showMapView ? t.hideMap : t.showMap}</span>
          </button>
          <button
            onClick={() => {
              setShowAnalyticsView(!showAnalyticsView);
            }}
            className={`flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition shadow-xs cursor-pointer border ${
              showAnalyticsView 
                ? 'bg-slate-800 text-white border-slate-700 hover:bg-slate-700' 
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
            id="btn-toggle-task-analytics"
          >
            <TrendingUp className="h-4 w-4 text-violet-500" />
            <span>{showAnalyticsView ? (currentLanguage === 'so' ? 'Qari Falanqaynta' : 'Hide Analytics') : (currentLanguage === 'so' ? 'Falanqaynta' : 'Analytics')}</span>
          </button>
          {!isTenant && (
            <button
              onClick={() => {
                setFormPropertyId(properties[0]?.id || '');
                setFormAssignedId(systemUsers[0]?.id || '');
                setIsModalOpen(true);
              }}
              className="flex items-center gap-1.5 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white rounded-xl text-sm font-semibold transition shadow-md shadow-indigo-600/10 cursor-pointer"
              id="btn-create-task"
            >
              <Plus className="h-4.5 w-4.5" />
              <span>{t.addNewTask}</span>
            </button>
          )}
        </div>
      </div>

      {/* Map Visualization Panel */}
      {showMapView && (
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 md:p-5 shadow-xs grid grid-cols-1 lg:grid-cols-3 gap-5" id="task-map-container">
          {/* SVG Map Area */}
          <div className="lg:col-span-2 bg-slate-900 rounded-xl relative overflow-hidden h-[340px] border border-slate-800 shadow-inner flex flex-col justify-between p-4">
            
            {/* Map subtle backdrop pattern */}
            <div className="absolute inset-0 opacity-15 pointer-events-none">
              <svg width="100%" height="100%">
                <defs>
                  <pattern id="mapDotPattern" width="16" height="16" patternUnits="userSpaceOnUse">
                    <circle cx="2" cy="2" r="1" fill="#ffffff" />
                  </pattern>
                </defs>
                <rect width="100%" height="100%" fill="url(#mapDotPattern)" />
              </svg>
            </div>

            {/* Somalia map layout lines */}
            <div className="absolute inset-0 pointer-events-none opacity-20 flex items-center justify-center">
              <svg width="100%" height="100%" viewBox="0 0 500 300" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path 
                  d="M 50 250 C 90 200, 120 180, 160 140 C 200 100, 240 70, 310 60 C 380 50, 430 70, 450 110 C 470 150, 460 210, 410 240 C 370 264, 300 280, 250 285" 
                  stroke="#6366f1" 
                  strokeWidth="3.5" 
                  strokeLinecap="round"
                  strokeDasharray="4 4"
                />
                <path d="M 160 140 Q 280 180, 410 240" stroke="#4f46e5" strokeWidth="1" strokeDasharray="3 3" />
                <path d="M 160 140 Q 300 150, 460 110" stroke="#4f46e5" strokeWidth="1" strokeDasharray="3 3" />
              </svg>
            </div>

            {/* Top Info Bar */}
            <div className="relative z-10 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="flex h-2.5 w-2.5 relative">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-indigo-500"></span>
                </span>
                <span className="text-[10px] tracking-widest font-mono text-slate-400 font-bold uppercase">
                  {currentLanguage === 'so' ? 'NIDAAMKA MAAMULKA JIDKA' : 'GEO-LOCATIONAL MONITOR'}
                </span>
              </div>
              <div className="text-[10px] font-mono text-indigo-400 bg-indigo-950/40 border border-indigo-900 px-2 py-0.5 rounded font-bold uppercase">
                {currentLanguage === 'so' ? 'Heerka Gobolka' : 'Active Region Tracking'}
              </div>
            </div>

            {/* Map Canvas: Interactive Pins Overlay */}
            <div className="relative flex-1 w-full my-4">
              {propertyClusters.map(({ property, activeTasks, highPriority, tasksCount }) => {
                const coords = PROPERTY_COORDINATES[property.id] || { x: '50%', y: '50%', region: 'Somalia' };
                const isSelected = selectedPropertyId === property.id;
                
                let pinColor = 'bg-slate-400 border-slate-300';
                let ringColor = 'bg-slate-400/30';
                if (activeTasks > 0) {
                  if (highPriority > 0) {
                    pinColor = 'bg-rose-500 border-rose-300';
                    ringColor = 'bg-rose-500/40';
                  } else {
                    pinColor = 'bg-amber-500 border-amber-300';
                    ringColor = 'bg-amber-500/40';
                  }
                } else if (tasksCount > 0) {
                  pinColor = 'bg-emerald-500 border-emerald-300';
                  ringColor = 'bg-emerald-500/30';
                }

                return (
                  <div
                    key={property.id}
                    className="absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-300 cursor-pointer group z-20"
                    style={{ left: coords.x, top: coords.y }}
                    onClick={() => {
                      if (selectedPropertyId === property.id) {
                        setSelectedPropertyId(null);
                      } else {
                        setSelectedPropertyId(property.id);
                      }
                    }}
                  >
                    {activeTasks > 0 && (
                      <span className={`animate-ping absolute -inset-2 rounded-full opacity-60 pointer-events-none ${ringColor}`} />
                    )}

                    <div className={`h-8 w-8 rounded-full border-2 flex items-center justify-center transition-all shadow-lg relative z-10
                      ${isSelected ? 'scale-125 ring-4 ring-indigo-500/40' : 'group-hover:scale-110'}
                      ${pinColor}`}
                    >
                      {activeTasks > 0 ? (
                        <span className="text-[10px] font-mono font-black text-white">{activeTasks}</span>
                      ) : (
                        <CheckCircle2 className="h-4 w-4 text-white" />
                      )}
                    </div>

                    <div className="absolute left-10 top-1/2 -translate-y-1/2 pointer-events-none md:pointer-events-auto bg-slate-900 text-white rounded-lg p-2 shadow-xl border border-slate-800 w-44 opacity-0 scale-95 group-hover:opacity-100 group-hover:scale-100 transition-all z-50">
                      <p className="font-bold text-xs truncate">{property.name}</p>
                      <p className="text-[9px] font-mono text-indigo-400 mt-0.5">{coords.region}</p>
                      <div className="mt-1.5 pt-1 border-t border-slate-800 flex justify-between text-[9px] font-mono">
                        <span className="text-slate-400">Tasks: {tasksCount}</span>
                        {activeTasks > 0 ? (
                          <span className="text-amber-400 font-bold">Active: {activeTasks}</span>
                        ) : (
                          <span className="text-emerald-400 font-bold">Clear</span>
                        )}
                      </div>
                    </div>

                    <span className="absolute -bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap text-[9px] font-mono font-bold tracking-tight text-slate-400 uppercase">
                      {property.name.split(' ')[0]}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Bottom Legend */}
            <div className="relative z-10 flex flex-wrap gap-x-4 gap-y-1.5 border-t border-slate-800/60 pt-3 text-[10px] font-mono text-slate-400">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                <span>{currentLanguage === 'so' ? 'Degdeg ah' : 'High Priority'}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                <span>{currentLanguage === 'so' ? 'Dhexdhexaad' : 'Active Tasks'}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                <span>{currentLanguage === 'so' ? 'Dhammaaday' : 'Completed'}</span>
              </div>
              <div className="ml-auto text-slate-500 text-[9px] font-semibold hidden sm:inline">
                {currentLanguage === 'so' ? 'Guji biinka si aad u sifeeyso' : 'Click marker to filter tasks'}
              </div>
            </div>
          </div>

          {/* Map Side Panel Detail / Cluster Breakdown */}
          <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-sm flex flex-col justify-between h-[340px]" id="task-map-sidebar">
            {selectedPropertyId ? (() => {
              const cluster = propertyClusters.find(c => c.property.id === selectedPropertyId);
              if (!cluster) return null;
              const { property, activeTasks, tasksCount, tasks: clusterTasks } = cluster;
              
              return (
                <div className="flex flex-col h-full justify-between space-y-3">
                  <div className="space-y-3 overflow-hidden flex-1 flex flex-col">
                    <div className="flex justify-between items-start">
                      <div>
                        <span className="text-[10px] font-mono font-bold text-indigo-600 uppercase tracking-widest block">Selected Property</span>
                        <h4 className="font-extrabold text-slate-900 text-sm mt-0.5 leading-snug">{property.name}</h4>
                        <p className="text-[10px] text-slate-500 font-medium font-mono mt-0.5">{property.location}</p>
                      </div>
                      <button 
                        onClick={() => setSelectedPropertyId(null)}
                        className="p-1 rounded bg-slate-100 text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition cursor-pointer"
                        title="Clear filter"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-center">
                      <div className="p-2 border border-slate-100 rounded-lg bg-slate-50/50">
                        <span className="text-[9px] font-mono text-slate-500 block uppercase font-bold">Total Tasks</span>
                        <span className="text-base font-black text-slate-800 font-mono block mt-0.5">{tasksCount}</span>
                      </div>
                      <div className="p-2 border border-slate-100 rounded-lg bg-indigo-50/30">
                        <span className="text-[9px] font-mono text-slate-500 block uppercase font-bold">Active Tasks</span>
                        <span className="text-base font-black text-indigo-700 font-mono block mt-0.5">{activeTasks}</span>
                      </div>
                    </div>

                    <div className="space-y-2 overflow-y-auto flex-1 pr-1">
                      {clusterTasks.length === 0 ? (
                        <p className="text-xs text-slate-400 py-4 text-center">No tasks registered.</p>
                      ) : (
                        clusterTasks.map(t => (
                          <div 
                            key={t.id} 
                            className="p-2 border border-slate-100 rounded-lg bg-slate-50/20 text-xs flex flex-col space-y-1"
                          >
                            <div className="flex justify-between items-start gap-1">
                              <span className="font-bold text-slate-800 truncate">{t.title}</span>
                              <span className={`text-[8px] px-1.5 py-0.2 rounded font-bold uppercase shrink-0
                                ${t.priority === 'High' ? 'bg-rose-100 text-rose-800' : t.priority === 'Medium' ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-800'}`}
                              >
                                {t.priority}
                              </span>
                            </div>
                            <div className="flex justify-between items-center text-[9px] text-slate-500">
                              <span>By: {t.assignedToName}</span>
                              <span className="font-mono">{t.status}</span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between shrink-0">
                    <button
                      onClick={() => setSelectedPropertyId(null)}
                      className="text-[10px] text-slate-500 hover:text-slate-800 hover:underline flex items-center gap-1 cursor-pointer font-bold"
                    >
                      <Filter className="h-3 w-3" />
                      <span>{currentLanguage === 'so' ? 'Ka saar sifeeyaha' : 'Clear Map Filter'}</span>
                    </button>
                    <span className="text-[9px] font-mono text-slate-400 font-bold">
                      {activeTasks > 0 ? `${activeTasks} pending` : 'All clean'}
                    </span>
                  </div>
                </div>
              );
            })() : (
              <div className="flex flex-col items-center justify-center text-center py-8 px-2 space-y-3 h-full">
                <div className="p-3 bg-indigo-50 rounded-full">
                  <MapPin className="h-6 w-6 text-indigo-600 animate-bounce" />
                </div>
                <div>
                  <h4 className="font-bold text-slate-800 text-sm">
                    {currentLanguage === 'so' ? 'Khariidadda Sifeynta Hawlaha' : 'Interactive Map Filter'}
                  </h4>
                  <p className="text-xs text-slate-500 mt-1 max-w-[210px] mx-auto leading-relaxed">
                    {currentLanguage === 'so' 
                      ? 'Guji biin kasta oo guriga ah ee ku yaal khariidadda si aad u aragto dayactirada ka furan goobtaas.' 
                      : 'Click any property pin on the map to filter the task list and see open dayactir work orders.'}
                  </p>
                </div>
                <div className="text-[10px] font-mono text-slate-400 bg-slate-50 border border-slate-100 px-2 py-1 rounded">
                  {properties.length} Properties Tracked
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Analytics calculations */}
      {(() => {
        // Local inline analytics calculations
        const getTaskCategoryAndLabel = (task: MaintenanceTask, lang: Language) => {
          const text = `${task.title} ${task.description}`.toLowerCase();
          
          if (text.includes('tubo') || text.includes('biyo') || text.includes('water') || text.includes('pipe') || text.includes('suuli') || text.includes('drain') || text.includes('leak') || text.includes('haanta') || text.includes('bullaac')) {
            return {
              id: 'Plumbing',
              label: lang === 'so' ? 'Tubooyinka (Plumbing)' : 'Plumbing',
              color: '#0ea5e9' // sky-500
            };
          }
          if (text.includes('koronto') || text.includes('guluub') || text.includes('light') || text.includes('wiring') || text.includes('bulb') || text.includes('short') || text.includes('electricity') || text.includes('fiilo')) {
            return {
              id: 'Electrical',
              label: lang === 'so' ? 'Korontada (Electrical)' : 'Electrical',
              color: '#eab308' // yellow-500
            };
          }
          if (text.includes('dilaac') || text.includes('saqaf') || text.includes('derbi') || text.includes('wall') || text.includes('crack') || text.includes('roof') || text.includes('sare')) {
            return {
              id: 'Structure',
              label: lang === 'so' ? 'Dhismaha (Structure)' : 'Structural',
              color: '#f97316' // orange-500
            };
          }
          if (text.includes('quful') || text.includes('lock') || text.includes('door') || text.includes('window') || text.includes('daaqad') || text.includes('glass') || text.includes('key') || text.includes('muraayad')) {
            return {
              id: 'Carpentry',
              label: lang === 'so' ? 'Alwaax/Quful (Carpentry)' : 'Carpentry/Locks',
              color: '#a855f7' // purple-500
            };
          }
          if (text.includes('nadiif') || text.includes('clean') || text.includes('jaranjaro')) {
            return {
              id: 'Cleaning',
              label: lang === 'so' ? 'Nadiifinta (Cleaning)' : 'Cleaning',
              color: '#10b981' // emerald-500
            };
          }
          
          return {
            id: 'Other',
            label: lang === 'so' ? 'Guud/Kale (General)' : 'Other/General',
            color: '#64748b' // slate-500
          };
        };

        const getResolutionTime = (task: MaintenanceTask): number => {
          if (task.status !== 'Completed') return 0;
          let base = 3.5;
          if (task.priority === 'High') base = 1.2;
          else if (task.priority === 'Low') base = 5.8;
          
          // stable pseudorandom deterministic variance
          const charCodeSum = task.title.split('').reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
          const variation = (charCodeSum % 10) / 10 - 0.5; // -0.5 to +0.4 days
          return parseFloat(Math.max(0.5, base + variation).toFixed(1));
        };

        // Compile analytics data
        const categoryIds = ['Plumbing', 'Electrical', 'Structure', 'Carpentry', 'Cleaning', 'Other'];
        const categoryStats = categoryIds.reduce((acc, cid) => {
          acc[cid] = {
            id: cid,
            total: 0,
            completed: 0,
            totalResTime: 0,
            completedForTime: 0
          };
          return acc;
        }, {} as Record<string, { id: string; total: number; completed: number; totalResTime: number; completedForTime: number }>);

        tasks.forEach(t => {
          const cat = getTaskCategoryAndLabel(t, currentLanguage);
          if (categoryStats[cat.id]) {
            categoryStats[cat.id].total += 1;
            if (t.status === 'Completed') {
              categoryStats[cat.id].completed += 1;
              const rTime = getResolutionTime(t);
              categoryStats[cat.id].totalResTime += rTime;
              categoryStats[cat.id].completedForTime += 1;
            }
          }
        });

        const analyticsData = categoryIds.map(cid => {
          const stat = categoryStats[cid];
          const catMeta = getTaskCategoryAndLabel({ title: cid, description: '' } as MaintenanceTask, currentLanguage);
          const completionRate = stat.total > 0 ? Math.round((stat.completed / stat.total) * 100) : 0;
          const avgResTime = stat.completedForTime > 0 ? parseFloat((stat.totalResTime / stat.completedForTime).toFixed(1)) : 0;
          
          return {
            name: catMeta.label.split(' (')[0], // Short name for charts
            fullName: catMeta.label,
            id: cid,
            total: stat.total,
            completed: stat.completed,
            pending: stat.total - stat.completed,
            completionRate: completionRate, // Percentage
            avgResolutionTime: avgResTime, // In days
            color: catMeta.color
          };
        }).filter(item => item.total > 0);

        const totalTasksCount = tasks.length;
        const completedTasksCount = tasks.filter(t => t.status === 'Completed').length;
        const pendingTasksCount = totalTasksCount - completedTasksCount;
        const overallCompletionRate = totalTasksCount > 0 ? Math.round((completedTasksCount / totalTasksCount) * 100) : 0;
        
        const allCompletedTasksWithTimes = tasks.map(t => ({ ...t, resTime: getResolutionTime(t) })).filter(t => t.status === 'Completed');
        const overallAvgResTime = allCompletedTasksWithTimes.length > 0 
          ? parseFloat((allCompletedTasksWithTimes.reduce((sum, t) => sum + t.resTime, 0) / allCompletedTasksWithTimes.length).toFixed(1))
          : 0;

        if (!showAnalyticsView) return null;

        return (
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 md:p-6 shadow-xs space-y-6 animate-fade-in" id="task-analytics-container">
            
            {/* Header & Description */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="p-1.5 bg-indigo-100 text-indigo-600 rounded-lg">
                    <TrendingUp className="h-5 w-5" />
                  </span>
                  <h3 className="text-base font-bold text-slate-900">
                    {currentLanguage === 'so' ? 'Falanqaynta Hawlaha Dayactirka' : 'Maintenance Analytics Dashboard'}
                  </h3>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  {currentLanguage === 'so' 
                    ? 'Falanqaynta dhabta ah ee xawaaraha xallinta iyo heerka guusha ee noocyada kala duwan.'
                    : 'Real-time analysis of resolution speed and completion rates across key maintenance areas.'}
                </p>
              </div>
              
              {/* Legend or status */}
              <div className="text-[11px] font-mono font-bold text-indigo-600 bg-indigo-50 border border-indigo-100 rounded-lg px-3 py-1.5 flex items-center gap-2">
                <span className="w-1.5 h-1.5 bg-indigo-600 rounded-full animate-ping"></span>
                <span>
                  {currentLanguage === 'so' 
                    ? `Xogta: ${tasks.length} Hawlood` 
                    : `Dataset: ${tasks.length} Active Tasks`}
                </span>
              </div>
            </div>

            {/* Quick Stats Grid */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
              
              {/* Total Tasks */}
              <div className="bg-white p-3.5 md:p-4 rounded-xl border border-slate-200/60 shadow-2xs flex items-center justify-between">
                <div className="space-y-1">
                  <span className="text-[10px] font-mono text-slate-500 font-bold uppercase tracking-wider block">
                    {currentLanguage === 'so' ? 'Guud ahaan Hawlaha' : 'Total Tasks'}
                  </span>
                  <span className="text-xl md:text-2xl font-black text-slate-800 font-mono block">
                    {totalTasksCount}
                  </span>
                </div>
                <div className="p-2 bg-indigo-50 rounded-lg text-indigo-600">
                  <Wrench className="h-5 w-5" />
                </div>
              </div>

              {/* Completed */}
              <div className="bg-white p-3.5 md:p-4 rounded-xl border border-slate-200/60 shadow-2xs flex items-center justify-between">
                <div className="space-y-1">
                  <span className="text-[10px] font-mono text-slate-500 font-bold uppercase tracking-wider block">
                    {currentLanguage === 'so' ? 'La Dhammeeyay' : 'Completed Tasks'}
                  </span>
                  <span className="text-xl md:text-2xl font-black text-emerald-600 font-mono block">
                    {completedTasksCount}
                  </span>
                </div>
                <div className="p-2 bg-emerald-50 rounded-lg text-emerald-600">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
              </div>

              {/* Overall Completion Rate */}
              <div className="bg-white p-3.5 md:p-4 rounded-xl border border-slate-200/60 shadow-2xs flex items-center justify-between">
                <div className="space-y-1">
                  <span className="text-[10px] font-mono text-slate-500 font-bold uppercase tracking-wider block">
                    {currentLanguage === 'so' ? 'Heerka Dhameystirka' : 'Completion Rate'}
                  </span>
                  <span className="text-xl md:text-2xl font-black text-blue-600 font-mono block">
                    {overallCompletionRate}%
                  </span>
                </div>
                <div className="p-2 bg-blue-50 rounded-lg text-blue-600">
                  <TrendingUp className="h-5 w-5" />
                </div>
              </div>

              {/* Average Resolution Time */}
              <div className="bg-white p-3.5 md:p-4 rounded-xl border border-slate-200/60 shadow-2xs flex items-center justify-between">
                <div className="space-y-1">
                  <span className="text-[10px] font-mono text-slate-500 font-bold uppercase tracking-wider block">
                    {currentLanguage === 'so' ? 'Celcelis Waqti Xallin' : 'Avg Resolution Time'}
                  </span>
                  <span className="text-xl md:text-2xl font-black text-amber-600 font-mono block">
                    {overallAvgResTime} {currentLanguage === 'so' ? 'Mld' : 'Days'}
                  </span>
                </div>
                <div className="p-2 bg-amber-50 rounded-lg text-amber-600">
                  <Clock className="h-5 w-5" />
                </div>
              </div>

            </div>

            {/* Visual Charts Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

              {/* Chart 1: Completion Rate Bar Chart */}
              <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs space-y-4">
                <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                  <div>
                    <h4 className="font-extrabold text-slate-900 text-sm">
                      {currentLanguage === 'so' ? 'Heerka Dhameystirka Noocyada' : 'Completion Rate by Category (%)'}
                    </h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {currentLanguage === 'so' ? 'Heerka boqolleyda ee hawlaha la dhameeyey nooc kasta.' : 'Percentage of completed vs total tasks per category.'}
                    </p>
                  </div>
                  <span className="text-[10px] font-mono text-slate-400 uppercase font-semibold">
                    {currentLanguage === 'so' ? 'Boqolley' : 'Percentage'}
                  </span>
                </div>

                {analyticsData.length === 0 ? (
                  <div className="h-[240px] flex items-center justify-center text-center text-xs text-slate-400 font-medium">
                    {currentLanguage === 'so' ? 'Ma jiraan xog dayactir oo la heli karo.' : 'No maintenance tasks available for analytics yet.'}
                  </div>
                ) : (
                  <div className="h-[240px] w-full text-xs font-medium">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={analyticsData}
                        margin={{ top: 10, right: 10, left: -25, bottom: 5 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis 
                          dataKey="name" 
                          tickLine={false} 
                          axisLine={false}
                          stroke="#64748b" 
                          fontSize={10}
                        />
                        <YAxis 
                          domain={[0, 100]} 
                          tickLine={false} 
                          axisLine={false}
                          stroke="#64748b"
                          fontSize={10}
                        />
                        <Tooltip 
                          contentStyle={{ 
                            backgroundColor: '#1e293b', 
                            border: 'none', 
                            borderRadius: '8px',
                            color: '#fff',
                            fontSize: '11px',
                            boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)'
                          }}
                          itemStyle={{ color: '#38bdf8' }}
                          formatter={(value: any) => [`${value}%`, currentLanguage === 'so' ? 'Boqolley' : 'Completion Rate']}
                        />
                        <Bar 
                          dataKey="completionRate" 
                          radius={[4, 4, 0, 0]} 
                          maxBarSize={45}
                        >
                          {analyticsData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              {/* Chart 2: Resolution Time Bar Chart */}
              <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs space-y-4">
                <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                  <div>
                    <h4 className="font-extrabold text-slate-900 text-sm">
                      {currentLanguage === 'so' ? 'Celceliska Waqtiga Xallinta (Maalmood)' : 'Average Resolution Time (Days)'}
                    </h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {currentLanguage === 'so' ? 'Celceliska tirada maalmaha ay qaadato in lagu xaliyo dhibaatada.' : 'Average time taken in days to complete tasks in each category.'}
                    </p>
                  </div>
                  <span className="text-[10px] font-mono text-slate-400 uppercase font-semibold">
                    {currentLanguage === 'so' ? 'Xawaaraha Xallinta' : 'Speed Metrics'}
                  </span>
                </div>

                {analyticsData.length === 0 ? (
                  <div className="h-[240px] flex items-center justify-center text-center text-xs text-slate-400 font-medium">
                    {currentLanguage === 'so' ? 'Ma jiraan xog dayactir oo la heli karo.' : 'No maintenance tasks available for analytics yet.'}
                  </div>
                ) : (
                  <div className="h-[240px] w-full text-xs font-medium">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={analyticsData}
                        margin={{ top: 10, right: 10, left: -25, bottom: 5 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis 
                          dataKey="name" 
                          tickLine={false} 
                          axisLine={false}
                          stroke="#64748b" 
                          fontSize={10}
                        />
                        <YAxis 
                          tickLine={false} 
                          axisLine={false}
                          stroke="#64748b"
                          fontSize={10}
                        />
                        <Tooltip 
                          contentStyle={{ 
                            backgroundColor: '#1e293b', 
                            border: 'none', 
                            borderRadius: '8px',
                            color: '#fff',
                            fontSize: '11px',
                            boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)'
                          }}
                          itemStyle={{ color: '#fbbf24' }}
                          formatter={(value: any) => [`${value} ${currentLanguage === 'so' ? 'Maalmood' : 'Days'}`, currentLanguage === 'so' ? 'Celcelis' : 'Average Resolution'] }
                        />
                        <Bar 
                          dataKey="avgResolutionTime" 
                          radius={[4, 4, 0, 0]} 
                          maxBarSize={45}
                        >
                          {analyticsData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              {/* Chart 3: Property Maintenance Volume Bar Chart */}
              <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs space-y-4" id="chart-property-maintenance-volume">
                <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                  <div>
                    <h4 className="font-extrabold text-slate-900 text-sm">
                      {currentLanguage === 'so' ? 'Wadarta Dayactirka Guryaha' : 'Maintenance Volume by Property'}
                    </h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {currentLanguage === 'so' ? 'Tirada guud ee codsiyada dayactirka ee guri kasta.' : 'Total number of maintenance requests registered for each property.'}
                    </p>
                  </div>
                  <span className="text-[10px] font-mono text-slate-400 uppercase font-semibold">
                    {currentLanguage === 'so' ? 'Guryaha' : 'Properties'}
                  </span>
                </div>

                {propertyClusters.length === 0 ? (
                  <div className="h-[240px] flex items-center justify-center text-center text-xs text-slate-400 font-medium">
                    {currentLanguage === 'so' ? 'Ma jiraan xog guryo ah.' : 'No property data available yet.'}
                  </div>
                ) : (
                  <div className="h-[240px] w-full text-xs font-medium">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={propertyClusters.map(cluster => ({
                          name: cluster.property.name.split(' ')[0], // Short name (e.g., Villa, Apartment)
                          fullName: cluster.property.name,
                          'Total': cluster.tasksCount,
                          'Pending': cluster.pending,
                          'In Progress': cluster.inProgress,
                          'Completed': cluster.completed,
                          'Active': cluster.activeTasks
                        }))}
                        margin={{ top: 10, right: 10, left: -25, bottom: 5 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis 
                          dataKey="name" 
                          tickLine={false} 
                          axisLine={false}
                          stroke="#64748b" 
                          fontSize={10}
                        />
                        <YAxis 
                          tickLine={false} 
                          axisLine={false}
                          stroke="#64748b"
                          fontSize={10}
                          allowDecimals={false}
                        />
                        <Tooltip 
                          contentStyle={{ 
                            backgroundColor: '#1e293b', 
                            border: 'none', 
                            borderRadius: '8px',
                            color: '#fff',
                            fontSize: '11px',
                            boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)'
                          }}
                          content={({ active, payload }: any) => {
                            if (active && payload && payload.length) {
                              const data = payload[0].payload;
                              return (
                                <div className="bg-slate-900 text-white p-2.5 rounded-lg shadow-xl text-xs space-y-1">
                                  <p className="font-bold border-b border-slate-800 pb-1 mb-1 text-slate-200">{data.fullName}</p>
                                  <p className="text-indigo-400 font-semibold">{currentLanguage === 'so' ? 'Wadarta codsiyada: ' : 'Total Requests: '} <span className="font-bold font-mono text-white">{data.Total}</span></p>
                                  <div className="text-[10px] text-slate-400 space-y-0.5 font-medium">
                                    <p className="flex justify-between gap-4">
                                      <span>• {currentLanguage === 'so' ? 'Sugan: ' : 'Pending: '}</span>
                                      <span className="font-mono text-amber-400">{data.Pending}</span>
                                    </p>
                                    <p className="flex justify-between gap-4">
                                      <span>• {currentLanguage === 'so' ? 'Socda: ' : 'In Progress: '}</span>
                                      <span className="font-mono text-indigo-400">{data['In Progress']}</span>
                                    </p>
                                    <p className="flex justify-between gap-4">
                                      <span>• {currentLanguage === 'so' ? 'Dhammeeyay: ' : 'Completed: '}</span>
                                      <span className="font-mono text-emerald-400">{data.Completed}</span>
                                    </p>
                                  </div>
                                </div>
                              );
                            }
                            return null;
                          }}
                        />
                        <Bar 
                          dataKey="Total" 
                          radius={[4, 4, 0, 0]} 
                          maxBarSize={45}
                        >
                          {propertyClusters.map((entry, index) => {
                            const colors = ['#6366f1', '#10b981', '#f59e0b', '#3b82f6', '#ec4899', '#8b5cf6'];
                            return (
                              <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />
                            );
                          })}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

            </div>

            {/* Table Breakdown / Detailed Legend */}
            <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[500px]">
                <thead>
                  <tr className="border-b border-slate-100 text-[10px] font-mono text-slate-400 uppercase font-extrabold tracking-wider">
                    <th className="pb-2.5">{currentLanguage === 'so' ? 'Nooca' : 'Category'}</th>
                    <th className="pb-2.5 text-center">{currentLanguage === 'so' ? 'Guud ahaan Hawlaha' : 'Total Tasks'}</th>
                    <th className="pb-2.5 text-center">{currentLanguage === 'so' ? 'La Dhammeeyay' : 'Completed'}</th>
                    <th className="pb-2.5 text-center">{currentLanguage === 'so' ? 'Heerka Dhameystirka' : 'Completion Rate'}</th>
                    <th className="pb-2.5 text-center">{currentLanguage === 'so' ? 'Celceliska Waqti Xallin' : 'Average Resolution Time'}</th>
                  </tr>
                </thead>
                <tbody className="text-xs font-semibold text-slate-700 divide-y divide-slate-50">
                  {analyticsData.map(item => (
                    <tr key={item.id} className="hover:bg-slate-50/50 transition">
                      <td className="py-2.5 flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                        <span className="font-extrabold text-slate-900">{item.fullName}</span>
                      </td>
                      <td className="py-2.5 text-center font-mono">{item.total}</td>
                      <td className="py-2.5 text-center font-mono text-emerald-600">{item.completed}</td>
                      <td className="py-2.5 text-center font-mono">
                        <div className="flex items-center justify-center gap-1.5">
                          <span className="w-12 bg-slate-100 rounded-full h-1.5 overflow-hidden inline-block text-left">
                            <span className="h-full bg-indigo-500 block" style={{ width: `${item.completionRate}%` }} />
                          </span>
                          <span>{item.completionRate}%</span>
                        </div>
                      </td>
                      <td className="py-2.5 text-center font-mono text-indigo-600">
                        {item.avgResolutionTime > 0 
                          ? `${item.avgResolutionTime} ${currentLanguage === 'so' ? 'maalmood' : 'days'}`
                          : (currentLanguage === 'so' ? 'N/A' : 'N/A')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

          </div>
        );
      })()}

      {/* Task Search and Filters */}
      <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-xs flex flex-col md:flex-row gap-3.5 items-center justify-between">
        {/* Search bar */}
        <div className="relative w-full md:w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder={t.search}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
            id="task-search-input"
          />
        </div>

        {/* Filters Group */}
        <div className="flex flex-wrap gap-2.5 w-full md:w-auto">
          {/* Status filter */}
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as TaskStatus | 'All')}
            className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 transition"
            id="task-status-filter"
          >
            <option value="All">{t.all} Statuses</option>
            <option value="Pending">{t.pending}</option>
            <option value="In Progress">{t.inProgress}</option>
            <option value="Completed">{t.completed}</option>
          </select>

          {/* Priority filter */}
          <select
            value={filterPriority}
            onChange={(e) => setFilterPriority(e.target.value as TaskPriority | 'All')}
            className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 transition"
            id="task-priority-filter"
          >
            <option value="All">{t.all} Priorities</option>
            <option value="High">{t.high}</option>
            <option value="Medium">{t.medium}</option>
            <option value="Low">{t.low}</option>
          </select>

          {/* Deadline filter */}
          <select
            value={filterDeadline}
            onChange={(e) => setFilterDeadline(e.target.value as any)}
            className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 transition font-medium text-slate-700"
            id="task-deadline-filter"
          >
            <option value="All">{currentLanguage === 'so' ? 'Dhammaan Xilliyada' : 'All Deadlines'}</option>
            <option value="Overdue">{currentLanguage === 'so' ? 'Daahday / Maanta' : 'Overdue / Due Today'}</option>
            <option value="Approaching">{currentLanguage === 'so' ? 'Ku dhow' : 'Approaching Soon (≤ 2 days)'}</option>
            <option value="On Track">{currentLanguage === 'so' ? 'Xilliga ku habboon / Dhammaaday' : 'On Track / Done'}</option>
          </select>
        </div>
      </div>

      {/* Task List Grid */}
      {filteredTasks.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-xl border border-slate-100 shadow-xs">
          <Wrench className="h-12 w-12 text-slate-300 mx-auto" />
          <h3 className="text-slate-700 font-semibold mt-4">Ma jiraan hawlo furan</h3>
          <p className="text-xs text-slate-500 mt-1">Hadda wax hawl ah diiwaanka kuma jiraan.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4" id="tasks-grid">
          <AnimatePresence mode="popLayout">
            {filteredTasks.map((task) => {
              const deadline = getDeadlineStatus(task.dueDate, task.status, currentLanguage);
              return (
                <motion.div 
                  key={task.id} 
                  id={`task-card-${task.id}`}
                  layout
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: -15 }}
                  transition={{ duration: 0.25, ease: 'easeInOut' }}
                className={`bg-white p-5 rounded-xl border border-slate-100 shadow-xs hover:shadow-md hover:border-slate-200/60 transition flex flex-col justify-between space-y-4 ${deadline.className}`}
              >
                {/* Header: Title and Priority */}
                <div className="space-y-2">
                  {/* Visual Deadline warning badge at the top of the card */}
                  {task.status !== 'Completed' && (deadline.type === 'overdue' || deadline.type === 'due-today' || deadline.type === 'approaching') && (
                    <div className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold w-full ${deadline.badgeClass}`}>
                      {deadline.type === 'overdue' ? (
                        <AlertCircle className={`h-3.5 w-3.5 ${deadline.iconColor} shrink-0`} />
                      ) : (
                        <Clock className={`h-3.5 w-3.5 ${deadline.iconColor} shrink-0`} />
                      )}
                      <span className="font-bold">{deadline.label}</span>
                      <span className="opacity-90 font-medium ml-auto font-mono text-[10px]">{deadline.daysLabel}</span>
                    </div>
                  )}

                  <div className="flex justify-between items-start gap-2">
                    <h3 className="font-bold text-slate-800 text-sm leading-snug">{task.title}</h3>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0
                      ${PRIORITY_BADGES[task.priority]}`}
                    >
                      {task.priority === 'High' ? t.high : task.priority === 'Medium' ? t.medium : t.low}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-indigo-600 font-mono uppercase">{task.propertyName}</p>
                </div>

                {/* Description */}
                <p className="text-xs text-slate-600 font-sans leading-relaxed line-clamp-3">
                  {task.description}
                </p>

                {/* Photo Attachment if available */}
                {task.photoUrl && (
                  <div className="relative group/photo rounded-lg overflow-hidden border border-slate-100 max-h-36 bg-slate-50 cursor-pointer"
                       onClick={() => setSelectedLightboxPhoto({ url: task.photoUrl!, title: task.title })}>
                    <img 
                      src={task.photoUrl} 
                      alt={task.title} 
                      className="w-full h-28 object-cover transition-transform duration-300 group-hover/photo:scale-105"
                      referrerPolicy="no-referrer"
                    />
                    <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover/photo:opacity-100 transition-opacity flex items-center justify-center">
                      <span className="text-white text-[10px] font-bold bg-slate-900/80 px-2 py-1 rounded-full flex items-center gap-1">
                        <Eye className="h-3 w-3" />
                        {currentLanguage === 'so' ? 'Eeg Sawirka' : 'View Photo'}
                      </span>
                    </div>
                  </div>
                )}

                {/* Assignments / Due Date metadata */}
                <div className="pt-3 border-t border-slate-100 flex flex-wrap gap-3 items-center justify-between text-xs text-slate-500">
                  <div className="flex items-center gap-1.5">
                    <User className="h-3.5 w-3.5 text-slate-400" />
                    <span className="font-medium text-slate-700">{task.assignedToName}</span>
                  </div>
                  <div className={`flex items-center gap-1.5 font-mono font-bold ${
                    task.status === 'Completed' ? 'text-emerald-600' :
                    deadline.type === 'overdue' ? 'text-rose-600' :
                    deadline.type === 'due-today' ? 'text-amber-600 animate-pulse' :
                    deadline.type === 'approaching' ? 'text-orange-600' :
                    'text-slate-500 font-medium'
                  }`}>
                    <Calendar className="h-3.5 w-3.5 text-current" />
                    <span>Due: {task.dueDate}</span>
                  </div>
                </div>

                {/* Sync to Google Calendar Button */}
                <button
                  type="button"
                  onClick={() => handleDownloadICS(task)}
                  className="w-full flex items-center justify-center gap-2 py-2.5 bg-indigo-50 hover:bg-indigo-100/80 text-indigo-700 rounded-xl text-xs font-bold border border-indigo-100 hover:border-indigo-200 transition cursor-pointer shadow-2xs"
                  id={`btn-sync-cal-${task.id}`}
                  title={currentLanguage === 'so' ? 'U soo rar Google Calendar (.ics)' : 'Export event to Google Calendar (.ics)'}
                >
                  <Calendar className="h-3.5 w-3.5 text-indigo-600" />
                  <span>
                    {currentLanguage === 'so' ? 'Ku laha Google Kalandarka' : 'Sync to Google Calendar'}
                  </span>
                </button>

              {/* Actions footer */}
              <div className="pt-3.5 border-t border-slate-50 flex items-center justify-between">
                {/* Status Toggle option */}
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono text-slate-400 uppercase">Status:</span>
                  <select
                    value={task.status}
                    onChange={(e) => onUpdateTaskStatus(task.id, e.target.value as TaskStatus)}
                    className={`px-2 py-1 rounded text-xs font-semibold focus:outline-hidden cursor-pointer
                      ${STATUS_COLORS[task.status]}`}
                    id={`select-task-status-${task.id}`}
                  >
                    <option value="Pending">{t.pending}</option>
                    <option value="In Progress">{t.inProgress}</option>
                    <option value="Completed">{t.completed}</option>
                  </select>
                </div>

                {/* Admin/Manager Priority tuning & deletion */}
                <div className="flex items-center gap-2">
                  {!isTenant && (
                    <>
                      <select
                        value={task.priority}
                        onChange={(e) => onUpdateTaskPriority(task.id, e.target.value as TaskPriority)}
                        className="px-2 py-1 text-xs border border-slate-200 rounded bg-white hover:border-indigo-400 transition"
                      >
                        <option value="High">{t.high}</option>
                        <option value="Medium">{t.medium}</option>
                        <option value="Low">{t.low}</option>
                      </select>

                      <button
                        onClick={() => handleOpenEditModal(task)}
                        className="p-1.5 rounded-lg transition text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 cursor-pointer"
                        id={`btn-edit-task-${task.id}`}
                        title={currentLanguage === 'so' ? 'Wax ka baddel' : 'Edit'}
                      >
                        <Pencil className="h-4 w-4" />
                      </button>

                      <button
                        onClick={() => setDeleteConfirmId(task.id)}
                        className="p-1.5 rounded-lg transition text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title={t.delete}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {/* Add Task Modal (Admin/Manager only) */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-xs" id="add-task-modal">
          <div className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-100 flex flex-col">
            <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
              <h3 className="font-bold text-slate-800 text-lg">{t.addNewTask}</h3>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveTask} className="p-5 space-y-4">
              {/* Task Title */}
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                  {t.taskTitle} *
                </label>
                <input
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
                  placeholder="e.g., Hagaaji tubooyinka jaban"
                  id="form-task-title"
                />
              </div>

              {/* Property Selection */}
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                  {t.selectProperty} *
                </label>
                <select
                  required
                  value={formPropertyId}
                  onChange={(e) => setFormPropertyId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
                  id="form-task-property"
                >
                  <option value="" disabled>-- Dooro Guriga --</option>
                  {properties.map(p => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>

              {/* Employee Selection */}
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                  {t.assignEmployee} *
                </label>
                <select
                  required
                  value={formAssignedId}
                  onChange={(e) => setFormAssignedId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
                  id="form-task-assigned"
                >
                  <option value="" disabled>-- Dooro Qofka loo xilsaarayo --</option>
                  {systemUsers.map(u => (
                    <option key={u.id} value={u.id}>{u.name} ({u.role === 'Admin' ? t.admin : u.role === 'Manager' ? t.manager : t.tenant})</option>
                  ))}
                </select>
              </div>

              {/* Priority & Due Date */}
              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                    {t.priority}
                  </label>
                  <select
                    value={formPriority}
                    onChange={(e) => setFormPriority(e.target.value as TaskPriority)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
                    id="form-task-priority"
                  >
                    <option value="High">{t.high}</option>
                    <option value="Medium">{t.medium}</option>
                    <option value="Low">{t.low}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                    {t.dueDate}
                  </label>
                  <input
                    type="date"
                    value={formDueDate}
                    onChange={(e) => setFormDueDate(e.target.value)}
                    className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition font-mono"
                    id="form-task-duedate"
                  />
                </div>
              </div>

              {/* Description */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider">
                    {t.description}
                  </label>
                  
                  {/* Voice dictation button */}
                  <button
                    type="button"
                    onClick={toggleListening}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold tracking-wide transition-all cursor-pointer border
                      ${isListening 
                        ? 'bg-rose-600 border-rose-700 text-white animate-pulse shadow-sm shadow-rose-200' 
                        : 'bg-violet-50 border-violet-100 hover:border-violet-200 text-violet-700 hover:bg-violet-100'}`}
                    title={currentLanguage === 'so' ? 'Ku qor hadal (Voice-to-Text)' : 'Dictate description with microphone'}
                  >
                    {isListening ? (
                      <>
                        <span className="relative flex h-2 w-2">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-white"></span>
                        </span>
                        <Mic className="h-3.5 w-3.5" />
                        <span>{currentLanguage === 'so' ? 'Jooji' : 'Stop'}</span>
                      </>
                    ) : (
                      <>
                        <Mic className="h-3.5 w-3.5 text-violet-600" />
                        <span>{currentLanguage === 'so' ? 'Ku dhihi (Voice)' : 'Dictate'}</span>
                      </>
                    )}
                  </button>
                </div>
                
                <div className="relative">
                  <textarea
                    rows={3}
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    className="w-full pl-3.5 pr-12 py-2 border border-slate-200 rounded-lg text-sm focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
                    placeholder={currentLanguage === 'so' ? 'Qor faahfaahinta ama guji "Ku dhihi" si aad u hadasho...' : 'Type description or click "Dictate" to record description...'}
                    id="form-task-desc"
                  />
                  {isListening && (
                    <div className="absolute top-2 right-2 flex items-center gap-1 px-1.5 py-0.5 bg-rose-50 border border-rose-100 rounded text-[10px] text-rose-600 font-mono font-bold animate-pulse">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-600"></span>
                      REC
                    </div>
                  )}
                </div>
              </div>

              {/* Camera & Photo Attachment Section */}
              <div className="border-t border-slate-100 pt-4 space-y-3">
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider">
                  {currentLanguage === 'so' ? 'Lifaaqa Sawirka Dayactirka' : 'Maintenance Photo Attachment'}
                </label>

                {/* Photo Preview or Active Camera View */}
                {attachedPhoto ? (
                  <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                    <img 
                      src={attachedPhoto} 
                      alt="Attachment Preview" 
                      className="w-full h-44 object-cover" 
                      referrerPolicy="no-referrer"
                    />
                    <button
                      type="button"
                      onClick={() => setAttachedPhoto('')}
                      className="absolute top-2 right-2 p-1.5 bg-rose-600 text-white hover:bg-rose-700 active:bg-rose-800 rounded-full shadow-lg transition cursor-pointer"
                      title={currentLanguage === 'so' ? 'Tirtir sawirka' : 'Delete photo'}
                    >
                      <X className="h-4 w-4" />
                    </button>
                    <div className="absolute bottom-0 inset-x-0 bg-slate-950/70 py-1.5 px-3 text-[11px] font-semibold text-emerald-400 flex items-center justify-between">
                      <span>✓ {currentLanguage === 'so' ? 'Sawirka waa ku lifaaqan yahay' : 'Photo is attached'}</span>
                      <button 
                        type="button"
                        onClick={() => setAttachedPhoto('')}
                        className="text-white hover:text-rose-300 font-bold transition text-[10px] uppercase tracking-wider cursor-pointer"
                      >
                        {currentLanguage === 'so' ? 'Baddel' : 'Change'}
                      </button>
                    </div>
                  </div>
                ) : isCameraActive ? (
                  <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-black flex flex-col items-center">
                    <video 
                      ref={videoRef} 
                      autoPlay 
                      playsInline 
                      muted 
                      className="w-full h-48 object-cover"
                    />
                    
                    {cameraError && (
                      <div className="absolute inset-0 flex items-center justify-center bg-slate-950/90 text-center p-4">
                        <div className="space-y-2 text-rose-400 p-2">
                          <AlertCircle className="h-6 w-6 mx-auto" />
                          <p className="text-xs font-medium leading-relaxed">{cameraError}</p>
                        </div>
                      </div>
                    )}

                    <div className="absolute bottom-2 inset-x-0 flex justify-center gap-2 px-3">
                      <button
                        type="button"
                        onClick={capturePhoto}
                        disabled={!!cameraError}
                        className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-50 text-white text-xs font-bold rounded-full shadow-md flex items-center gap-1 transition cursor-pointer"
                      >
                        <Camera className="h-3.5 w-3.5" />
                        {currentLanguage === 'so' ? 'Qaad Sawir' : 'Capture'}
                      </button>
                      <button
                        type="button"
                        onClick={stopCamera}
                        className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold rounded-full shadow-md transition cursor-pointer"
                      >
                        {currentLanguage === 'so' ? 'Jooji' : 'Stop'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {/* Live Camera Launch Button */}
                    <button
                      type="button"
                      onClick={startCamera}
                      className="h-20 border border-dashed border-indigo-200 hover:border-indigo-400 rounded-xl bg-indigo-50/20 flex flex-col items-center justify-center text-center p-2 group transition cursor-pointer"
                    >
                      <Camera className="h-5 w-5 text-indigo-500 mb-1 group-hover:scale-110 transition" />
                      <span className="text-[10px] font-bold text-slate-700">{currentLanguage === 'so' ? 'Kaamirada' : 'Access Camera'}</span>
                      <span className="text-[9px] text-slate-400 mt-0.5">{currentLanguage === 'so' ? 'Qaad sawir toos ah' : 'Take a real photo'}</span>
                    </button>

                    {/* File Upload Trigger */}
                    <label className="h-20 border border-dashed border-slate-200 hover:border-indigo-400 rounded-xl bg-slate-50/40 flex flex-col items-center justify-center text-center p-2 group cursor-pointer transition">
                      <Upload className="h-5 w-5 text-slate-500 mb-1 group-hover:scale-110 transition animate-pulse" />
                      <span className="text-[10px] font-bold text-slate-700">{currentLanguage === 'so' ? 'Soo ror Sawir' : 'Upload File'}</span>
                      <span className="text-[9px] text-slate-400 mt-0.5">{currentLanguage === 'so' ? 'Dooro sawirkaaga' : 'Browse local files'}</span>
                      <input 
                        type="file" 
                        accept="image/*" 
                        onChange={handleFileUpload} 
                        className="hidden" 
                      />
                    </label>
                  </div>
                )}

                {/* Pre-configured templates to test instantly! */}
                {!attachedPhoto && !isCameraActive && (
                  <div className="space-y-1.5 pt-1">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                      {currentLanguage === 'so' ? 'Ama ka dooro dhibaatooyinka diyaarka ah:' : 'Or choose from sample issues:'}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {MOCK_ISSUE_PHOTOS.map((mock) => (
                        <button
                          key={mock.name}
                          type="button"
                          onClick={() => {
                            setAttachedPhoto(mock.url);
                            if (triggerToast) {
                              triggerToast(
                                currentLanguage === 'so' ? `${mock.name} waa la doortay!` : `Selected ${mock.name}!`,
                                'success'
                              );
                            }
                          }}
                          className="px-2 py-1 bg-slate-50 border border-slate-100 rounded-lg text-[10px] text-slate-700 font-medium hover:bg-indigo-50 hover:border-indigo-200 active:bg-indigo-100 flex items-center gap-1 transition cursor-pointer"
                        >
                          <span>{mock.emoji}</span>
                          <span>{currentLanguage === 'so' ? mock.name.split(' (')[0] : mock.name.split(' (')[1].replace(')', '')}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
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
                  id="btn-task-save-submit"
                >
                  {t.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Task Modal (Admin/Manager only) */}
      {isEditModalOpen && editingTask && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-xs" id="edit-task-modal">
          <div className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-100 flex flex-col animate-in zoom-in-95 duration-150">
            <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
              <h3 className="font-bold text-slate-800 text-lg">
                {currentLanguage === 'so' ? 'Wax ka baddel Hawsha' : 'Edit Task'}
              </h3>
              <button 
                onClick={() => {
                  setIsEditModalOpen(false);
                  setEditingTask(null);
                }}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateTaskSubmit} className="p-5 space-y-4">
              {/* Task Title */}
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                  {t.taskTitle} *
                </label>
                <input
                  type="text"
                  required
                  value={editFormTitle}
                  onChange={(e) => setEditFormTitle(e.target.value)}
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
                  placeholder="e.g., Hagaaji tubooyinka jaban"
                  id="edit-form-task-title"
                />
              </div>

              {/* Property Selection */}
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                  {t.selectProperty} *
                </label>
                <select
                  required
                  value={editFormPropertyId}
                  onChange={(e) => setEditFormPropertyId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
                  id="edit-form-task-property"
                >
                  <option value="" disabled>-- Dooro Guriga --</option>
                  {properties.map(p => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>

              {/* Employee Selection */}
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                  {t.assignEmployee} *
                </label>
                <select
                  required
                  value={editFormAssignedId}
                  onChange={(e) => setEditFormAssignedId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
                  id="edit-form-task-assigned"
                >
                  <option value="" disabled>-- Dooro Qofka loo xilsaarayo --</option>
                  {systemUsers.map(u => (
                    <option key={u.id} value={u.id}>{u.name} ({u.role === 'Admin' ? t.admin : u.role === 'Manager' ? t.manager : t.tenant})</option>
                  ))}
                </select>
              </div>

              {/* Priority & Due Date */}
              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                    {t.priority}
                  </label>
                  <select
                    value={editFormPriority}
                    onChange={(e) => setEditFormPriority(e.target.value as TaskPriority)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
                    id="edit-form-task-priority"
                  >
                    <option value="High">{t.high}</option>
                    <option value="Medium">{t.medium}</option>
                    <option value="Low">{t.low}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                    {t.dueDate}
                  </label>
                  <input
                    type="date"
                    value={editFormDueDate}
                    onChange={(e) => setEditFormDueDate(e.target.value)}
                    className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition font-mono"
                    id="edit-form-task-duedate"
                  />
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                  {t.description}
                </label>
                <textarea
                  rows={3}
                  value={editFormDescription}
                  onChange={(e) => setEditFormDescription(e.target.value)}
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
                  placeholder={currentLanguage === 'so' ? 'Qor faahfaahinta...' : 'Type description...'}
                  id="edit-form-task-desc"
                />
              </div>

              {/* Photo Attachment Section */}
              <div className="border-t border-slate-100 pt-4 space-y-3">
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider">
                  {currentLanguage === 'so' ? 'Lifaaqa Sawirka Dayactirka' : 'Maintenance Photo Attachment'}
                </label>

                {editAttachedPhoto ? (
                  <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                    <img 
                      src={editAttachedPhoto} 
                      alt="Attachment Preview" 
                      className="w-full h-44 object-cover" 
                      referrerPolicy="no-referrer"
                    />
                    <button
                      type="button"
                      onClick={() => setEditAttachedPhoto('')}
                      className="absolute top-2 right-2 p-1.5 bg-rose-600 text-white hover:bg-rose-700 active:bg-rose-800 rounded-full shadow-lg transition cursor-pointer"
                      title={currentLanguage === 'so' ? 'Tirtir sawirka' : 'Delete photo'}
                    >
                      <X className="h-4 w-4" />
                    </button>
                    <div className="absolute bottom-0 inset-x-0 bg-slate-950/70 py-1.5 px-3 text-[11px] font-semibold text-emerald-400 flex items-center justify-between">
                      <span>✓ {currentLanguage === 'so' ? 'Sawirka waa ku lifaaqan yahay' : 'Photo is attached'}</span>
                      <button 
                        type="button"
                        onClick={() => setEditAttachedPhoto('')}
                        className="text-white hover:text-rose-300 font-bold transition text-[10px] uppercase tracking-wider cursor-pointer"
                      >
                        {currentLanguage === 'so' ? 'Baddel' : 'Change'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-2">
                    {/* File Upload Trigger */}
                    <label className="h-20 border border-dashed border-slate-200 hover:border-indigo-400 rounded-xl bg-slate-50/40 flex flex-col items-center justify-center text-center p-2 group cursor-pointer transition">
                      <Upload className="h-5 w-5 text-slate-500 mb-1 group-hover:scale-110 transition animate-pulse" />
                      <span className="text-[10px] font-bold text-slate-700">{currentLanguage === 'so' ? 'Soo ror Sawir' : 'Upload File'}</span>
                      <span className="text-[9px] text-slate-400 mt-0.5">{currentLanguage === 'so' ? 'Dooro sawirkaaga' : 'Browse local files'}</span>
                      <input 
                        type="file" 
                        accept="image/*" 
                        onChange={handleEditFileUpload} 
                        className="hidden" 
                      />
                    </label>
                  </div>
                )}

                {/* Pre-configured templates to test instantly! */}
                {!editAttachedPhoto && (
                  <div className="space-y-1.5 pt-1">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                      {currentLanguage === 'so' ? 'Ama ka dooro dhibaatooyinka diyaarka ah:' : 'Or choose from sample issues:'}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {MOCK_ISSUE_PHOTOS.map((mock) => (
                        <button
                          key={mock.name}
                          type="button"
                          onClick={() => {
                            setEditAttachedPhoto(mock.url);
                            if (triggerToast) {
                              triggerToast(
                                currentLanguage === 'so' ? `${mock.name} waa la doortay!` : `Selected ${mock.name}!`,
                                'success'
                              );
                            }
                          }}
                          className="px-2 py-1 bg-slate-50 border border-slate-100 rounded-lg text-[10px] text-slate-700 font-medium hover:bg-indigo-50 hover:border-indigo-200 active:bg-indigo-100 flex items-center gap-1 transition cursor-pointer"
                        >
                          <span>{mock.emoji}</span>
                          <span>{currentLanguage === 'so' ? mock.name.split(' (')[0] : mock.name.split(' (')[1].replace(')', '')}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="pt-4 flex justify-end gap-2.5 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditModalOpen(false);
                    setEditingTask(null);
                  }}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-50 text-sm font-semibold rounded-lg transition"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white text-sm font-semibold rounded-lg transition shadow-md shadow-indigo-600/10"
                  id="btn-task-edit-submit"
                >
                  {t.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Task Delete Confirmation Modal */}
      {deleteConfirmId && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 transition duration-200" id="task-delete-confirm-modal">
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
                  ? 'Tirtirista hawshan ama dayactirkan waa mid joogto ah oo aan dib loo celin karin.' 
                  : 'Permanently deleting this task is irreversible and will remove this maintenance record.'}
              </p>
            </div>
            <div className="flex w-full gap-2.5 pt-2">
              <button
                onClick={() => setDeleteConfirmId(null)}
                className="flex-1 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
                id="btn-delete-task-cancel"
              >
                {currentLanguage === 'so' ? 'Ka noqo' : 'Cancel'}
              </button>
              <button
                onClick={() => {
                  if (deleteConfirmId) {
                    onDeleteTask(deleteConfirmId);
                    setDeleteConfirmId(null);
                  }
                }}
                className="flex-1 py-2 bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white rounded-xl text-xs font-bold transition shadow-md cursor-pointer"
                id="btn-delete-task-confirm"
              >
                {currentLanguage === 'so' ? 'Haa, Tirtir' : 'Yes, Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox Modal */}
      {selectedLightboxPhoto && (
        <div 
          className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex flex-col items-center justify-center p-4"
          id="photo-lightbox-modal"
          onClick={() => setSelectedLightboxPhoto(null)}
        >
          <div className="relative max-w-2xl w-full max-h-[85vh] flex flex-col bg-slate-900 rounded-2xl overflow-hidden border border-slate-800 shadow-2xl animate-in zoom-in-95 duration-150" onClick={e => e.stopPropagation()}>
            <div className="p-4 border-b border-slate-800 flex justify-between items-center text-white bg-slate-900">
              <h4 className="font-bold text-sm truncate">{selectedLightboxPhoto.title}</h4>
              <button 
                onClick={() => setSelectedLightboxPhoto(null)}
                className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-4 flex items-center justify-center bg-slate-950 overflow-auto">
              <img 
                src={selectedLightboxPhoto.url} 
                alt={selectedLightboxPhoto.title} 
                className="max-h-[60vh] max-w-full object-contain rounded-lg shadow-inner"
                referrerPolicy="no-referrer"
              />
            </div>
            <div className="p-4 border-t border-slate-800 bg-slate-900 flex justify-between items-center text-slate-400 text-xs font-mono">
              <span>{currentLanguage === 'so' ? 'Muuqaalka Lifaaqa' : 'Attachment Evidence'}</span>
              <button 
                onClick={() => setSelectedLightboxPhoto(null)}
                className="text-indigo-400 hover:text-indigo-300 font-bold cursor-pointer"
              >
                {currentLanguage === 'so' ? 'Xir' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
