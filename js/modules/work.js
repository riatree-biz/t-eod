/**
 * @fileoverview 업무정리, 예문 버튼 삽입, 검색 및 기간별 요약 모듈 (SaveWorkList.html)
 */
window.TeodWorkModule = (() => {
  function populateWorkTemplates() {
    const tpls = (TeodStore.getDB().settings && TeodStore.getDB().settings.templates && Array.isArray(TeodStore.getDB().settings.templates.work))
      ? TeodStore.getDB().settings.templates.work
      : [];
    const tplSelect = document.getElementById('wrkTemplateSelect');
    if (tplSelect) {
      tplSelect.innerHTML = `<option value="">-- 자주 쓰는 업무 예문 선택 (${tpls.length}개) --</option>` +
        tpls.map((t) => `<option value="${TeodUI.escapeHtml(t)}">${TeodUI.escapeHtml(t)}</option>`).join('');
    }
  }

  function applyWorkTemplate() {
    const tplSelect = document.getElementById('wrkTemplateSelect');
    if (!tplSelect || !tplSelect.value) return;
    const titleEl = document.getElementById('wrkTitle');
    const detailEl = document.getElementById('wrkDetail');
    if (titleEl && !titleEl.value.trim()) {
      titleEl.value = tplSelect.value;
    } else if (detailEl) {
      detailEl.value = detailEl.value ? `${detailEl.value}\n${tplSelect.value}` : tplSelect.value;
    }
    tplSelect.value = '';
  }

  function init() {
    const today = new Date().toISOString().slice(0, 10);
    document.getElementById('wrkDate').value = today;
    document.getElementById('wrkBaseDate').value = today;

    populateWorkTemplates();
    document.getElementById('wrkTemplateSelect')?.addEventListener('change', applyWorkTemplate);
    document.getElementById('wrkInsertTplBtn')?.addEventListener('click', () => {
      const tplSelect = document.getElementById('wrkTemplateSelect');
      if (!tplSelect.value && tplSelect.options.length > 1) {
        tplSelect.selectedIndex = 1;
      }
      applyWorkTemplate();
    });

    document.getElementById('wrkSearchInput')?.addEventListener('input', renderTable);
    document.getElementById('wrkSearchResetBtn')?.addEventListener('click', () => {
      document.getElementById('wrkSearchInput').value = '';
      renderTable();
    });

    document.getElementById('wrkImportServiceBtn')?.addEventListener('click', async () => {
      const db = TeodStore.getDB();
      const existing = new Set(db.works.map((w) => w.sourceId).filter(Boolean));
      let added = 0;
      db.services.forEach((srv) => {
        if (!existing.has(srv.id)) {
          db.works.unshift({
            id: TeodStore.createId('WRK'), date: (srv.serviceDate || today).slice(0, 10),
            sourceType: '응대연동', sourceId: srv.id, clientName: srv.clientName, category: srv.requestType,
            title: `[응대연동] ${srv.clientName} - ${srv.requestType}`, detail: srv.content,
            status: srv.status === '처리완료' ? '완료' : '진행중', attachments: [...(srv.attachments || [])]
          });
          added++;
        }
      });
      await TeodStore.saveDB(db);
      renderTable();
      alert(added > 0 ? `응대관리에서 ${added}건을 연동했습니다.` : '새로 연동할 데이터가 없습니다.');
    });

    document.querySelectorAll('[data-summary-period]').forEach((btn) => {
      btn.addEventListener('click', () => generateSummary(btn.getAttribute('data-summary-period')));
    });

    document.getElementById('wrkForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const db = TeodStore.getDB();
      const attachments = await TeodUI.readFilesAsAttachments(document.getElementById('wrkFiles').files);
      db.works.unshift({
        id: TeodStore.createId('WRK'), date: document.getElementById('wrkDate').value,
        sourceType: '직접등록', sourceId: '',
        clientName: document.getElementById('wrkClientName').value.trim() || '내부업무',
        category: document.getElementById('wrkCategory').value,
        title: document.getElementById('wrkTitle').value.trim(),
        detail: document.getElementById('wrkDetail').value.trim(),
        status: document.getElementById('wrkStatus').value, attachments
      });
      await TeodStore.saveDB(db);
      e.target.reset();
      document.getElementById('wrkDate').value = today;
      populateWorkTemplates();
      renderTable();
    });

    document.getElementById('wrkExcelTplBtn')?.addEventListener('click', () => TeodExcel.downloadTemplate('work'));
    document.getElementById('wrkExcelExportBtn')?.addEventListener('click', () => {
      const rows = TeodStore.getDB().works.map((w) => ({
        '업무일자': w.date, '구분': w.sourceType, '거래처명': w.clientName,
        '업무분류': w.category, '업무제목': w.title, '상세내용': w.detail, '상태': w.status
      }));
      TeodExcel.exportToExcel(rows, '업무정리', `t-eod_업무정리_${today}.xlsx`);
    });

    const uploadInput = document.getElementById('wrkExcelInput');
    document.getElementById('wrkExcelUploadBtn')?.addEventListener('click', () => uploadInput?.click());
    uploadInput?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const rows = await TeodExcel.parseExcelFile(file);
      const db = TeodStore.getDB();
      rows.forEach((r) => db.works.unshift({
        id: TeodStore.createId('WRK'), date: String(r['업무일자'] || today), sourceType: '직접등록', sourceId: '',
        clientName: String(r['거래처명'] || '내부업무'), category: String(r['업무분류'] || '일반행정'),
        title: String(r['업무제목'] || ''), detail: String(r['상세내용'] || ''), status: String(r['상태'] || '진행중'), attachments: []
      }));
      await TeodStore.saveDB(db);
      renderTable();
      alert(`${rows.length}건 업로드 완료`);
    });

    renderTable();
  }

  function generateSummary(period) {
    const db = TeodStore.getDB();
    const baseStr = document.getElementById('wrkBaseDate').value || new Date().toISOString().slice(0, 10);
    const baseDate = new Date(baseStr);
    const filtered = db.works.filter((w) => {
      if (!w.date) return false;
      if (period === 'daily') return w.date === baseStr;
      if (period === 'monthly') return w.date.slice(0, 7) === baseStr.slice(0, 7);
      const diffDays = (baseDate - new Date(w.date)) / (1000 * 3600 * 24);
      return diffDays >= 0 && diffDays < 7;
    });

    const labelMap = { daily: '일일기록', weekly: '주간(최근 7일)', monthly: '월간' };
    const doneCnt = filtered.filter((f) => f.status === '완료').length;
    let report = `■ [t-eod ${labelMap[period]} 업무 요약 보고] (기준일: ${baseStr})\n• 총 수행 업무: ${filtered.length}건 (완료: ${doneCnt}건 / 진행중: ${filtered.length - doneCnt}건)\n------------------------------------------------------------------\n`;
    report += filtered.length === 0
      ? '해당 기간에 등록된 업무 내역이 없습니다.'
      : filtered.map((w, idx) => `${idx + 1}. [${w.date}] [${w.category}] ${w.clientName} — ${w.title} (${w.status})${w.detail ? `\n   └ 세부내역: ${w.detail}` : ''}`).join('\n');
    document.getElementById('wrkSummaryOutput').textContent = report;
  }

  function renderTable() {
    const db = TeodStore.getDB();
    const keyword = (document.getElementById('wrkSearchInput')?.value || '').trim().toLowerCase();
    const list = db.works.filter((w) => !keyword ||
      (w.title || '').toLowerCase().includes(keyword) ||
      (w.detail || '').toLowerCase().includes(keyword) ||
      (w.clientName || '').toLowerCase().includes(keyword) ||
      (w.category || '').toLowerCase().includes(keyword) ||
      (w.date || '').toLowerCase().includes(keyword)
    );

    document.getElementById('wrkTableBody').innerHTML = list.length === 0
      ? `<tr><td colspan="9" style="text-align:center; color:var(--text-secondary); padding:18px;">검색 조건에 일치하는 업무정리 내역이 없습니다.</td></tr>`
      : list.map((w) => `
      <tr>
        <td>${TeodUI.escapeHtml(w.date)}</td>
        <td><span class="badge ${w.sourceType === '응대연동' ? 'badge-progress' : 'badge-cancel'}">${w.sourceType}</span></td>
        <td><strong>${TeodUI.escapeHtml(w.clientName)}</strong></td>
        <td>${TeodUI.escapeHtml(w.category)}</td>
        <td>${TeodUI.escapeHtml(w.title)}</td>
        <td style="max-width:250px;">${TeodUI.escapeHtml(w.detail)}</td>
        <td><span class="badge ${w.status === '완료' ? 'badge-done' : 'badge-progress'}">${w.status}</span></td>
        <td>${TeodUI.renderAttachmentsHtml(w.attachments) || '-'}</td>
        <td><button type="button" class="btn btn-sm btn-danger" onclick="TeodWorkModule.deleteWork('${w.id}')">삭제</button></td>
      </tr>`).join('');
  }

  async function deleteWork(id) {
    if (!confirm('삭제하시겠습니까?')) return;
    const db = TeodStore.getDB();
    db.works = db.works.filter((w) => w.id !== id);
    await TeodStore.saveDB(db);
    renderTable();
  }

  return { init, deleteWork };
})();
