/**
 * @fileoverview JSON 기반 Push & Pull 및 로컬 PC 실시간 저장소 모듈 (store.js)
 */
window.TeodStore = (() => {
  const STORAGE_KEY = 't_eod_database_v1';
  const LOCAL_DB_FILENAME = 't-eod-db.json';
  /** @type {FileSystemDirectoryHandle|null} */
  let directoryHandle = null;

  /** @type {TeodDatabase} */
  const DEFAULT_DB = {
    meta: { appName: 't-eod', version: '1.1.0', updatedAt: '2026-12-08 09:00' },
    settings: {
      securityEnabled: true, accessPassword: '1234', maskingEnabled: true,
      theme: 'light', dateTimeFormat: 'datetime',
      templates: {
        service: [
          '부가세 신고 자료(매입/매출 세금계산서) 요청 안내드립니다.',
          '원천세 신고 및 납부서 전달 완료하였습니다.',
          '급여대장 확인 후 4대보험 취득/상실 신고 처리 완료.',
          '법인세 결산 관련 가지급금 및 가수금 내역 확인 요청.',
          '증빙자료(영수증/카드내역) 누락분 추가 제출 요청.'
        ],
        work: [
          '일간 거래처 세무 문의 응대 및 증빙 검토 완료',
          '원천징수이행상황신고서 작성 및 홈택스 전자신고 마감',
          '분기별 부가가치세 예정/확정 신고 자료 취합 및 검토',
          '월말 결산 분개 점검 및 거래처별 미수금/증빙 현황 정리'
        ]
      }
    },
    clients: [
      { id: 'CLI-1001', name: '(주)한빛테크놀로지', owner: '김정훈', phone: '02-554-8821', mobile: '010-3421-8890', account: '110-482-991023 (신한)', taxId: '120-87-65432', taxPw: 'hanbit2026!', note: '매월 5일 급여대장 수령 / 법인세 3월 결산', attachments: [], createdAt: '2026-12-01 10:00' },
      { id: 'CLI-1002', name: '성수스튜디오 디자인', owner: '이서연', phone: '02-468-1120', mobile: '010-8912-3304', account: '3333-09-2817461 (카카오)', taxId: '206-29-44109', taxPw: 'seongsu#99', note: '프리랜서 사업소득(3.3%) 매월 다수 발생', attachments: [], createdAt: '2026-12-02 14:20' },
      { id: 'CLI-1003', name: '강동메디컬의원', owner: '박민수', phone: '02-485-7575', mobile: '010-5102-7575', account: '041-29104-22-019 (기업)', taxId: '212-91-80312', taxPw: 'medi7575*', note: '면세사업장 현황신고 대상 / 비급여 매출 확인 필수', attachments: [], createdAt: '2026-12-03 11:15' }
    ],
    services: [
      { id: 'SRV-2001', clientId: 'CLI-1001', clientName: '(주)한빛테크놀로지', contact: '010-3421-8890', serviceDate: '2026-12-08 09:30', dueDate: '2026-12-10 17:00', completedDate: '', channel: '카카오톡', requestType: '급여·퇴직원천세', status: '처리중', staff: '최세무', content: '11월 귀속 급여대장 반영 및 중도퇴사자 연말정산 정산내역 확인 요청', note: '12월 10일 원천세 신고 마감 전 확정 필요', attachments: [] },
      { id: 'SRV-2002', clientId: 'CLI-1002', clientName: '성수스튜디오 디자인', contact: '010-8912-3304', serviceDate: '2026-12-07 15:10', dueDate: '2026-12-08 18:00', completedDate: '2026-12-08 10:15', channel: '이메일', requestType: '세금계산서', status: '처리완료', staff: '최세무', content: '외주 용역비 전자세금계산서 수정발급(착오에 의한 이중발급 취소) 안내', note: '홈택스 수정발급 완료 확인서 발송함', attachments: [] },
      { id: 'SRV-2003', clientId: 'CLI-1003', clientName: '강동메디컬의원', contact: '010-5102-7575', serviceDate: '2026-12-08 11:00', dueDate: '2026-12-12 16:00', completedDate: '', channel: '전화', "requestType": '결산', status: '미응대', staff: '김대리', content: '의료기기 리스료 비용처리 및 감가상각 한도 문의', note: '오후 3시 재통화 예정', attachments: [] }
    ],
    works: [
      { id: 'WRK-3001', date: '2026-12-08', sourceType: '응대연동', sourceId: 'SRV-2002', clientName: '성수스튜디오 디자인', category: '세금계산서', title: '수정세금계산서 발행 검토 및 홈택스 전송 확인', detail: '이중발급분 마이너스 수정세금계산서 발급 처리 및 거래처 메일 회신 완료', status: '완료', attachments: [] },
      { id: 'WRK-3002', date: '2026-12-08', sourceType: '직접등록', sourceId: '', clientName: '(주)한빛테크놀로지', category: '원천세', title: '11월 귀속 원천징수이행상황신고서 가집계', detail: '근로소득 및 사업소득 원천징수세액 대조 완료, 납부서 초안 생성', status: '진행중', attachments: [] }
    ],
    checklists: [
      { id: 'CHK-4001', date: '2026-12-08', title: '전 거래처 홈택스 매입/매출 전자세금계산서 스크래핑 점검', priority: '높음', completed: true, note: '오전 9시 기준 수집 완료', attachments: [] },
      { id: 'CHK-4002', date: '2026-12-08', title: '12월 10일 원천세 신고 대상 거래처 급여자료 미제출 독촉', priority: '긴급', completed: false, note: '(주)한빛테크놀로지 오후 중 회신 예정', attachments: [] },
      { id: 'CHK-4003', date: '2026-12-08', title: '일일 마감 전 로컬 data 폴더 JSON Push 백업 확인', priority: '보통', completed: false, note: '', attachments: [] }
    ]
  };

  function getDB() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      saveDB(DEFAULT_DB, false);
      return JSON.parse(JSON.stringify(DEFAULT_DB));
    }
    try {
      const parsed = JSON.parse(raw);
      const mergedTemplates = {
        service: (parsed.settings && Array.isArray(parsed.settings.templates?.service) && parsed.settings.templates.service.length > 0)
          ? parsed.settings.templates.service
          : DEFAULT_DB.settings.templates.service,
        work: (parsed.settings && Array.isArray(parsed.settings.templates?.work) && parsed.settings.templates.work.length > 0)
          ? parsed.settings.templates.work
          : DEFAULT_DB.settings.templates.work
      };
      return {
        ...DEFAULT_DB,
        ...parsed,
        clients: Array.isArray(parsed.clients) && parsed.clients.length > 0 ? parsed.clients : DEFAULT_DB.clients,
        services: Array.isArray(parsed.services) ? parsed.services : DEFAULT_DB.services,
        works: Array.isArray(parsed.works) ? parsed.works : DEFAULT_DB.works,
        checklists: Array.isArray(parsed.checklists) ? parsed.checklists : DEFAULT_DB.checklists,
        settings: {
          ...DEFAULT_DB.settings,
          ...(parsed.settings || {}),
          templates: mergedTemplates
        }
      };
    } catch (_) {
      return JSON.parse(JSON.stringify(DEFAULT_DB));
    }
  }

  async function saveDB(db, syncLocalDir = true) {
    db.meta = db.meta || { appName: 't-eod', version: '1.1.0', updatedAt: '' };
    db.meta.updatedAt = getFormattedNow('datetime');
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));

    if (syncLocalDir && directoryHandle) {
      try {
        const fileHandle = await directoryHandle.getFileHandle(LOCAL_DB_FILENAME, { create: true });
        const writable = await fileHandle.createWritable();
        await writable.write(JSON.stringify(db, null, 2));
        await writable.close();
        updateSyncIndicator(true, '로컬 data 폴더 실시간 저장됨');
      } catch (err) {
        updateSyncIndicator(false, '폴더 재연결 필요');
      }
    }
  }

  async function connectLocalDirectory() {
    if (!window.showDirectoryPicker) {
      alert('현재 브라우저 환경에서는 폴더 직접 연결 API를 지원하지 않습니다. 상단의 [JSON Pull] 및 [JSON Push] 버튼을 이용하세요.');
      return false;
    }
    try {
      directoryHandle = await window.showDirectoryPicker({ mode: 'readwrite' });
      try {
        const existingFile = await directoryHandle.getFileHandle(LOCAL_DB_FILENAME);
        const file = await existingFile.getFile();
        const loaded = JSON.parse(await file.text());
        localStorage.setItem(STORAGE_KEY, JSON.stringify(loaded));
        updateSyncIndicator(true, `${directoryHandle.name}/${LOCAL_DB_FILENAME} 연동됨`);
        return true;
      } catch (_) {
        await saveDB(getDB(), true);
        updateSyncIndicator(true, `${directoryHandle.name}/${LOCAL_DB_FILENAME} 생성됨`);
        return true;
      }
    } catch (_) {
      return false;
    }
  }

  function pushJsonFile(customFilename) {
    const db = getDB();
    const stamp = new Date().toISOString().slice(0, 10);
    const filename = customFilename || `t-eod_backup_${stamp}.json`;
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function pullJsonFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          const parsed = JSON.parse(String(e.target?.result || '{}'));
          if (!parsed.clients || !parsed.services) throw new Error('올바른 t-eod JSON 구조가 아닙니다.');
          await saveDB(parsed, true);
          resolve(parsed);
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = () => reject(new Error('파일 읽기 오류'));
      reader.readAsText(file, 'utf-8');
    });
  }

  function getFormattedNow(forceMode) {
    const mode = forceMode || getDB().settings.dateTimeFormat || 'datetime';
    const now = new Date();
    const yyyy = String(now.getFullYear());
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    if (mode === 'date') return `${yyyy}-${mm}-${dd}`;
    const hh = String(now.getHours()).padStart(2, '0');
    const mi = String(now.getMinutes()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd} ${hh}:${mi}`;
  }

  function updateSyncIndicator(connected, label) {
    const dot = document.getElementById('syncDot');
    const text = document.getElementById('syncLabel');
    if (dot) dot.classList.toggle('connected', connected);
    if (text) text.textContent = label;
  }

  function createId(prefix) {
    return `${prefix}-${Date.now().toString().slice(-6)}${Math.floor(Math.random() * 90 + 10)}`;
  }

  return { getDB, saveDB, connectLocalDirectory, pushJsonFile, pullJsonFile, getFormattedNow, createId };
})();
