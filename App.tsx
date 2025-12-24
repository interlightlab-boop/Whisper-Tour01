import React, { useState, useEffect } from 'react';
import { AppMode, PeerServerConfig, STORAGE_KEYS } from './types';
import GuideMode from './components/GuideMode';
import TouristView from './components/TouristView';
import { Mic, Headphones, Info, X, Settings, Server, Smartphone, Laptop, Wifi, ShieldCheck, Globe, Power, Download, ExternalLink } from 'lucide-react';

const DEFAULT_CONFIG: PeerServerConfig = {
  useCustom: false,
  host: '192.168.0.x',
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
  
  // PWA & KakaoTalk State
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isKakao, setIsKakao] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    // 1. Load saved config
    const savedConfig = localStorage.getItem(STORAGE_KEYS.CONFIG);
    if (savedConfig) {
      try {
        setServerConfig(JSON.parse(savedConfig));
      } catch (e) {
        console.error("Failed to load config", e);
      }
    }

    // 2. Check for "join" query parameter (High priority)
    const params = new URLSearchParams(window.location.search);
    const joinId = params.get('join');
    if (joinId) {
      setInitialGuideId(joinId);
      setMode(AppMode.TOURIST);
      return;
    }

    // 3. Check for previous session (Persistence logic)
    const savedSession = localStorage.getItem(STORAGE_KEYS.SESSION);
    if (savedSession) {
        try {
            const session = JSON.parse(savedSession);
            const now = Date.now();
            const OneDay = 24 * 60 * 60 * 1000;
            
            // If session is valid and within 24 hours
            if (session.guideId && (now - session.timestamp < OneDay)) {
                console.log("Restoring previous session:", session.guideId);
                setInitialGuideId(session.guideId);
                setMode(AppMode.TOURIST);
            } else {
                // Session expired
                localStorage.removeItem(STORAGE_KEYS.SESSION);
            }
        } catch (e) {
            console.error("Failed to restore session", e);
        }
    }

    // 4. Browser Detection (Kakao & PWA)
    const ua = navigator.userAgent.toLowerCase();
    if (ua.includes('kakao')) {
      setIsKakao(true);
    }
    if (/iphone|ipad|ipod/.test(ua)) {
      setIsIOS(true);
    }

    const handleBeforeInstallPrompt = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const saveConfig = (newConfig: PeerServerConfig) => {
    setServerConfig(newConfig);
    localStorage.setItem(STORAGE_KEYS.CONFIG, JSON.stringify(newConfig));
    setShowSettings(false);
  };

  const handleBackToSelection = () => {
      // Explicitly quitting clears the session
      localStorage.removeItem(STORAGE_KEYS.SESSION);
      setInitialGuideId('');
      setMode(AppMode.SELECTION);
      window.history.replaceState({}, '', window.location.pathname);
  };

  const handleInstallClick = () => {
    // 1. If KakaoTalk, force open in Chrome/External Browser
    if (isKakao) {
       if (!isIOS) {
          // Android Intent to open in Chrome
          const url = window.location.href.replace(/https?:\/\//i, '');
          const intent = `intent://${url}#Intent;scheme=https;package=com.android.chrome;end`;
          window.location.href = intent;
       } else {
          // iOS
          alert('화면 상단의 메뉴(⋯)를 누르고 "Safari에서 열기"를 선택해주세요.');
       }
       return;
    }

    // 2. If PWA Installable
    if (deferredPrompt) {
      deferredPrompt.prompt();
      deferredPrompt.userChoice.then((choiceResult: any) => {
        if (choiceResult.outcome === 'accepted') {
          console.log('User accepted the install prompt');
        }
        setDeferredPrompt(null);
      });
    } else {
        // Fallback for when PWA is not triggered but user clicked (e.g. iOS or installed)
        alert('브라우저 메뉴에서 "홈 화면에 추가"를 선택하여 설치할 수 있습니다.');
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 text-gray-100 font-sans selection:bg-teal-500 selection:text-white">
      {/* Background decoration */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-gray-800 via-gray-900 to-black opacity-60"></div>
      </div>

      <div className="relative z-10 h-full">
        {mode === AppMode.SELECTION && (
          <div className="min-h-screen flex flex-col items-center justify-center p-6 animate-fade-in relative">
            
            {/* Top Right Buttons */}
            <div className="absolute top-6 right-6 flex space-x-3">
               {(deferredPrompt || isKakao) && (
                 <button
                    onClick={handleInstallClick}
                    className={`flex items-center space-x-1 px-3 py-2 rounded-full text-xs font-bold transition shadow-lg ${
                        isKakao 
                        ? 'bg-yellow-400 text-black hover:bg-yellow-300' 
                        : 'bg-teal-600 text-white hover:bg-teal-500'
                    }`}
                 >
                    {isKakao ? <ExternalLink size={14} /> : <Download size={14} />}
                    <span>{isKakao ? '크롬으로 열기' : '앱 설치'}</span>
                 </button>
               )}
               <button 
                onClick={() => setShowSettings(true)}
                className="text-gray-400 hover:text-white transition p-2 bg-gray-800/50 rounded-full hover:bg-gray-700"
                aria-label="Server Settings"
              >
                <Settings size={20} />
              </button>
            </div>

            <header className="text-center mb-12 space-y-4">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-teal-400 to-blue-600 shadow-lg mb-4">
                 <Mic className="text-white w-8 h-8" />
              </div>
              <h1 className="text-4xl font-extrabold tracking-tight text-white">
                Whisper Tour
              </h1>
              <p className="text-gray-400 max-w-xs mx-auto text-sm leading-relaxed keep-all">
                투어 가이드를 위한 실시간 음성 방송 앱.<br/>별도의 수신기 장비 없이 스마트폰만 있으면 됩니다.
              </p>
              {serverConfig.useCustom ? (
                <div className="inline-flex items-center px-3 py-1 rounded-full bg-green-500/10 text-green-400 text-xs font-bold border border-green-500/30">
                  <ShieldCheck size={12} className="mr-2" />
                  고품질 로컬 모드 사용 중 ({serverConfig.host})
                </div>
              ) : (
                <div className="inline-flex items-center px-3 py-1 rounded-full bg-gray-700/50 text-gray-400 text-xs font-bold border border-gray-600">
                  <Globe size={12} className="mr-2" />
                  인터넷 모드 사용 중
                </div>
              )}
            </header>

            <div className="w-full max-w-md space-y-4">
              <button
                onClick={() => setMode(AppMode.GUIDE)}
                className="group relative w-full p-6 bg-gray-800 hover:bg-gray-750 border border-gray-700 rounded-2xl transition-all duration-300 hover:border-teal-500/50 hover:shadow-[0_0_20px_rgba(20,184,166,0.15)] flex items-center text-left"
              >
                <div className="bg-teal-500/10 p-3 rounded-xl mr-5 group-hover:bg-teal-500/20 transition-colors">
                  <Mic className="text-teal-400 w-8 h-8" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">가이드 모드 (방송하기)</h3>
                  <p className="text-sm text-gray-400 mt-1">마이크로 목소리를 송출합니다.</p>
                </div>
              </button>

              <button
                onClick={() => setMode(AppMode.TOURIST)}
                className="group relative w-full p-6 bg-gray-800 hover:bg-gray-750 border border-gray-700 rounded-2xl transition-all duration-300 hover:border-purple-500/50 hover:shadow-[0_0_20px_rgba(168,85,247,0.15)] flex items-center text-left"
              >
                <div className="bg-purple-500/10 p-3 rounded-xl mr-5 group-hover:bg-purple-500/20 transition-colors">
                  <Headphones className="text-purple-400 w-8 h-8" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">여행객 모드 (듣기)</h3>
                  <p className="text-sm text-gray-400 mt-1">가이드의 설명을 듣습니다.</p>
                </div>
              </button>
            </div>

            <button 
              onClick={() => setShowInfo(!showInfo)}
              className="mt-12 text-gray-500 text-xs flex items-center hover:text-gray-300 transition"
            >
              <Info size={12} className="mr-1" />
              <span>사용 방법 및 도움말</span>
            </button>

            {/* Help Modal */}
            {showInfo && (
              <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-6">
                <div className="bg-gray-800 p-6 rounded-2xl max-w-sm w-full border border-gray-700 shadow-2xl relative max-h-[90vh] overflow-y-auto">
                  <button 
                    onClick={() => setShowInfo(false)}
                    className="absolute top-4 right-4 text-gray-400 hover:text-white"
                  >
                    <X size={20} />
                  </button>
                  <h3 className="text-xl font-bold text-white mb-4">사용 방법</h3>
                  <div className="space-y-4 text-gray-300 text-sm leading-relaxed">
                    <div>
                      <strong className="text-teal-400 block mb-1">1. 가이드</strong>
                      '가이드 모드' 선택 후 생성된 링크를 여행객에게 공유하세요.
                    </div>
                    <div>
                      <strong className="text-purple-400 block mb-1">2. 여행객</strong>
                      링크를 클릭하거나 ID를 입력하여 접속하세요.
                    </div>
                    
                    <div className="pt-2 border-t border-gray-700">
                      <strong className="text-blue-400 flex items-center mb-2">
                         <Wifi size={16} className="mr-1"/> 
                         인터넷 없는 오지에서 사용법
                      </strong>
                      <p className="mb-3 text-xs">
                         인터넷이 없으면 연결을 도와줄 '중계 서버'가 필요합니다. 
                         노트북 또는 <strong>안드로이드 공기계</strong>를 서버로 쓸 수 있습니다.
                      </p>

                      <div className="bg-red-900/20 border border-red-500/30 p-3 rounded-lg mt-2 mb-2">
                        <strong className="text-red-400 text-xs block mb-1">🔥 핫스팟 연결 개수 제한 주의</strong>
                        <ul className="list-disc pl-4 space-y-1 text-xs text-gray-400">
                           <li><strong>안드로이드 폰 핫스팟:</strong> 보통 하드웨어 한계로 <strong>최대 10명</strong>까지만 연결됩니다.</li>
                           <li><strong>아이폰 핫스팟:</strong> 5명 내외이며 끊김이 잦아 로컬 모드용으론 추천하지 않습니다.</li>
                           <li><strong>10명 이상 단체:</strong> 반드시 '포켓 와이파이(에그)'나 '전용 공유기'를 사용해야 합니다.</li>
                        </ul>
                      </div>
                      
                       <div className="bg-gray-800 p-3 rounded-lg border border-gray-700 mb-2">
                          <strong className="text-green-400 text-xs block mb-1">💬 오프라인 단톡방</strong>
                          <p className="text-xs text-gray-400">
                             인터넷이 없어도 가이드와 여행객들이 대화할 수 있는 채팅 기능이 포함되어 있습니다.
                          </p>
                      </div>

                      <div className="bg-gray-700/50 p-3 rounded-lg space-y-2">
                        <div className="flex items-center text-white font-bold text-xs">
                            <Smartphone size={14} className="mr-2 text-green-400" />
                            가장 쉬운 연결 방법 (추천)
                        </div>

                        <ol className="list-decimal pl-4 space-y-3 text-xs text-gray-400">
                            <li>
                                <strong>1단계: IP 주소 알아내기 (Termux 쓰지 마세요!)</strong><br/>
                                폰의 <span className="text-white border border-gray-500 px-1 rounded bg-gray-600">설정</span> &gt; <span className="text-white border border-gray-500 px-1 rounded bg-gray-600">연결(Wi-Fi)</span> 메뉴로 가세요.<br/>
                                현재 연결된 와이파이를 누르고 <strong>'IP 주소'</strong>를 찾아 종이에 적어두세요.<br/>
                                <span className="text-[10px] text-yellow-500">(예: 192.168.0.5)</span>
                            </li>
                            <li>
                                <strong>2단계: 서버 켜기</strong><br/>
                                Termux 앱을 켜고 아래 한 줄만 정확히 입력하세요. (띄어쓰기 주의)<br/>
                                <code className="bg-black text-green-400 px-2 py-1 rounded select-all block mt-1">peerjs --port 9000 --path /myapp</code>
                            </li>
                            <li>
                                <strong>3단계: 앱에 입력하기</strong><br/>
                                이 앱의 우측 상단 톱니바퀴(설정)를 누르고, 아까 적어둔 IP 주소를 입력하세요.
                            </li>
                        </ol>
                      </div>

                      <div className="bg-gray-700/50 p-3 rounded-lg mt-2">
                        <div className="flex items-center text-white font-bold text-xs mb-1">
                            <Laptop size={14} className="mr-2 text-blue-400" />
                            노트북을 서버로 쓰는 법
                        </div>
                         <p className="text-xs text-gray-400">
                            노트북에 Node.js 설치 후 <code>node offline-server.js</code> 파일을 실행하세요.
                         </p>
                      </div>
                    </div>
                  </div>
                  <button 
                    onClick={() => setShowInfo(false)}
                    className="w-full mt-6 py-3 bg-gray-700 hover:bg-gray-600 rounded-xl text-sm font-bold text-white transition-colors"
                  >
                    닫기
                  </button>
                </div>
              </div>
            )}

            {/* Settings Modal */}
            {showSettings && (
              <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-6">
                 <SettingsModal 
                    config={serverConfig} 
                    onSave={saveConfig} 
                    onCancel={() => setShowSettings(false)} 
                 />
              </div>
            )}
          </div>
        )}

        {mode === AppMode.GUIDE && (
          <div className="min-h-screen pt-6">
             <GuideMode 
                onBack={handleBackToSelection} 
                serverConfig={serverConfig}
             />
          </div>
        )}

        {mode === AppMode.TOURIST && (
          <div className="min-h-screen pt-6">
             <TouristView 
                initialGuideId={initialGuideId}
                onBack={handleBackToSelection} 
                serverConfig={serverConfig}
             />
          </div>
        )}
      </div>
    </div>
  );
}

// Separate component for settings form to avoid clutter
const SettingsModal = ({ config, onSave, onCancel }: { config: PeerServerConfig, onSave: (c: PeerServerConfig) => void, onCancel: () => void }) => {
  const [localConfig, setLocalConfig] = useState(config);
  const [isAdvanced, setIsAdvanced] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type, checked } = e.target;
    setLocalConfig(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  return (
    <div className="bg-gray-800 p-6 rounded-2xl max-w-sm w-full border border-gray-700 shadow-2xl relative">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-bold text-white flex items-center">
            <Server size={18} className="mr-2 text-yellow-500" />
            서버 설정
        </h3>
        <button onClick={onCancel} className="text-gray-400 hover:text-white"><X size={20}/></button>
      </div>
      
      <div className="space-y-4">
        <div className="bg-gray-900/50 p-4 rounded-xl border border-gray-700">
            <div className="flex items-center justify-between mb-3">
                <label className="text-gray-200 font-bold text-sm">오프라인 로컬 모드 (추천)</label>
                <div className="relative inline-block w-12 align-middle select-none transition duration-200 ease-in">
                    <input 
                        type="checkbox" 
                        name="useCustom" 
                        id="toggle" 
                        checked={localConfig.useCustom}
                        onChange={handleChange}
                        className="toggle-checkbox absolute block w-6 h-6 rounded-full bg-white border-4 appearance-none cursor-pointer peer checked:right-0 right-6"
                    />
                    <label htmlFor="toggle" className={`toggle-label block overflow-hidden h-6 rounded-full cursor-pointer ${localConfig.useCustom ? 'bg-green-600' : 'bg-gray-600'}`}></label>
                </div>
            </div>
            
            <p className="text-xs text-gray-400 mb-4 leading-relaxed bg-gray-800 p-2 rounded">
                <span className="text-green-400 font-bold">장점:</span> 인터넷이 없어도 됩니다. 음질이 매우 좋고 끊김이 없습니다.<br/>
                <span className="text-yellow-500 font-bold">필수:</span> 노트북이나 안드로이드 폰으로 서버를 켜야 합니다.
            </p>

            {localConfig.useCustom && (
                <div className="animate-fade-in space-y-3">
                    <div>
                        <label className="text-xs text-yellow-500 font-bold block mb-1">서버 기기 IP 주소</label>
                        <input 
                            type="text" 
                            name="host" 
                            value={localConfig.host} 
                            onChange={handleChange}
                            placeholder="예: 192.168.0.5"
                            className="w-full bg-gray-800 border border-yellow-500/50 text-white px-3 py-3 rounded-lg text-lg font-mono focus:outline-none focus:ring-2 focus:ring-yellow-500"
                        />
                    </div>
                    
                    <div className="text-[10px] text-gray-400 bg-gray-800 p-2 rounded border border-gray-700 leading-tight">
                        노트북이나 Termux 앱에서 확인한 IP를 입력하세요.<br/>
                        모든 폰이 같은 와이파이(공유기)에 연결되어 있어야 합니다.
                    </div>

                    <button 
                        onClick={() => setIsAdvanced(!isAdvanced)}
                        className="text-xs text-gray-500 underline hover:text-gray-300 pt-2"
                    >
                        {isAdvanced ? '고급 설정 숨기기' : '고급 설정 보기 (포트 등)'}
                    </button>

                    {isAdvanced && (
                        <div className="grid grid-cols-2 gap-2 pt-2 animate-fade-in">
                            <div>
                                <label className="text-[10px] text-gray-500 block mb-1">Port</label>
                                <input 
                                    type="number" 
                                    name="port" 
                                    value={localConfig.port} 
                                    onChange={handleChange}
                                    className="w-full bg-gray-800 border border-gray-600 text-white px-2 py-1 rounded text-sm font-mono"
                                />
                            </div>
                            <div>
                                <label className="text-[10px] text-gray-500 block mb-1">Path</label>
                                <input 
                                    type="text" 
                                    name="path" 
                                    value={localConfig.path} 
                                    onChange={handleChange}
                                    className="w-full bg-gray-800 border border-gray-600 text-white px-2 py-1 rounded text-sm font-mono"
                                />
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>

        <button 
            onClick={() => onSave(localConfig)}
            className="w-full py-3 bg-blue-600 hover:bg-blue-500 rounded-xl text-sm font-bold text-white transition-colors shadow-lg"
        >
            설정 저장
        </button>
      </div>
    </div>
  );
};

export default App;