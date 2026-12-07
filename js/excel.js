/**
 * @fileoverview 엑셀(XLSX) 내보내기, 양식 다운로드, 업로드 파싱 모듈 (excel.js)
 */
window.TeodExcel = (() => {
  function exportToExcel(rows, sheetName, filename) {
    if (typeof XLSX === 'undefined') { alert('SheetJS 라이브러리가 로드되지 않았습니다.'); return; }
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
    XLSX.writeFile(wb, filename);
  }

  function downloadTemplate(moduleType) {
    const templates = {
      service: {
        filename: 't-eod_응대관리_업로드양식.xlsx', sheet: '응대관리양식',
        sample: [{ '거래처명': '(주)한빛테크놀로지', '연락처': '010-3421-8890', '응대일자': '2026-12-08 10:00', '마감일자': '2026-12-10 17:00', '처리일자': '', '응대채널': '카카오톡', '요청유형': '부가세', '처리상태': '미응대', '응대자': '최세무', '응대내용': '부가세 예정신고 자료 안내', '비고': '샘플' }]
      },
      work: {
        filename: 't-eod_업무정리_업로드양식.xlsx', sheet: '업무정리양식',
        sample: [{ '업무일자': '2026-12-08', '구분': '직접등록', '거래처명': '성수스튜디오 디자인', '업무분류': '결산', '업무제목': '월말 결산 계정과목 대사', '상세내용': '가지급금 및 가수금 정리', '상태': '진행중' }]
      },
      client: {
        filename: 't-eod_거래처관리_업로드양식.xlsx', sheet: '거래처양식',
        sample: [{ '거래처명(필수)': '(주)신규세무고객', '거래주(필수)': '홍길동', '업체연락처': '02-123-4567', '휴대전화': '010-1234-5678', '계좌번호': '1002-123-456789 (우리)', 'Tax_ID': '123-45-67890', '비밀번호': 'tax2026!', '비고': '신규 기장 계약' }]
      }
    };
    const t = templates[moduleType];
    if (t) exportToExcel(t.sample, t.sheet, t.filename);
  }

  function parseExcelFile(file) {
    return new Promise((resolve, reject) => {
      if (typeof XLSX === 'undefined') { reject(new Error('SheetJS 로드 실패')); return; }
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const wb = XLSX.read(new Uint8Array(e.target.result), { type: 'array' });
          resolve(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' }));
        } catch (err) { reject(err); }
      };
      reader.onerror = () => reject(new Error('엑셀 읽기 오류'));
      reader.readAsArrayBuffer(file);
    });
  }

  return { exportToExcel, downloadTemplate, parseExcelFile };
})();
