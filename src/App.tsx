/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { Mic, Square, Wifi, WifiOff, CheckCircle2, Loader2, AlertCircle, Clock, MapPin, ChevronRight, Camera, Cloud, X, ChevronDown, ChevronUp, Image as ImageIcon, Focus, ScanLine, AlertTriangle, FileText, Tag, Trash2, ArrowRightLeft, Plus, Lock, ShieldCheck, Server, Database, Inbox, Check, User, Leaf, Search, FileSignature, ClipboardList, Send, LayoutDashboard, Briefcase, HardHat } from 'lucide-react';
import { motion, AnimatePresence, useAnimation } from 'motion/react';
import { initDB, addToQueue, getQueue, removeFromQueue, SyncItem } from './lib/db';

const MOCK_AUDIT_LOGS = [
  {
    id: '1',
    action_type: 'MATERIAL_RECEIVED',
    entity_table: 'materials',
    snapshot: { gtin: '570123456789', batch: 'B-2025-04', name: 'Vådrumsmembran Pro' },
    created_at: new Date(Date.now() - 86400000 * 2).toISOString(),
    current_hash: 'a1b2c3d4e5f6...'
  },
  {
    id: '2',
    action_type: 'PHOTO_UPLOADED',
    entity_table: 'photos',
    snapshot: { gtin: '570123456789', location: 'Badeværelse 1. sal', status: 'approved' },
    created_at: new Date(Date.now() - 86400000 * 1).toISOString(),
    current_hash: 'f6e5d4c3b2a1...'
  }
];

const MOCK_INBOX_ITEMS = [
  {
    id: 'inbox1',
    imageUrl: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&q=80&w=800',
    tag: 'Vådrumsmembran',
    defectDescription: 'Potentiel fejl: Farveforskel indikerer manglende primer i hjørnesamling. (Ref: SBi 252 / KLS Tjekliste 4)',
    confidence: 87,
    metadata: {
      timestamp: Date.now() - 1000 * 60 * 45, // 45 mins ago
      lat: 55.6761,
      lng: 12.5683,
      user: 'Jens Hansen',
      task: 'Badeværelse 1. sal'
    }
  },
  {
    id: 'inbox2',
    imageUrl: 'https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&q=80&w=800',
    tag: 'Armeringsjern',
    defectDescription: 'Potentiel fejl: Dæklaget syner utilstrækkeligt (< 30mm) i højre side af billedet. (Ref: DS/EN 1992-1-1)',
    confidence: 92,
    metadata: {
      timestamp: Date.now() - 1000 * 60 * 60 * 2, // 2 hours ago
      lat: 55.6765,
      lng: 12.5690,
      user: 'Mads Mikkelsen',
      task: 'Fundament Bygning C'
    }
  }
];

const MOCK_NOTES = [
  "Tagspær monteret korrekt iht. tegning DS 1140. Ingen synlige mangler. Fugtfugemasse påført ved samlinger.",
  "Fundament støbt i Zone A. Betonvibrator anvendt. Temperatur ved støbning: 12 grader.",
  "Armering kontrolleret og godkendt før støbning. Dæklag overholder specifikationer (min. 35mm)."
];

const MOCK_REVIEW = {
  raw: "jeg smed lige plast på og bankede det fast med hæftehammer",
  structured: "Dampspærre etableret. Fastgjort med klammer jf. gældende anvisninger.",
  tags: ["EXC2", "Dampspærre", "Godkendt"]
};

const MOCK_TASKS = [
  { id: '1', title: 'Støbning af Fundament', location: 'Zone A, Bygning 3', status: 'I gang' },
  { id: '2', title: 'Montering af Dampspærre', location: '1. Sal, Sektion B', status: 'Afventer' },
  { id: '3', title: 'Kvalitetssikring af Armering', location: 'Kælder, Skakt 2', status: 'I gang' },
  { id: '4', title: 'Egenkontrol: VVS', location: 'Stueetage, Teknikrum', status: 'Planlagt' }
];

const formatTime = (seconds: number) => {
  const m = Math.floor(seconds / 60).toString().padStart(2, '0');
  const s = (seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
};

const vibrate = (pattern: number | number[]) => {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    navigator.vibrate(pattern);
  }
};

const SwipeToApprove = ({ onApprove }: { onApprove: () => void }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [dragConstraints, setDragConstraints] = useState({ left: 0, right: 0 });
  const controls = useAnimation();

  useEffect(() => {
    if (containerRef.current) {
      setDragConstraints({ left: 0, right: containerRef.current.offsetWidth - 56 });
    }
  }, []);

  const handleDragEnd = async (e: any, info: any) => {
    if (info.offset.x >= dragConstraints.right - 20) {
      await controls.start({ x: dragConstraints.right });
      onApprove();
    } else {
      controls.start({ x: 0 });
    }
  };

  return (
    <div ref={containerRef} className="relative h-14 bg-slate-800/80 rounded-full overflow-hidden flex items-center justify-center mt-6 border border-slate-700">
      <span className="text-slate-400 font-medium z-0 text-sm select-none">Swipe for at godkende</span>
      <motion.div
        drag="x"
        dragConstraints={dragConstraints}
        dragElastic={0.05}
        onDragEnd={handleDragEnd}
        animate={controls}
        className="absolute left-1 top-1 bottom-1 w-12 bg-[#39FF14] rounded-full flex items-center justify-center z-10 cursor-grab active:cursor-grabbing shadow-[0_0_15px_rgba(57,255,20,0.3)]"
      >
        <ChevronRight className="text-slate-950" size={24} />
      </motion.div>
    </div>
  );
};

const Waveform = ({ stream }: { stream: MediaStream | null }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number>(0);

  useEffect(() => {
    if (!stream || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 128;
    analyser.smoothingTimeConstant = 0.8;

    const source = audioCtx.createMediaStreamSource(stream);
    source.connect(analyser);

    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    const draw = () => {
      animationRef.current = requestAnimationFrame(draw);
      analyser.getByteFrequencyData(dataArray);

      const width = rect.width;
      const height = rect.height;

      ctx.clearRect(0, 0, width, height);

      const useableLength = Math.floor(bufferLength * 0.6);
      const barWidth = (width / useableLength) * 1.5;
      let x = (width - (barWidth * useableLength)) / 2;

      for (let i = 0; i < useableLength; i++) {
        const value = dataArray[i];
        const percent = value / 255;
        const barHeight = Math.max(4, percent * height * 0.9);

        ctx.fillStyle = '#39FF14';
        
        const y = (height - barHeight) / 2;
        
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth - 2, barHeight, (barWidth - 2) / 2);
        ctx.fill();

        x += barWidth;
      }
    };

    draw();

    return () => {
      cancelAnimationFrame(animationRef.current);
      if (audioCtx.state !== 'closed') {
        audioCtx.close().catch(console.error);
      }
    };
  }, [stream]);

  return <canvas ref={canvasRef} className="w-full h-16" />;
};

type AppState = 'idle' | 'recording' | 'processing' | 'review' | 'camera';

type OfflineNote = {
  id: string;
  title: string;
  timestamp: Date;
};



const getPosition = (): Promise<GeolocationPosition | null> => {
  return new Promise((resolve) => {
    if (!navigator.geolocation) {
      resolve(null);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve(pos),
      (err) => {
        console.warn("Geolocation error:", err);
        resolve(null);
      },
      { enableHighAccuracy: true, timeout: 5000, maximumAge: 0 }
    );
  });
};

const compressImage = (dataUrl: string, maxWidth = 1920, quality = 0.8): Promise<string> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      let width = img.width;
      let height = img.height;

      if (width > maxWidth || height > maxWidth) {
        if (width > height) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        } else {
          width = Math.round((width * maxWidth) / height);
          height = maxWidth;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Could not get 2d context'));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/webp', quality));
    };
    img.onerror = reject;
    img.src = dataUrl;
  });
};

const ProfessionalCamera = ({ onCapture, onClose, currentTask, onSaveToQueue, isOffline }: { onCapture: (img: string) => void, onClose: () => void, currentTask: any, onSaveToQueue: () => void, isOffline: boolean }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [cloudState, setCloudState] = useState<'idle' | 'uploading' | 'analyzing_step1' | 'analyzing_step2' | 'analyzing_step3' | 'done' | 'offline_queued'>('idle');
  const [analysisResult, setAnalysisResult] = useState<{ tag: string, hasDefect: boolean, defectDescription: string, confidence: number } | null>(null);
  const [isLinked, setIsLinked] = useState(true);

  useEffect(() => {
    let activeStream: MediaStream | null = null;
    const startCamera = async () => {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ 
          video: { facingMode: 'environment' } 
        });
        activeStream = s;
        setStream(s);
        if (videoRef.current) {
          videoRef.current.srcObject = s;
        }
      } catch (err) {
        console.error("Camera error:", err);
        setError("Kamera ikke tilgængeligt i dette miljø.");
      }
    };
    startCamera();

    return () => {
      if (activeStream) {
        activeStream.getTracks().forEach(t => t.stop());
      }
    };
  }, []);

  const processImage = async (base64Image: string) => {
    if (isOffline) {
      setCloudState('offline_queued');
      setTimeout(() => {
        if (navigator.vibrate) navigator.vibrate([100]);
      }, 500);
      return;
    }

    setCloudState('uploading');
    
    try {
      // Simulate upload delay
      await new Promise(r => setTimeout(r, 800));
      
      setCloudState('analyzing_step1');
      await new Promise(r => setTimeout(r, 1200));

      setCloudState('analyzing_step2');
      await new Promise(r => setTimeout(r, 1000));

      setCloudState('analyzing_step3');
      
      // Call real API (which does all 3 steps on backend)
      const response = await fetch('/api/analyze-image', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          imageBase64: base64Image
        })
      });

      if (!response.ok) {
        throw new Error('API request failed');
      }

      const result = await response.json();
      setAnalysisResult(result);
      
      setCloudState('done');
      if (navigator.vibrate) navigator.vibrate([100, 50, 100]);
    } catch (error) {
      console.error("Error processing image:", error);
      // Fallback to simulated result if API fails
      setAnalysisResult({
        tag: "Ukendt bygningsdel",
        hasDefect: false,
        defectDescription: "Kunne ikke analysere billedet",
        confidence: 0
      });
      setCloudState('done');
    }
  };

  const handleCapture = async () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const rawImgData = canvas.toDataURL('image/jpeg');
        if (navigator.vibrate) navigator.vibrate([50]);
        
        try {
          const compressedImgData = await compressImage(rawImgData);
          setCapturedImage(compressedImgData);
          processImage(compressedImgData);
        } catch (e) {
          console.error("Compression failed", e);
          setCapturedImage(rawImgData);
          processImage(rawImgData);
        }
      }
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const reader = new FileReader();
      reader.onload = async (event) => {
        const rawImgData = event.target?.result as string;
        try {
          const compressedImgData = await compressImage(rawImgData);
          setCapturedImage(compressedImgData);
          processImage(compressedImgData);
        } catch (e) {
          console.error("Compression failed", e);
          setCapturedImage(rawImgData);
          processImage(rawImgData);
        }
      };
      reader.readAsDataURL(e.target.files[0]);
    }
  };

  const handleRetake = () => {
    setCapturedImage(null);
    setAnalysisResult(null);
    setCloudState('idle');
  };

  const handleSave = async () => {
    if (navigator.vibrate) navigator.vibrate([100]);
    if (capturedImage) {
      const pos = await getPosition();
      
      await addToQueue({
        id: Math.random().toString(36).substring(7),
        type: 'image',
        payload: capturedImage,
        metadata: {
          timestamp: Date.now(),
          lat: pos?.coords.latitude,
          lng: pos?.coords.longitude,
          taskId: currentTask.id,
          title: currentTask.title
        },
        status: 'pending'
      });
      
      // Trigger background sync if supported
      if ('serviceWorker' in navigator && 'SyncManager' in window) {
        try {
          const registration = await navigator.serviceWorker.ready;
          // @ts-ignore
          await registration.sync.register('sync-images');
        } catch (err) {
          console.error('Background Sync registration failed:', err);
        }
      }

      onSaveToQueue();
      onCapture(capturedImage);
    }
  };

  return (
    <div className="absolute inset-0 z-50 bg-black flex flex-col overflow-hidden">
      {/* Header */}
      <div className="absolute top-0 left-0 right-0 p-5 flex justify-between items-center z-20 bg-gradient-to-b from-black/50 to-transparent">
        <div className="w-8"></div> {/* Spacer for centering */}
        <button onClick={onClose} className="p-3 min-w-[44px] min-h-[44px] flex items-center justify-center bg-black/40 rounded-full text-white backdrop-blur-md">
          <X size={24} />
        </button>
      </div>

      {/* Viewport */}
      <div className="relative flex-1 bg-black overflow-hidden flex items-center justify-center">
        {!capturedImage ? (
          <>
            {error ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center z-10">
                <Camera size={48} className="text-slate-500 mb-4" />
                <p className="text-white font-medium mb-4">{error}</p>
                <input 
                  type="file" 
                  accept="image/*" 
                  className="hidden" 
                  ref={fileInputRef}
                  onChange={handleFileUpload}
                />
                <button 
                  onClick={() => fileInputRef.current?.click()}
                  className="px-6 py-3 bg-slate-800 text-white rounded-xl font-medium border border-slate-700"
                >
                  Vælg et billede
                </button>
              </div>
            ) : (
              <>
                <video 
                  ref={videoRef} 
                  autoPlay 
                  playsInline 
                  muted 
                  className="w-full h-full object-cover"
                />
                {/* Optional Grid */}
                <div className="absolute inset-0 pointer-events-none grid grid-cols-3 grid-rows-3 opacity-30">
                  <div className="border-r border-b border-white"></div>
                  <div className="border-r border-b border-white"></div>
                  <div className="border-b border-white"></div>
                  <div className="border-r border-b border-white"></div>
                  <div className="border-r border-b border-white"></div>
                  <div className="border-b border-white"></div>
                  <div className="border-r border-white"></div>
                  <div className="border-r border-white"></div>
                  <div></div>
                </div>
              </>
            )}
            <canvas ref={canvasRef} className="hidden" />
          </>
        ) : (
          <div className="relative w-full h-full">
            <img src={capturedImage} alt="Captured" className="w-full h-full object-cover" />
            
            {/* Cloud Check Overlays */}
            <AnimatePresence>
              {cloudState === 'uploading' && (
                <motion.div 
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  className="absolute inset-0 bg-black/70 backdrop-blur-sm flex flex-col items-center justify-center z-30"
                >
                  <Lock size={48} className="text-blue-400 mb-4" />
                  <p className="text-white font-medium text-lg">Sikrer billede...</p>
                  <p className="text-blue-300 text-sm mt-2">Uploader til Supabase (RLS)</p>
                </motion.div>
              )}

              {cloudState.startsWith('analyzing') && (
                <motion.div 
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  className="absolute inset-0 bg-black/80 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center z-30"
                >
                  <Server size={48} className="text-[#39FF14] animate-pulse mb-4" />
                  <h3 className="text-xl font-bold text-white mb-2">Agentisk Workflow Aktivt</h3>
                  
                  <div className="space-y-3 mt-4 text-left w-full max-w-xs">
                    <div className={`flex items-center gap-3 ${cloudState === 'analyzing_step1' ? 'text-white' : 'text-slate-500'}`}>
                      <div className={`w-2 h-2 rounded-full ${cloudState === 'analyzing_step1' ? 'bg-[#39FF14] animate-pulse' : 'bg-slate-600'}`}></div>
                      <span className="text-sm">Trin 1: Auto-klassificering</span>
                    </div>
                    <div className={`flex items-center gap-3 ${cloudState === 'analyzing_step2' ? 'text-white' : 'text-slate-500'}`}>
                      <div className={`w-2 h-2 rounded-full ${cloudState === 'analyzing_step2' ? 'bg-[#39FF14] animate-pulse' : 'bg-slate-600'}`}></div>
                      <span className="text-sm">Trin 2: Henter visuelle regler (MCP)</span>
                    </div>
                    <div className={`flex items-center gap-3 ${cloudState === 'analyzing_step3' ? 'text-white' : 'text-slate-500'}`}>
                      <div className={`w-2 h-2 rounded-full ${cloudState === 'analyzing_step3' ? 'bg-[#39FF14] animate-pulse' : 'bg-slate-600'}`}></div>
                      <span className="text-sm">Trin 3: Målrettet inspektion</span>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Bottom Controls */}
      <div className="absolute bottom-0 left-0 right-0 p-8 bg-gradient-to-t from-black via-black/80 to-transparent z-20 flex flex-col items-center justify-end min-h-[160px]">
        
        {!capturedImage ? (
          <button 
            data-testid="camera-capture-btn"
            onClick={handleCapture}
            className="w-20 h-20 rounded-full border-4 border-white flex items-center justify-center p-1 active:scale-95 transition-transform"
          >
            <div className="w-full h-full bg-white rounded-full"></div>
          </button>
        ) : (
          <AnimatePresence>
            {cloudState === 'done' && (
              <motion.div 
                initial={{ opacity: 0, y: 50 }}
                animate={{ opacity: 1, y: 0 }}
                className="w-full bg-slate-900 rounded-2xl p-5 shadow-2xl border border-slate-800 max-h-[75vh] overflow-y-auto"
              >
                <div className="flex items-center gap-2 text-[#39FF14] mb-4">
                  <ShieldCheck size={20} />
                  <span className="font-semibold text-sm">Sikker upload & analyse fuldført</span>
                </div>
                
                {/* Trin 1: Auto-klassificering */}
                <div className="mb-4">
                  <p className="text-xs text-slate-400 uppercase tracking-wider mb-2 font-bold">Trin 1: Auto-klassificering (Vision LLM)</p>
                  <div className="flex flex-wrap gap-2">
                    <span className="px-2 py-1 bg-slate-800 border border-slate-700 rounded-md text-xs font-medium text-slate-300 flex items-center gap-1"><Tag size={10}/> {analysisResult?.tag || 'Ukendt'}</span>
                    <span className="px-2 py-1 bg-slate-800 border border-slate-700 rounded-md text-xs font-medium text-slate-300 flex items-center gap-1"><Tag size={10}/> Zone A</span>
                    {analysisResult?.confidence && (
                      <span className="px-2 py-1 bg-slate-800 border border-slate-700 rounded-md text-xs font-medium text-slate-400 flex items-center gap-1">
                        Sikkerhed: {analysisResult.confidence}%
                      </span>
                    )}
                  </div>
                </div>

                {/* Trin 2: Defect Detection */}
                <div className="mb-4">
                  <p className="text-xs text-slate-400 uppercase tracking-wider mb-2 font-bold">Trin 2 & 3: Regelbaseret Inspektion</p>
                  {analysisResult?.hasDefect ? (
                    <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-3 flex items-start gap-3">
                      <AlertTriangle size={16} className="text-amber-500 shrink-0 mt-0.5" />
                      <div>
                        <p className="text-amber-500 text-sm font-medium">Sendt til Mester (Human-in-the-Loop)</p>
                        <p className="text-amber-400/80 text-xs mt-1 leading-relaxed">{analysisResult.defectDescription}</p>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-[#39FF14]/10 border border-[#39FF14]/30 rounded-lg p-3 flex items-start gap-3">
                      <CheckCircle2 size={16} className="text-[#39FF14] shrink-0 mt-0.5" />
                      <div>
                        <p className="text-[#39FF14] text-sm font-medium">Ingen anomalier fundet</p>
                        <p className="text-[#39FF14]/80 text-xs mt-1">Billedet matcher forventet standard for {analysisResult?.tag?.toLowerCase() || 'bygningsdelen'}.</p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Trin 3: Juridisk Metadata */}
                <div className="mb-5 bg-slate-950 rounded-lg p-3 border border-slate-800 flex items-center gap-3">
                  <Lock size={16} className="text-slate-500 shrink-0" />
                  <div>
                    <p className="text-slate-300 text-xs font-medium">Trin 3: Juridisk Metadata-lås</p>
                    <p className="text-slate-500 text-xs font-mono mt-1">GPS: 55.6761°N, 12.5683°E | Tid: {new Date().toLocaleTimeString()}</p>
                  </div>
                </div>

                <div className="flex gap-3">
                  <button 
                    onClick={handleRetake}
                    className="flex-1 bg-slate-800 hover:bg-slate-700 text-white font-bold py-3 rounded-xl transition-colors text-sm"
                  >
                    Tag Nyt
                  </button>
                  <button 
                    onClick={handleSave}
                    className="flex-[2] bg-[#39FF14] hover:bg-[#32e612] text-slate-950 font-bold py-3 rounded-xl transition-colors text-sm"
                  >
                    Gem Dokumentation
                  </button>
                </div>
              </motion.div>
            )}

            {cloudState === 'offline_queued' && (
              <motion.div 
                initial={{ opacity: 0, y: 50 }}
                animate={{ opacity: 1, y: 0 }}
                className="w-full bg-slate-900 rounded-2xl p-5 shadow-2xl border border-slate-800 max-h-[75vh] overflow-y-auto"
              >
                <div className="flex items-center gap-2 text-amber-500 mb-4">
                  <WifiOff size={20} />
                  <span className="font-semibold text-sm">Offline: Gemt i lokal kø</span>
                </div>
                
                <p className="text-slate-300 text-sm mb-4 leading-relaxed">
                  Billedet er gemt sikkert i IndexedDB. 
                </p>

                <div className="mb-5 bg-slate-950 rounded-lg p-3 border border-slate-800 flex items-center gap-3">
                  <Lock size={16} className="text-slate-500 shrink-0" />
                  <div>
                    <p className="text-slate-300 text-xs font-medium">Juridisk Metadata-lås oprettet</p>
                    <p className="text-slate-500 text-xs font-mono mt-1">GPS: 55.6761°N, 12.5683°E | Tid: {new Date().toLocaleTimeString()}</p>
                  </div>
                </div>

                <div className="bg-slate-800/50 rounded-lg p-3 mb-5 border border-slate-700/50">
                  <p className="text-slate-400 text-xs flex items-start gap-2">
                    <Server size={14} className="shrink-0 mt-0.5" />
                    <span>Auto-klassificering og kvalitetskontrol udføres via Supabase Edge Functions, når forbindelsen er genoprettet.</span>
                  </p>
                </div>

                <div className="flex gap-3">
                  <button 
                    onClick={handleRetake}
                    className="flex-1 bg-slate-800 hover:bg-slate-700 text-white font-bold py-3 rounded-xl transition-colors text-sm"
                  >
                    Tag Nyt
                  </button>
                  <button 
                    onClick={handleSave}
                    className="flex-[2] bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold py-3 rounded-xl transition-colors text-sm"
                  >
                    Læg i Kø
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
};

export default function App() {
  const [role, setRole] = useState<'worker' | 'mester'>(() => {
    const saved = localStorage.getItem('userRole');
    return (saved as 'worker' | 'mester') || 'worker';
  });
  const [hasChosenProfile, setHasChosenProfile] = useState(() => {
    return localStorage.getItem('hasChosenProfile') === 'true';
  });
  const [showProfileSwitcher, setShowProfileSwitcher] = useState(false);

  const handleProfileSwitch = (selectedRole: 'worker' | 'mester') => {
    setRole(selectedRole);
    localStorage.setItem('userRole', selectedRole);
    setShowProfileSwitcher(false);
  };

  const handleInitialProfileChoice = (selectedRole: 'worker' | 'mester') => {
    setRole(selectedRole);
    localStorage.setItem('userRole', selectedRole);
    setHasChosenProfile(true);
    localStorage.setItem('hasChosenProfile', 'true');
  };

  const [mesterView, setMesterView] = useState<'overblik' | 'inbox' | 'compliance' | 'audit'>('overblik');
  
  const [appState, setAppState] = useState<AppState>('idle');
  const [isOffline, setIsOffline] = useState(false);
  const [syncItems, setSyncItems] = useState<SyncItem[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [showQueue, setShowQueue] = useState(false);
  
  const [currentTask, setCurrentTask] = useState(MOCK_TASKS[0]);
  const [showTaskSelector, setShowTaskSelector] = useState(false);
  
  const [notes, setNotes] = useState<string[]>([]);
  const [inboxItems, setInboxItems] = useState(MOCK_INBOX_ITEMS);
  const [error, setError] = useState<string | null>(null);
  const [recordingTime, setRecordingTime] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  const [deviationModalItem, setDeviationModalItem] = useState<any | null>(null);
  const [deviationComment, setDeviationComment] = useState('');
  const [deviationAssignee, setDeviationAssignee] = useState('Tømrerfirmaet A/S');

  const handleCreateDeviation = (item: any) => {
    setDeviationModalItem(item);
    setDeviationComment('');
    setDeviationAssignee('Tømrerfirmaet A/S');
  };

  const submitDeviation = () => {
    if (deviationModalItem) {
      setInboxItems(prev => prev.filter(i => i.id !== deviationModalItem.id));
      showToast(`Afvigelse sendt til ${deviationAssignee}`);
      setDeviationModalItem(null);
    }
  };

  const refreshQueue = async () => {
    const items = await getQueue();
    setSyncItems(items);
  };

  useEffect(() => {
    refreshQueue();
  }, []);

  useEffect(() => {
    if (!isOffline && syncItems.length > 0 && !isSyncing) {
      processSyncQueue();
    }
  }, [isOffline, syncItems.length]);

  const processSyncQueue = async () => {
    setIsSyncing(true);
    showToast("Uploader til Supabase i baggrunden...");
    
    const itemsToSync = await getQueue();
    for (const item of itemsToSync) {
      await new Promise(r => setTimeout(r, 1500)); // Simulate network
      if (item.type === 'note') {
        setNotes(prev => [item.payload, ...prev]);
      }
      await removeFromQueue(item.id);
      await refreshQueue();
    }
    
    setIsSyncing(false);
    showToast("Alle filer uploadet til Supabase!");
  };

  // Review state specific
  const [showRawText, setShowRawText] = useState(false);
  const [photoAttached, setPhotoAttached] = useState(false);

  const streamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handlePhotoCapture = (img: string) => {
    vibrate([50]);
    setAppState('idle');
    showToast("Fotodokumentation gemt.");
  };

  const showToast = (message: string) => {
    setToast(message);
    setTimeout(() => {
      setToast(null);
    }, 3000);
  };

  const startRecording = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      
      mediaRecorder.start();
      vibrate([50]);
      setAppState('recording');
      setRecordingTime(0);
      
      timerRef.current = window.setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);
      
    } catch (err) {
      console.error("Microphone access denied or error:", err);
      setError("Mikrofon-adgang nægtet. Tillad venligst mikrofon for at bruge KLS-dagbogen.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    
    setAppState('processing');
    
    setTimeout(() => {
      vibrate([50, 100, 50]);
      setAppState('review');
      setShowRawText(false);
      setPhotoAttached(false);
    }, 2000);
  };

  const handleApprove = async () => {
    vibrate([50, 100, 50]);
    
    if (isOffline) {
      await addToQueue({
        id: Math.random().toString(36).substring(7),
        type: 'note',
        payload: MOCK_REVIEW.structured,
        metadata: {
          timestamp: Date.now(),
          taskId: currentTask.id,
          title: currentTask.title
        },
        status: 'pending'
      });
      refreshQueue();
      showToast("Gemt i IndexedDB. Afventer netværk.");
    } else {
      setNotes(prev => [MOCK_REVIEW.structured, ...prev]);
      showToast("Note uploadet til Supabase.");
    }
    
    setAppState('idle');
  };

  const forceSync = () => {
    if (syncItems.length === 0 || isSyncing) return;
    
    vibrate([50, 100, 50]);
    processSyncQueue();
    setShowQueue(false);
  };

  const isWorker = role === 'worker';
  const themeBg = isWorker ? 'bg-[#39FF14]' : 'bg-amber-500';
  const themeText = isWorker ? 'text-[#39FF14]' : 'text-amber-500';
  const themeShadow = isWorker ? 'shadow-[0_0_15px_rgba(57,255,20,0.3)]' : 'shadow-[0_0_15px_rgba(245,158,11,0.3)]';

  return (
    <div className="min-h-screen bg-black flex items-center justify-center sm:p-4">
      <div className="w-full max-w-md h-[100dvh] sm:h-[850px] sm:rounded-[2.5rem] sm:border-8 border-slate-900 bg-slate-950 text-slate-50 font-sans flex flex-col relative overflow-hidden shadow-2xl">
        
        {/* Initial Profile Chooser */}
        <AnimatePresence>
          {!hasChosenProfile && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-[100] bg-slate-950 flex flex-col items-center justify-center p-6"
            >
              <div className="w-16 h-16 bg-slate-900 rounded-2xl flex items-center justify-center mb-8 shadow-lg border border-slate-800">
                <HardHat size={32} className="text-slate-400" />
              </div>
              <h2 className="text-2xl font-black text-white mb-2 text-center">Velkommen til Inspectly</h2>
              <p className="text-slate-400 text-center mb-10">Vælg din profil for at starte appen. Du kan altid skifte senere.</p>
              
              <div className="w-full space-y-4">
                <button 
                  onClick={() => handleInitialProfileChoice('worker')}
                  className="w-full flex items-center gap-4 p-5 rounded-2xl border bg-slate-900 border-slate-800 hover:border-[#39FF14] transition-all group"
                >
                  <div className="w-14 h-14 rounded-xl bg-[#39FF14] flex items-center justify-center font-bold text-slate-950 shadow-[0_0_15px_rgba(57,255,20,0.3)] group-hover:scale-105 transition-transform">
                    MM
                  </div>
                  <div className="text-left flex-1">
                    <p className="font-bold text-white text-lg">Mads Mikkelsen</p>
                    <p className="text-sm text-slate-400 flex items-center gap-1"><HardHat size={14}/> Håndværker</p>
                  </div>
                </button>

                <button 
                  onClick={() => handleInitialProfileChoice('mester')}
                  className="w-full flex items-center gap-4 p-5 rounded-2xl border bg-slate-900 border-slate-800 hover:border-amber-500 transition-all group"
                >
                  <div className="w-14 h-14 rounded-xl bg-amber-500 flex items-center justify-center font-bold text-slate-950 shadow-[0_0_15px_rgba(245,158,11,0.3)] group-hover:scale-105 transition-transform">
                    LB
                  </div>
                  <div className="text-left flex-1">
                    <p className="font-bold text-white text-lg">Lars Byggeleder</p>
                    <p className="text-sm text-slate-400 flex items-center gap-1"><Briefcase size={14}/> Mester</p>
                  </div>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Header */}
        <header className="p-4 flex justify-between items-center border-b border-slate-800/50 bg-slate-950/80 backdrop-blur-md sticky top-0 z-10">
          <button 
            onClick={() => setShowProfileSwitcher(true)} 
            className="flex items-center gap-3 hover:opacity-80 transition-opacity text-left p-1 -ml-1 rounded-xl"
          >
            <div className={`w-10 h-10 rounded-xl ${themeBg} flex items-center justify-center font-bold text-slate-950 ${themeShadow}`}>
              {isWorker ? 'MM' : 'LB'}
            </div>
            <div>
              <h1 className="font-bold text-sm text-white leading-tight">{isWorker ? 'Mads Mikkelsen' : 'Lars Byggeleder'}</h1>
              <p className="text-xs text-slate-400 font-medium uppercase tracking-wider">{isWorker ? 'Håndværker' : 'Mester'}</p>
            </div>
            <ChevronDown size={14} className="text-slate-500 ml-1" />
          </button>
          
          <div className="flex items-center gap-3">
            {isWorker && (
              <button 
                onClick={() => setIsOffline(!isOffline)}
                className={`flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-full text-xs font-medium transition-colors ${isOffline ? 'bg-amber-500/20 text-amber-500 border border-amber-500/30' : 'bg-slate-800 text-slate-400 border border-transparent'}`}
              >
                {isOffline ? <WifiOff size={14} /> : <Wifi size={14} />}
                {isOffline ? 'Offline' : 'Online'}
              </button>
            )}
            <button 
              onClick={() => setShowQueue(true)}
              className="relative p-3 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full bg-slate-800 text-slate-300 hover:bg-slate-700 transition-colors"
            >
              <Cloud size={18} />
              {syncItems.length > 0 && (
                <span className="absolute top-0 right-0 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-slate-950"></span>
              )}
            </button>
          </div>
        </header>

        {/* Main Content */}
        <main className={`flex-1 p-5 overflow-y-auto ${isWorker ? 'pb-40' : 'pb-24'}`}>
          {isWorker ? (
            <div className="space-y-6">
              {/* Context Card */}
              <section className="relative z-20">
                <p className="text-xs font-medium text-slate-400 mb-3 uppercase tracking-wider">Aktiv Opgave</p>
                <button 
                  onClick={() => setShowTaskSelector(!showTaskSelector)}
                  className="w-full text-left bg-slate-900/80 border border-slate-800 hover:border-slate-700 rounded-2xl p-5 shadow-lg relative overflow-hidden backdrop-blur-sm transition-colors active:scale-[0.98]"
                >
                  <div className="absolute top-0 left-0 w-1.5 h-full bg-[#39FF14]"></div>
                  <div className="flex justify-between items-start mb-2">
                    <h2 className="text-xl font-bold text-white pr-4">{currentTask.title}</h2>
                    <ChevronDown size={20} className={`text-slate-400 transition-transform shrink-0 ${showTaskSelector ? 'rotate-180' : ''}`} />
                  </div>
                  <div className="flex items-center justify-between mt-3">
                    <p className="text-slate-400 flex items-center gap-2 text-sm">
                      <MapPin size={16} className="text-[#39FF14]" /> {currentTask.location}
                    </p>
                    <div className="bg-slate-800 text-slate-300 text-xs px-2 py-1 rounded-md font-medium">
                      {currentTask.status}
                    </div>
                  </div>
                </button>

                {/* Task Selector Dropdown */}
                <AnimatePresence>
                  {showTaskSelector && (
                    <motion.div 
                      initial={{ opacity: 0, y: -10, height: 0 }}
                      animate={{ opacity: 1, y: 0, height: 'auto' }}
                      exit={{ opacity: 0, y: -10, height: 0 }}
                      className="absolute top-full left-0 right-0 mt-2 bg-slate-800 border border-slate-700 rounded-xl shadow-2xl overflow-hidden"
                    >
                      <div className="max-h-64 overflow-y-auto">
                        {MOCK_TASKS.map((task) => (
                          <button
                            key={task.id}
                            onClick={() => {
                              setCurrentTask(task);
                              setShowTaskSelector(false);
                              if (navigator.vibrate) navigator.vibrate([50]);
                            }}
                            className={`w-full text-left p-4 border-b border-slate-700/50 last:border-0 hover:bg-slate-700 transition-colors ${currentTask.id === task.id ? 'bg-slate-700/50' : ''}`}
                          >
                            <div className="flex justify-between items-center mb-1">
                              <span className={`font-semibold ${currentTask.id === task.id ? 'text-[#39FF14]' : 'text-slate-200'}`}>
                                {task.title}
                              </span>
                              {currentTask.id === task.id && <CheckCircle2 size={16} className="text-[#39FF14]" />}
                            </div>
                            <span className="text-xs text-slate-400 flex items-center gap-1">
                              <MapPin size={12} /> {task.location}
                            </span>
                          </button>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </section>

              {/* Notes List */}
              {notes.length > 0 && (
                <section className="mt-8">
                  <h3 className="text-xs font-medium text-slate-400 mb-3 uppercase tracking-wider">Dagens Noter</h3>
                  <div className="space-y-3">
                    {notes.map((note, idx) => (
                      <motion.div 
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        key={idx} 
                        className="bg-slate-900/50 border border-slate-800 rounded-xl p-4"
                      >
                        <div className="flex items-center gap-2 mb-3">
                          <div className="bg-green-500/20 p-1 rounded-full">
                            <CheckCircle2 size={14} className="text-[#39FF14]" />
                          </div>
                          <span className="text-xs font-medium text-green-400">AI Analyseret (DS 1140)</span>
                          <span className="text-xs text-slate-500 ml-auto">Lige nu</span>
                        </div>
                        <p className="text-sm text-slate-300 leading-relaxed">{note}</p>
                      </motion.div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          ) : mesterView === 'overblik' ? (
            <div className="space-y-6">
              <div className="mb-6">
                <h2 className="text-2xl font-black text-white tracking-tight">Mester Overblik</h2>
                <p className="text-slate-400 text-sm mt-1">Dagens status på tværs af projekter</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg">
                  <div className="w-10 h-10 rounded-full bg-amber-500/20 flex items-center justify-center mb-3">
                    <AlertTriangle size={20} className="text-amber-500" />
                  </div>
                  <p className="text-3xl font-black text-white">{inboxItems.length}</p>
                  <p className="text-xs text-slate-400 font-medium mt-1">Afvigelser til review</p>
                </div>
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg">
                  <div className="w-10 h-10 rounded-full bg-blue-500/20 flex items-center justify-center mb-3">
                    <FileSignature size={20} className="text-blue-500" />
                  </div>
                  <p className="text-3xl font-black text-white">12</p>
                  <p className="text-xs text-slate-400 font-medium mt-1">Nye registreringer</p>
                </div>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg mt-4">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Leaf size={16} className="text-green-500" /> CO2 Budget (A4 & A5)
                  </h3>
                  <span className="text-xs font-bold text-amber-500 bg-amber-500/10 px-2 py-1 rounded">83% Brugt</span>
                </div>
                <div className="h-3 w-full bg-slate-800 rounded-full overflow-hidden">
                  <div className="h-full bg-amber-500 w-[83%]"></div>
                </div>
                <p className="text-xs text-slate-400 mt-3">Projektet nærmer sig grænseværdien for 2025.</p>
              </div>
            </div>
          ) : mesterView === 'inbox' ? (
            <div className="space-y-6">
              <div className="flex justify-between items-end mb-6">
                <div>
                  <h2 className="text-2xl font-bold text-white">Mester Indbakke</h2>
                  <p className="text-slate-400 text-sm mt-1">Human-in-the-Loop Kvalitetssikring</p>
                </div>
                <div className="bg-amber-500/10 text-amber-500 px-3 py-1 rounded-full text-xs font-bold border border-amber-500/20 flex items-center gap-2">
                  <AlertTriangle size={14} />
                  {inboxItems.length} Til Gennemgang
                </div>
              </div>

              <AnimatePresence>
                {inboxItems.length === 0 ? (
                  <motion.div 
                    initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                    className="flex flex-col items-center justify-center py-20 text-slate-500"
                  >
                    <CheckCircle2 size={48} className="text-slate-700 mb-4" />
                    <p className="font-medium">Ingen afvigelser flaget af AI.</p>
                    <p className="text-sm mt-1">Alt ser godt ud!</p>
                  </motion.div>
                ) : (
                  <div className="space-y-6">
                    {inboxItems.map((item) => (
                      <motion.div 
                        key={item.id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl"
                      >
                        <div className="relative h-48 w-full">
                          <img src={item.imageUrl} alt={item.tag} className="w-full h-full object-cover" />
                          <div className="absolute top-3 left-3 bg-slate-950/80 backdrop-blur-md px-3 py-1.5 rounded-lg border border-slate-700 flex items-center gap-2">
                            <Tag size={14} className="text-amber-500" />
                            <span className="text-xs font-bold text-white uppercase tracking-wider">{item.tag}</span>
                          </div>
                          <div className="absolute top-3 right-3 bg-amber-500 text-slate-950 px-2 py-1 rounded-md text-xs font-bold flex items-center gap-1 shadow-lg">
                            <AlertTriangle size={12} /> Flaget
                          </div>
                        </div>
                        
                        <div className="p-5">
                          <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 mb-4">
                            <p className="text-amber-500 text-sm font-medium leading-relaxed">
                              {item.defectDescription}
                            </p>
                            <div className="mt-3 flex items-center gap-2 text-amber-500/70 text-xs font-mono">
                              <ScanLine size={12} /> AI Sikkerhed: {item.confidence}%
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-3 mb-5">
                            <div className="bg-slate-950 rounded-lg p-3 border border-slate-800">
                              <p className="text-slate-500 text-xs uppercase tracking-wider font-bold mb-1">Tid & Sted</p>
                              <p className="text-slate-300 text-xs flex items-center gap-1"><Clock size={12}/> {new Date(item.metadata.timestamp).toLocaleTimeString()}</p>
                              <p className="text-slate-400 text-xs mt-1 font-mono">{item.metadata.lat.toFixed(4)}, {item.metadata.lng.toFixed(4)}</p>
                            </div>
                            <div className="bg-slate-950 rounded-lg p-3 border border-slate-800">
                              <p className="text-slate-500 text-xs uppercase tracking-wider font-bold mb-1">Håndværker</p>
                              <p className="text-slate-300 text-xs flex items-center gap-1"><User size={12}/> {item.metadata.user}</p>
                              <p className="text-slate-400 text-xs mt-1 truncate">{item.metadata.task}</p>
                            </div>
                          </div>

                          <div className="flex gap-3">
                            <button 
                              onClick={() => handleCreateDeviation(item)}
                              className="flex-1 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold py-3 rounded-xl transition-colors text-sm flex items-center justify-center gap-2"
                            >
                              <AlertTriangle size={16} /> Opret Afvigelse
                            </button>
                            <button 
                              onClick={() => {
                                setInboxItems(prev => prev.filter(i => i.id !== item.id));
                                showToast("AI flag afvist. Billede godkendt.");
                              }}
                              className="flex-1 bg-slate-800 hover:bg-slate-700 text-white font-bold py-3 rounded-xl transition-colors text-sm flex items-center justify-center gap-2"
                            >
                              <Check size={16} /> Afvis Flag
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                )}
              </AnimatePresence>
            </div>
          ) : mesterView === 'compliance' ? (
            <div className="space-y-6">
              <div className="mb-6">
                <h2 className="text-2xl font-black text-white uppercase tracking-tight">BR18 CO2-Budget</h2>
                <p className="text-slate-400 text-sm mt-1 font-medium">Realtids overvågning af A4 & A5</p>
              </div>

              {/* Predictive Dashboard UI (Neubrutalism) */}
              <div className="bg-slate-900 border-4 border-slate-800 rounded-2xl p-6 shadow-[8px_8px_0px_0px_rgba(30,41,59,1)]">
                <div className="flex justify-between items-end mb-2">
                  <div>
                    <p className="text-slate-400 text-xs font-bold uppercase tracking-wider">Aktuelt Forbrug</p>
                    <p className="text-3xl font-black text-white mt-1">1.25 <span className="text-lg text-slate-500 font-medium">kg CO2e/m²/år</span></p>
                  </div>
                  <div className="text-right">
                    <p className="text-slate-400 text-xs font-bold uppercase tracking-wider">Grænseværdi</p>
                    <p className="text-xl font-bold text-slate-300 mt-1">1.50</p>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="h-6 w-full bg-slate-800 rounded-full overflow-hidden mt-4 relative border-2 border-slate-700">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: '83%' }} // 1.25 / 1.50
                    transition={{ duration: 1, ease: "easeOut" }}
                    className="h-full bg-amber-500 relative"
                  >
                    {/* Striped pattern for neubrutalism feel */}
                    <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'repeating-linear-gradient(45deg, transparent, transparent 10px, #000 10px, #000 20px)' }}></div>
                  </motion.div>
                </div>
                
                <div className="mt-4 flex items-start gap-3 bg-amber-500/10 border-2 border-amber-500/50 rounded-xl p-4">
                  <AlertTriangle size={20} className="text-amber-500 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-amber-500 font-bold text-sm uppercase tracking-wide">Advarsel: 83% af budget brugt</p>
                    <p className="text-amber-400/80 text-xs mt-1 font-medium">Projektet nærmer sig grænseværdien for 2025. Overvej at reducere dieselforbrug i næste fase.</p>
                  </div>
                </div>
              </div>

              {/* Log Data */}
              <div className="mt-8">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-sm font-bold text-slate-300 uppercase tracking-wider">Seneste Aflæsninger</h3>
                  <button className="bg-amber-500 text-slate-950 px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 hover:bg-amber-600 transition-colors">
                    <Camera size={14} /> Scan Kvittering
                  </button>
                </div>
                
                <div className="space-y-3">
                  <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-slate-800 flex items-center justify-center text-slate-400">
                        <FileText size={20} />
                      </div>
                      <div>
                        <p className="text-white font-bold text-sm">Diesel (A4)</p>
                        <p className="text-slate-400 text-xs mt-0.5">100 liter • AI Aflæst</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-amber-500 font-bold text-sm">+265 kg CO2e</p>
                      <p className="text-slate-500 text-xs mt-0.5">I dag 10:42</p>
                    </div>
                  </div>
                  
                  <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-slate-800 flex items-center justify-center text-slate-400">
                        <FileText size={20} />
                      </div>
                      <div>
                        <p className="text-white font-bold text-sm">Beton (A5)</p>
                        <p className="text-slate-400 text-xs mt-0.5">50 m3 • EPD Match</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-amber-500 font-bold text-sm">+1.2 t CO2e</p>
                      <p className="text-slate-500 text-xs mt-0.5">I går 14:15</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : mesterView === 'audit' ? (
            <div className="space-y-6">
              <div className="mb-6">
                <h2 className="text-2xl font-black text-white uppercase tracking-tight">Juridisk Audit Trail</h2>
                <p className="text-slate-400 text-sm mt-1 font-medium">Uforanderlig log & Forsikringseksport</p>
              </div>

              {/* Sporbarheds-Søgemaskine */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Sporbarheds-Søgning</p>
                <div className="relative">
                  <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input 
                    type="text" 
                    placeholder="Søg på GTIN eller Batch-nummer..." 
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 pl-10 pr-4 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-[#39FF14] transition-colors"
                  />
                </div>
              </div>

              {/* Forsikrings-Eksport */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-[#39FF14]/5 rounded-full blur-3xl"></div>
                <div className="flex justify-between items-start mb-4 relative z-10">
                  <div>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Kvalitets- og Risikorapport</p>
                    <h3 className="text-lg font-bold text-white mt-1">Generer Forsikringseksport</h3>
                  </div>
                  <div className="bg-[#39FF14]/10 text-[#39FF14] px-2 py-1 rounded-md text-xs font-bold border border-[#39FF14]/20 flex items-center gap-1">
                    <ShieldCheck size={12} /> Kryptografisk Forseglet
                  </div>
                </div>
                <p className="text-sm text-slate-400 mb-5 relative z-10">
                  AI-genereret Executive Summary baseret på uforanderlige logs. Bruges til præmieforhandling (fx Tryg).
                </p>
                <button 
                  onClick={() => showToast("Genererer kryptografisk forseglet rapport...")}
                  className="w-full bg-slate-800 hover:bg-slate-700 text-white font-bold py-3 rounded-xl transition-colors text-sm flex items-center justify-center gap-2 relative z-10"
                >
                  <FileSignature size={16} /> Eksportér Rapport (PDF)
                </button>
              </div>

              {/* Audit Log Timeline */}
              <div className="mt-8">
                <h3 className="text-sm font-bold text-slate-300 uppercase tracking-wider mb-4">Seneste Hændelser</h3>
                <div className="space-y-4 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-slate-800 before:to-transparent">
                  
                  {MOCK_AUDIT_LOGS.map((log, index) => (
                    <div key={log.id} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                      <div className="flex items-center justify-center w-10 h-10 rounded-full border-4 border-slate-950 bg-slate-800 text-slate-400 group-[.is-active]:bg-[#39FF14] group-[.is-active]:text-slate-950 shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 shadow-[0_0_0_4px_rgba(15,23,42,1)] z-10">
                        {log.action_type === 'MATERIAL_RECEIVED' ? <ImageIcon size={16} /> : <Camera size={16} />}
                      </div>
                      <div className="w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] p-4 rounded-xl bg-slate-900 border border-slate-800 shadow-lg">
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-bold text-white text-sm">{log.action_type}</span>
                          <span className="text-xs text-slate-500 font-mono">{new Date(log.created_at).toLocaleDateString()}</span>
                        </div>
                        <p className="text-xs text-slate-400 mb-2">
                          {log.action_type === 'MATERIAL_RECEIVED' ? `Modtaget: ${log.snapshot.name}` : `Dokumentation: ${log.snapshot.location}`}
                        </p>
                        <div className="bg-slate-950 rounded p-2 border border-slate-800/50">
                          <p className="text-xs text-slate-500 font-mono truncate">Hash: {log.current_hash}</p>
                          <p className="text-xs text-slate-500 font-mono truncate">GTIN: {log.snapshot.gtin}</p>
                        </div>
                      </div>
                    </div>
                  ))}

                </div>
              </div>
            </div>
          ) : null}
        </main>

        {/* Floating Action Buttons (Worker View) */}
        <AnimatePresence>
          {isWorker && appState === 'idle' && (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="absolute bottom-24 left-0 right-0 flex items-center justify-center gap-6 w-full z-20 pointer-events-none"
            >
              <div className="flex flex-col items-center gap-2 pointer-events-auto">
                <button 
                  onClick={startRecording}
                  className="w-36 h-36 bg-[#39FF14] hover:bg-[#32e612] text-slate-950 rounded-full shadow-[0_0_40px_rgba(57,255,20,0.4)] transition-all active:scale-95 flex items-center justify-center"
                >
                  <Mic size={56} />
                </button>
                <span className="text-base font-bold text-slate-200 drop-shadow-md mt-1">Tale</span>
              </div>

              <div className="flex flex-col items-center gap-2 pointer-events-auto">
                <button 
                  onClick={() => setAppState('camera')}
                  className="w-36 h-36 bg-[#39FF14] hover:bg-[#32e612] text-slate-950 rounded-full shadow-[0_0_40px_rgba(57,255,20,0.4)] transition-all active:scale-95 flex items-center justify-center"
                >
                  <Camera size={56} />
                </button>
                <span className="text-base font-bold text-slate-200 drop-shadow-md mt-1">Foto</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Bottom Sheet Recorder / Review */}
        <div className={`absolute bottom-0 left-0 right-0 z-40 transition-transform duration-300 ${appState === 'idle' ? 'translate-y-full pointer-events-none' : 'translate-y-0'}`}>
          <div className="h-24 bg-gradient-to-t from-slate-950 to-transparent absolute -top-24 left-0 right-0 pointer-events-none"></div>
          
          <motion.div 
            className="bg-slate-900/95 backdrop-blur-xl border-t border-slate-800 rounded-t-[2rem] p-6 pb-24 shadow-[0_-10px_40px_rgba(0,0,0,0.5)]"
            animate={{ height: appState !== 'idle' ? 'auto' : 0 }}
            initial={{ height: 0 }}
          >
            <div className="w-12 h-1.5 bg-slate-700 rounded-full mx-auto mb-6"></div>

            {error && (
              <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-xl flex items-start gap-3 text-red-400">
                <AlertCircle size={20} className="shrink-0 mt-0.5" />
                <p className="text-sm leading-relaxed">{error}</p>
              </div>
            )}

            <AnimatePresence mode="wait">
              {appState === 'recording' && (
                <motion.div 
                  key="recording"
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="flex flex-col items-center w-full pb-2"
                >
                  <div className="w-full bg-slate-950 rounded-2xl p-5 mb-6 border border-slate-800 shadow-inner">
                    <div className="flex justify-between items-center mb-4">
                      <div className="flex items-center gap-2 text-red-500">
                        <div className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse"></div>
                        <span className="text-xs font-bold uppercase tracking-wider">Optager</span>
                      </div>
                      <span className="font-mono text-lg text-slate-300">{formatTime(recordingTime)}</span>
                    </div>
                    <Waveform stream={streamRef.current} />
                  </div>

                  <button 
                    onClick={stopRecording}
                    className="w-20 h-20 bg-red-500 hover:bg-red-600 text-white rounded-full shadow-[0_0_30px_rgba(239,68,68,0.4)] transition-all active:scale-95 flex items-center justify-center animate-pulse"
                  >
                    <Square size={28} fill="currentColor" className="ml-0.5" />
                  </button>
                </motion.div>
              )}

              {appState === 'processing' && (
                <motion.div 
                  key="processing"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex flex-col items-center py-8"
                >
                  <Loader2 size={48} className="text-[#39FF14] animate-spin mb-6" />
                  <h3 className="text-xl font-semibold text-white">AI Analyserer...</h3>
                  <p className="text-slate-400 text-sm mt-2">Strukturerer DS 1140 note</p>
                </motion.div>
              )}

              {appState === 'review' && (
                <motion.div 
                  key="review"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 20 }}
                  className="flex flex-col w-full pb-2"
                >
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-bold text-white flex items-center gap-2">
                      <CheckCircle2 className="text-[#39FF14]" size={20} />
                      AI Resultat
                    </h3>
                    <button 
                      onClick={() => setAppState('idle')}
                      className="text-slate-400 hover:text-white transition-colors p-3 min-w-[44px] min-h-[44px] flex items-center justify-center"
                    >
                      <X size={20} />
                    </button>
                  </div>

                  {/* Raw Text Toggle */}
                  <div className="mb-4">
                    <button 
                      onClick={() => setShowRawText(!showRawText)}
                      className="flex items-center gap-2 text-xs font-medium text-slate-400 hover:text-slate-300 transition-colors"
                    >
                      {showRawText ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      Det du sagde:
                    </button>
                    <AnimatePresence>
                      {showRawText && (
                        <motion.div 
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="overflow-hidden"
                        >
                          <p className="text-sm text-slate-500 italic mt-2 p-3 bg-slate-950 rounded-lg border border-slate-800">
                            "{MOCK_REVIEW.raw}"
                          </p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Structured Result */}
                  <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 shadow-inner mb-4">
                    <p className="text-slate-200 leading-relaxed text-sm">
                      {MOCK_REVIEW.structured}
                    </p>
                    
                    {/* Auto-Tags */}
                    <div className="flex flex-wrap gap-2 mt-4">
                      {MOCK_REVIEW.tags.map(tag => (
                        <span key={tag} className="bg-slate-800 text-slate-300 text-xs uppercase tracking-wider font-semibold px-2 py-1 rounded-md">
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Photo Coupling */}
                  <div className="mb-2">
                    {!photoAttached ? (
                      <button 
                        onClick={() => setPhotoAttached(true)}
                        className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border border-dashed border-slate-600 text-slate-400 hover:text-slate-200 hover:border-slate-500 hover:bg-slate-800/50 transition-all text-sm font-medium"
                      >
                        <Camera size={18} />
                        Tilføj Fotodokumentation
                      </button>
                    ) : (
                      <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-900 border border-slate-700">
                        <div className="w-12 h-12 rounded-lg bg-slate-800 overflow-hidden relative flex-shrink-0">
                          <img src="https://picsum.photos/seed/construction/100/100" alt="Dokumentation" className="w-full h-full object-cover opacity-80" />
                          <div className="absolute inset-0 ring-1 ring-inset ring-white/10 rounded-lg"></div>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-white truncate">Kamera aktiveret</p>
                          <p className="text-xs text-slate-400">Billede vedhæftet</p>
                        </div>
                        <button onClick={() => setPhotoAttached(false)} className="p-3 min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-400 hover:text-red-400 transition-colors">
                          <X size={16} />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Swipe to Approve */}
                  <SwipeToApprove onApprove={handleApprove} />
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </div>

        {/* Offline Queue Drawer */}
        <AnimatePresence>
          {showQueue && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-50 bg-black/60 backdrop-blur-sm flex justify-end"
            >
              <motion.div 
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                className="w-4/5 max-w-sm h-full bg-slate-900 border-l border-slate-800 shadow-2xl flex flex-col"
              >
                <div className="p-5 border-b border-slate-800 flex justify-between items-center bg-slate-950/50">
                  <h2 className="font-bold text-lg flex items-center gap-2">
                    <Cloud size={20} className="text-slate-400" />
                    Offline Kø
                  </h2>
                  <button onClick={() => setShowQueue(false)} className="p-3 min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-400 hover:text-white bg-slate-800 rounded-full">
                    <X size={18} />
                  </button>
                </div>
                
                <div className="flex-1 overflow-y-auto p-5">
                  {syncItems.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-slate-500 gap-3">
                      <CheckCircle2 size={40} className="text-slate-700" />
                      <p className="text-sm font-medium">Alt er synkroniseret</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {syncItems.map(item => (
                        <div key={item.id} className="bg-slate-800 rounded-xl p-4 border border-slate-700 flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-lg bg-slate-700 flex items-center justify-center text-slate-400">
                              {item.type === 'image' ? <Camera size={20} /> : <Mic size={20} />}
                            </div>
                            <div>
                              <p className="text-white font-medium text-sm">{item.type === 'image' ? 'Billeddokumentation' : 'Lydnotat'}</p>
                              <p className="text-slate-400 text-xs">{item.metadata.title}</p>
                              <p className="text-slate-500 text-xs mt-0.5 flex items-center gap-1">
                                <Clock size={10} /> {new Date(item.metadata.timestamp).toLocaleTimeString()}
                                {item.type === 'image' && item.metadata.lat && (
                                  <>
                                    <span className="mx-1">•</span>
                                    <MapPin size={10} /> GPS
                                  </>
                                )}
                              </p>
                            </div>
                          </div>
                          {isSyncing ? (
                            <Loader2 size={18} className="text-[#39FF14] animate-spin" />
                          ) : (
                            <Cloud size={18} className="text-slate-500" />
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="p-5 border-t border-slate-800 bg-slate-950/50">
                  <button 
                    onClick={forceSync}
                    disabled={syncItems.length === 0 || isSyncing}
                    className="w-full py-3 rounded-xl font-bold transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed bg-slate-800 text-white hover:bg-slate-700"
                  >
                    {isSyncing ? (
                      <>
                        <Loader2 size={18} className="animate-spin" />
                        Synkroniserer...
                      </>
                    ) : (
                      <>
                        <Cloud size={18} />
                        Tving Synkronisering
                      </>
                    )}
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Professional Camera Overlay */}
        <AnimatePresence>
          {appState === 'camera' && (
            <motion.div
              initial={{ opacity: 0, y: 50 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 50 }}
              className="absolute inset-0 z-50"
            >
              <ProfessionalCamera 
                onCapture={handlePhotoCapture} 
                onClose={() => setAppState('idle')} 
                currentTask={currentTask}
                onSaveToQueue={refreshQueue}
                isOffline={isOffline}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Deviation Modal */}
        <AnimatePresence>
          {deviationModalItem && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
            >
              <motion.div
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col"
              >
                <div className="p-4 border-b border-slate-800 flex justify-between items-center bg-slate-900/50">
                  <h3 className="text-lg font-bold text-white flex items-center gap-2">
                    <AlertTriangle size={18} className="text-amber-500" />
                    Opret Afvigelse
                  </h3>
                  <button 
                    onClick={() => setDeviationModalItem(null)}
                    className="p-3 min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-400 hover:text-white transition-colors"
                  >
                    <X size={20} />
                  </button>
                </div>
                
                <div className="p-5 space-y-5">
                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                      Tildel til underentreprenør
                    </label>
                    <div className="relative">
                      <select 
                        value={deviationAssignee}
                        onChange={(e) => setDeviationAssignee(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3 text-sm text-white appearance-none focus:outline-none focus:border-amber-500 transition-colors"
                      >
                        <option value="Tømrerfirmaet A/S">Tømrerfirmaet A/S</option>
                        <option value="Murer B">Murer B</option>
                        <option value="Elektriker C">Elektriker C</option>
                      </select>
                      <ChevronDown size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                      Kommentar
                    </label>
                    <textarea 
                      value={deviationComment}
                      onChange={(e) => setDeviationComment(e.target.value)}
                      placeholder="F.eks. Fiks det her inden fredag..."
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-amber-500 transition-colors min-h-[100px] resize-none"
                    />
                  </div>
                </div>

                <div className="p-4 border-t border-slate-800 bg-slate-900/50 flex gap-3">
                  <button 
                    onClick={() => setDeviationModalItem(null)}
                    className="flex-1 bg-slate-800 hover:bg-slate-700 text-white font-bold py-3 rounded-xl transition-colors text-sm"
                  >
                    Annuller
                  </button>
                  <button 
                    onClick={submitDeviation}
                    className="flex-[2] bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold py-3 rounded-xl transition-colors text-sm flex items-center justify-center gap-2"
                  >
                    <Send size={16} /> Send Afvigelse
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Toast Notification */}
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: 50, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 50, scale: 0.9 }}
              className="absolute top-20 left-4 right-4 bg-slate-800 border border-slate-700 text-slate-200 px-4 py-3 rounded-xl shadow-2xl flex items-center gap-3 z-50"
            >
              <CheckCircle2 size={20} className="text-[#39FF14] shrink-0" />
              <span className="text-sm font-medium">{toast}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Bottom Navigation Bar */}
        {!isWorker && (
          <nav className="absolute bottom-0 left-0 right-0 bg-slate-950/90 backdrop-blur-lg border-t border-slate-800 flex justify-around items-center pb-safe pt-2 px-2 z-30 h-20">
            <button
              onClick={() => setMesterView('overblik')}
              className={`flex flex-col items-center justify-center w-16 h-14 rounded-xl transition-colors ${mesterView === 'overblik' ? themeText : 'text-slate-500 hover:text-slate-300'}`}
            >
              <LayoutDashboard size={24} className="mb-1" />
              <span className="text-xs font-medium">Overblik</span>
            </button>

            <button
              onClick={() => setMesterView('inbox')}
              className={`relative flex flex-col items-center justify-center w-16 h-14 rounded-xl transition-colors ${mesterView === 'inbox' ? themeText : 'text-slate-500 hover:text-slate-300'}`}
            >
              <div className="relative mb-1">
                <Inbox size={24} />
                {inboxItems.length > 0 && (
                  <span className="absolute -top-1 -right-2 w-4 h-4 bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center border-2 border-slate-950">
                    {inboxItems.length}
                  </span>
                )}
              </div>
              <span className="text-xs font-medium">Indbakke</span>
            </button>

            <button
              onClick={() => setMesterView('compliance')}
              className={`flex flex-col items-center justify-center w-16 h-14 rounded-xl transition-colors ${mesterView === 'compliance' ? themeText : 'text-slate-500 hover:text-slate-300'}`}
            >
              <Leaf size={24} className="mb-1" />
              <span className="text-xs font-medium">CO2</span>
            </button>

            <button
              onClick={() => setMesterView('audit')}
              className={`flex flex-col items-center justify-center w-16 h-14 rounded-xl transition-colors ${mesterView === 'audit' ? themeText : 'text-slate-500 hover:text-slate-300'}`}
            >
              <ShieldCheck size={24} className="mb-1" />
              <span className="text-xs font-medium">Audit</span>
            </button>
          </nav>
        )}

        {/* Profile Switcher Modal */}
        <AnimatePresence>
          {showProfileSwitcher && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-[60] flex items-end justify-center bg-slate-950/80 backdrop-blur-sm"
              onClick={() => setShowProfileSwitcher(false)}
            >
              <motion.div
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                transition={{ type: 'spring', damping: 25, stiffness: 300 }}
                className="w-full bg-slate-900 border-t border-slate-800 rounded-t-3xl p-6 pb-12 shadow-2xl"
                onClick={e => e.stopPropagation()}
              >
                <div className="w-12 h-1.5 bg-slate-800 rounded-full mx-auto mb-6"></div>
                <h3 className="text-lg font-bold text-white mb-4">Skift Profil</h3>
                
                <div className="space-y-3">
                  <button 
                    onClick={() => handleProfileSwitch('worker')}
                    className={`w-full flex items-center gap-4 p-4 rounded-2xl border transition-all ${role === 'worker' ? 'bg-slate-800 border-[#39FF14]' : 'bg-slate-950 border-slate-800 hover:border-slate-700'}`}
                  >
                    <div className="w-12 h-12 rounded-xl bg-[#39FF14] flex items-center justify-center font-bold text-slate-950 shadow-[0_0_15px_rgba(57,255,20,0.3)]">
                      MM
                    </div>
                    <div className="text-left flex-1">
                      <p className="font-bold text-white">Mads Mikkelsen</p>
                      <p className="text-xs text-slate-400 flex items-center gap-1"><HardHat size={12}/> Håndværker (Byggeplads A)</p>
                    </div>
                    {role === 'worker' && <CheckCircle2 size={20} className="text-[#39FF14]" />}
                  </button>

                  <button 
                    onClick={() => handleProfileSwitch('mester')}
                    className={`w-full flex items-center gap-4 p-4 rounded-2xl border transition-all ${role === 'mester' ? 'bg-slate-800 border-amber-500' : 'bg-slate-950 border-slate-800 hover:border-slate-700'}`}
                  >
                    <div className="w-12 h-12 rounded-xl bg-amber-500 flex items-center justify-center font-bold text-slate-950 shadow-[0_0_15px_rgba(245,158,11,0.3)]">
                      LB
                    </div>
                    <div className="text-left flex-1">
                      <p className="font-bold text-white">Lars Byggeleder</p>
                      <p className="text-xs text-slate-400 flex items-center gap-1"><Briefcase size={12}/> Mester (Administration)</p>
                    </div>
                    {role === 'mester' && <CheckCircle2 size={20} className="text-amber-500" />}
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

      </div>
    </div>
  );
}
