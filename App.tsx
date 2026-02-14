
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { UserProfile, Trainer, FoodEntry, Personality, ActivityLevel, Goal, Gender, Language, ChatMessage } from './types';
import { analyzeFoodImage, getChatResponse } from './services/geminiService';
import { Icons, COLORS } from './constants';
import { translations } from './translations';

// --- Global UI Components ---

const Button: React.FC<{ 
  onClick?: () => void; 
  className?: string; 
  children: React.ReactNode; 
  variant?: 'primary' | 'secondary' | 'outline' | 'danger';
  disabled?: boolean;
}> = ({ onClick, className = '', children, variant = 'primary', disabled = false }) => {
  const base = "py-4 px-6 rounded-2xl font-black transition-all active:scale-95 text-center flex items-center justify-center gap-2 uppercase italic tracking-wider";
  const variants = {
    primary: `bg-[#C6FF00] text-black hover:bg-[#A3D900] shadow-[0_8px_20px_-4px_rgba(198,255,0,0.4)]`,
    secondary: `bg-[#1E1E1E] text-white hover:bg-[#2A2A2A] border border-white/5`,
    outline: `border-2 border-[#C6FF00] text-[#C6FF00] hover:bg-[#C6FF00]/10`,
    danger: `bg-[#FF3D00] text-white hover:bg-[#D53300] shadow-[0_8px_20px_-4px_rgba(255,61,0,0.4)]`
  };
  
  return (
    <button 
      onClick={!disabled ? onClick : undefined} 
      className={`${base} ${variants[variant]} ${disabled ? 'opacity-30 grayscale cursor-not-allowed' : ''} ${className}`}
      disabled={disabled}
    >
      {children}
    </button>
  );
};

const Card: React.FC<{ children: React.ReactNode; className?: string; onClick?: () => void }> = ({ children, className = '', onClick }) => (
  <div onClick={onClick} className={`bg-[#121212] rounded-[2rem] border border-white/5 shadow-2xl p-6 ${className}`}>
    {children}
  </div>
);

const Input: React.FC<{ 
  label: string; 
  type?: string; 
  value: any; 
  onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => void;
  options?: { value: string; label: string }[];
  placeholder?: string;
  autoFocus?: boolean;
}> = ({ label, type = 'text', value, onChange, options, placeholder, autoFocus }) => (
  <div className="flex flex-col gap-2 mb-5 w-full text-left">
    <label className="text-[10px] font-black text-[#C6FF00] ml-1 uppercase tracking-[0.2em]">{label}</label>
    {type === 'select' ? (
      <div className="relative">
        <select 
          value={value} 
          onChange={onChange} 
          className="w-full bg-[#1E1E1E] text-white rounded-2xl p-4 outline-none border border-white/5 focus:border-[#C6FF00] transition-colors appearance-none font-bold"
        >
          {options?.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
        </select>
        <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none opacity-30 text-[#C6FF00]">▼</div>
      </div>
    ) : (
      <input 
        type={type} 
        value={value === 0 && type === 'number' ? '' : value} 
        onChange={onChange}
        placeholder={placeholder}
        autoFocus={autoFocus}
        className="bg-[#1E1E1E] text-white rounded-2xl p-4 outline-none border border-white/5 focus:border-[#C6FF00] transition-colors font-bold placeholder:text-white/20 text-xl"
      />
    )}
  </div>
);

export default function App() {
  const [view, setView] = useState<'landing' | 'profile_setup' | 'trainer_setup' | 'main'>('landing');
  const [currentTab, setCurrentTab] = useState<'home' | 'history' | 'chat' | 'profile'>('home');
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [userTrainer, setUserTrainer] = useState<Trainer | null>(null);
  const [logHistory, setLogHistory] = useState<FoodEntry[]>([]);
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [appLang, setAppLang] = useState<Language>('th');
  const [showResetModal, setShowResetModal] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [showResult, setShowResult] = useState<FoodEntry | null>(null);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);

  const [coachIdx, setCoachIdx] = useState(0);
  const [isCustomMode, setIsCustomMode] = useState(false);

  const t = useMemo(() => translations[appLang], [appLang]);
  const trainerImageInputRef = useRef<HTMLInputElement>(null);
  const profileImageInputRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // High-reliability Unsplash IDs correctly mapped to gender and personality
  const coachPresets = useMemo(() => [
    { name: 'Alex', personality: 'aggressive' as Personality, gender: 'male', image: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?q=80&w=800&auto=format&fit=crop', bio: t.coach_bio_alex },
    { name: 'Sarah', personality: 'kind' as Personality, gender: 'female', image: 'https://images.unsplash.com/photo-1541534741688-6078c6bfb5c5?q=80&w=800&auto=format&fit=crop', bio: t.coach_bio_sarah },
    { name: 'Leo', personality: 'funny' as Personality, gender: 'male', image: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?q=80&w=800&auto=format&fit=crop', bio: t.coach_bio_leo },
    { name: 'Mia', personality: 'aggressive' as Personality, gender: 'female', image: 'https://images.unsplash.com/photo-1552674605-db6ffd4facb5?q=80&w=800&auto=format&fit=crop', bio: t.coach_bio_mia },
    { name: 'Chris', personality: 'kind' as Personality, gender: 'male', image: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?q=80&w=800&auto=format&fit=crop', bio: t.coach_bio_chris },
    { name: 'Jane', personality: 'funny' as Personality, gender: 'female', image: 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?q=80&w=800&auto=format&fit=crop', bio: t.coach_bio_jane }
  ], [appLang, t]);

  useEffect(() => {
    const savedProfile = localStorage.getItem('keecal_profile');
    const savedTrainer = localStorage.getItem('keecal_trainer');
    const savedHistory = localStorage.getItem('keecal_history');
    const savedChat = localStorage.getItem('keecal_chat');

    if (savedProfile && savedTrainer) {
      setUserProfile(JSON.parse(savedProfile));
      setUserTrainer(JSON.parse(savedTrainer));
      if (savedHistory) setLogHistory(JSON.parse(savedHistory));
      if (savedChat) setChatHistory(JSON.parse(savedChat));
      setAppLang(JSON.parse(savedProfile).language || 'th');
      setView('main');
    } else {
      initializeDefaults(appLang);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory]);

  const initializeDefaults = (lang: Language) => {
    setUserProfile({
      name: '', gender: 'male', age: 0, weight: 0, height: 0, 
      activity: '' as any, 
      goal: '' as any,     
      dailyLimit: 2000, language: lang,
      profileImage: ''
    });
    setUserTrainer({
      name: coachPresets[0].name, 
      personality: coachPresets[0].personality, 
      image: coachPresets[0].image
    });
  };

  const handleReset = () => {
    localStorage.clear();
    initializeDefaults(appLang);
    setLogHistory([]);
    setChatHistory([]);
    setView('landing');
    setShowResetModal(false);
    setCurrentTab('home');
  };

  const handleImageUpload = async (file: File) => {
    if (!userProfile || !userTrainer) return;
    setAnalyzing(true);
    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64 = (reader.result as string).split(',')[1];
      const todayCalories = logHistory
        .filter(e => new Date(e.timestamp).toDateString() === new Date().toDateString())
        .reduce((sum, e) => sum + e.calories, 0);

      try {
        const analysisProfile = { ...userProfile, language: appLang };
        const result = await analyzeFoodImage(base64, analysisProfile, userTrainer, todayCalories);
        
        const newEntry: FoodEntry = {
          id: Date.now().toString(),
          timestamp: Date.now(),
          imageUrl: reader.result as string,
          name: result.name || 'Food',
          calories: result.calories || 0,
          nutrition: result.nutrition || { protein: 0, carbs: 0, fat: 0 },
          trainerComment: result.trainerComment || '...',
        };
        const newHistory = [newEntry, ...logHistory];
        setLogHistory(newHistory);
        localStorage.setItem('keecal_history', JSON.stringify(newHistory));
        setShowResult(newEntry);
      } catch (err) {
        console.error(err);
        alert("Analysis failed. Please try again.");
      } finally {
        setAnalyzing(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, type: 'profile' | 'trainer') => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (type === 'profile' && userProfile) {
          setUserProfile({ ...userProfile, profileImage: reader.result as string });
        } else if (type === 'trainer' && userTrainer) {
          setUserTrainer({ ...userTrainer, image: reader.result as string });
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSendChatMessage = async () => {
    if (!chatInput.trim() || !userProfile || !userTrainer || chatLoading) return;

    const userMsg: ChatMessage = {
      role: 'user',
      text: chatInput,
      timestamp: Date.now(),
    };

    const newHistory = [...chatHistory, userMsg];
    setChatHistory(newHistory);
    setChatInput("");
    setChatLoading(true);

    try {
      const todayCalories = logHistory
        .filter(e => new Date(e.timestamp).toDateString() === new Date().toDateString())
        .reduce((sum, e) => sum + e.calories, 0);
      
      const responseText = await getChatResponse(newHistory, userProfile, userTrainer, todayCalories);
      
      const botMsg: ChatMessage = {
        role: 'model',
        text: responseText,
        timestamp: Date.now(),
      };

      const finalHistory = [...newHistory, botMsg];
      setChatHistory(finalHistory);
      localStorage.setItem('keecal_chat', JSON.stringify(finalHistory));
    } catch (err) {
      console.error(err);
    } finally {
      setChatLoading(false);
    }
  };

  const calculateTDEE = (p: UserProfile) => {
    let bmr = p.gender === 'male' 
      ? 10 * p.weight + 6.25 * p.height - 5 * p.age + 5
      : 10 * p.weight + 6.25 * p.height - 5 * p.age - 161;

    const factors: Record<ActivityLevel, number> = {
      sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725, extra_active: 1.9
    };
    let tdee = bmr * (factors[p.activity] || 1.2);
    if (p.goal === 'lose') tdee -= 500;
    if (p.goal === 'gain') tdee += 500;
    return Math.round(tdee);
  };

  const renderLanding = () => (
    <div className="flex flex-col items-center justify-between h-screen px-8 py-20 text-center bg-[#050505] relative overflow-hidden">
      <div className="absolute top-[-10%] left-[-10%] w-80 h-80 bg-[#C6FF00]/10 blur-[100px] rounded-full" />
      <div className="absolute bottom-[-10%] right-[-10%] w-80 h-80 bg-[#C6FF00]/5 blur-[80px] rounded-full" />
      <div className="mt-10 z-10 flex gap-2">
         <button onClick={() => setAppLang('th')} className={`px-4 py-2 rounded-xl text-[10px] font-black tracking-widest uppercase transition-all ${appLang === 'th' ? 'bg-[#C6FF00] text-black' : 'bg-white/5 text-white/40'}`}>TH</button>
         <button onClick={() => setAppLang('en')} className={`px-4 py-2 rounded-xl text-[10px] font-black tracking-widest uppercase transition-all ${appLang === 'en' ? 'bg-[#C6FF00] text-black' : 'bg-white/5 text-white/40'}`}>EN</button>
      </div>
      <div className="mt-10 z-10">
        <h1 className="text-8xl font-black italic text-white mb-2 tracking-tighter uppercase leading-none">
          {t.landing_title}<span className="text-[#C6FF00]">CAL</span>
        </h1>
        <p className="text-white/40 text-sm font-bold max-w-[250px] mx-auto uppercase tracking-widest leading-relaxed">
          {t.landing_subtitle}
        </p>
      </div>
      <Button onClick={() => setView('profile_setup')} className="w-full max-w-xs text-xl py-6 z-10">
        {t.landing_btn}
      </Button>
    </div>
  );

  const renderProfileSetup = () => {
    return (
      <div className="p-8 pb-32 overflow-y-auto min-h-screen bg-[#0A0A0A] flex flex-col items-center">
        <h2 className="text-4xl font-black mb-10 italic text-white tracking-tighter uppercase">{t.setup_profile}</h2>
        
        <div className="flex flex-col items-center mb-10">
          <div 
            onClick={() => profileImageInputRef.current?.click()}
            className="relative w-32 h-32 mb-4 group cursor-pointer"
          >
            <div className="w-full h-full rounded-[2.5rem] bg-[#1E1E1E] border-2 border-dashed border-white/20 overflow-hidden flex items-center justify-center group-hover:border-[#C6FF00] transition-all">
              {userProfile?.profileImage ? (
                <img src={userProfile.profileImage} className="w-full h-full object-cover" alt="Profile" />
              ) : (
                <div className="flex flex-col items-center gap-1 opacity-30 group-hover:opacity-100">
                  <Icons.Upload />
                  <span className="text-[8px] font-black uppercase tracking-widest">Upload</span>
                </div>
              )}
            </div>
            <div className="absolute -bottom-2 -right-2 bg-[#C6FF00] text-black p-2 rounded-xl shadow-lg active:scale-90 transition-all">
              <Icons.Plus />
            </div>
          </div>
          <p className="text-white/40 text-[10px] font-black uppercase tracking-widest">{t.upload_profile}</p>
        </div>

        <div className="w-full space-y-6">
          <Input 
            label={t.name} 
            value={userProfile?.name || ''} 
            onChange={e => setUserProfile({...userProfile!, name: e.target.value})} 
            placeholder="..." 
          />

          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <label className="text-[10px] font-black text-[#C6FF00] ml-1 uppercase tracking-[0.2em] text-left">{t.gender}</label>
              <div className="grid grid-cols-2 gap-2">
                <button 
                  onClick={() => setUserProfile({...userProfile!, gender: 'male'})}
                  className={`py-4 rounded-xl font-black italic uppercase transition-all border-2 text-xs ${userProfile?.gender === 'male' ? 'bg-[#C6FF00] text-black border-[#C6FF00]' : 'bg-[#121212] text-white border-white/5'}`}
                >
                  {t.male}
                </button>
                <button 
                  onClick={() => setUserProfile({...userProfile!, gender: 'female'})}
                  className={`py-4 rounded-xl font-black italic uppercase transition-all border-2 text-xs ${userProfile?.gender === 'female' ? 'bg-[#C6FF00] text-black border-[#C6FF00]' : 'bg-[#121212] text-white border-white/5'}`}
                >
                  {t.female}
                </button>
              </div>
            </div>
            <Input label={t.age} type="number" value={userProfile?.age || 0} onChange={e => setUserProfile({...userProfile!, age: parseInt(e.target.value) || 0})} />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Input label={t.weight} type="number" value={userProfile?.weight || 0} onChange={e => setUserProfile({...userProfile!, weight: parseInt(e.target.value) || 0})} />
            <Input label={t.height} type="number" value={userProfile?.height || 0} onChange={e => setUserProfile({...userProfile!, height: parseInt(e.target.value) || 0})} />
          </div>

          <div className="flex flex-col gap-2 text-left">
            <label className="text-[10px] font-black text-[#C6FF00] ml-1 uppercase tracking-[0.2em]">{t.activity}</label>
            <div className="grid grid-cols-1 gap-3">
              {(['sedentary', 'light', 'moderate', 'active', 'extra_active'] as ActivityLevel[]).map(lvl => (
                <div 
                  key={lvl} 
                  onClick={() => setUserProfile({...userProfile!, activity: lvl})} 
                  className={`p-4 rounded-2xl cursor-pointer border-2 transition-all flex flex-col items-start ${userProfile?.activity === lvl ? 'border-[#C6FF00] bg-[#C6FF00]/10' : 'border-white/5 bg-[#121212]'}`}
                >
                  <span className={`font-black italic uppercase text-xs ${userProfile?.activity === lvl ? 'text-[#C6FF00]' : 'text-white'}`}>{t[lvl]}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2 text-left">
            <label className="text-[10px] font-black text-[#C6FF00] ml-1 uppercase tracking-[0.2em]">{t.goal}</label>
            <div className="grid grid-cols-3 gap-2">
              {(['lose', 'maintain', 'gain'] as Goal[]).map(g => (
                <div 
                  key={g} 
                  onClick={() => setUserProfile({...userProfile!, goal: g})} 
                  className={`p-4 rounded-2xl cursor-pointer border-2 transition-all flex flex-col items-center justify-center text-center ${userProfile?.goal === g ? 'border-[#C6FF00] bg-[#C6FF00]/10' : 'border-white/5 bg-[#121212]'}`}
                >
                  <span className={`font-black italic uppercase text-[10px] ${userProfile?.goal === g ? 'text-[#C6FF00]' : 'text-white/60'}`}>{t[g]}</span>
                </div>
              ))}
            </div>
          </div>

          <Button 
            className="w-full mt-10 py-5" 
            onClick={() => {
              const limit = calculateTDEE(userProfile!);
              setUserProfile({...userProfile!, dailyLimit: limit});
              setView('trainer_setup');
            }} 
            disabled={!userProfile?.name || !userProfile?.age || !userProfile?.weight || !userProfile?.height || !userProfile?.activity || !userProfile?.goal}
          >
            {t.continue}
          </Button>
        </div>
      </div>
    );
  };

  const renderTrainerSetup = () => {
    const currentCoach = coachPresets[coachIdx];

    const nextCoach = () => setCoachIdx((prev) => (prev + 1) % coachPresets.length);
    const prevCoach = () => setCoachIdx((prev) => (prev - 1 + coachPresets.length) % coachPresets.length);

    const selectCoach = (coach: any) => {
      setUserTrainer({
        name: coach.name,
        personality: coach.personality,
        image: coach.image
      });
      setView('main');
      localStorage.setItem('keecal_profile', JSON.stringify({...userProfile!, language: appLang}));
      localStorage.setItem('keecal_trainer', JSON.stringify({
        name: coach.name,
        personality: coach.personality,
        image: coach.image
      }));
    };

    if (isCustomMode) {
      return (
        <div className="p-8 pb-32 overflow-y-auto min-h-screen bg-[#0A0A0A] text-center">
          <header className="flex items-center gap-4 mb-10">
            <button onClick={() => setIsCustomMode(false)} className="p-3 bg-white/5 rounded-xl text-white/40 active:scale-90"><Icons.History /></button>
            <h2 className="text-2xl font-black italic text-white tracking-tighter uppercase">{t.custom_coach}</h2>
          </header>

          <div className="flex flex-col items-center mb-10">
            <div 
              onClick={() => trainerImageInputRef.current?.click()}
              className="relative w-48 h-48 mb-6 group cursor-pointer"
            >
              <div className="w-full h-full rounded-[3rem] bg-[#1E1E1E] border-2 border-dashed border-white/20 overflow-hidden flex items-center justify-center group-hover:border-[#C6FF00] transition-all shadow-2xl">
                {userTrainer?.image ? (
                  <img src={userTrainer.image} className="w-full h-full object-cover" alt="Coach" />
                ) : (
                  <div className="flex flex-col items-center gap-2 opacity-30 group-hover:opacity-100">
                    <Icons.Camera />
                    <span className="text-[10px] font-black uppercase tracking-widest">{t.upload_coach_photo}</span>
                  </div>
                )}
              </div>
              <div className="absolute -bottom-2 -right-2 bg-[#C6FF00] text-black p-3 rounded-2xl shadow-xl active:scale-90 transition-all">
                <Icons.Plus />
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <Input label={t.coach_name} value={userTrainer?.name || ''} onChange={e => setUserTrainer({...userTrainer!, name: e.target.value})} />
            
            <div className="flex flex-col gap-2 text-left">
              <label className="text-[10px] font-black text-[#C6FF00] ml-1 uppercase tracking-[0.2em]">{t.coach_personality_select}</label>
              <div className="grid grid-cols-1 gap-3">
                {(['kind', 'aggressive', 'funny'] as Personality[]).map(p => (
                  <div 
                    key={p} 
                    onClick={() => setUserTrainer({...userTrainer!, personality: p})} 
                    className={`p-5 rounded-3xl cursor-pointer border-2 transition-all flex items-center justify-between ${userTrainer?.personality === p ? 'border-[#C6FF00] bg-[#C6FF00]/5' : 'border-white/5 bg-[#121212]'}`}
                  >
                    <span className="font-black text-white italic text-lg uppercase">{t[p]}</span>
                    <span className="text-2xl">{p === 'kind' ? '✨' : p === 'aggressive' ? '🔥' : '😂'}</span>
                  </div>
                ))}
              </div>
            </div>

            <Button className="w-full py-5" disabled={!userTrainer?.name || !userTrainer?.image} onClick={() => {
              localStorage.setItem('keecal_profile', JSON.stringify({...userProfile!, language: appLang}));
              localStorage.setItem('keecal_trainer', JSON.stringify(userTrainer!));
              setView('main');
            }}>
              {t.start_training}
            </Button>
          </div>
        </div>
      );
    }

    return (
      <div className="h-screen bg-[#050505] flex flex-col items-center justify-start px-8 py-10 relative overflow-hidden">
        <header className="mb-6 text-center z-10">
          <h2 className="text-3xl font-black italic text-white tracking-tighter uppercase mb-2 leading-none">{t.choose_coach}</h2>
          <div className="flex items-center justify-center gap-2">
            <div className="h-1 w-10 bg-[#C6FF00] rounded-full"></div>
            <p className="text-white/20 text-[9px] font-black uppercase tracking-[0.4em]">{coachIdx + 1} / {coachPresets.length}</p>
            <div className="h-1 w-10 bg-white/10 rounded-full"></div>
          </div>
        </header>

        <div className="w-full max-w-sm h-[55%] relative mb-6 group">
          <div className="absolute inset-0 bg-[#121212] rounded-[3.5rem] overflow-hidden shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8)] border border-white/5 transform transition-all duration-500 hover:scale-[1.01]">
             <img src={currentCoach.image} className="w-full h-full object-cover contrast-[1.1]" alt={currentCoach.name} />
             <div className="absolute inset-x-0 bottom-0 h-[65%] bg-gradient-to-t from-black via-black/95 to-transparent p-10 flex flex-col justify-end text-left">
                <div className="flex items-center gap-3 mb-3">
                   <h3 className="text-4xl font-black italic text-white uppercase tracking-tighter leading-none">{currentCoach.name}</h3>
                   <span className="bg-[#C6FF00] text-black px-4 py-1.5 rounded-xl text-[10px] font-black uppercase italic shadow-lg">{t[currentCoach.personality]}</span>
                </div>
                <div className="w-12 h-1 bg-[#C6FF00] mb-4"></div>
                <p className="text-white/80 text-sm font-bold leading-relaxed italic animate-in">
                  "{currentCoach.bio}"
                </p>
             </div>
          </div>
        </div>

        <div className="flex items-center gap-4 z-10 mb-8 w-full justify-center">
           <button onClick={prevCoach} className="w-14 h-14 rounded-full bg-[#1E1E1E] border border-white/10 text-white flex items-center justify-center active:scale-90 transition-all hover:bg-[#C6FF00] hover:text-black">
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6"/></svg>
           </button>
           
           <button onClick={() => selectCoach(currentCoach)} className="flex-1 bg-[#C6FF00] text-black py-5 rounded-3xl font-black italic uppercase tracking-widest text-lg shadow-[0_15px_35px_-5px_rgba(198,255,0,0.4)] active:scale-95 transition-all flex items-center justify-center gap-3">
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
              {t.select_coach}
           </button>

           <button onClick={nextCoach} className="w-14 h-14 rounded-full bg-[#1E1E1E] border border-white/10 text-white flex items-center justify-center active:scale-90 transition-all hover:bg-[#C6FF00] hover:text-black">
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m9 18 6-6-6-6"/></svg>
           </button>
        </div>

        <div className="w-full flex flex-col items-center">
          <button 
            onClick={() => setIsCustomMode(true)} 
            className="flex items-center justify-center gap-2 py-3 px-6 rounded-2xl bg-[#C6FF00] text-black font-black italic uppercase text-[11px] tracking-widest shadow-[0_8px_20px_-4px_rgba(198,255,0,0.4)] active:scale-95 transition-all hover:brightness-105"
          >
            <Icons.Plus />
            {t.custom_coach}
          </button>
          <p className="text-white/30 text-[8px] font-bold uppercase mt-3 tracking-widest text-center leading-relaxed max-w-[240px]">
            {t.custom_coach_desc}
          </p>
        </div>
      </div>
    );
  };

  const renderHomeTab = () => {
    const todayEntries = logHistory.filter(e => new Date(e.timestamp).toDateString() === new Date().toDateString());
    const todayCals = todayEntries.reduce((sum, e) => sum + e.calories, 0);
    const progress = Math.min((todayCals / (userProfile?.dailyLimit || 2000)) * 100, 100);

    return (
      <div className="p-8 pb-32 overflow-y-auto min-h-screen">
        <header className="flex items-center gap-4 mb-8">
          <img src={userTrainer?.image} className="w-14 h-14 rounded-2xl object-cover border-2 border-[#C6FF00]" alt="Trainer" />
          <div className="text-left">
            <h3 className="font-black text-xl italic text-white uppercase tracking-tighter leading-none">{userTrainer?.name}</h3>
            <p className="text-[#C6FF00] text-[9px] font-black uppercase tracking-[0.2em] mt-1">{t.personality}: {t[userTrainer!.personality]}</p>
          </div>
        </header>

        <Card className="mb-8">
          <div className="flex justify-between items-end mb-4 text-left">
            <div>
              <h4 className="text-white/40 text-[10px] font-black uppercase tracking-[0.2em] mb-1">{t.daily_intake}</h4>
              <div className="flex items-baseline gap-2">
                <span className={`text-5xl font-black italic tracking-tighter ${todayCals > (userProfile?.dailyLimit || 2000) ? 'text-[#FF3D00]' : 'text-white'}`}>{todayCals}</span>
                <span className="text-white/20 font-black text-xl">/ {userProfile?.dailyLimit}</span>
              </div>
            </div>
          </div>
          <div className="w-full bg-[#1E1E1E] h-3 rounded-full overflow-hidden">
            <div className={`h-full transition-all duration-1000 ${todayCals > (userProfile?.dailyLimit || 2000) ? 'bg-[#FF3D00]' : 'bg-[#C6FF00]'}`} style={{width: `${progress}%`}} />
          </div>
        </Card>

        <div className="grid grid-cols-2 gap-4 mb-10">
          <label className="h-40 bg-[#121212] border border-white/5 rounded-[2.5rem] flex flex-col items-center justify-center gap-3 active:scale-95 transition-all cursor-pointer group">
            <input type="file" accept="image/*" className="hidden" onChange={e => e.target.files?.[0] && handleImageUpload(e.target.files[0])} />
            <div className="p-4 rounded-full bg-[#C6FF00]/10 text-[#C6FF00] group-hover:bg-[#C6FF00] group-hover:text-black transition-all"><Icons.Camera /></div>
            <span className="font-black italic uppercase text-[10px] tracking-widest text-white/40 group-hover:text-white">{t.snap_food}</span>
          </label>
          <label className="h-40 bg-[#121212] border border-white/5 rounded-[2.5rem] flex flex-col items-center justify-center gap-3 active:scale-95 transition-all cursor-pointer group">
            <input type="file" accept="image/*" className="hidden" onChange={e => e.target.files?.[0] && handleImageUpload(e.target.files[0])} />
            <div className="p-4 rounded-full bg-white/5 text-white/40 group-hover:bg-white group-hover:text-black transition-all"><Icons.Upload /></div>
            <span className="font-black italic uppercase text-[10px] tracking-widest text-white/40 group-hover:text-white">{t.gallery}</span>
          </label>
        </div>

        <h3 className="font-black italic text-xs uppercase tracking-widest text-white/20 mb-6 text-left">{t.today_logs}</h3>
        <div className="space-y-4">
          {todayEntries.map(entry => (
            <Card key={entry.id} className="flex gap-4 p-4 items-center bg-[#121212] active:bg-[#1E1E1E] transition-colors" onClick={() => setShowResult(entry)}>
              <img src={entry.imageUrl} className="w-16 h-16 rounded-2xl object-cover" alt="Entry" />
              <div className="flex-1 min-w-0 text-left">
                <div className="font-black text-white text-sm uppercase truncate italic">{entry.name}</div>
                <div className="text-[9px] font-bold text-white/30 uppercase mt-1">{new Date(entry.timestamp).toLocaleTimeString()}</div>
              </div>
              <div className="font-black text-[#C6FF00] italic text-xl">{entry.calories}</div>
            </Card>
          ))}
          {todayEntries.length === 0 && <div className="text-center py-10 opacity-20 font-black italic uppercase text-[10px] tracking-widest">{t.no_activity}</div>}
        </div>
      </div>
    );
  };

  const renderHistoryTab = () => {
    const grouped = logHistory.reduce((acc, curr) => {
      const dateStr = new Date(curr.timestamp).toLocaleDateString(appLang === 'th' ? 'th-TH' : 'en-US', { day: 'numeric', month: 'long', year: 'numeric' });
      if (!acc[dateStr]) acc[dateStr] = { items: [], total: 0 };
      acc[dateStr].items.push(curr);
      acc[dateStr].total += curr.calories;
      return acc;
    }, {} as Record<string, { items: FoodEntry[], total: number }>);

    return (
      <div className="p-8 pb-32 overflow-y-auto min-h-screen">
        <h2 className="text-4xl font-black mb-10 italic text-white tracking-tighter uppercase text-left">{t.activity_history}</h2>
        {(Object.entries(grouped) as [string, { items: FoodEntry[], total: number }][]).map(([dateLabel, data]) => (
          <div key={dateLabel} className="mb-10">
            <div className="flex justify-between items-end mb-4 px-2">
              <span className="text-white/30 font-black text-[10px] uppercase tracking-widest">{dateLabel}</span>
              <div className="text-right">
                 <span className="text-white/40 text-[8px] font-black uppercase block">{t.daily_total}</span>
                 <span className="text-[#C6FF00] font-black text-xl italic">{data.total} KCAL</span>
              </div>
            </div>
            <div className="space-y-4">
              {data.items.map(e => (
                <Card key={e.id} className="flex gap-4 p-4 items-center bg-[#121212]" onClick={() => setShowResult(e)}>
                  <img src={e.imageUrl} className="w-16 h-16 rounded-2xl object-cover" alt="Log" />
                  <div className="flex-1 min-w-0 text-left">
                    <div className="font-black text-white italic text-sm uppercase truncate">{e.name}</div>
                    <div className="text-[8px] font-bold text-white/20 uppercase mt-0.5">{new Date(e.timestamp).toLocaleTimeString()}</div>
                  </div>
                  <div className="font-black text-[#C6FF00] italic text-lg">{e.calories}</div>
                </Card>
              ))}
            </div>
          </div>
        ))}
        {logHistory.length === 0 && <div className="text-center py-40 opacity-20 font-black italic uppercase tracking-[0.4em] text-xs">{t.no_logs}</div>}
      </div>
    );
  };

  const renderChatTab = () => (
    <div className="flex flex-col h-full bg-[#0A0A0A] pb-28">
      <header className="p-6 border-b border-white/5 bg-[#0A0A0A]/80 backdrop-blur-xl sticky top-0 z-10">
        <div className="flex items-center gap-4">
          <img src={userTrainer?.image} className="w-12 h-12 rounded-2xl object-cover border-2 border-[#C6FF00]" alt="Trainer" />
          <div className="text-left">
            <h3 className="font-black text-lg italic text-white uppercase tracking-tighter leading-none">{t.chat_with.replace('{name}', userTrainer?.name || '')}</h3>
            <p className="text-[#C6FF00] text-[8px] font-black uppercase tracking-widest mt-1">{t[userTrainer!.personality]}</p>
          </div>
        </div>
      </header>
      
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {chatHistory.length === 0 && (
          <div className="flex flex-col items-center py-10 text-center space-y-4">
             <div className="p-6 rounded-3xl bg-[#121212] border border-white/5 max-w-[80%]">
               <p className="text-white italic font-bold">"{t.chat_intro.replace('{trainer}', userTrainer?.name || '')}"</p>
             </div>
          </div>
        )}
        
        {chatHistory.map((msg, idx) => (
          <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[85%] p-4 rounded-3xl ${msg.role === 'user' ? 'bg-[#C6FF00] text-black rounded-tr-none font-bold' : 'bg-[#1E1E1E] text-white rounded-tl-none font-medium'} shadow-lg`}>
              <p className="whitespace-pre-wrap text-sm">{msg.text}</p>
              <span className={`text-[8px] mt-2 block opacity-40 uppercase font-black ${msg.role === 'user' ? 'text-black' : 'text-white'}`}>
                {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          </div>
        ))}
        {chatLoading && (
          <div className="flex justify-start">
            <div className="bg-[#1E1E1E] p-4 rounded-3xl rounded-tl-none animate-pulse">
               <span className="text-[10px] font-black text-white/40 uppercase tracking-widest">{t.trainer_typing}</span>
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      <div className="p-6 bg-[#0A0A0A] border-t border-white/5 flex gap-3 sticky bottom-0">
        <input 
          type="text" 
          value={chatInput}
          onChange={(e) => setChatInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSendChatMessage()}
          placeholder={t.chat_placeholder}
          className="flex-1 bg-[#121212] text-white rounded-2xl px-6 py-4 outline-none border border-white/5 focus:border-[#C6FF00] font-bold placeholder:text-white/20 transition-all"
        />
        <button 
          onClick={handleSendChatMessage}
          disabled={!chatInput.trim() || chatLoading}
          className="bg-[#C6FF00] text-black w-14 h-14 rounded-2xl flex items-center justify-center active:scale-90 transition-all disabled:opacity-30 disabled:grayscale"
        >
          <Icons.Send />
        </button>
      </div>
    </div>
  );

  const renderProfileTab = () => (
    <div className="p-8 pb-32 overflow-y-auto min-h-screen text-center">
      <h2 className="text-4xl font-black mb-10 italic text-white tracking-tighter uppercase text-left">{t.settings}</h2>
      
      <div className="flex gap-2 mb-6 justify-end">
         <button onClick={() => {setAppLang('th'); if(userProfile) setUserProfile({...userProfile, language: 'th'});}} className={`px-4 py-2 rounded-xl text-[10px] font-black tracking-widest uppercase transition-all ${appLang === 'th' ? 'bg-[#C6FF00] text-black' : 'bg-white/5 text-white/40'}`}>TH</button>
         <button onClick={() => {setAppLang('en'); if(userProfile) setUserProfile({...userProfile, language: 'en'});}} className={`px-4 py-2 rounded-xl text-[10px] font-black tracking-widest uppercase transition-all ${appLang === 'en' ? 'bg-[#C6FF00] text-black' : 'bg-white/5 text-white/40'}`}>EN</button>
      </div>

      <Card className="mb-6 flex flex-col items-center py-10">
        <div 
          onClick={() => profileImageInputRef.current?.click()}
          className="w-24 h-24 rounded-[2.5rem] bg-white/5 border-2 border-[#C6FF00] flex items-center justify-center text-4xl mb-4 shadow-xl overflow-hidden cursor-pointer"
        >
          {userProfile?.profileImage ? <img src={userProfile.profileImage} className="w-full h-full object-cover" alt="Profile" /> : "👤"}
        </div>
        <h3 className="text-3xl font-black italic uppercase text-white tracking-tighter">{userProfile?.name}</h3>
        <p className="text-[#C6FF00] text-[10px] font-black uppercase mt-1 italic tracking-widest">{t[userProfile!.goal]} • {t[userProfile!.activity]}</p>
      </Card>
      <div className="grid grid-cols-2 gap-4 mb-6">
        <Card className="text-center py-6"><div className="text-[10px] text-white/20 font-black uppercase tracking-widest mb-1">{t.body_weight}</div><div className="text-2xl font-black italic text-[#C6FF00]">{userProfile?.weight} kg</div></Card>
        <Card className="text-center py-6"><div className="text-[10px] text-white/20 font-black uppercase tracking-widest mb-1">{t.height}</div><div className="text-2xl font-black italic text-white">{userProfile?.height} cm</div></Card>
      </div>
      <Card className="mb-10 flex items-center gap-6">
        <img src={userTrainer?.image} className="w-20 h-20 rounded-[1.5rem] object-cover border-4 border-[#C6FF00] shadow-xl" alt="Trainer" />
        <div className="text-left">
          <div className="font-black text-2xl italic uppercase text-white tracking-tighter leading-none mb-1">{userTrainer?.name}</div>
          <div className="text-[10px] font-black text-[#C6FF00] uppercase italic tracking-widest">{t[userTrainer!.personality]}</div>
        </div>
      </Card>
      <Button variant="danger" onClick={() => setShowResetModal(true)} className="w-full py-5 text-sm">{t.reset_data}</Button>
    </div>
  );

  const getLoadingMessage = () => {
    if (!userTrainer || !userProfile) return t.coaching_progress;
    const msg = t[`loading_${userTrainer.personality}` as keyof typeof t] || t.coaching_progress;
    return msg
      .replace('{name}', userProfile.name || 'User')
      .replace('{trainer}', userTrainer.name || 'Trainer');
  };

  return (
    <div className="max-w-md mx-auto h-screen bg-[#0A0A0A] text-white relative flex flex-col overflow-hidden shadow-2xl">
      <style>{`
        @keyframes shimmer { 0% { transform: translateX(-100%); } 100% { transform: translateX(300%); } }
        .animate-in { animation: animate-in 0.4s ease-out forwards; }
        @keyframes animate-in {
          from { opacity: 0; transform: translateY(1.5rem) scale(0.97); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
      `}</style>
      
      {view === 'landing' && renderLanding()}
      {view === 'profile_setup' && renderProfileSetup()}
      {view === 'trainer_setup' && renderTrainerSetup()}
      {view === 'main' && (
        <>
          {currentTab === 'home' && renderHomeTab()}
          {currentTab === 'history' && renderHistoryTab()}
          {currentTab === 'chat' && renderChatTab()}
          {currentTab === 'profile' && renderProfileTab()}
          <nav className="absolute bottom-0 left-0 right-0 h-28 bg-[#0A0A0A]/90 backdrop-blur-3xl border-t border-white/5 flex justify-around items-center px-6 pb-6 z-40">
            <button onClick={() => setCurrentTab('home')} className={`flex flex-col items-center transition-all duration-300 ${currentTab === 'home' ? 'text-[#C6FF00] scale-125' : 'text-white/20'}`}><Icons.Home /><span className="text-[8px] font-black uppercase mt-1 tracking-widest">{t.stats}</span></button>
            <button onClick={() => setCurrentTab('history')} className={`flex flex-col items-center transition-all duration-300 ${currentTab === 'history' ? 'text-[#C6FF00] scale-125' : 'text-white/20'}`}><Icons.History /><span className="text-[8px] font-black uppercase mt-1 tracking-widest">{t.logs}</span></button>
            <button onClick={() => setCurrentTab('chat')} className={`flex flex-col items-center transition-all duration-300 ${currentTab === 'chat' ? 'text-[#C6FF00] scale-125' : 'text-white/20'}`}><Icons.Chat /><span className="text-[8px] font-black uppercase mt-1 tracking-widest">{t.chat}</span></button>
            <button onClick={() => setCurrentTab('profile')} className={`flex flex-col items-center transition-all duration-300 ${currentTab === 'profile' ? 'text-[#C6FF00] scale-125' : 'text-white/20'}`}><Icons.Profile /><span className="text-[8px] font-black uppercase mt-1 tracking-widest">{t.user}</span></button>
          </nav>
        </>
      )}

      {analyzing && (
        <div className="fixed inset-0 bg-black/95 backdrop-blur-2xl flex flex-col items-center justify-center z-50 p-12 text-center">
          <img src={userTrainer?.image} className="w-32 h-32 rounded-[2.5rem] border-4 border-[#C6FF00] shadow-[0_0_50px_rgba(198,255,0,0.3)] object-cover mb-8" alt="Analyzing" />
          <h2 className="text-2xl font-black text-white italic tracking-tighter uppercase leading-tight mb-8">
             {getLoadingMessage()}
          </h2>
          <div className="w-full max-w-xs bg-white/5 h-2 rounded-full overflow-hidden">
            <div className="h-full bg-[#C6FF00] animate-[shimmer_2s_infinite]" style={{ width: '40%' }}></div>
          </div>
        </div>
      )}

      {showResult && (
        <div className="fixed inset-0 bg-[#0A0A0A] z-50 overflow-y-auto p-8 flex flex-col items-center">
          <div className="w-full max-w-lg">
            <div className="flex justify-between items-center mb-10">
              <h2 className="text-3xl font-black italic text-white tracking-tighter uppercase">{t.nutrition_analysis}</h2>
              <button onClick={() => setShowResult(null)} className="text-white/40 bg-[#121212] p-4 rounded-3xl hover:text-white transition-all">✕</button>
            </div>
            <div className="relative mb-10">
              <img src={showResult.imageUrl} className="w-full h-80 rounded-[3rem] object-cover shadow-2xl" alt="Food Result" />
              <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 bg-[#C6FF00] text-black px-8 py-3 rounded-2xl font-black italic text-xl shadow-2xl">{showResult.calories} KCAL</div>
            </div>
            <div className="text-center mb-12 mt-12"><div className="text-2xl font-black italic text-white uppercase">{showResult.name}</div></div>
            <div className="grid grid-cols-3 gap-3 mb-10">
              <Card className="text-center p-4"><div className="text-[8px] text-white/40 uppercase mb-1">{t.protein_short}</div><div className="font-black text-[#C6FF00] text-xl">{showResult.nutrition.protein}g</div></Card>
              <Card className="text-center p-4"><div className="text-[8px] text-white/40 uppercase mb-1">{t.carbs_short}</div><div className="font-black text-white text-xl">{showResult.nutrition.carbs}g</div></Card>
              <Card className="text-center p-4"><div className="text-[8px] text-white/40 uppercase mb-1">{t.fat_short}</div><div className="font-black text-white text-xl">{showResult.nutrition.fat}g</div></Card>
            </div>
            <div className="bg-[#121212] p-8 rounded-[2.5rem] border border-[#C6FF00]/20 mb-10 shadow-inner">
               <div className="flex items-center gap-3 mb-4">
                  <img src={userTrainer?.image} className="w-10 h-10 rounded-xl object-cover border border-[#C6FF00]" alt="Small Trainer" />
                  <span className="font-black italic text-[#C6FF00] uppercase text-xs">{userTrainer?.name}</span>
               </div>
               <p className="italic text-lg font-bold text-white/90 leading-relaxed text-left">"{showResult.trainerComment}"</p>
            </div>
            <Button onClick={() => setShowResult(null)} className="w-full py-5 text-lg">{t.back}</Button>
          </div>
        </div>
      )}

      {showResetModal && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-xl z-[100] flex items-center justify-center p-8">
          <Card className="w-full max-sm border-2 border-[#FF3D00]">
            <h3 className="text-2xl font-black italic text-white uppercase mb-4 tracking-tighter leading-tight">{t.reset_confirm_1}</h3>
            <p className="text-white/40 text-xs mb-8 uppercase tracking-widest leading-relaxed">{t.reset_confirm_2}</p>
            <div className="flex flex-col gap-3">
              <Button variant="danger" onClick={handleReset}>{t.reset_data}</Button>
              <Button variant="secondary" onClick={() => setShowResetModal(false)}>{t.back}</Button>
            </div>
          </Card>
        </div>
      )}
      
      <input type="file" ref={profileImageInputRef} className="hidden" accept="image/*" onChange={(e) => handleFileChange(e, 'profile')} />
      <input type="file" ref={trainerImageInputRef} className="hidden" accept="image/*" onChange={(e) => handleFileChange(e, 'trainer')} />
    </div>
  );
}
