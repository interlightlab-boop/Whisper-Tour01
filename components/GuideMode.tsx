import React, { useEffect, useState, useRef } from 'react';
import { Mic, MicOff, Users, Copy, Share2, Radio, AlertCircle, Wifi, ShieldCheck, Globe, MessageCircle, Send, X } from 'lucide-react';
import { ConnectionStatus, PeerServerConfig, ChatMessage } from '../types';
import Visualizer from './Visualizer';

// Accessing the global Peer object loaded via script tag
declare const Peer: any;

interface GuideModeProps {
  onBack: () => void;
  serverConfig: PeerServerConfig;
}

const GuideMode: React.FC<GuideModeProps> = ({ onBack, serverConfig }) => {
  const [peerId, setPeerId] = useState<string>('');
  const [status, setStatus] = useState<ConnectionStatus>(ConnectionStatus.DISCONNECTED);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [connectionCount, setConnectionCount] = useState(0);
  
  // Chat State
  const [showChat, setShowChat] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [hasUnread, setHasUnread] = useState(false);
  
  const peerRef = useRef<any>(null);
  const connectionsRef = useRef<any[]>([]); // Store all data connections
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Initialize Peer
    const initPeer = async () => {
      try {
        setStatus(ConnectionStatus.CONNECTING);
        
        // Configure Peer options
        let peerOptions: any = {};
        if (serverConfig.useCustom) {
            peerOptions = {
                host: serverConfig.host,
                port: Number(serverConfig.port),
                path: serverConfig.path,
                secure: serverConfig.secure,
                debug: 2
            };
        } else {
            peerOptions = { debug: 2 };
        }

        const peer = new Peer(undefined, peerOptions);

        peer.on('open', (id: string) => {
          console.log('My peer ID is: ' + id);
          setPeerId(id);
          setStatus(ConnectionStatus.CONNECTED);
          startMicrophone();
        });

        // Handle incoming connections (Data & Media)
        peer.on('connection', (conn: any) => {
           console.log("New data connection:", conn.peer);
           
           conn.on('open', () => {
               connectionsRef.current.push(conn);
           });

           conn.on('data', (data: any) => {
               if (data && data.type === 'CHAT') {
                   handleIncomingMessage(data.payload);
               }
           });

           conn.on('close', () => {
               connectionsRef.current = connectionsRef.current.filter(c => c.peer !== conn.peer);
           });
        });

        peer.on('call', (call: any) => {
           if (stream) call.answer(stream);
           setConnectionCount(prev => prev + 1);
           call.on('close', () => setConnectionCount(prev => Math.max(0, prev - 1)));
        });

        peer.on('error', (err: any) => {
          console.error("Peer Error:", err);
          setStatus(ConnectionStatus.ERROR);
        });
        
        peer.on('disconnected', () => {
             setStatus(ConnectionStatus.RECONNECTING);
             peer.reconnect();
        });

        peerRef.current = peer;
      } catch (err) {
        console.error("Init Error:", err);
        setStatus(ConnectionStatus.ERROR);
      }
    };

    initPeer();

    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
      if (peerRef.current) {
        peerRef.current.destroy();
      }
      connectionsRef.current = [];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serverConfig]);

  // Handle incoming connections (Media logic moved to peer.on('call') above)
  useEffect(() => {
    if (showChat) {
        scrollToBottom();
        setHasUnread(false);
    }
  }, [messages, showChat]);

  const scrollToBottom = () => {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const startMicrophone = async () => {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      setStream(mediaStream);
    } catch (err) {
      console.error("Mic denied", err);
      alert("마이크 사용 권한이 필요합니다. 설정에서 허용해주세요. (HTTPS 또는 localhost 환경 필요)");
    }
  };

  const toggleMute = () => {
    if (stream) {
      stream.getAudioTracks().forEach(track => {
        track.enabled = !track.enabled;
      });
      setIsMuted(!isMuted);
    }
  };

  // Chat Logic
  const handleIncomingMessage = (msg: ChatMessage) => {
      setMessages(prev => [...prev, msg]);
      if (!showChat) setHasUnread(true);
      
      // RELAY logic: Broadcast to everyone else
      broadcastMessage(msg);
  };

  const sendMessage = (e?: React.FormEvent) => {
      e?.preventDefault();
      if (!newMessage.trim()) return;

      const msg: ChatMessage = {
          id: Date.now().toString(),
          senderId: peerId,
          senderName: '가이드 (나)',
          text: newMessage.trim(),
          timestamp: Date.now(),
          isGuide: true
      };

      setMessages(prev => [...prev, msg]);
      setNewMessage('');
      broadcastMessage(msg);
  };

  const broadcastMessage = (msg: ChatMessage) => {
      connectionsRef.current.forEach(conn => {
          if (conn.open) {
              // Ensure we don't echo back to sender if it was a relay
              // But for simplicity in relay, we just send to everyone, client logic handles dedup if needed. 
              // Actually, simply sending to all is fine as long as clients don't duplicate.
              // Better: Modify senderName for relay if needed, but msg has senderId.
              
              // Only modify name if I am sending, otherwise pass through
              conn.send({ type: 'CHAT', payload: msg });
          }
      });
  };

  const getShareUrl = () => {
    const baseUrl = window.location.origin + window.location.pathname;
    return `${baseUrl}?join=${peerId}`;
  };

  const copyLink = () => {
    navigator.clipboard.writeText(getShareUrl());
    alert("초대 링크가 복사되었습니다! 여행객에게 공유하세요.");
  };

  const shareLink = async () => {
    const url = getShareUrl();
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Whisper Tour 가이드 방송',
          text: '가이드의 방송을 들으려면 링크를 클릭하세요:',
          url: url
        });
      } catch (err) {
        console.log('Error sharing', err);
      }
    } else {
      copyLink();
    }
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
              status === ConnectionStatus.ERROR ? 'bg-red-500' : 'bg-yellow-500'
          }`} />
          <span className="text-xs font-mono uppercase tracking-wider">
            {status === ConnectionStatus.CONNECTED ? '연결됨' : 
             status === ConnectionStatus.RECONNECTING ? '재접속 중' :
             status === ConnectionStatus.ERROR ? '연결 오류' : '서버 연결 중'}
          </span>
        </div>
      </div>

      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-teal-400">
          가이드 송신기
        </h2>
        {serverConfig.useCustom ? (
             <div className="flex items-center justify-center space-x-2 text-green-400 bg-green-900/20 py-1.5 px-4 rounded-full mx-auto w-fit">
                 <ShieldCheck size={14} />
                 <span className="text-xs font-bold">안전한 로컬 모드 (고음질)</span>
             </div>
        ) : (
             <div className="flex items-center justify-center space-x-2 text-gray-400 bg-gray-800 py-1.5 px-4 rounded-full mx-auto w-fit">
                 <Globe size={14} />
                 <span className="text-xs font-bold">인터넷 모드 (신호 주의)</span>
             </div>
        )}
      </div>

      {status === ConnectionStatus.ERROR && (
         <div className="bg-red-900/20 border border-red-500/30 p-4 rounded-xl text-sm text-red-200 flex items-start">
            <AlertCircle className="w-5 h-5 mr-2 flex-shrink-0" />
            <div>
                <p className="font-bold mb-1">연결할 수 없습니다.</p>
                {serverConfig.useCustom ? (
                    <span>로컬 서버 IP({serverConfig.host})와 포트({serverConfig.port})가 정확한지, 노트북에서 서버가 켜져있는지 확인하세요.</span>
                ) : (
                    <span>인터넷 연결을 확인하세요. 오프라인 환경이라면 설정에서 로컬 서버를 구성해야 합니다.</span>
                )}
            </div>
         </div>
      )}
      
      {status === ConnectionStatus.RECONNECTING && (
         <div className="bg-orange-900/20 border border-orange-500/30 p-4 rounded-xl text-sm text-orange-200 flex items-start">
            <Wifi size={20} className="w-5 h-5 mr-2 flex-shrink-0 animate-pulse" />
            <div>
                <p className="font-bold mb-1">서버 연결이 불안정합니다.</p>
                <span>잠시만 기다려주세요. 자동으로 재연결을 시도하고 있습니다.</span>
            </div>
         </div>
      )}

      {/* Room ID Card */}
      <div className="bg-gray-800/50 rounded-xl p-6 border border-gray-700 flex flex-col items-center space-y-4 shadow-lg">
        <div className="text-xs text-gray-500 uppercase tracking-widest font-bold">초대 링크</div>
        {peerId ? (
          <div className="w-full">
            <div className="bg-gray-900/80 p-3 rounded-lg text-gray-400 text-xs font-mono truncate mb-4 text-center border border-gray-700">
               {getShareUrl()}
            </div>
            <div className="flex space-x-3 justify-center">
                <button onClick={copyLink} className="flex-1 flex items-center justify-center space-x-2 px-4 py-3 bg-gray-700 hover:bg-gray-600 rounded-lg transition text-sm text-gray-200 font-bold">
                    <Copy size={16} />
                    <span>링크 복사</span>
                </button>
                <button onClick={shareLink} className="flex-1 flex items-center justify-center space-x-2 px-4 py-3 bg-blue-600 hover:bg-blue-500 rounded-lg transition text-sm text-white font-bold shadow-lg shadow-blue-900/20">
                    <Share2 size={16} />
                    <span>링크 보내기</span>
                </button>
            </div>
          </div>
        ) : (
          <div className="animate-pulse h-20 w-full bg-gray-700 rounded-lg flex items-center justify-center text-gray-600 text-sm">
             {status === ConnectionStatus.ERROR ? 'ID 생성 실패' : 'ID 생성 중...'}
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="bg-gray-800 rounded-xl p-6 border border-gray-700 space-y-6">
        <div className="flex justify-between items-center">
            <div className="flex items-center space-x-2 text-gray-300">
                <Users size={20} className="text-blue-400" />
                <span className="font-semibold text-sm">{connectionCount}명 청취 중</span>
            </div>
            {isMuted ? (
                <span className="text-red-400 text-sm font-bold flex items-center"><AlertCircle size={14} className="mr-1"/> 마이크 꺼짐</span>
            ) : (
                 <span className="text-green-400 text-sm font-bold flex items-center"><Radio size={14} className="mr-1 animate-pulse"/> 방송 중</span>
            )}
        </div>

        <Visualizer stream={stream} isActive={!isMuted} />

        <div className="flex space-x-3">
             <button
              onClick={toggleMute}
              disabled={status !== ConnectionStatus.CONNECTED}
              className={`flex-1 py-4 rounded-xl font-bold text-lg flex items-center justify-center space-x-3 transition-all duration-200 transform active:scale-95 shadow-lg ${
                isMuted 
                  ? 'bg-red-500/10 text-red-500 border border-red-500/50 hover:bg-red-500/20' 
                  : status === ConnectionStatus.CONNECTED 
                    ? 'bg-teal-500 hover:bg-teal-400 text-gray-900'
                    : 'bg-gray-600 text-gray-400 cursor-not-allowed'
              }`}
            >
              {isMuted ? <MicOff size={24} /> : <Mic size={24} />}
              <span>{isMuted ? '다시 시작' : '방송 중'}</span>
            </button>

            <button
              onClick={() => setShowChat(true)}
              className="px-4 bg-gray-700 hover:bg-gray-600 rounded-xl text-white relative transition-colors"
            >
              <MessageCircle size={24} />
              {hasUnread && <span className="absolute top-3 right-3 w-3 h-3 bg-red-500 rounded-full border-2 border-gray-800 animate-pulse"></span>}
            </button>
        </div>
      </div>

      {/* Chat Drawer */}
      {showChat && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm animate-fade-in">
           <div className="bg-gray-800 w-full max-w-lg h-[80vh] rounded-t-2xl shadow-2xl flex flex-col overflow-hidden border-t border-gray-700">
               <div className="flex items-center justify-between p-4 border-b border-gray-700 bg-gray-900/50">
                   <h3 className="font-bold text-white flex items-center">
                       <MessageCircle size={18} className="mr-2 text-blue-400"/>
                       단톡방 ({connectionCount}명)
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
                               msg.isGuide 
                               ? 'bg-teal-600 text-white rounded-br-none' 
                               : msg.senderId === peerId 
                                 ? 'bg-blue-600 text-white rounded-br-none'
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
                           대화 내용이 없습니다.<br/>메시지를 보내보세요!
                       </div>
                   )}
               </div>

               <form onSubmit={sendMessage} className="p-4 bg-gray-800 border-t border-gray-700 flex space-x-2">
                   <input
                       type="text"
                       value={newMessage}
                       onChange={(e) => setNewMessage(e.target.value)}
                       placeholder="메시지를 입력하세요..."
                       className="flex-1 bg-gray-900 border border-gray-600 text-white rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-teal-500"
                   />
                   <button 
                       type="submit" 
                       disabled={!newMessage.trim()}
                       className="bg-teal-500 hover:bg-teal-400 disabled:opacity-50 disabled:cursor-not-allowed text-gray-900 rounded-xl px-4 flex items-center justify-center font-bold transition-colors"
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

export default GuideMode;