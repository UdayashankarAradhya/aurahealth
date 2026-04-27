'use client'

import { useState, useEffect } from 'react'
import { Send, Heart, Zap, AlertCircle, Wind, Droplet, Activity, Upload, File, CheckCircle, Loader, Phone, User, MapPin, Truck, ShieldCheck, Lock, LogOut } from 'lucide-react'

// --- 1. INTELLIGENCE ENGINE DATA ---
const EMERGENCY_MARKERS = ['heart', 'attack', 'chest', 'pain', 'bleed', 'blood', 'emergency', 'critical', 'suicide', 'kill'];

const DOCTOR_DATABASE = {
  cardiac: [
    { name: "Dr. Guruprasad H P", specialty: "Sr. Cardiologist", hospital: "Apollo BGS", phone: "0821-2568888", status: "Available" },
    { name: "Dr. Akhila N C", specialty: "Critical Care", hospital: "Sigma Hospital", phone: "0821-2335555", status: "Online" }
  ],
  trauma: [
    { name: "Dr. Rajesh Kumar", specialty: "Trauma Surgeon", hospital: "K R Hospital", phone: "0821-2418100", status: "Available" }
  ]
};

const MAP_PRESETS = {
  cardiac: [
    { name: "Apollo Cardiology", type: "Hospital", dist: "0.8km" },
    { name: "Cardiac ICU Unit #4", type: "Ambulance", dist: "3 mins" }
  ],
  trauma: [
    { name: "Mysuru Blood Bank", type: "Donor", dist: "1.2km" },
    { name: "Trauma Response #2", type: "Ambulance", dist: "5 mins" }
  ]
};

export default function AuraHealthApp() {
  // --- STATE ---
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isEmergency, setIsEmergency] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [messages, setMessages] = useState([{ id: '1', text: "Aura v2.4 Systems Online. Biometric monitoring active.", sender: 'ai', doctors: [] }]);
  const [input, setInput] = useState('');
  const [vitals, setVitals] = useState({ hr: '72', bp: '120/80' });
  const [currentMap, setCurrentMap] = useState<any[]>([]);
  const [uploadedFile, setUploadedFile] = useState<string | null>(null);

  // --- CORE LOGIC ---
  const triggerEmergency = (type: 'cardiac' | 'trauma') => {
    setIsEmergency(true);
    setCurrentMap(MAP_PRESETS[type]);
    if (type === 'cardiac') setVitals({ hr: '128', bp: '165/110' });
    else setVitals({ hr: '110', bp: '100/60' });
  };

  const handleSend = (overrideText?: string) => {
    const textToProcess = overrideText || input;
    if (!textToProcess.trim()) return;

    const userMsg = { id: Date.now().toString(), text: textToProcess, sender: 'user', doctors: [] };
    setMessages(prev => [...prev, userMsg]);
    if (!overrideText) setInput('');

    setTimeout(() => {
      const lowerText = textToProcess.toLowerCase();
      const needsEmergency = EMERGENCY_MARKERS.some(m => lowerText.includes(m));
      
      let aiResponse = "I am analyzing your biometric intent markers. Please remain calm.";
      let docs: any[] = [];

      if (needsEmergency) {
        const type = (lowerText.includes('heart') || lowerText.includes('chest')) ? 'cardiac' : 'trauma';
        triggerEmergency(type);
        aiResponse = `🚨 CRITICAL ALERT: I've detected acute ${type} distress. Initiating immediate triage and alerting local emergency units.`;
        docs = DOCTOR_DATABASE[type];
      }

      setMessages(prev => [...prev, { 
        id: (Date.now()+1).toString(), 
        text: aiResponse, 
        sender: 'ai', 
        doctors: docs 
      }]);
    }, 700);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) {
      const fileName = e.target.files[0].name;
      setUploadedFile(fileName);
      setIsAnalyzing(true); // START ANALYSIS UI

      setTimeout(() => {
        setIsAnalyzing(false); // END ANALYSIS UI
        triggerEmergency('cardiac');
        
        setMessages(prev => [...prev, {
          id: Date.now().toString(),
          text: `👨‍⚕️ SPECIALIST ASSESSMENT (${fileName}): Diagnostic markers suggest acute hypertensive urgency. Systolic pressure exceeds 160mmHg. This requires immediate specialist intervention.`,
          sender: 'ai',
          doctors: DOCTOR_DATABASE.cardiac
        }, {
          id: (Date.now()+1).toString(),
          text: "I have shared your real-time vitals with the Apollo BGS Cardiology department. Stay still; help is en route.",
          sender: 'ai',
          doctors: []
        }]);
      }, 3000);
    }
  };

  return (
    <div className="min-h-screen bg-[#0d1117] text-slate-200 font-sans selection:bg-teal-500/30">
      {!isLoggedIn ? (
        // --- LOGIN ---
        <div className="flex items-center justify-center min-h-screen p-6">
          <div className="w-full max-w-md p-10 rounded-[2rem] border border-white/10 bg-white/5 backdrop-blur-2xl shadow-2xl">
            <div className="text-center mb-10">
              <ShieldCheck className="w-12 h-12 text-teal-400 mx-auto mb-4" />
              <h1 className="text-4xl font-black italic bg-gradient-to-br from-white to-gray-500 bg-clip-text text-transparent">AURA HEALTH</h1>
              <p className="text-gray-500 text-[10px] uppercase tracking-[0.3em] mt-2">Biometric Identity Secure Node</p>
            </div>
            <div className="space-y-4">
              <input type="email" placeholder="Guardian Email" className="w-full bg-black/40 border border-white/5 rounded-2xl px-5 py-4 text-sm focus:border-teal-500 outline-none transition-all text-white" />
              <input type="password" placeholder="Access Token" className="w-full bg-black/40 border border-white/5 rounded-2xl px-5 py-4 text-sm focus:border-teal-500 outline-none transition-all text-white" />
              <button onClick={() => setIsLoggedIn(true)} className="w-full py-5 bg-gradient-to-r from-teal-500 to-teal-600 rounded-2xl font-bold text-xs uppercase tracking-widest shadow-lg shadow-teal-500/20">Initialize Link</button>
            </div>
          </div>
        </div>
      ) : (
        // --- DASHBOARD ---
        <div className="animate-in fade-in duration-1000">
          <header className="border-b border-white/5 bg-black/20 backdrop-blur-xl p-5 flex justify-between items-center sticky top-0 z-50">
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-400 to-purple-500 flex items-center justify-center">
                <Activity className="text-black w-6 h-6" />
              </div>
              <h2 className="font-bold tracking-tight text-xl italic underline decoration-teal-500/50 underline-offset-8">AURA<span className="text-gray-500">HEALTH</span></h2>
            </div>
            <button onClick={() => setIsLoggedIn(false)} className="p-2 hover:bg-white/5 rounded-lg transition-colors"><LogOut className="w-5 h-5 text-gray-500" /></button>
          </header>

          <main className="max-w-[1600px] mx-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
            
            {/* CHAT INTERFACE */}
            <section className="lg:col-span-3 flex flex-col h-[800px] bg-white/5 rounded-[2.5rem] border border-white/10 p-6">
              <h3 className="text-[10px] font-bold text-teal-400 uppercase tracking-[0.2em] mb-6">● Companion Core</h3>
              <div className="flex-1 overflow-y-auto space-y-5 pr-2 scrollbar-hide mb-4">
                {messages.map(m => (
                  <div key={m.id} className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}>
                    <div className={`max-w-[90%] p-4 rounded-2xl text-sm leading-relaxed ${m.sender === 'user' ? 'bg-teal-500/20 border border-teal-500/30' : 'bg-white/5 border border-white/5'}`}>
                      {m.text}
                    </div>
                    {m.doctors?.length > 0 && (
                      <div className="mt-4 w-full space-y-2">
                        {m.doctors.map((d, i) => (
                          <div key={i} className="bg-red-500/10 border border-red-500/20 p-3 rounded-xl flex justify-between items-center">
                            <div className="text-[10px]"><p className="font-bold text-red-400">{d.name}</p><p className="text-gray-500">{d.hospital}</p></div>
                            <a href={`tel:${d.phone}`} className="p-2 bg-teal-500 rounded-lg"><Phone className="w-3 h-3 text-black" /></a>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <div className="relative flex gap-2 pt-4 border-t border-white/5">
                <input value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleSend()} placeholder="Report physical status..." className="w-full bg-black/40 border border-white/5 rounded-2xl px-5 py-4 text-sm focus:border-teal-400 outline-none" />
                <button onClick={() => handleSend()} className="p-4 bg-teal-500 rounded-2xl"><Send className="w-5 h-5 text-black" /></button>
              </div>
            </section>

            {/* TRIAGE MAP & PULSE */}
            <section className="lg:col-span-6 flex flex-col gap-6">
              <div className="bg-white/5 rounded-[2.5rem] border border-white/10 p-10 flex flex-col items-center justify-center relative overflow-hidden min-h-[300px]">
                <button onClick={() => setIsEmergency(!isEmergency)} className={`relative w-48 h-48 rounded-full flex items-center justify-center transition-all duration-1000 z-10 ${isEmergency ? 'bg-red-600 shadow-[0_0_100px_rgba(220,38,38,0.5)] scale-110 animate-pulse' : 'bg-teal-500/10 border-2 border-teal-500/20'}`}>
                  <AlertCircle className={`w-16 h-16 ${isEmergency ? 'text-white' : 'text-teal-400'}`} />
                  <div className={`absolute inset-0 rounded-full border border-white/20 ${isEmergency ? 'animate-ping' : ''}`} />
                </button>
              </div>

              <div className="bg-white/5 rounded-[2.5rem] border border-white/10 p-8 flex-1 relative overflow-hidden min-h-[400px]">
                <h4 className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-6 tracking-[0.4em]">Tactical Triage Mapping</h4>
                <div className="relative w-full h-64 bg-black/60 rounded-[2rem] border border-white/5 overflow-hidden">
                  <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#2dd4bf_1.5px,transparent_1.5px)] [background-size:24px_24px]" />
                  <MapPin className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-teal-400 w-5 h-5 animate-pulse" />
                  {currentMap.map((m, i) => (
                    <div key={i} className="absolute flex flex-col items-center gap-2 animate-bounce" style={{ top: `${20 + i*30}%`, left: `${15 + i*45}%` }}>
                      <MapPin className="w-6 h-6 text-red-500 drop-shadow-[0_0_10px_red]" />
                      <span className="bg-black/90 p-1.5 px-3 rounded-lg text-[9px] font-bold border border-white/10">{m.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* VITALS & MEDISCAN ANALYSIS */}
            <section className="lg:col-span-3 space-y-6">
              <div className="grid grid-cols-1 gap-4">
                <div className={`bg-white/5 rounded-[2rem] border transition-all duration-500 p-8 ${isEmergency ? 'border-red-500/50 bg-red-500/5 shadow-[0_0_40px_rgba(239,68,68,0.1)]' : 'border-white/10'}`}>
                  <Heart className={`w-5 h-5 mb-4 ${isEmergency ? 'text-red-500 animate-pulse' : 'text-red-400'}`} />
                  <p className="text-5xl font-black tracking-tighter">{vitals.hr} <span className="text-sm font-normal text-gray-600">BPM</span></p>
                  <p className="text-[10px] text-gray-500 uppercase tracking-widest mt-2">Real-Time Pulse</p>
                </div>
                <div className={`bg-white/5 rounded-[2rem] border transition-all duration-500 p-8 ${isEmergency ? 'border-blue-500/50 bg-blue-500/5 shadow-[0_0_40px_rgba(59,130,246,0.1)]' : 'border-white/10'}`}>
                  <Droplet className="w-5 h-5 text-blue-400 mb-4" />
                  <p className="text-5xl font-black tracking-tighter">{vitals.bp}</p>
                  <p className="text-[10px] text-gray-500 uppercase tracking-widest mt-2">Blood Pressure</p>
                </div>
              </div>

              {/* DYNAMIC UPLOAD AREA */}
              <div className="relative group overflow-hidden bg-white/5 rounded-[2rem] border-2 border-dashed border-white/10 p-10 flex flex-col items-center hover:bg-teal-500/5 hover:border-teal-500/30 transition-all">
                <input type="file" onChange={handleFileUpload} className="absolute inset-0 opacity-0 cursor-pointer z-50" />
                {isAnalyzing ? (
                  <Loader className="w-10 h-10 text-teal-400 animate-spin mb-4" />
                ) : (
                  <Upload className="w-10 h-10 text-gray-700 mb-4 group-hover:text-teal-400 transition-colors" />
                )}
                <p className="text-[11px] text-gray-500 font-bold uppercase tracking-widest text-center">
                  {isAnalyzing ? "Processing Data..." : uploadedFile ? `SECURED: ${uploadedFile}` : 'SYNC MEDISCAN FILE'}
                </p>
              </div>

              {/* DYNAMIC ANALYSIS BUTTON */}
              <button className={`w-full py-5 rounded-[2rem] font-black text-[10px] uppercase tracking-[0.3em] border transition-all ${isAnalyzing ? 'bg-teal-500/20 border-teal-500 text-teal-400' : 'bg-white/5 border-white/10 text-gray-500'}`}>
                {isAnalyzing ? (
                  <div className="flex items-center justify-center gap-3 animate-pulse">
                    <span className="flex h-2 w-2 rounded-full bg-teal-500"></span>
                    ANALYZING PACKETS...
                  </div>
                ) : isEmergency ? (
                  <span className="text-red-400 animate-pulse font-bold tracking-[0.5em]">ANALYSIS: CRITICAL</span>
                ) : (
                  'AURA ANALYSIS: IDLE'
                )}
              </button>
            </section>
          </main>
        </div>
      )}
    </div>
  )
}