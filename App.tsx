import React, { useState, useEffect } from 'react';
import { AppMode, PeerServerConfig, STORAGE_KEYS } from './types';
import GuideMode from './components/GuideMode';
import TouristView from './components/TouristView';
import { Mic, Headphones, Info, X, Settings, Server, Smartphone, Laptop, Wifi, ShieldCheck, Globe, Download, WifiOff } from 'lucide-react';

const DEFAULT_CONFIG: PeerServerConfig = {
  useCustom: false,
  host: '192.168.x.x',
  port: 9000,
  path: '/myapp',
  secure: false,
};

function App() {
  const [mode, setMode] = useState<AppMode>(AppMode.SELECTION);
  const [showInfo, setShowInfo] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [initialGuideId, setInitialGuideId] = useState<string>('');
  const [serverConfig, setServerConfig] = useState<PeerServerConfig>(DEFAULT_CONFIG);

  useEffect(() => {
    const savedConfig = localStorage.getItem(STORAGE_KEYS.CONFIG);
    if (savedConfig) {
      try {
        setServerConfig(JSON.parse(savedConfig));
      } catch (e) {
        console.error("Failed to load config", e);
      }
    }

    const params = new URLSearchParams(window.location.search);
    const joinId = params.get('join');
    if (joinId) {
      setInitialGuideId(joinId);
      setMode(AppMode.TOURIST);
      return;
    }

    const savedSession = localStorage.getItem(STORAGE_KEYS.SESSION);
    if (savedSession) {
        try {
            const session = JSON.parse(savedSession);
            const now = Date.now();
            if (session.guideId && (now - session.timestamp < 86400000)) {
                setInitialGuideId(session.guideId);
                setMode(AppMode.TOURIST);
            }
        } catch (e) {
            console.error("Session restore failed", e);
        }
    }
  }, []);

  const saveConfig = (newConfig: PeerServerConfig) => {
    setServerConfig(newConfig);
    localStorage.setItem(STORAGE_KEYS.CONFIG, JSON.stringify(newConfig));
    setShowSettings(false);
  };

  const handleBackToSelection = () => {
      localStorage.removeItem(STORAGE_KEYS.SESSION);
      setInitialGuideId('');
      setMode(AppMode.SELECTION);
      window.history.replaceState({}, '', window.location.pathname);
  };

  return (
    <div className="min-h-screen bg-gray-900 text-gray-100 font-sans selection:bg-teal-500">
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-gray-800 via-gray-900 to-black opacity-60"></div>
      </div>

      <div className="relative z-10 h-full">
        {mode === AppMode.SELECTION && (
          <div className="min-h-screen flex flex-col items-center justify-center p-6 animate-fade-in relative">
            <div className="absolute top-6 right-6 flex space-x-4">
               <button onClick={() => setShowSettings(true)} className="text-gray-400 hover:text-white transition p-2 bg-gray-800/50 rounded-full hover:bg-gray-700 border border-gray-700">
                <Settings size={20} />
              </button>
            </div>

            <header className="text-center mb-12 space-y-4">
              <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-gradient-to-br from-teal-400 to-blue-600 shadow-2xl mb-4 border border-white/10">
                 <Mic className="text-white w-10 h-10" />
              </div>
              <h1 className="text-4xl font-black tracking-tight text-white">Whisper Tour</h1>
              <p className="text-gray-400 max-w-xs mx-auto text-sm leading-relaxed keep-all">
                데이터 없이도 핫스팟만으로<br/>방송하고 청취하세요.
              </p>
              
              <div className="mt-4 flex flex-col items-center space-y-2">
                {serverConfig.useCustom ? (
                  <div className="inline-flex items-center px-4 py-2 rounded-xl bg-green-500/10 text-green-400 text-xs font-bold border border-green-500/30">
                    <WifiOff size={14} className="mr-2" />
                    오프라인 서버 연결됨: <span className="ml-1 font-mono">{serverConfig.host}</span>
                  </div>
                ) : (
                  <div className="inline-flex items-center px-4 py-2 rounded-xl bg-blue-500/10 text-blue-400 text-xs font-bold border border-blue-500/30">
                    <Globe size={14} className="mr-2" />
                    인터넷 연결 모드 사용 중
                  </div>
                )}
              </div>
            </header>

            <div className="w-full max-w-sm space-y-4">
              <button onClick={() => setMode(AppMode.GUIDE)} className="group relative w-full p-6 bg-gray-800/80 backdrop-blur-md hover:bg-gray-750 border border-gray-700 rounded-2xl transition-all duration-300 hover:border-teal-500/50 flex items-center text-left">
                <div className="bg-teal-500/10 p-4 rounded-2xl mr-5 group-hover:bg-teal-500/20 transition-colors">
                  <Mic className="text-teal-400 w-8 h-8" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">가이드 (방송하기)</h3>
                  <p className="text-xs text-gray-500 mt-1">마이크 소리를 송출합니다.</p>
                </div>
              </button>

              <button onClick={() => setMode(AppMode.TOURIST)} className="group relative w-full p-6 bg-gray-800/80 backdrop-blur-md hover:bg-gray-750 border border-gray-700 rounded-2xl transition-all duration-300 hover:border-purple-500/50 flex items-center text-left">
                <div className="bg-purple-500/10 p-4 rounded-2xl mr-5 group-hover:bg-purple-500/20 transition-colors">
                  <Headphones className="text-purple-400 w-8 h-8" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">여행객 (듣기)</h3>
                  <p className="text-xs text-gray-500 mt-1">가이드의 설명을 청취합니다.</p>
                </div>
              </button>
            </div>

            <button onClick={() => setShowInfo(true)} className="mt-12 text-gray-500 text-xs flex items-center hover:text-gray-300 transition-colors">
              <Info size={14} className="mr-1.5" /> 오프라인 설정 도움말
            </button>

            {showInfo && (
              <div className="fixed inset-0 bg-black/90 backdrop-blur-sm z-50 flex items-center justify-center p-6">
                <div className="bg-gray-800 p-6 rounded-3xl max-w-sm w-full border border-gray-700 shadow-2xl relative max-h-[90vh] overflow-y-auto">
                  <button onClick={() => setShowInfo(false)} className="absolute top-5 right-5 text-gray-400 hover:text-white"><X size={24} /></button>
                  <h3 className="text-xl font-bold text-white mb-6">오프라인 사용 가이드</h3>
                  
                  <div className="space-y-5 text-sm text-gray-300">
                    <div className="bg-blue-900/20 p-4 rounded-2xl border border-blue-500/20">
                      <strong className="text-blue-400 block mb-2 flex items-center"><Download size={16} className="mr-2"/> 1. 앱 설치 (필수)</strong>
                      <p className="text-xs leading-relaxed">
                        인터넷이 있을 때 이 주소에 접속하여 브라우저 메뉴의 <strong>[홈 화면에 추가]</strong>를 누르세요. 이렇게 해야 산속에서 앱이 실행됩니다.
                      </p>
                    </div>

                    <div className="bg-yellow-900/20 p-4 rounded-2xl border border-yellow-500/20">
                      <strong className="text-yellow-400 block mb-2 flex items-center"><Wifi size={16} className="mr-2"/> 2. 현장 연결</strong>
                      <ul className="list-disc pl-4 text-xs space-y-2 text-gray-400">
                        <li>가이드가 폰 <strong>핫스팟</strong>을 켭니다.</li>
                        <li>여행객들이 그 핫스팟 와이파이에 접속합니다.</li>
                        <li>가이드 폰의 <strong>설정 &gt; 내 IP</strong>를 확인합니다.</li>
                      </ul>
                    </div>

                    <div className="bg-teal-900/20 p-4 rounded-2xl border border-teal-500/20">
                      <strong className="text-teal-400 block mb-2">3. 주소 입력</strong>
                      <p className="text-xs leading-relaxed">
                        이 앱 우측 상단 <strong>톱니바퀴(설정)</strong>를 누르고 가이드 폰의 IP 주소를 입력하면 연결 준비 끝!
                      </p>
                    </div>
                  </div>

                  <button onClick={() => setShowInfo(false)} className="w-full mt-8 py-4 bg-gray-700 hover:bg-gray-600 rounded-2xl text-sm font-bold text-white transition-all">알겠습니다</button>
                </div>
              </div>
            )}

            {showSettings && (
              <div className="fixed inset-0 bg-black/90 backdrop-blur-sm z-50 flex items-center justify-center p-6">
                 <SettingsModal config={serverConfig} onSave={saveConfig} onCancel={() => setShowSettings(false)} />
              </div>
            )}
          </div>
        )}

        {mode === AppMode.GUIDE && <div className="min-h-screen pt-6"><GuideMode onBack={handleBackToSelection} serverConfig={serverConfig} /></div>}
        {mode === AppMode.TOURIST && <div className="min-h-screen pt-6"><TouristView initialGuideId={initialGuideId} onBack={handleBackToSelection} serverConfig={serverConfig} /></div>}
      </div>
    </div>
  );
}

const SettingsModal = ({ config, onSave, onCancel }: { config: PeerServerConfig, onSave: (c: PeerServerConfig) => void, onCancel: () => void }) => {
  const [localConfig, setLocalConfig] = useState(config);
  return (
    <div className="bg-gray-800 p-8 rounded-3xl max-w-sm w-full border border-gray-700 shadow-2xl relative">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-xl font-bold text-white flex items-center"><Server size={20} className="mr-2 text-yellow-500" /> 통신 설정</h3>
        <button onClick={onCancel} className="text-gray-400 hover:text-white p-1"><X size={24}/></button>
      </div>
      <div className="space-y-6">
        <div className="bg-gray-900/50 p-5 rounded-2xl border border-gray-700">
            <div className="flex items-center justify-between mb-4">
                <div>
                  <label className="text-gray-200 font-bold text-sm block">오프라인 로컬 모드</label>
                  <p className="text-[10px] text-gray-500">인터넷 없는 현장에서 사용 시 체크</p>
                </div>
                <input 
                  type="checkbox" 
                  checked={localConfig.useCustom} 
                  onChange={(e) => setLocalConfig({...localConfig, useCustom: e.target.checked})} 
                  className="w-6 h-6 rounded-lg accent-teal-500" 
                />
            </div>
            {localConfig.useCustom && (
                <div className="space-y-3 pt-2 animate-fade-in">
                    <label className="text-xs text-yellow-500 font-bold block">서버 IP 주소 (가이드의 IP)</label>
                    <input 
                      type="text" 
                      value={localConfig.host} 
                      onChange={(e) => setLocalConfig({...localConfig, host: e.target.value})} 
                      placeholder="예: 192.168.0.5"
                      className="w-full bg-gray-800 border border-yellow-500/30 text-white px-4 py-4 rounded-xl font-mono text-lg focus:ring-2 focus:ring-yellow-500 focus:outline-none" 
                    />
                    <p className="text-[10px] text-gray-500 leading-tight">가이드 폰의 Wi-Fi 설정이나 Termux에서 확인한 주소를 입력하세요.</p>
                </div>
            )}
        </div>
        <button onClick={() => onSave(localConfig)} className="w-full py-4 bg-teal-600 hover:bg-teal-500 rounded-2xl text-sm font-bold text-white shadow-lg shadow-teal-900/20 transition-all">설정 저장 및 적용</button>
      </div>
    </div>
  );
};

export default App;