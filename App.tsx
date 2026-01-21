
import React, { useState, useEffect, useRef } from 'react';
import { 
  Building2, 
  Home, 
  FileText, 
  CheckCircle2, 
  TrendingUp,
  History,
  Landmark,
  Settings,
  X,
  Save,
  Type,
  PenTool,
  Camera,
  BarChart3,
  FileDown,
  Edit,
  Lock,
  LogIn
} from 'lucide-react';
import { fetchProjectData, getStoredSettings, saveSettings, DEFAULT_LABELS } from './services/sheetService';
import { ProjectData, DashboardViewMode, ProjectOverride, QuarterlyData } from './types';
import StatCard from './components/StatCard';
import QuarterlyChart from './components/QuarterlyChart';
import DonutChart from './components/DonutChart';
import { toPng } from 'html-to-image';
import { jsPDF } from "jspdf";

// --- Login Screen Component ---
const LoginScreen = ({ onLogin }: { onLogin: (status: boolean) => void }) => {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  // كلمة المرور الافتراضية
  const CORRECT_PASSWORD = '123'; 

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (password === CORRECT_PASSWORD) {
      onLogin(true);
    } else {
      setError('كلمة المرور غير صحيحة');
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-4 font-['Cairo']" dir="rtl">
      <div className="bg-white p-8 rounded-2xl shadow-xl w-full max-w-md border border-gray-100 text-center animate-fade-in-up">
        <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-6">
          <Lock className="text-[#C19A5B] w-10 h-10" />
        </div>
        <h1 className="text-2xl font-bold text-gray-800 mb-2">تسجيل الدخول</h1>
        <p className="text-gray-500 mb-8 text-sm">لوحة معلومات اتحاد الراجحي العقارية</p>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="text-right">
            <input 
              type="password" 
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setError('');
              }}
              placeholder="أدخل كلمة المرور"
              className="w-full p-4 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#C19A5B] outline-none transition-all text-center text-lg"
              autoFocus
            />
          </div>
          
          {error && <p className="text-red-500 text-sm font-bold animate-pulse">{error}</p>}
          
          <button 
            type="submit" 
            className="w-full py-4 bg-[#C19A5B] hover:bg-[#a6854d] text-white font-bold rounded-xl transition-all transform hover:scale-[1.02] flex items-center justify-center gap-2 shadow-lg shadow-[#C19A5B]/20"
          >
            <LogIn size={20} />
            دخول للنظام
          </button>
        </form>
      </div>
      <p className="mt-8 text-gray-400 text-xs">جميع الحقوق محفوظة © 2026</p>
    </div>
  );
};

function App() {
  // Authentication State
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return sessionStorage.getItem('etihad_auth') === 'true';
  });

  const [projects, setProjects] = useState<ProjectData[]>([]);
  const [selectedCityId, setSelectedCityId] = useState<string>('buraidah');
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<DashboardViewMode>('summary');
  const [isDownloading, setIsDownloading] = useState(false);
  const dashboardRef = useRef<HTMLDivElement>(null);

  // File Input Refs for direct uploading
  const companyLogoInputRef = useRef<HTMLInputElement>(null);
  const projectLogoInputRef = useRef<HTMLInputElement>(null);

  // Settings State
  const [showSettings, setShowSettings] = useState(false);
  const [activeTab, setActiveTab] = useState<'general' | 'labels' | 'projects' | 'data'>('general');
  const [settings, setSettings] = useState({
    sheetUrl: '',
    reportTitle: '',
    reportYear: '2026',
    companyLogo: '',
    labels: DEFAULT_LABELS,
    overrides: {} as Record<string, ProjectOverride>
  });

  const handleLogin = (status: boolean) => {
    if (status) {
      setIsAuthenticated(true);
      sessionStorage.setItem('etihad_auth', 'true');
    }
  };

  const loadData = async () => {
    // Only load data if authenticated to save resources
    if (!isAuthenticated) return;

    setLoading(true);
    try {
      // 1. Load Settings
      const stored = getStoredSettings();
      setSettings(stored);
      
      // 2. Fetch Data (uses stored URL internally)
      const data = await fetchProjectData();
      
      // 3. Apply Overrides & Logic
      const mergedProjects: ProjectData[] = data.map((p: ProjectData) => {
        const override = stored.overrides[p.id];
        
        let finalQuarterly: QuarterlyData[] = p.quarterlyData;
        let finalSold2025 = p.sold2025;
        
        // Handle Quarterly Overrides (Recalculate Totals if overridden)
        if (override?.quarterly) {
           finalQuarterly = p.quarterlyData.map((q, idx) => ({
             ...q,
             sold: override.quarterly?.[idx as 0|1|2|3]?.sold !== undefined 
                   ? Number(override.quarterly[idx as 0|1|2|3]!.sold) 
                   : q.sold,
             target: override.quarterly?.[idx as 0|1|2|3]?.target !== undefined 
                   ? Number(override.quarterly[idx as 0|1|2|3]!.target) 
                   : q.target,
           }));

           // Recalculate Total Sold for 2025 based on new quarterly data
           finalSold2025 = finalQuarterly.reduce((acc, curr) => acc + curr.sold, 0);
        }

        // Recalculate Percentage
        const finalPercentage = p.totalUnits > 0 
          ? Math.round((finalSold2025 / p.totalUnits) * 100 * 10) / 10 
          : 0;

        return {
          ...p,
          city: override?.city || p.city,
          projectName: override?.projectName || p.projectName,
          projectSubName: override?.projectSubName || p.projectSubName,
          logoUrl: override?.logoUrl || p.logoUrl,
          quarterlyData: finalQuarterly,
          sold2025: finalSold2025,
          soldPercentage: finalPercentage
        };
      });

      setProjects(mergedProjects);
      
      if (mergedProjects.length > 0) {
        if (!mergedProjects.find((p: ProjectData) => p.id === selectedCityId)) {
           setSelectedCityId(mergedProjects[0].id);
        }
      }
    } catch (error) {
      console.error("Failed to load data", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated) {
      loadData();
    }
  }, [isAuthenticated]);

  const handleSaveSettings = () => {
    saveSettings(
      settings.sheetUrl, 
      settings.reportTitle, 
      settings.reportYear, 
      settings.companyLogo, 
      settings.labels,
      settings.overrides
    );
    setShowSettings(false);
    loadData(); // Reload data with new settings
  };

  // Helper to persist data immediately after direct upload
  const persistSettings = (newSettings: typeof settings) => {
    saveSettings(
      newSettings.sheetUrl,
      newSettings.reportTitle,
      newSettings.reportYear,
      newSettings.companyLogo,
      newSettings.labels,
      newSettings.overrides
    );
  };

  const updateOverride = (projectId: string, field: keyof ProjectOverride, value: any) => {
    setSettings(prev => ({
      ...prev,
      overrides: {
        ...prev.overrides,
        [projectId]: {
          ...prev.overrides[projectId],
          [field]: value
        }
      }
    }));
  };

  const updateQuarterlyOverride = (projectId: string, quarterIdx: 0|1|2|3, field: 'sold'|'target', value: string) => {
    const numValue = value === '' ? undefined : Number(value);
    setSettings(prev => ({
      ...prev,
      overrides: {
        ...prev.overrides,
        [projectId]: {
          ...prev.overrides[projectId],
          quarterly: {
            ...prev.overrides[projectId]?.quarterly,
            [quarterIdx]: {
              ...prev.overrides[projectId]?.quarterly?.[quarterIdx],
              [field]: numValue
            }
          }
        }
      }
    }));
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, callback: (base64: string) => void) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) { 
        alert("حجم الملف كبير جداً. يرجى اختيار صورة أصغر من 2 ميجابايت.");
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        callback(reader.result as string);
        // Reset input so same file can be selected again if needed
        e.target.value = '';
      };
      reader.readAsDataURL(file);
    }
  };

  const onCompanyLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    handleFileUpload(e, (base64) => {
      const newSettings = { ...settings, companyLogo: base64 };
      setSettings(newSettings);
      persistSettings(newSettings);
    });
  };

  const onProjectLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!selectedCityId) return;
    handleFileUpload(e, (base64) => {
      const newOverrides = {
        ...settings.overrides,
        [selectedCityId]: {
          ...settings.overrides[selectedCityId],
          logoUrl: base64
        }
      };
      const newSettings = { ...settings, overrides: newOverrides };
      setSettings(newSettings);
      persistSettings(newSettings);
      loadData(); // Reload to reflect changes in project list
    });
  };

  const handleDownloadDashboard = async (format: 'png' | 'pdf') => {
    if (dashboardRef.current) {
      setIsDownloading(true);
      try {
        // 1. Wait for fonts to be ready (Critical for Arabic)
        await document.fonts.ready;
        
        // 2. Fetch Google Fonts CSS manually
        let fontEmbedCSS = '';
        try {
          const response = await fetch('https://fonts.googleapis.com/css2?family=Cairo:wght@300;400;600;700;800&display=swap');
          fontEmbedCSS = await response.text();
        } catch (e) {
          console.warn('Failed to fetch font CSS:', e);
        }

        // 3. Small delay to ensure rendering is completely settled
        await new Promise(resolve => setTimeout(resolve, 500));

        // 4. Generate PNG using html-to-image with improved settings
        const dataUrl = await toPng(dashboardRef.current, {
          cacheBust: true,
          pixelRatio: 2, // High resolution (Retina-like)
          backgroundColor: '#F8FAFC',
          fontEmbedCSS: fontEmbedCSS, // Inject font CSS manually here
          filter: (node) => {
            // Exclude the external Google Fonts link tag to prevent "cssRules" error
            if (node.tagName === 'LINK') {
              const link = node as HTMLLinkElement;
              if (link.href && link.href.includes('fonts.googleapis.com')) {
                return false;
              }
            }
            // Exclude elements with 'no-print' class (like buttons)
            return !node.classList?.contains('no-print');
          }
        });
        
        const filename = `Etihad-Report-${settings.reportYear}-${selectedCityId}`;

        if (format === 'png') {
           const link = document.createElement('a');
           link.download = `${filename}.png`;
           link.href = dataUrl;
           link.click();
        } else {
           const pdf = new jsPDF('p', 'mm', 'a4');
           const pdfWidth = pdf.internal.pageSize.getWidth();
           // Calculate height to maintain aspect ratio
           const imgProps = pdf.getImageProperties(dataUrl);
           const pdfImgHeight = (imgProps.height * pdfWidth) / imgProps.width;
           
           pdf.addImage(dataUrl, 'PNG', 0, 0, pdfWidth, pdfImgHeight);
           pdf.save(`${filename}.pdf`);
        }

      } catch (err) {
        console.error("Download failed", err);
        alert("حدث خطأ أثناء تحميل الملف. حاول مرة أخرى.");
      } finally {
        setIsDownloading(false);
      }
    }
  };

  const renderSettingsModal = () => {
    if (!showSettings) return null;
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-fade-in-up">
        <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto shadow-2xl flex flex-col">
           {/* Modal Header */}
           <div className="p-6 border-b border-gray-100 flex justify-between items-center shrink-0">
             <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2">
               <Settings className="text-[#C19A5B]" />
               إعدادات التقرير
             </h2>
             <button onClick={() => setShowSettings(false)} className="text-gray-400 hover:text-red-500 transition-colors">
               <X size={24} />
             </button>
           </div>
           
           {/* Tabs */}
           <div className="px-6 border-b border-gray-100 flex gap-4 bg-gray-50/50 overflow-x-auto no-scrollbar">
             <button onClick={() => setActiveTab('general')} className={`py-3 text-sm font-bold border-b-2 transition-colors whitespace-nowrap ${activeTab === 'general' ? 'border-[#C19A5B] text-[#C19A5B]' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>عام والبيانات</button>
             <button onClick={() => setActiveTab('data')} className={`py-3 text-sm font-bold border-b-2 transition-colors flex items-center gap-1 whitespace-nowrap ${activeTab === 'data' ? 'border-[#C19A5B] text-[#C19A5B]' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
               <BarChart3 size={16} />
               إدخال الأهداف والمبيعات
             </button>
             <button onClick={() => setActiveTab('labels')} className={`py-3 text-sm font-bold border-b-2 transition-colors flex items-center gap-1 whitespace-nowrap ${activeTab === 'labels' ? 'border-[#C19A5B] text-[#C19A5B]' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
               <Type size={16} />
               تعديل النصوص
             </button>
             <button onClick={() => setActiveTab('projects')} className={`py-3 text-sm font-bold border-b-2 transition-colors flex items-center gap-1 whitespace-nowrap ${activeTab === 'projects' ? 'border-[#C19A5B] text-[#C19A5B]' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
               <PenTool size={16} />
               المشاريع والشعارات
             </button>
           </div>
           
           <div className="p-6 space-y-6 overflow-y-auto flex-1">
             
             {activeTab === 'general' && (
               <>
                <div className="bg-gray-50 p-4 rounded-xl border border-gray-200">
                  <h3 className="font-bold text-gray-800 mb-2">ربط جوجل شيت (Google Sheets)</h3>
                  <input type="text" value={settings.sheetUrl} onChange={(e) => setSettings({...settings, sheetUrl: e.target.value})} placeholder="https://docs.google.com/spreadsheets/d/.../pub?output=csv" className="w-full p-3 border border-gray-300 rounded-lg text-left ltr focus:ring-2 focus:ring-[#C19A5B] outline-none" dir="ltr" />
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <h3 className="font-bold text-gray-800 mb-2">عنوان التقرير</h3>
                    <input type="text" value={settings.reportTitle} onChange={(e) => setSettings({...settings, reportTitle: e.target.value})} placeholder="مثال: تقرير المبيعات السنوي" className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#C19A5B] outline-none" />
                  </div>
                  <div>
                    <h3 className="font-bold text-gray-800 mb-2">السنة المالية</h3>
                    <input type="text" value={settings.reportYear} onChange={(e) => setSettings({...settings, reportYear: e.target.value})} placeholder="2026" className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#C19A5B] outline-none" />
                  </div>
                </div>

                <div className="bg-gray-50 p-4 rounded-xl border border-gray-200">
                  <h3 className="font-bold text-gray-800 mb-2">شعار الشركة (رابط صورة)</h3>
                  <div className="flex gap-2">
                     <input type="text" value={settings.companyLogo} onChange={(e) => setSettings({...settings, companyLogo: e.target.value})} placeholder="أدخل رابط الشعار أو استخدم زر الرفع في الصفحة الرئيسية" className="w-full p-3 border border-gray-300 rounded-lg ltr focus:ring-2 focus:ring-[#C19A5B] outline-none" dir="ltr" />
                     {settings.companyLogo && <img src={settings.companyLogo} alt="Preview" className="h-12 w-12 object-contain bg-white rounded border" />}
                  </div>
                  <p className="text-xs text-gray-500 mt-2">يمكنك أيضاً النقر على الشعار في الصفحة الرئيسية لرفع صورة من جهازك مباشرة.</p>
                </div>
               </>
             )}
             
             {/* ... other tabs ... */}
             {activeTab === 'data' && (
                <div className="space-y-8">
                  {/* ... data entry content ... */}
                  <div className="bg-blue-50 text-blue-800 p-4 rounded-lg text-sm mb-4">
                    يمكنك هنا تحديث أرقام <strong>المحقق</strong> و <strong>المستهدف</strong> لكل ربع سنة لعام {settings.reportYear} يدوياً.
                  </div>

                  {projects.flatMap(p => p.subProjects || [p]).map((p) => (
                    <div key={p.id} className="border border-gray-200 rounded-xl overflow-hidden shadow-sm">
                      <div className="bg-gray-50 px-4 py-3 border-b border-gray-100 flex justify-between items-center">
                        <h4 className="font-bold text-gray-800 flex items-center gap-2">
                          <span className="w-2 h-8 bg-[#C19A5B] rounded-full"></span>
                          {settings.overrides[p.id]?.projectName || p.projectName} 
                          <span className="text-gray-400 font-normal text-sm">- {settings.overrides[p.id]?.projectSubName || p.projectSubName}</span>
                        </h4>
                      </div>
                      <div className="p-4 grid grid-cols-4 gap-4">
                        {[0, 1, 2, 3].map((qIdx) => {
                          const original = p.quarterlyData[qIdx] || { sold: 0, target: 0 };
                          const override = settings.overrides[p.id]?.quarterly?.[qIdx as 0|1|2|3];
                          return (
                            <div key={qIdx} className="bg-white border rounded-lg p-3 text-center">
                              <h5 className="font-bold text-gray-500 text-xs mb-2">الربع {qIdx + 1}</h5>
                              <div className="space-y-2">
                                <div>
                                  <label className="block text-[10px] text-gray-400 mb-0.5">المحقق</label>
                                  <input 
                                    type="number" 
                                    placeholder={String(original.sold)}
                                    value={override?.sold !== undefined ? override.sold : ''}
                                    onChange={(e) => updateQuarterlyOverride(p.id, qIdx as 0|1|2|3, 'sold', e.target.value)}
                                    className="w-full text-center p-1.5 border rounded text-sm font-bold text-[#C19A5B] focus:ring-1 focus:ring-[#C19A5B] outline-none"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10px] text-gray-400 mb-0.5">المستهدف</label>
                                  <input 
                                    type="number" 
                                    placeholder={String(original.target)}
                                    value={override?.target !== undefined ? override.target : ''}
                                    onChange={(e) => updateQuarterlyOverride(p.id, qIdx as 0|1|2|3, 'target', e.target.value)}
                                    className="w-full text-center p-1.5 border rounded text-sm text-gray-700 bg-gray-50 focus:ring-1 focus:ring-[#C19A5B] outline-none"
                                  />
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
             )}
             
             {activeTab === 'labels' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-6">
                 <h3 className="col-span-full font-bold text-gray-800 border-b pb-2">البطاقات الرئيسية</h3>
                 <div><label className="block text-xs font-bold text-gray-500 mb-1">إجمالي الوحدات</label><input type="text" value={settings.labels.totalUnits} onChange={(e) => setSettings({...settings, labels: {...settings.labels, totalUnits: e.target.value}})} className="w-full p-2 border border-gray-300 rounded-lg focus:ring-[#C19A5B] outline-none text-sm" /></div>
                 <div><label className="block text-xs font-bold text-gray-500 mb-1">الوحدات المباعة</label><input type="text" value={settings.labels.soldUnits} onChange={(e) => setSettings({...settings, labels: {...settings.labels, soldUnits: e.target.value}})} className="w-full p-2 border border-gray-300 rounded-lg focus:ring-[#C19A5B] outline-none text-sm" /></div>
                 <div><label className="block text-xs font-bold text-gray-500 mb-1">الوحدات المحجوزة</label><input type="text" value={settings.labels.reservedUnits} onChange={(e) => setSettings({...settings, labels: {...settings.labels, reservedUnits: e.target.value}})} className="w-full p-2 border border-gray-300 rounded-lg focus:ring-[#C19A5B] outline-none text-sm" /></div>
                 <div><label className="block text-xs font-bold text-gray-500 mb-1">الوحدات المتاحة</label><input type="text" value={settings.labels.availableUnits} onChange={(e) => setSettings({...settings, labels: {...settings.labels, availableUnits: e.target.value}})} className="w-full p-2 border border-gray-300 rounded-lg focus:ring-[#C19A5B] outline-none text-sm" /></div>
                 <div><label className="block text-xs font-bold text-gray-500 mb-1">المباع في السنوات السابقة</label><input type="text" value={settings.labels.soldPrevious} onChange={(e) => setSettings({...settings, labels: {...settings.labels, soldPrevious: e.target.value}})} className="w-full p-2 border border-gray-300 rounded-lg focus:ring-[#C19A5B] outline-none text-sm" /></div>
                 <div><label className="block text-xs font-bold text-gray-500 mb-1">إجمالي المباع</label><input type="text" value={settings.labels.totalSoldLabel} onChange={(e) => setSettings({...settings, labels: {...settings.labels, totalSoldLabel: e.target.value}})} className="w-full p-2 border border-gray-300 rounded-lg focus:ring-[#C19A5B] outline-none text-sm" /></div>
               </div>
             )}

             {activeTab === 'projects' && (
                <div className="space-y-6">
                  {projects.flatMap(p => p.subProjects || [p]).map((p) => (
                    <div key={p.id} className="border border-gray-200 rounded-xl p-4 bg-gray-50">
                       <div className="flex justify-between items-start mb-3">
                         <h4 className="font-bold text-gray-700 flex items-center gap-2">
                            {settings.overrides[p.id]?.projectName || p.projectName}
                         </h4>
                         {/* ... upload logo ... */}
                       </div>
                       {/* ... project details inputs ... */}
                       <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div><label className="block text-xs font-bold text-gray-500 mb-1">اسم المدينة</label><input type="text" placeholder={p.city} value={settings.overrides[p.id]?.city || ''} onChange={(e) => updateOverride(p.id, 'city', e.target.value)} className="w-full p-2 border border-gray-300 rounded-lg focus:ring-[#C19A5B] outline-none text-sm" /></div>
                        <div><label className="block text-xs font-bold text-gray-500 mb-1">اسم المشروع الرئيسي</label><input type="text" placeholder={p.projectName} value={settings.overrides[p.id]?.projectName || ''} onChange={(e) => updateOverride(p.id, 'projectName', e.target.value)} className="w-full p-2 border border-gray-300 rounded-lg focus:ring-[#C19A5B] outline-none text-sm" /></div>
                        <div><label className="block text-xs font-bold text-gray-500 mb-1">اسم المشروع الفرعي</label><input type="text" placeholder={p.projectSubName} value={settings.overrides[p.id]?.projectSubName || ''} onChange={(e) => updateOverride(p.id, 'projectSubName', e.target.value)} className="w-full p-2 border border-gray-300 rounded-lg focus:ring-[#C19A5B] outline-none text-sm" /></div>
                      </div>
                    </div>
                  ))}
                </div>
             )}

           </div>

           <div className="p-6 border-t border-gray-100 flex justify-end gap-3 bg-gray-50 rounded-b-2xl shrink-0">
             <button onClick={() => setShowSettings(false)} className="px-6 py-2 rounded-lg text-gray-600 hover:bg-gray-200 transition-colors">إلغاء</button>
             <button onClick={handleSaveSettings} className="px-6 py-2 bg-[#C19A5B] text-white rounded-lg hover:bg-[#a6854d] shadow-lg shadow-[#C19A5B]/30 flex items-center gap-2 transition-all transform hover:scale-105">
               <Save size={18} />
               حفظ وتحديث
             </button>
           </div>
        </div>
      </div>
    );
  };

  // --- Logic for Login Check ---
  if (!isAuthenticated) {
    return <LoginScreen onLogin={handleLogin} />;
  }

  const currentProject = projects.find((p: ProjectData) => p.id === selectedCityId) || projects[0];

  if (loading && !currentProject) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-[#C19A5B]"></div>
      </div>
    );
  }

  if (!currentProject && !loading) return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4">
      <h2 className="text-xl mb-4">لا توجد بيانات</h2>
      <button onClick={() => setShowSettings(true)} className="px-4 py-2 bg-[#C19A5B] text-white rounded">إعداد مصدر البيانات</button>
      {renderSettingsModal()}
    </div>
  );

  // Check if we are in an aggregate view (e.g., Madinah) to change layout
  const isAggregateView = viewMode === 'summary' && currentProject.subProjects && currentProject.subProjects.length > 0;

  return (
    <div className="min-h-screen bg-[#F8FAFC] font-['Cairo'] text-right pb-12 relative" dir="rtl">
      
      {/* Hidden File Inputs */}
      <input type="file" ref={companyLogoInputRef} onChange={onCompanyLogoUpload} accept="image/*" className="hidden" />
      <input type="file" ref={projectLogoInputRef} onChange={onProjectLogoUpload} accept="image/*" className="hidden" />

      {/* --- Header --- */}
      <header className="bg-white/80 backdrop-blur-md shadow-sm sticky top-0 z-30 border-b border-gray-100 animate-fade-in-up no-print">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-20">
            <div className="flex items-center gap-4">
                <button onClick={() => setShowSettings(true)} className="p-2 text-gray-400 hover:text-[#C19A5B] hover:bg-gray-50 rounded-full transition-colors transform hover:rotate-90 duration-300" title="الإعدادات"><Settings size={24} /></button>
                <div className="flex gap-1">
                   <button onClick={() => handleDownloadDashboard('png')} disabled={isDownloading} className="p-2 text-gray-400 hover:text-[#C19A5B] hover:bg-gray-50 rounded-full transition-colors" title="تحميل صورة (PNG)">{isDownloading ? <span className="animate-spin">⌛</span> : <Camera size={24} />}</button>
                   <button onClick={() => handleDownloadDashboard('pdf')} disabled={isDownloading} className="p-2 text-gray-400 hover:text-[#C19A5B] hover:bg-gray-50 rounded-full transition-colors" title="تحميل ملف (PDF)">{isDownloading ? <span className="animate-spin">⌛</span> : <FileDown size={24} />}</button>
                </div>
                <div className="hidden sm:flex bg-gray-100 p-1 rounded-lg">
                   <button onClick={() => setViewMode('summary')} className={`px-4 py-2 text-sm font-bold rounded-md transition-all ${viewMode === 'summary' ? 'bg-white text-[#C19A5B] shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>{settings.labels.viewModeSummary} {settings.reportYear}</button>
                   <button onClick={() => setViewMode('total_historical')} className={`px-4 py-2 text-sm font-bold rounded-md transition-all ${viewMode === 'total_historical' ? 'bg-gray-900 text-white shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>{settings.labels.viewModeTotal}</button>
                </div>
            </div>
            <div className="hidden xl:flex space-x-reverse space-x-1 bg-transparent overflow-x-auto max-w-2xl no-scrollbar">
              {projects.map((project: ProjectData) => (
                <button key={project.id} onClick={() => setSelectedCityId(project.id)} className={`px-4 py-2 rounded-t-lg text-sm font-bold transition-all border-b-2 whitespace-nowrap ${selectedCityId === project.id ? 'border-[#C19A5B] text-[#C19A5B] bg-gray-50' : 'border-transparent text-gray-400 hover:text-gray-600 hover:bg-gray-50/50'}`}>{project.city}</button>
              ))}
            </div>
            <div className="xl:hidden flex-1 mx-4">
              <select value={selectedCityId} onChange={(e) => setSelectedCityId(e.target.value)} className="w-full bg-gray-50 border-gray-200 rounded-lg text-sm p-2 focus:ring-[#C19A5B] focus:border-[#C19A5B]">{projects.map((p: ProjectData) => (<option key={p.id} value={p.id}>{p.city}</option>))}</select>
            </div>
            
            {/* Clickable Header Logo/Text */}
            <div 
              className="flex items-center shrink-0 cursor-pointer group relative"
              onClick={() => companyLogoInputRef.current?.click()}
              title="اضغط لتغيير الشعار"
            >
               <div className="absolute inset-0 bg-white/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center rounded-lg">
                 <Edit size={16} className="text-gray-600" />
               </div>
               {settings.companyLogo ? (
                 <img src={settings.companyLogo} alt="Company Logo" className="h-14 w-auto object-contain hover:scale-105 transition-transform" onError={(e) => {(e.target as HTMLImageElement).style.display = 'none';}} /> 
               ) : (
                 <div className="flex flex-col items-end group-hover:opacity-70 transition-opacity"><h1 className="text-xl font-bold text-gray-900 leading-none">اتحـــــاد</h1><h1 className="text-xl font-bold text-[#C19A5B] leading-none">الراجحــي</h1></div>
               )}
            </div>
          </div>
        </div>
      </header>

      {/* --- Main Content Area --- */}
      <main ref={dashboardRef} className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 mt-8 bg-[#F8FAFC]">
        <div className="text-center mb-10 animate-fade-in-up pt-4">
           <h1 className="text-4xl font-extrabold text-gray-800 tracking-tight">{viewMode === 'summary' ? (settings.reportTitle || (currentProject.type === 'reservations' ? 'تقرير الحجوزات المؤكدة' : 'تقرير المبيعات')) : settings.labels.viewModeTotal}</h1>
           {viewMode === 'summary' && <p className="text-gray-400 mt-2 text-lg">لعام {settings.reportYear}م</p>}
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
          {/* --- RIGHT COLUMN: Project Identity (Sidebar) --- */}
          <div className="xl:col-span-2 order-1 xl:order-1 flex flex-col gap-6 animate-fade-in-up delay-100">
             <div className="bg-white rounded-[2rem] shadow-sm border border-gray-100 p-8 flex flex-col items-center text-center h-full min-h-[400px] transition-all duration-300 hover:shadow-xl">
                <h2 className="text-3xl font-bold text-gray-800 mb-8">{currentProject.city}</h2>
                
                {/* Clickable Project Logo */}
                <div 
                  className={`w-40 h-40 bg-gray-50 rounded-2xl border-2 ${currentProject.logoUrl ? 'border-transparent' : 'border-dashed border-gray-300'} flex items-center justify-center mb-6 group hover:border-[#C19A5B] transition-colors relative overflow-hidden cursor-pointer`}
                  onClick={() => projectLogoInputRef.current?.click()}
                  title="اضغط لتغيير شعار المشروع"
                >
                   {currentProject.logoUrl ? <img src={currentProject.logoUrl} alt="شعار المشروع" className="w-full h-full object-contain p-2 transition-transform duration-500 group-hover:scale-110" /> : (
                     <><Landmark className="text-gray-300 w-16 h-16 group-hover:text-[#C19A5B] transition-colors" /><span className="absolute bottom-2 text-xs text-gray-400">{settings.labels.projectLogoPlaceholder}</span></>
                   )}
                   {/* Overlay Icon */}
                   <div className="absolute inset-0 bg-black/10 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                      <Camera className="text-white drop-shadow-md" size={32} />
                   </div>
                </div>
                
                <div className="mt-auto">
                  <h3 className="text-xl font-bold text-[#C19A5B] mb-2">{currentProject.projectName}</h3>
                  <p className="text-gray-400 font-medium text-sm">{currentProject.projectSubName}</p>
                </div>
             </div>
          </div>

          {/* --- CENTER & LEFT CONTENT AREA --- */}
          {/* 
            If isAggregateView (Madinah), we merge the center and left columns into a span-10 area 
            to control the layout more precisely (remove donut, align sales value).
            Otherwise, we keep the standard span-7 + span-3 layout.
          */}
          {isAggregateView ? (
             <div className="xl:col-span-10 order-2 flex flex-col gap-6 animate-fade-in-up delay-200">
                {/* 1. Sub Projects List - Compact Layout */}
                <div className="flex flex-col gap-4">
                  {currentProject.subProjects?.map((sub: ProjectData) => (
                    <div key={sub.id} className="bg-white rounded-[1.5rem] shadow-sm border border-gray-100 p-5 hover:shadow-lg transition-all transform hover:-translate-y-1 relative overflow-hidden group">
                       <div className="absolute top-0 right-0 w-2 h-full bg-[#C19A5B]"></div>
                       <div className="flex flex-col lg:flex-row items-center justify-between gap-4">
                          
                          {/* Title Info (Right Side) */}
                          <div className="text-right w-full lg:w-48 shrink-0 order-1">
                             <h4 className="font-extrabold text-xl text-gray-800 mb-0">{sub.projectSubName}</h4>
                          </div>
                          
                          {/* Compact Stats (Center) */}
                          <div className="flex-1 grid grid-cols-2 sm:grid-cols-4 gap-3 w-full order-2">
                             <StatCard label={settings.labels.totalUnits} value={sub.totalUnits} icon={Building2} variant="black" size="compact" />
                             <StatCard label={settings.labels.soldUnits + `\n(2026)`} value={sub.sold2025} icon={TrendingUp} size="compact" />
                             <StatCard label={settings.labels.reservedUnits} value={sub.reserved} icon={Building2} size="compact" />
                             <StatCard label={settings.labels.availableUnits} value={sub.available} icon={FileText} size="compact" />
                          </div>

                          {/* Donut (Left Side) */}
                          <div className="shrink-0 w-20 flex justify-center order-3">
                            <DonutChart percentage={sub.soldPercentage} label="" size={60} hideLabel />
                          </div>
                       </div>
                    </div>
                  ))}
                </div>

                {/* 2. Bottom Section: Quarterly Chart + Total Sales Value (Aligned) */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-full min-h-[350px]">
                    <div className="lg:col-span-2 bg-white rounded-[1.5rem] p-6 shadow-sm border border-gray-100 h-full">
                       <h3 className="text-lg font-bold text-gray-800 mb-4">{settings.labels.chartTitle} ({settings.reportYear})</h3>
                       <QuarterlyChart 
                          data={currentProject.quarterlyData} 
                          type={currentProject.type} 
                          soldLabel={settings.labels.chartSold}
                          targetLabel={settings.labels.chartTarget}
                       />
                    </div>
                    <div className="lg:col-span-1 bg-white rounded-[1.5rem] shadow-sm border border-gray-100 p-8 flex flex-col items-center justify-center text-center h-full transition-all duration-300 hover:shadow-xl">
                        <span className="text-gray-500 font-medium mb-4">{settings.labels.salesValue} ({settings.reportYear})</span>
                        <div className="flex items-baseline justify-center gap-2">
                           <span className="text-5xl font-extrabold text-[#C19A5B] transition-transform duration-500 hover:scale-110 cursor-default">
                             {currentProject.salesValue2025}
                           </span>
                        </div>
                        <span className="text-gray-400 font-medium mt-2">{settings.labels.currency}</span>
                        <div className="w-12 h-1 bg-gray-100 rounded-full mt-6"></div>
                    </div>
                </div>
             </div>
          ) : (
             /* Standard View Layout (Buraidah / Hail) */
             <>
               {/* Center Column */}
               <div className="xl:col-span-7 order-3 xl:order-2 flex flex-col gap-8 animate-fade-in-up delay-200">
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                     <StatCard label={settings.labels.totalUnits} value={currentProject.totalUnits} icon={Building2} variant="black" />
                     {viewMode === 'summary' ? (
                       <>
                         <StatCard label={currentProject.type === 'reservations' ? settings.labels.reservedUnits : `${settings.labels.soldUnits}\n(${settings.reportYear})`} value={currentProject.type === 'reservations' ? currentProject.reserved : currentProject.sold2025} icon={TrendingUp} />
                         <StatCard label={currentProject.type === 'reservations' ? settings.labels.soldUnits : settings.labels.reservedUnits} value={currentProject.type === 'reservations' ? 0 : currentProject.reserved} icon={CheckCircle2} />
                       </>
                     ) : (
                        <>
                         <StatCard label={settings.labels.soldPrevious} value={currentProject.soldPreviousYears} icon={History} />
                         <StatCard label={`${settings.labels.soldUnits}\n(${settings.reportYear})`} value={currentProject.sold2025} icon={TrendingUp} />
                       </>
                     )}
                     <StatCard label={settings.labels.availableUnits} value={currentProject.available} icon={Home} />
                  </div>

                  {/* Main Chart Section */}
                  <div className="bg-white rounded-[1.5rem] p-8 shadow-sm border border-gray-100 min-h-[380px] transition-all duration-300 hover:shadow-xl">
                    {viewMode === 'summary' ? (
                      <>
                        <div className="flex justify-between items-center mb-6">
                            <h3 className="text-lg font-bold text-gray-800">{settings.labels.chartTitle} ({settings.reportYear})</h3>
                        </div>
                        <QuarterlyChart 
                            data={currentProject.quarterlyData} 
                            type={currentProject.type} 
                            soldLabel={settings.labels.chartSold}
                            targetLabel={settings.labels.chartTarget}
                        />
                      </>
                    ) : (
                      <div className="h-full flex flex-col items-center justify-center py-10">
                        <h3 className="text-xl font-bold text-gray-800 mb-8">{settings.labels.inventoryStatusTitle}</h3>
                        {/* ... Inventory Bar ... */}
                        <div className="w-full max-w-2xl space-y-8">
                            <div>
                              <div className="flex justify-between text-base font-bold text-gray-700 mb-2"><span>{settings.labels.totalSoldLabel}</span><span>{currentProject.soldPreviousYears + currentProject.sold2025} وحدة</span></div>
                              <div className="w-full bg-gray-100 rounded-full h-6 overflow-hidden"><div className="bg-[#C19A5B] h-full rounded-full transition-all duration-1000 shadow-sm" style={{ width: `${((currentProject.soldPreviousYears + currentProject.sold2025) / currentProject.totalUnits) * 100}%` }}></div></div>
                            </div>
                            <div>
                              <div className="flex justify-between text-base font-bold text-gray-700 mb-2"><span>{settings.labels.availableUnits}</span><span>{currentProject.available} وحدة</span></div>
                              <div className="w-full bg-gray-100 rounded-full h-6 overflow-hidden"><div className="bg-gray-800 h-full rounded-full transition-all duration-1000 shadow-sm" style={{ width: `${(currentProject.available / currentProject.totalUnits) * 100}%` }}></div></div>
                            </div>
                        </div>
                      </div>
                    )}
                  </div>
               </div>

               {/* Left Column (Financials & Donut) */}
               <div className="xl:col-span-3 order-2 xl:order-3 flex flex-col gap-6 animate-fade-in-up delay-300">
                  <div className="bg-white rounded-[2rem] shadow-sm border border-gray-100 p-6 flex flex-col items-center justify-center min-h-[280px] transition-all duration-300 hover:shadow-xl">
                    <DonutChart percentage={currentProject.soldPercentage} label={settings.labels.donutLabel} />
                  </div>
                  <div className="bg-white rounded-[2rem] shadow-sm border border-gray-100 p-8 flex flex-col items-center justify-center text-center flex-1 transition-all duration-300 hover:shadow-xl">
                      <span className="text-gray-500 font-medium mb-4">{viewMode === 'summary' ? `${settings.labels.salesValue} (${settings.reportYear})` : `${settings.labels.salesValue} (تاريخي)`}</span>
                      <div className="flex items-baseline justify-center gap-2"><span className="text-6xl font-extrabold text-[#C19A5B] transition-transform duration-500 hover:scale-110 cursor-default">{viewMode === 'summary' ? currentProject.salesValue2025 : currentProject.salesValuePrevious}</span></div>
                      <span className="text-gray-400 font-medium mt-2">{settings.labels.currency}</span>
                      <div className="w-12 h-1 bg-gray-100 rounded-full mt-8"></div>
                  </div>
               </div>
             </>
          )}

        </div>

        <div className="mt-12 text-center pb-6">
          <p className="text-gray-300 text-sm">{settings.labels.footerText} © {settings.reportYear}</p>
        </div>
      </main>

      {renderSettingsModal()}
    </div>
  );
}

export default App;
