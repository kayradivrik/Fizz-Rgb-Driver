import React from 'react';
import { AlertTriangle, RotateCcw, FolderOpen } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'Beklenmeyen bir arayüz hatası oluştu.' };
  }

  componentDidCatch(error: Error) {
    console.error('[Gear Studio ErrorBoundary]', error);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="h-screen w-screen bg-[#09090b] text-zinc-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full hw-panel rounded-2xl p-6 space-y-4 border border-[#FF4D2E]/30">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FF4D2E]/15 border border-[#FF4D2E]/35 flex items-center justify-center text-[#FF4D2E]">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-[15px] font-semibold text-white">Gear Studio Hata Kalkanı</h1>
              <p className="text-[11.5px] text-zinc-500">Bir bileşende beklenmeyen hata yakalandı</p>
            </div>
          </div>

          <div className="hw-well rounded-xl p-3 font-mono text-[11px] text-zinc-400 break-words">
            {this.state.message}
          </div>

          <div className="flex items-center gap-2.5 pt-1">
            <button
              onClick={() => window.location.reload()}
              className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#FF4D2E] text-black font-semibold text-[12px] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Uygulamayı Yenile
            </button>
            <button
              onClick={() => window.shooter3?.openLogs()}
              className="flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#18181d] border border-white/10 text-zinc-200 text-[12px] cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              Loglar
            </button>
          </div>
        </div>
      </div>
    );
  }
}
