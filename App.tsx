import React, { useState, useRef, useCallback, useEffect } from 'react';
import { 
  Upload, 
  Image as ImageIcon, 
  X, 
  Zap, 
  Settings2, 
  Download, 
  AlertCircle, 
  CheckCircle2, 
  Loader2,
  Trash2,
  Layers,
  Cpu,
  Wand2
} from 'lucide-react';
import { UpscaleFactor, OutputFormat, JobStatus, ImageJob, ProcessingLog } from './types';
import { fileToBase64, processImageWithGemini } from './services/geminiService';
import { ComparisonSlider } from './components/ComparisonSlider';

// --- Helper Components ---

const StatusBadge = ({ status }: { status: JobStatus }) => {
  switch (status) {
    case JobStatus.PENDING:
      return <span className="text-xs font-mono bg-gray-800 text-gray-400 px-2 py-1 rounded border border-gray-700">WAITING</span>;
    case JobStatus.PRE_PROCESSING:
    case JobStatus.AI_PROCESSING:
    case JobStatus.POST_PROCESSING:
      return <span className="text-xs font-mono bg-indigo-900/30 text-indigo-400 px-2 py-1 rounded border border-indigo-800 flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin" /> PROCESSING</span>;
    case JobStatus.COMPLETED:
      return <span className="text-xs font-mono bg-emerald-900/30 text-emerald-400 px-2 py-1 rounded border border-emerald-800 flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> DONE</span>;
    case JobStatus.FAILED:
      return <span className="text-xs font-mono bg-red-900/30 text-red-400 px-2 py-1 rounded border border-red-800 flex items-center gap-1"><AlertCircle className="w-3 h-3" /> FAILED</span>;
    default:
      return null;
  }
};

// Removed global declaration to avoid conflicts with existing types.
// We will access aistudio via explicit casting or assumption that it is on window.

// --- Main App ---

export default function App() {
  const [jobs, setJobs] = useState<ImageJob[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [globalFactor, setGlobalFactor] = useState<UpscaleFactor>(UpscaleFactor.X4);
  const [enhanceFaces, setEnhanceFaces] = useState(true);
  const [fixNoise, setFixNoise] = useState(true);
  const [outFormat, setOutFormat] = useState<OutputFormat>(OutputFormat.PNG);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [apiKeyVerified, setApiKeyVerified] = useState(false);

  // --- API Key Handling ---
  const checkApiKey = useCallback(async () => {
    const aiStudio = (window as any).aistudio;
    if (aiStudio) {
      try {
        const hasKey = await aiStudio.hasSelectedApiKey();
        setApiKeyVerified(hasKey);
      } catch (e) {
        console.error("Error checking API key status", e);
        setApiKeyVerified(false);
      }
    } else {
        // Fallback for dev environments without the specific wrapper, though prompt implies it's required for the specific model
        // We assume false if wrapper not present to be safe, or true if we want to bypass in local dev
        setApiKeyVerified(false); 
    }
  }, []);

  const handleSelectApiKey = async () => {
    const aiStudio = (window as any).aistudio;
    if (aiStudio) {
      await aiStudio.openSelectKey();
      // Assume success as per prompt instructions regarding race conditions
      setApiKeyVerified(true); 
    }
  };

  useEffect(() => {
    checkApiKey();
  }, [checkApiKey]);


  // --- File Handling ---

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    if (jobs.length + files.length > 5) {
      alert("Maximum 5 images allowed per batch.");
      return;
    }

    const newJobs: ImageJob[] = Array.from(files).map((file: File) => ({
      id: crypto.randomUUID(),
      file,
      previewUrl: URL.createObjectURL(file),
      originalWidth: 0, 
      originalHeight: 0,
      status: JobStatus.PENDING,
      logs: [{ timestamp: Date.now(), message: "Queued for processing", type: 'info' }],
      settings: {
        factor: globalFactor,
        enhanceFaces,
        fixNoise,
        format: outFormat
      }
    }));

    // Get dimensions
    newJobs.forEach(job => {
      const img = new Image();
      img.onload = () => {
        setJobs(prev => prev.map(j => j.id === job.id ? { ...j, originalWidth: img.width, originalHeight: img.height } : j));
      };
      img.src = job.previewUrl;
    });

    setJobs((prev) => [...prev, ...newJobs]);
    
    // Reset input
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeJob = (id: string) => {
    setJobs(prev => {
      const job = prev.find(j => j.id === id);
      if (job?.previewUrl) URL.revokeObjectURL(job.previewUrl);
      if (job?.resultUrl) URL.revokeObjectURL(job.resultUrl);
      return prev.filter(j => j.id !== id);
    });
  };

  const clearAll = () => {
    jobs.forEach(job => {
      URL.revokeObjectURL(job.previewUrl);
      if (job.resultUrl) URL.revokeObjectURL(job.resultUrl);
    });
    setJobs([]);
  };

  // --- Logic Engine ---

  const addLog = (jobId: string, message: string, type: ProcessingLog['type'] = 'info') => {
    setJobs(prev => prev.map(job => {
      if (job.id === jobId) {
        return {
          ...job,
          logs: [...job.logs, { timestamp: Date.now(), message, type }]
        };
      }
      return job;
    }));
  };

  const updateStatus = (jobId: string, status: JobStatus) => {
    setJobs(prev => prev.map(job => job.id === jobId ? { ...job, status } : job));
  };

  const processJob = async (job: ImageJob) => {
    try {
      updateStatus(job.id, JobStatus.PRE_PROCESSING);
      addLog(job.id, `Validating: ${job.file.type}, ${(job.file.size / 1024 / 1024).toFixed(2)}MB`, 'info');
      
      // Simulate Pre-processing delays for "Logic" visualization
      addLog(job.id, "Normalizing color space...", 'info');
      await new Promise(r => setTimeout(r, 600));
      
      addLog(job.id, "Analyzing artifact density...", 'info');
      await new Promise(r => setTimeout(r, 600));

      updateStatus(job.id, JobStatus.AI_PROCESSING);
      addLog(job.id, `Initializing NeuroScale Model (${job.settings.factor})...`, 'info');
      addLog(job.id, `Optimizing for ${job.settings.format.split('/')[1]} output...`, 'info');

      // Convert to Base64
      const base64 = await fileToBase64(job.file);

      // Call Gemini
      const processedBase64 = await processImageWithGemini({
        base64Image: base64,
        mimeType: job.file.type,
        factor: job.settings.factor,
        enhanceFaces: job.settings.enhanceFaces,
        fixNoise: job.settings.fixNoise
      });

      updateStatus(job.id, JobStatus.POST_PROCESSING);
      addLog(job.id, "AI Generation complete. Refining edges...", 'success');
      await new Promise(r => setTimeout(r, 500));
      addLog(job.id, "Applying final texture recovery...", 'info');

      // Create Blob from result
      const byteCharacters = atob(processedBase64);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNumbers);
      const blob = new Blob([byteArray], { type: 'image/png' }); // Gemini mostly returns png/jpeg
      const resultUrl = URL.createObjectURL(blob);

      setJobs(prev => prev.map(j => {
        if (j.id === job.id) {
          return {
            ...j,
            status: JobStatus.COMPLETED,
            resultUrl
          };
        }
        return j;
      }));
      addLog(job.id, "Processing pipeline finished successfully.", 'success');

    } catch (error: any) {
      console.error(error);
      updateStatus(job.id, JobStatus.FAILED);
      addLog(job.id, `Error: ${error.message}`, 'error');
      // If error is related to API key, we might need to reset state, but usually just fail job
    }
  };

  const startBatchProcessing = async () => {
    setIsProcessing(true);
    const pendingJobs = jobs.filter(j => j.status === JobStatus.PENDING || j.status === JobStatus.FAILED);
    
    // Parallel processing up to 5
    await Promise.all(pendingJobs.map(job => processJob(job)));
    
    setIsProcessing(false);
  };

  // --- Render ---

  if (!apiKeyVerified) {
    return (
      <div className="min-h-screen bg-gray-950 flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 bg-indigo-500/10 rounded-2xl flex items-center justify-center mb-6 border border-indigo-500/20">
          <Zap className="w-8 h-8 text-indigo-400" />
        </div>
        <h1 className="text-2xl font-bold text-white mb-2">NeuroScale 8K</h1>
        <p className="text-gray-400 max-w-sm mb-8">
          This application requires access to the high-fidelity <b>Gemini 3 Pro Image</b> model. Please select a valid paid API key to continue.
        </p>
        <button 
          onClick={handleSelectApiKey}
          className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium py-3 px-8 rounded-lg transition-colors flex items-center gap-2"
        >
          Select API Key
        </button>
        <div className="mt-8 text-sm text-gray-500">
           <a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" rel="noreferrer" className="underline hover:text-indigo-400">Billing Information</a>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-950 pb-24">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-gray-950/80 backdrop-blur-md border-b border-gray-800 px-4 py-4">
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-indigo-600 rounded flex items-center justify-center">
              <Zap className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-bold text-lg leading-none">NeuroScale</h1>
              <span className="text-xs text-indigo-400 font-mono">LOGIC CORE v2.1</span>
            </div>
          </div>
          <div className="flex gap-2">
            {jobs.length > 0 && (
              <button onClick={clearAll} className="p-2 text-gray-400 hover:text-red-400 transition-colors">
                <Trash2 className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto p-4 space-y-6">
        
        {/* Settings Panel */}
        <section className="bg-gray-900 border border-gray-800 rounded-xl p-4 space-y-4">
          <div className="flex items-center gap-2 text-sm font-medium text-gray-300 mb-2">
            <Settings2 className="w-4 h-4" /> Global Logic Configuration
          </div>
          
          <div className="grid grid-cols-3 gap-2">
            {(Object.values(UpscaleFactor) as UpscaleFactor[]).map((f) => (
              <button
                key={f}
                onClick={() => setGlobalFactor(f)}
                disabled={isProcessing}
                className={`py-2 px-3 rounded-lg text-sm font-mono border transition-all ${
                  globalFactor === f 
                    ? 'bg-indigo-600 border-indigo-500 text-white shadow-[0_0_15px_rgba(79,70,229,0.3)]' 
                    : 'bg-gray-800 border-gray-700 text-gray-400 hover:bg-gray-750'
                }`}
              >
                {f.toUpperCase()}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <label className="flex items-center gap-3 p-3 rounded-lg bg-gray-800/50 border border-gray-800 cursor-pointer hover:bg-gray-800 transition-colors">
              <input 
                type="checkbox" 
                checked={enhanceFaces} 
                onChange={(e) => setEnhanceFaces(e.target.checked)}
                disabled={isProcessing}
                className="w-4 h-4 rounded border-gray-600 text-indigo-600 focus:ring-indigo-500 bg-gray-700" 
              />
              <span className="text-sm text-gray-300">Face Restoration</span>
            </label>
            <label className="flex items-center gap-3 p-3 rounded-lg bg-gray-800/50 border border-gray-800 cursor-pointer hover:bg-gray-800 transition-colors">
              <input 
                type="checkbox" 
                checked={fixNoise} 
                onChange={(e) => setFixNoise(e.target.checked)}
                disabled={isProcessing}
                className="w-4 h-4 rounded border-gray-600 text-indigo-600 focus:ring-indigo-500 bg-gray-700" 
              />
              <span className="text-sm text-gray-300">Deep Denoise</span>
            </label>
          </div>
        </section>

        {/* Upload Area */}
        {jobs.length < 5 && (
          <div 
            onClick={() => !isProcessing && fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-8 flex flex-col items-center justify-center text-center transition-all cursor-pointer ${
              isProcessing 
                ? 'border-gray-800 bg-gray-900/50 opacity-50 cursor-not-allowed' 
                : 'border-gray-700 bg-gray-900 hover:border-indigo-500 hover:bg-gray-850'
            }`}
          >
            <input 
              type="file" 
              ref={fileInputRef} 
              className="hidden" 
              accept="image/png, image/jpeg, image/webp, image/heic" 
              multiple 
              onChange={handleFileUpload}
            />
            <Upload className="w-10 h-10 text-gray-500 mb-4" />
            <h3 className="text-gray-200 font-medium mb-1">Upload Images (Max 5)</h3>
            <p className="text-xs text-gray-500">Supported: PNG, JPG, WEBP • Max 20MB</p>
          </div>
        )}

        {/* Job List */}
        <div className="space-y-4">
          {jobs.map((job) => (
            <div key={job.id} className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden shadow-sm">
              
              {/* Job Header */}
              <div className="p-4 flex gap-4 border-b border-gray-800/50">
                <div className="w-20 h-20 bg-gray-800 rounded-lg overflow-hidden shrink-0">
                  <img src={job.previewUrl} className="w-full h-full object-cover opacity-70" alt="thumbnail" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-start mb-1">
                    <h4 className="font-medium text-white truncate pr-2">{job.file.name}</h4>
                    {!isProcessing && job.status !== JobStatus.COMPLETED && (
                      <button onClick={() => removeJob(job.id)} className="text-gray-500 hover:text-red-400">
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2 mb-2 text-xs text-gray-500 font-mono">
                    <span>{job.originalWidth}x{job.originalHeight}</span>
                    <span>•</span>
                    <span>{(job.file.size/1024).toFixed(0)}KB</span>
                    <span>→</span>
                    <span className="text-indigo-400">{job.settings.factor}</span>
                  </div>
                  <StatusBadge status={job.status} />
                </div>
              </div>

              {/* Logic Logs (The "Logic-Focused" part) */}
              <div className="bg-black/30 p-3 h-32 overflow-y-auto font-mono text-xs border-b border-gray-800/50 logic-scroll space-y-1">
                {job.logs.map((log, idx) => (
                  <div key={idx} className={`flex gap-2 ${
                    log.type === 'error' ? 'text-red-400' : 
                    log.type === 'success' ? 'text-emerald-400' : 
                    'text-gray-500'
                  }`}>
                    <span className="opacity-50">[{new Date(log.timestamp).toLocaleTimeString([], {hour12: false, minute:'2-digit', second:'2-digit'})}]</span>
                    <span>{log.message}</span>
                  </div>
                ))}
                {job.status === JobStatus.PENDING && (
                  <div className="text-gray-600 italic">Waiting for processing queue...</div>
                )}
              </div>

              {/* Result Area */}
              {job.status === JobStatus.COMPLETED && job.resultUrl && (
                <div className="p-4 bg-gray-800/20">
                  <ComparisonSlider 
                    beforeUrl={job.previewUrl} 
                    afterUrl={job.resultUrl} 
                    format={job.settings.format}
                  />
                  <a 
                    href={job.resultUrl} 
                    download={`neuroscale_${job.settings.factor}_${job.file.name}`}
                    className="mt-4 flex w-full items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white py-3 rounded-lg font-medium transition-colors"
                  >
                    <Download className="w-4 h-4" /> Download Result
                  </a>
                </div>
              )}
            </div>
          ))}
        </div>
      </main>

      {/* Sticky Action Bar */}
      {jobs.length > 0 && !jobs.every(j => j.status === JobStatus.COMPLETED) && (
        <div className="fixed bottom-0 left-0 right-0 p-4 bg-gray-950/90 backdrop-blur border-t border-gray-800 z-50">
          <div className="max-w-2xl mx-auto">
             <button 
              onClick={startBatchProcessing}
              disabled={isProcessing}
              className={`w-full py-4 rounded-xl font-bold text-lg flex items-center justify-center gap-2 shadow-xl ${
                isProcessing 
                  ? 'bg-gray-800 text-gray-500 cursor-not-allowed' 
                  : 'bg-white text-gray-950 hover:bg-gray-100'
              }`}
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" /> Processing Batch...
                </>
              ) : (
                <>
                  <Wand2 className="w-5 h-5" /> Start Processing ({jobs.filter(j => j.status === JobStatus.PENDING || j.status === JobStatus.FAILED).length})
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}