/**
 * 오프라인 모드 서버 실행 스크립트
 * 
 * 실행 방법:
 * 1. 터미널을 엽니다.
 * 2. 'npm install peer' 명령어로 peer 패키지를 설치합니다. (최초 1회)
 * 3. 'node offline-server.js' 명령어로 이 파일을 실행합니다.
 */

const { PeerServer } = require('peer');
const os = require('os');

// 1. 서버 설정 (기본값)
const PORT = 9000;
const PATH = '/myapp';

// 2. PeerServer 실행
const peerServer = PeerServer({
  port: PORT,
  path: PATH,
  allow_discovery: true,
  proxied: true // 로컬 환경에서 안정성 확보
});

// 3. 내 노트북의 IP 주소 찾기 (자동 감지)
function getLocalIp() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      // IPv4이고, 내부망 주소이며, localhost(127.0.0.1)가 아닌 것을 찾음
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return 'localhost';
}

const myIp = getLocalIp();

console.log('\n==================================================');
console.log('📡 Whisper Tour 오프라인 서버가 시작되었습니다!');
console.log('==================================================');
console.log(`\n1. 모든 스마트폰을 같은 와이파이에 연결하세요.`);
console.log(`2. 앱 우측 상단 [설정] 버튼을 누르세요.`);
console.log(`3. [로컬 서버 사용]을 켜고 아래 IP를 입력하세요:\n`);
console.log(`   👉  ${myIp}`);
console.log(`\n==================================================\n`);
console.log(`(서버 종료하려면 Ctrl+C를 누르세요)`);
