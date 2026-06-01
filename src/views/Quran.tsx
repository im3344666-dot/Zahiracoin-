import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, Loader2, Play, Pause, SkipForward, SkipBack, Gauge } from 'lucide-react';

interface QuranProps {
  onEarn: (amount: number, title: string, skipServerPost: boolean) => void;
  onBack: () => void;
}

interface Juz {
  number: number;
  ayahs: { text: string; audio: string; translation?: string }[];
}

export default function Quran({ onEarn, onBack }: QuranProps) {
  const [selectedJuz, setSelectedJuz] = useState<Juz | null>(null);
  const [loading, setLoading] = useState(false);
  const [currentAyahIndex, setCurrentAyahIndex] = useState(0);
  const [currentPage, setCurrentPage] = useState(0);
  const AYAHS_PER_PAGE = 20;

  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [language, setLanguage] = useState<'ar' | 'en' | 'ur'>('ar');
  const [playbackRate, setPlaybackRate] = useState(1);
  const [listenedIndices, setListenedIndices] = useState<Set<number>>(new Set());
  
  const totalPages = selectedJuz ? Math.ceil(selectedJuz.ayahs.length / AYAHS_PER_PAGE) : 0;
  const currentPageAyahs = selectedJuz ? selectedJuz.ayahs.slice(currentPage * AYAHS_PER_PAGE, (currentPage + 1) * AYAHS_PER_PAGE) : [];

  const pageStartIndex = currentPage * AYAHS_PER_PAGE;
  const pageEndIndex = selectedJuz ? Math.min((currentPage + 1) * AYAHS_PER_PAGE, selectedJuz.ayahs.length) - 1 : 0;
  const pageAyahCount = selectedJuz ? (pageEndIndex - pageStartIndex + 1) : 0;
  const pageReadCount = selectedJuz ? Array.from({ length: pageAyahCount }, (_, i) => pageStartIndex + i).filter(idx => listenedIndices.has(idx)).length : 0;
  const isPageFullyRead = selectedJuz ? (pageReadCount === pageAyahCount) : false;

  const loadJuz = async (number: number, lang: 'ar' | 'en' | 'ur' = 'ar') => {
    setLoading(true);
    
    const audioRes = await fetch(`https://api.alquran.cloud/v1/juz/${number}/ar.alafasy`);
    const audioData = await audioRes.json();
    
    let translationData = null;
    if (lang !== 'ar') {
        const translationEdition = lang === 'en' ? 'en.asad' : 'ur.khan';
        const transRes = await fetch(`https://api.alquran.cloud/v1/juz/${number}/${translationEdition}`);
        translationData = await transRes.json();
    }
    
    const combinedAyahs = audioData.data.ayahs.map((ayah: any, index: number) => ({
        ...ayah,
        translation: translationData ? translationData.data.ayahs[index].text : undefined
    }));
    
    setSelectedJuz({ number: number, ayahs: combinedAyahs });
    setCurrentAyahIndex(0);
    setCurrentPage(0);
    setListenedIndices(new Set());
    setLoading(false);
    setIsPlaying(false);
  };

  const toggleAudio = async () => {
    if (isPlaying) {
      if (audioRef.current) audioRef.current.pause();
      speechSynthesis.cancel();
      setIsPlaying(false);
    } else {
       playAyah(currentAyahIndex);
    }
  };

  const playAyah = async (index: number) => {
    if (selectedJuz && selectedJuz.ayahs[index]) {
      setCurrentAyahIndex(index);
      
      // Stop ongoing playback (Audio or TTS)
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.playbackRate = playbackRate;
      }
      speechSynthesis.cancel();
      
      setIsPlaying(true);

      if (language === 'ar') {
        if (audioRef.current) {
          audioRef.current.src = selectedJuz.ayahs[index].audio;
          try {
            await audioRef.current.play();
          } catch (err: any) {
            if (err.name !== 'AbortError') console.error(err);
          }
        }
      } else {
        // Translation Speech
        const translation = selectedJuz.ayahs[index].translation;
        if (translation) {
           const utterance = new SpeechSynthesisUtterance(translation);
           utterance.lang = language === 'en' ? 'en-US' : 'ur';
           utterance.rate = playbackRate;
           
           utterance.onend = () => {
             handleAudioEnded();
           };
           speechSynthesis.speak(utterance);
        } else {
            handleAudioEnded();
        }
      }
    }
  };

  const skipPrevious = () => {
    if (currentAyahIndex > 0) playAyah(currentAyahIndex - 1);
  };

  const skipNext = () => {
    if (selectedJuz && currentAyahIndex < selectedJuz.ayahs.length - 1) playAyah(currentAyahIndex + 1);
  };

  const handleAudioEnded = () => {
    const finishedIndex = currentAyahIndex;
    setListenedIndices(prev => {
      const newSet = new Set(prev);
      newSet.add(finishedIndex);
      return newSet;
    });

    const pageEnd = selectedJuz ? Math.min((currentPage + 1) * AYAHS_PER_PAGE, selectedJuz.ayahs.length) - 1 : 0;

    if (finishedIndex < pageEnd && selectedJuz && finishedIndex < selectedJuz.ayahs.length - 1) {
      playAyah(finishedIndex + 1);
    } else {
      setIsPlaying(false);
    }
  };

  const handleReadComplete = () => {
    onEarn(50, `Read Quran Page ${currentPage + 1}`, false);
    if (currentPage < totalPages - 1) {
      const nextPage = currentPage + 1;
      setCurrentPage(nextPage);
      setCurrentAyahIndex(nextPage * AYAHS_PER_PAGE);
      setListenedIndices(new Set());
      alert(`JazakAllah! Page ${nextPage} complete. Moving to next page.`);
    } else {
      alert('JazakAllah! Para complete.');
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-50 font-sans p-4">
      <div className="flex items-center gap-3 mb-6">
        <button onClick={onBack} className="p-2 bg-white rounded-full shadow-sm">
          <ArrowLeft size={20} />
        </button>
        <h2 className="text-xl font-black text-slate-800">Quran Pak - 30 Para</h2>
      </div>

      <div className="flex-1 bg-white p-6 rounded-3xl shadow-sm overflow-y-auto">
        {loading ? (
          <div className="h-full flex items-center justify-center">
            <Loader2 className="animate-spin text-indigo-600" size={40} />
          </div>
        ) : selectedJuz ? (
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex gap-2">
                <button onClick={() => setSelectedJuz(null)} className="text-indigo-600 font-bold flex items-center gap-2">
                  <ArrowLeft size={16} /> Para List
                </button>
                <select value={language} onChange={(e) => {
                  const lang = e.target.value as 'ar' | 'en' | 'ur';
                  setLanguage(lang);
                  loadJuz(selectedJuz!.number, lang);
                }} className="text-xs bg-slate-100 rounded-lg p-1">
                  <option value="ar">Arabic</option>
                  <option value="en">English</option>
                  <option value="ur">Urdu</option>
                </select>
              </div>
              <button 
                onClick={toggleAudio}
                className="bg-indigo-600 text-white p-3 rounded-full shadow-lg"
              >
                {isPlaying ? <Pause size={20} /> : <Play size={20} />}
              </button>
            </div>
            
            {/* Audio player */}
            <audio ref={audioRef} onEnded={handleAudioEnded} />

            <h3 className="text-2xl font-black text-center mb-6">Para {selectedJuz.number} - Page {currentPage + 1} / {totalPages}</h3>
            <div className="text-right font-serif leading-loose text-slate-800 mb-8 p-6 bg-amber-50/50 rounded-2xl border border-amber-100 shadow-inner">
              {currentPageAyahs.map((ayah, i) => {
                const absoluteIndex = currentPage * AYAHS_PER_PAGE + i;
                return (
                <span 
                  key={absoluteIndex} 
                  className={`text-2xl cursor-pointer ${currentAyahIndex === absoluteIndex ? 'text-indigo-600 bg-indigo-100' : ''}`}
                  onClick={() => playAyah(absoluteIndex)}
                >
                  {ayah.text} 
                  <span className="inline-block w-8 h-8 mx-2 text-center text-sm font-bold text-indigo-400 bg-indigo-50 rounded-full align-middle">
                    {absoluteIndex + 1}
                  </span>
                  {language !== 'ar' && ayah.translation && (
                    <div className="text-base font-sans text-slate-600 my-2 text-left">
                      {ayah.translation}
                    </div>
                  )}
                </span>
              )})}
            </div>
            
             <div className="space-y-3 mb-24 font-sans">
               {/* Progress bar and indicator of how many verses listened to */}
               <div className="bg-slate-50 border border-slate-205 rounded-2xl p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3 shadow-inner text-left">
                 <div>
                   <h4 className="text-sm font-bold text-slate-800">Voice Reading Requirement</h4>
                   <p className="text-[11px] text-slate-500 font-medium mt-0.5">Please listen as the voice reads all verses on this page to claim 50 coins and go next.</p>
                 </div>
                 <div className="shrink-0 flex items-center gap-3">
                   <div className="text-right">
                     <span className="text-xs font-bold text-slate-700 inline-block bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 shadow-sm">
                       Progress: <span className="text-indigo-600 font-extrabold">{pageReadCount} / {pageAyahCount}</span> verses read
                     </span>
                   </div>
                   {isPageFullyRead ? (
                     <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 rounded-lg">✓ Unlocked</span>
                   ) : (
                     <span className="text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1.5 rounded-lg animate-pulse">🔒 Locked</span>
                   )}
                 </div>
               </div>

               <button 
                 onClick={handleReadComplete} 
                 disabled={!isPageFullyRead}
                 className={`w-full font-bold py-4 rounded-2xl shadow-lg border-b-4 transition-all duration-200 text-center flex justify-center items-center gap-2 ${
                   isPageFullyRead 
                     ? 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-800 hover:border-emerald-700 active:scale-95 cursor-pointer' 
                     : 'bg-slate-200 text-slate-400 border-slate-300 cursor-not-allowed opacity-80'
                 }`}
               >
                 {isPageFullyRead ? (
                   <>
                     <span>✨</span>
                     <span>{currentPage < totalPages - 1 ? 'Mark Page as Read & Earn 50 Coins' : 'Mark Para as Read & Earn 50 Coins'}</span>
                   </>
                 ) : (
                   <>
                     <span>🔒</span>
                     <span>Listen to all {pageAyahCount} verses first to earn 50 Coins</span>
                   </>
                 )}
               </button>
             </div>
            <div className="fixed bottom-4 left-4 right-4 bg-white/90 backdrop-blur-md p-3 rounded-2xl shadow-xl flex items-center justify-between border border-slate-100 z-50">
                <div className="flex items-center gap-1">
                  <button onClick={skipPrevious} className="p-2 text-slate-600"><SkipBack size={20} /></button>
                  <button onClick={toggleAudio} className="p-3 bg-indigo-600 text-white rounded-full shadow-lg">
                    {isPlaying ? <Pause size={20} /> : <Play size={20} />}
                  </button>
                  <button onClick={skipNext} className="p-2 text-slate-600"><SkipForward size={20} /></button>
                </div>
                <button 
                  onClick={() => {
                    const speeds = [1, 1.25, 1.5, 2];
                    const next = speeds[(speeds.indexOf(playbackRate) + 1) % speeds.length];
                    setPlaybackRate(next);
                  }}
                  className="flex items-center gap-1 text-xs font-bold text-indigo-600 bg-indigo-50 px-3 py-1.5 rounded-full"
                >
                  <Gauge size={14} /> {playbackRate}x
                </button>
            </div>
          </div>
        ) : (
          <div>
            <h3 className="text-lg font-bold mb-4">Select a Para</h3>
            <div className="grid grid-cols-3 gap-2">
              {Array.from({ length: 30 }, (_, i) => i + 1).map(number => (
                <button
                  key={number}
                  onClick={() => loadJuz(number)}
                  className="bg-slate-100 p-4 rounded-lg text-center hover:bg-indigo-50 transition font-bold text-slate-800"
                >
                  Para {number}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
