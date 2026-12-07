# t-eod (Tax End-Of-Day CRM & Work Management)

세련되고 계산적인 인터페이스의 세무 관련 업무관리 웹 애플리케이션입니다.
별도의 백엔드 없이 **Local PC(File System Access API + LocalStorage)** 및 **GitHub Pages** 환경에서 동작하도록 설계되었습니다.

## 실행 및 사용 방법
1. **로컬 PC 실행**: `index.html`을 Chrome 또는 Edge 브라우저로 엽니다.
2. **초기 접속 비밀번호**: `1234` (`SaveSatting.html`에서 변경 및 보안 ON/OFF 가능)
3. **실시간 JSON 저장 (Push & Pull)**:
   - 상단 헤더의 **[📁 data폴더 연결]** 버튼을 누르면 PC의 `t-eod/data` 폴더를 지정하여 변경 즉시 `t-eod-db.json`에 실시간 자동 저장됩니다.
   - **[⬇️ JSON Pull]** / **[⬆️ JSON Push]** 버튼으로 어디서든 JSON 파일을 불러오거나 백업할 수 있습니다.
