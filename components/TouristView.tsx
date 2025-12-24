import React, { useEffect, useState, useRef, useCallback } from 'react';
import { Ear, Radio, Volume2, WifiOff, LogIn, AlertTriangle, ShieldCheck, Globe, RefreshCw, MessageCircle, Send, X } from 'lucide-react';
import { ConnectionStatus, PeerServerConfig, ChatMessage, STORAGE_KEYS } from '../types';
import Visualizer from './Visualizer';

declare const Peer: any;

interface TouristViewProps {
  onBack: () => void;
  initialGuideId?: string;
  serverConfig: PeerServerConfig;
}

const TouristView: React.FC<TouristViewProps> = ({ onBack, initialGuideId, serverConfig }) => {
  const [targetId, setTargetId] = useState(initialGuideId || '');
  const [peerId, setPeerId] = useState('');
  const [status, setStatus] = useState<ConnectionStatus>(ConnectionStatus.DISCONNECTED);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  
  // Chat State
  const [showChat, setShowChat] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [hasUnread, setHasUnread] = useState(false);

  const peerRef = useRef<any>(null);
  const activeCallRef = useRef<any>(null);
  const dataConnRef = useRef<any>(null); // For Chat
  const audioRef = useRef<HTMLAudioElement>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const reconnectIntervalRef = useRef<any>(null);
  const isManualDisconnect = useRef(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let peer: any = null;

    const initPeer = () => {
        try {
            let peerOptions: any = {};
            if (serverConfig.useCustom) {
                peerOptions = {
                    host: serverConfig.host,
                    port: Number(serverConfig.port),
                    path: serverConfig.path,
                    secure: serverConfig.secure,
                    debug: 1
                };
            } else {
                peerOptions = { debug: 1 };
            }

            peer = new Peer(undefined, peerOptions);

            peer.on('open', (id: string) => {
                console.log("Tourist Peer Ready:", id);
                setPeerId(id);
                // If we were reconnecting or have an initial ID, connect immediately
                if ((status === ConnectionStatus.RECONNECTING || initialGuideId) && targetId) {
                    connectToGuide();
                }
            });

            peer.on('error', (err: any) => {
                console.error("Peer Error:", err);
                if (err.type === 'network' || err.type === 'peer-unavailable') {
                     if (!isManualDisconnect.current && targetId) {
                         setStatus(ConnectionStatus.RECONNECTING);
                     } else {
                         setErrorMessage("연결 실패. 가이드를 찾을 수 없습니다.");
                         setStatus(ConnectionStatus.ERROR);
                     }
                }
            });
            
            peer.on('disconnected', () => {
                 if (!isManualDisconnect.current) {
                     console.log("Peer disconnected from server, trying to reconnect...");
                     peer.reconnect();
                 }
            });

            peerRef.current = peer;
        } catch (e) {
            setErrorMessage("초기화 오류");
            setStatus(ConnectionStatus.ERROR);
        }
    };

    initPeer();

    return () => {
      isManualDisconnect.current = true;
      if (reconnectIntervalRef.current) clearInterval(reconnectIntervalRef.current);
      if (activeCallRef.current) activeCallRef.current.close();
      if (dataConnRef.current) dataConnRef.current.close();
      if (peerRef.current) peerRef.current.destroy();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serverConfig]);

  useEffect(() => {
      if (status === ConnectionStatus.RECONNECTING) {
          if (!reconnectIntervalRef.current) {
              reconnectIntervalRef.current = setInterval(() => {
                  connectToGuide();
              }, 3000);
          }
      } else {
          if (reconnectIntervalRef.current) {
              clearInterval(reconnectIntervalRef.current);
              reconnectIntervalRef.current = null;
          }
      }
  }, [status]);

  useEffect(() => {
    if (showChat) {
        scrollToBottom();
        setHasUnread(false);
    }
  }, [messages, showChat]);

  const scrollToBottom = () => {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const connectToGuide = useCallback(() => {
    if (!targetId.trim() || !peerRef.current || peerRef.current.destroyed) return;
    
    if (status !== ConnectionStatus.RECONNECTING) {
        setStatus(ConnectionStatus.CONNECTING);
        setErrorMessage(null);
    }

    try {
        // 1. Media Connection
        if (activeCallRef.current) activeCallRef.current.close();
        const call = peerRef.current.call(targetId, new MediaStream());

        if (!call) {
             if (status !== ConnectionStatus.RECONNECTING) {
                setErrorMessage("연결 생성 실패.");
                setStatus(ConnectionStatus.ERROR);
             }
             return;
        }

        activeCallRef.current = call;

        call.on('stream', (stream: MediaStream) => {
            setRemoteStream(stream);
            setStatus(ConnectionStatus.CONNECTED);
            
            // Save session for auto-reconnect
            localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify({
                guideId: targetId,
                timestamp: Date.now()
            }));

            if (reconnectIntervalRef.current) {
                clearInterval(reconnectIntervalRef.current);
                reconnectIntervalRef.current = null;
            }

            if (audioRef.current) {
                audioRef.current.srcObject = stream;
                audioRef.current.play().catch(e => console.error("Autoplay", e));
            }
        });

        call.on('close', () => {
             setRemoteStream(null);
             activeCallRef.current = null;
             if (!isManualDisconnect.current) setStatus(ConnectionStatus.RECONNECTING);
             else setStatus(ConnectionStatus.DISCONNECTED);
        });

        call.on('error', (err: any) => {
            console.error("Call error", err);
            if (!isManualDisconnect.current) setStatus(ConnectionStatus.RECONNECTING);
        });

        // 2. Data Connection (Chat)
        if (dataConnRef.current) dataConnRef.current.close();
        const conn = peerRef.current.connect(targetId);
        
        conn.on('open', () => {
            console.log("Connected to Guide Chat");
            dataConnRef.current = conn;
        });

        conn.on('data', (data: any) => {
             if (data && data.type === 'CHAT') {
                 setMessages(prev => {
                     // Simple dedup based on ID
                     if (prev.some(m => m.id === data.payload.id)) return prev;
                     return [...prev, data.payload];
                 });
                 if (!showChat) setHasUnread(true);
             }
        });

    } catch(e) {
        console.error(e);
        if (status !== ConnectionStatus.RECONNECTING) {
            setErrorMessage("연결 시도 중 오류가 발생했습니다.");
            setStatus(ConnectionStatus.ERROR);
        }
    }
  }, [targetId, status, showChat]);

  const endConnection = () => {
    isManualDisconnect.current = true;
    localStorage.removeItem(STORAGE_KEYS.SESSION); // Clear session
    if (activeCallRef.current) activeCallRef.current.close();
    if (dataConnRef.current) dataConnRef.current.close();
    setRemoteStream(null);
    setStatus(ConnectionStatus.DISCONNECTED);
    setTimeout(() => { isManualDisconnect.current = false; }, 500);
  };

  const sendMessage = (e?: React.FormEvent) => {
      e?.preventDefault();
      if (!newMessage.trim() || !dataConnRef.current) return;

      const msg: ChatMessage = {
          id: Date.now().toString() + Math.random().toString().slice(2, 5),
          senderId: peerId,
          senderName: `여행객 ${peerId.slice(-4)}`,
          text: newMessage.trim(),
          timestamp: Date.now(),
          isGuide: false
      };

      // Add locally
      setMessages(prev => [...prev, msg]);
      setNewMessage('');
      
      // Send to Guide (Guide relays to others)
      dataConnRef.current.send({ type: 'CHAT', payload: msg });
  };

  return (
    <div className="flex flex-col h-full max-w-lg mx-auto p-4 space-y-6 animate-fade-in relative">
       <div className="flex items-center justify-between">
        <button onClick={onBack} className="text-gray-400 hover:text-white transition font-medium">
          &larr; 나가기
        </button>
        <div className="flex items-center space-x-2 bg-gray-800 px-3 py-1 rounded-full border border-gray-700">
          <div className={`w-2 h-2 rounded-full ${
              status === ConnectionStatus.CONNECTED ? 'bg-green-500 animate-pulse' : 
              status === ConnectionStatus.RECONNECTING ? 'bg-orange-500 animate-ping' :
              status === ConnectionStatus.CONNECTING ? 'bg-yellow-500' : 'bg-gray-500'
          }`} />
          <span className={`text-xs font-mono uppercase tracking-wider ${status === ConnectionStatus.RECONNECTING ? 'text-orange-400 font-bold' : ''}`}>
            {status === ConnectionStatus.CONNECTED ? '연결됨' : 
             status === ConnectionStatus.RECONNECTING ? '신호 찾는 중...' :
             status === ConnectionStatus.CONNECTING ? '연결 중' : '대기 중'}
          </span>
        </div>
      </div>

      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-400">
          여행객 수신기
        </h2>
        
        {serverConfig.useCustom ? (
             <div className="flex items-center justify-center space-x-2 text-green-400 bg-green-900/20 py-1.5 px-4 rounded-full mx-auto w-fit">
                 <ShieldCheck size={14} />
                 <span className="text-xs font-bold">안전한 로컬 모드 ({serverConfig.host})</span>
             </div>
        ) : (
             <div className="flex items-center justify-center space-x-2 text-gray-400 bg-gray-800 py-1.5 px-4 rounded-full mx-auto w-fit">
                 <Globe size={14} />
                 <span className="text-xs font-bold">인터넷 모드 (신호 주의)</span>
             </div>
        )}
      </div>

      {status === ConnectionStatus.DISCONNECTED || status === ConnectionStatus.ERROR ? (
        <div className="bg-gray-800 rounded-xl p-6 border border-gray-700 shadow-lg space-y-6">
          <div className="space-y-2">
            <label className="text-xs text-gray-500 uppercase tracking-widest font-bold">가이드 룸 ID</label>
            <input
              type="text"
              value={targetId}
              onChange={(e) => setTargetId(e.target.value)}
              placeholder="예: 843-12a-..."
              className="w-full bg-gray-900 border border-gray-600 text-white p-4 rounded-lg focus:ring-2 focus:ring-purple-500 focus:outline-none font-mono text-lg"
            />
          </div>
          
          {errorMessage && (
              <div className="p-3 bg-red-900/30 border border-red-500/30 rounded-lg text-red-200 text-sm flex items-center">
                  <WifiOff size={16} className="mr-2 flex-shrink-0" />
                  <span>{errorMessage}</span>
              </div>
          )}

          {serverConfig.useCustom && !serverConfig.secure && (
               <div className="p-3 bg-yellow-900/20 border border-yellow-500/20 rounded-lg text-yellow-500 text-xs flex items-center">
                   <AlertTriangle size={14} className="mr-2 flex-shrink-0" />
                   <span>주의: 보안(HTTPS)이 아닌 로컬 서버는 브라우저 설정에 따라 연결이 제한될 수 있습니다.</span>
               </div>
          )}

          <button
            onClick={() => connectToGuide()}
            disabled={!targetId}
            className={`w-full py-4 rounded-xl font-bold text-lg flex items-center justify-center space-x-2 transition-all shadow-lg ${
                initialGuideId 
                ? 'bg-purple-600 hover:bg-purple-500 animate-pulse' 
                : 'bg-gray-700 hover:bg-gray-600'
            } disabled:opacity-50 disabled:cursor-not-allowed text-white`}
          >
            <LogIn size={20} />
            <span>{initialGuideId ? '가이드 방송 입장하기' : '가이드 연결하기'}</span>
          </button>
        </div>
      ) : (
        <div className="bg-gray-800 rounded-xl p-6 border border-gray-700 space-y-6 shadow-lg">
            
            <div className="flex flex-col items-center justify-center space-y-4 py-8">
                {status === ConnectionStatus.RECONNECTING ? (
                     <div className="relative">
                        <div className="w-24 h-24 rounded-full bg-orange-500/20 flex items-center justify-center animate-pulse">
                             <RefreshCw size={48} className="text-orange-400 animate-spin" />
                        </div>
                     </div>
                ) : (
                    <div className="w-24 h-24 rounded-full bg-purple-500/20 flex items-center justify-center relative">
                        <div className="absolute inset-0 rounded-full border-2 border-purple-500 opacity-20 animate-ping"></div>
                        <Ear size={48} className="text-purple-400" />
                    </div>
                )}

                <div className="text-center">
                    <h3 className="text-xl font-bold text-white">
                        {status === ConnectionStatus.RECONNECTING ? '신호를 찾는 중입니다...' : '가이드와 연결되었습니다'}
                    </h3>
                    <p className="text-sm text-gray-400 font-mono mt-1">{targetId}</p>
                    {status === ConnectionStatus.RECONNECTING && (
                        <p className="text-xs text-orange-300 mt-2 font-bold animate-pulse">
                            가이드 가까이로 이동해주세요!
                        </p>
                    )}
                </div>
            </div>

            <Visualizer stream={remoteStream} isActive={!!remoteStream && status === ConnectionStatus.CONNECTED} />

            <audio ref={audioRef} autoPlay playsInline controls={false} className="hidden" />

            <div className="flex items-center justify-center space-x-2 text-gray-400 text-sm break-keep">
                <Volume2 size={16} />
                <span>휴대폰 측면 버튼으로 볼륨을 조절하세요</span>
            </div>

            <div className="flex space-x-3">
                <button
                    onClick={endConnection}
                    className="flex-1 py-3 bg-gray-700 hover:bg-gray-600 text-gray-300 rounded-lg font-semibold transition"
                >
                    연결 끊기
                </button>
                 <button
                    onClick={() => setShowChat(true)}
                    disabled={status !== ConnectionStatus.CONNECTED}
                    className="px-4 bg-gray-700 hover:bg-gray-600 rounded-lg text-white relative transition-colors disabled:opacity-50"
                >
                    <MessageCircle size={24} />
                    {hasUnread && <span className="absolute top-3 right-3 w-3 h-3 bg-red-500 rounded-full border-2 border-gray-800 animate-pulse"></span>}
                </button>
            </div>
        </div>
      )}

      {/* Chat Drawer */}
      {showChat && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm animate-fade-in">
           <div className="bg-gray-800 w-full max-w-lg h-[80vh] rounded-t-2xl shadow-2xl flex flex-col overflow-hidden border-t border-gray-700">
               <div className="flex items-center justify-between p-4 border-b border-gray-700 bg-gray-900/50">
                   <h3 className="font-bold text-white flex items-center">
                       <MessageCircle size={18} className="mr-2 text-purple-400"/>
                       단톡방
                   </h3>
                   <button onClick={() => setShowChat(false)} className="text-gray-400 hover:text-white p-2">
                       <X size={20} />
                   </button>
               </div>
               
               <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gray-900/30">
                   {messages.map((msg, idx) => (
                       <div key={idx} className={`flex flex-col ${msg.senderId === peerId ? 'items-end' : 'items-start'}`}>
                           <span className="text-[10px] text-gray-500 mb-1 px-1">{msg.senderName}</span>
                           <div className={`max-w-[80%] rounded-2xl px-4 py-2 text-sm ${
                               msg.senderId === peerId 
                               ? 'bg-purple-600 text-white rounded-br-none' 
                               : msg.isGuide 
                                 ? 'bg-teal-600 text-white rounded-bl-none'
                                 : 'bg-gray-700 text-gray-200 rounded-bl-none'
                           }`}>
                               {msg.text}
                           </div>
                           <span className="text-[9px] text-gray-600 mt-1 px-1">
                               {new Date(msg.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                           </span>
                       </div>
                   ))}
                   <div ref={messagesEndRef} />
                   {messages.length === 0 && (
                       <div className="text-center text-gray-500 text-sm py-10">
                           대화 내용이 없습니다.<br/>궁금한 점을 물어보세요!
                       </div>
                   )}
               </div>

               <form onSubmit={sendMessage} className="p-4 bg-gray-800 border-t border-gray-700 flex space-x-2">
                   <input
                       type="text"
                       value={newMessage}
                       onChange={(e) => setNewMessage(e.target.value)}
                       placeholder="메시지를 입력하세요..."
                       className="flex-1 bg-gray-900 border border-gray-600 text-white rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-purple-500"
                   />
                   <button 
                       type="submit" 
                       disabled={!newMessage.trim()}
                       className="bg-purple-600 hover:bg-purple-500 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl px-4 flex items-center justify-center font-bold transition-colors"
                   >
                       <Send size={20} />
                   </button>
               </form>
           </div>
        </div>
      )}
    </div>
  );
};

export default TouristView;