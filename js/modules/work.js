/**
 * @fileoverview 업무정리, 예문 삽입, 검색, 기간별 요약 및 직접등록 CRUD 모듈
 */
window.TeodWorkModule = (() => {

  const $ = (id) => document.getElementById(id);
  const todayLocal = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  };

  function populateWorkTemplates() {
    const settings = TeodStore.getDB().settings || {};
    const tpls = Array.isArray(settings.templates?.work) ? settings.templates.work : [];
    const tplSelect = $('wrkTemplateSelect');
    if (!tplSelect) return;
    tplSelect.innerHTML = `<option value="">-- 자주 쓰는 업무 예문 선택 (${tpls.length}개) --</option>` +
      tpls.map((t) => `<option value="${TeodUI.escapeHtml(t)}">${TeodUI.escapeHtml(t)}</option>`).join('');
  }

  function applyWorkTemplate() {
    const tplSelect = $('wrkTemplateSelect');
    if (!tplSelect?.value) return;
    const titleEl = $('wrkTitle');
    const detailEl = $('wrkDetail');
    if (titleEl && !titleEl.value.trim()) titleEl.value = tplSelect.value;
    else if (detailEl) detailEl.value = detailEl.value ? `${detailEl.value}\n${tplSelect.value}` : tplSelect.value;
    tplSelect.value = '';
  }

  function init() {
    const today = todayLocal();
    $('wrkDate').value = today;
    $('wrkBaseDate').value = today;

    populateWorkTemplates();
    $('wrkTemplateSelect')?.addEventListener('change', applyWorkTemplate);
    $('wrkInsertTplBtn')?.addEventListener('click', () => {
      const tplSelect = $('wrkTemplateSelect');
      if (!tplSelect.value && tplSelect.options.length > 1) tplSelect.selectedIndex = 1;
      applyWorkTemplate();
    });

    $('wrkSearchInput')?.addEventListener('input', renderTable);
    $('wrkSearchResetBtn')?.addEventListener('click', () => {
      $('wrkSearchInput').value = '';
      renderTable();
    });

    // 위임 이벤트를 사용하여 직접등록 레코드에 수정/삭제 동작을 연결한다.
    $('wrkTableBody')?.addEventListener('click', (event) => {
      const button = event.target.closest('button[data-action][data-id]');
      if (!button) return;
      const { action, id } = button.dataset;
      if (action === 'edit') editWork(id);
      if (action === 'delete') deleteWork(id);
    });
    $('wrkEditCloseBtn')?.addEventListener('click', closeEditModal);
    $('wrkEditCancelBtn')?.addEventListener('click', closeEditModal);
    $('wrkEditModal')?.addEventListener('click', (event) => {
      if (event.target === $('wrkEditModal')) closeEditModal();
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && $('wrkEditModal')?.classList.contains('open')) closeEditModal();
    });
    $('wrkEditForm')?.addEventListener('submit', saveEditedWork);

    $('wrkImportServiceBtn')?.addEventListener('click', async () => {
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
          existing.add(srv.id);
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

    $('wrkForm')?.addEventListener('submit', async (event) => {
      event.preventDefault();
      const form = $('wrkForm');
      if (!form.reportValidity()) return;
      const db = TeodStore.getDB();
      const attachments = await TeodUI.readFilesAsAttachments($('wrkFiles').files);
      db.works.unshift({
        id: TeodStore.createId('WRK'), date: $('wrkDate').value,
        sourceType: '직접등록', sourceId: '',
        clientName: $('wrkClientName').value.trim() || '내부업무',
        category: $('wrkCategory').value,
        title: $('wrkTitle').value.trim(),
        detail: $('wrkDetail').value.trim(),
        status: $('wrkStatus').value, attachments
      });
      await TeodStore.saveDB(db);
      form.reset();
      $('wrkDate').value = today;
      populateWorkTemplates();
      renderTable();
      alert('업무가 등록되었습니다.');
    });

    $('wrkExcelTplBtn')?.addEventListener('click', () => TeodExcel.downloadTemplate('work'));
    $('wrkExcelExportBtn')?.addEventListener('click', () => {
      const rows = TeodStore.getDB().works.map((w) => ({
        '업무일자': w.date, '구분': w.sourceType, '거래처명': w.clientName,
        '업무분류': w.category, '업무제목': w.title, '상세내용': w.detail, '상태': w.status
      }));
      TeodExcel.exportToExcel(rows, '업무정리', `t-eod_업무정리_${today}.xlsx`);
    });

    const uploadInput = $('wrkExcelInput');
    $('wrkExcelUploadBtn')?.addEventListener('click', () => uploadInput?.click());
    uploadInput?.addEventListener('change', async (event) => {
      const file = event.target.files?.[0];
      if (!file) return;
      try {
        const rows = await TeodExcel.parseExcelFile(file);
        const db = TeodStore.getDB();
        rows.forEach((row) => db.works.unshift({
          id: TeodStore.createId('WRK'), date: String(row['업무일자'] || today), sourceType: '직접등록', sourceId: '',
          clientName: String(row['거래처명'] || '내부업무'), category: String(row['업무분류'] || '일반행정'),
          title: String(row['업무제목'] || ''), detail: String(row['상세내용'] || ''),
          status: String(row['상태'] || '진행중'), attachments: []
        }));
        await TeodStore.saveDB(db);
        renderTable();
        alert(`${rows.length}건 업로드 완료`);
      } catch (error) {
        alert(`엑셀 업로드 실패: ${error.message}`);
      } finally {
        uploadInput.value = '';
      }
    });

    renderTable();
  }

  function editWork(id) {
    const work = TeodStore.getDB().works.find((item) => item.id === id);
    if (!work) {
      alert('수정할 업무를 찾을 수 없습니다.');
      return;
    }
    if (work.sourceType && work.sourceType !== '직접등록') {
      alert('응대관리에서 연동된 업무는 이 화면에서 수정할 수 없습니다.');
      return;
    }

    $('wrkEditModal').dataset.editingId = work.id;
    $('wrkEditDate').value = work.date || todayLocal();
    $('wrkEditClientName').value = work.clientName === '내부업무' ? '' : (work.clientName || '');
    $('wrkEditCategory').value = work.category || '일반행정';
    $('wrkEditStatus').value = work.status || '진행중';
    $('wrkEditTitle').value = work.title || '';
    $('wrkEditDetail').value = work.detail || '';
    $('wrkEditFiles').value = '';
    $('wrkEditAttachmentHint').textContent = `기존 첨부파일 ${work.attachments?.length || 0}개는 유지됩니다. 새 파일은 기존 첨부에 추가됩니다.`;
    $('wrkEditModal').classList.add('open');
    $('wrkEditModal').setAttribute('aria-hidden', 'false');
    setTimeout(() => $('wrkEditTitle').focus(), 0);
  }

  function closeEditModal() {
    const modal = $('wrkEditModal');
    if (!modal) return;
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    delete modal.dataset.editingId;
    $('wrkEditForm')?.reset();
  }

  async function saveEditedWork(event) {
    event.preventDefault();
    const form = $('wrkEditForm');
    if (!form.reportValidity()) return;

    const db = TeodStore.getDB();
    const id = $('wrkEditModal').dataset.editingId;
    // 목록 렌더링과 무관하게 폼이 열려 있는 동안 대상 ID를 모달에 보관한다.
    const workIndex = db.works.findIndex((item) => item.id === id);
    if (workIndex < 0) {
      alert('수정할 업무를 찾을 수 없습니다. 목록을 새로고침한 뒤 다시 시도해 주세요.');
      closeEditModal();
      return;
    }
    const current = db.works[workIndex];
    if (current.sourceType && current.sourceType !== '직접등록') {
      alert('응대관리 연동 데이터는 수정할 수 없습니다.');
      closeEditModal();
      return;
    }

    const addedFiles = await TeodUI.readFilesAsAttachments($('wrkEditFiles').files);
    db.works[workIndex] = {
      ...current,
      date: $('wrkEditDate').value,
      clientName: $('wrkEditClientName').value.trim() || '내부업무',
      category: $('wrkEditCategory').value,
      status: $('wrkEditStatus').value,
      title: $('wrkEditTitle').value.trim(),
      detail: $('wrkEditDetail').value.trim(),
      id: current.id,
      sourceType: current.sourceType || '직접등록',
      sourceId: current.sourceId || '',
      attachments: [...(current.attachments || []), ...addedFiles]
    };
    await TeodStore.saveDB(db);
    closeEditModal();
    renderTable();
    alert('직접 등록한 업무가 수정되었습니다.');
  }

  function generateSummary(period) {
    const db = TeodStore.getDB();
    const baseStr = $('wrkBaseDate').value || todayLocal();
    const baseDate = new Date(`${baseStr}T00:00:00`);
    const filtered = db.works.filter((work) => {
      if (!work.date) return false;
      if (period === 'daily') return work.date === baseStr;
      if (period === 'monthly') return work.date.slice(0, 7) === baseStr.slice(0, 7);
      const diffDays = (baseDate - new Date(`${work.date}T00:00:00`)) / (1000 * 3600 * 24);
      return diffDays >= 0 && diffDays < 7;
    });

    const labelMap = { daily: '일일기록', weekly: '주간(최근 7일)', monthly: '월간' };
    const doneCnt = filtered.filter((item) => item.status === '완료').length;
    let report = `■ [t-eod ${labelMap[period]} 업무 요약 보고] (기준일: ${baseStr})\n• 총 수행 업무: ${filtered.length}건 (완료: ${doneCnt}건 / 진행중: ${filtered.length - doneCnt}건)\n------------------------------------------------------------------\n`;
    report += filtered.length === 0
      ? '해당 기간에 등록된 업무 내역이 없습니다.'
      : filtered.map((work, index) => `${index + 1}. [${work.date}] [${work.category}] ${work.clientName} — ${work.title} (${work.status})${work.detail ? `\n   └ 세부내역: ${work.detail}` : ''}`).join('\n');
    $('wrkSummaryOutput').textContent = report;
  }

  function renderTable() {
    const db = TeodStore.getDB();
    const keyword = ($('wrkSearchInput')?.value || '').trim().toLowerCase();
    const list = db.works.filter((work) => !keyword ||
      [work.title, work.detail, work.clientName, work.category, work.date, work.sourceType, work.status]
        .some((value) => String(value || '').toLowerCase().includes(keyword))
    );

    $('wrkTableBody').innerHTML = list.length === 0
      ? `<tr><td colspan="9" style="text-align:center; color:var(--text-secondary); padding:18px;">검색 조건에 일치하는 업무정리 내역이 없습니다.</td></tr>`
      : list.map((work) => {
        const isManual = work.sourceType === '직접등록' || !work.sourceType;
        const id = TeodUI.escapeHtml(work.id);
        const sourceLabel = work.sourceType || '직접등록';
        return `
          <tr>
            <td>${TeodUI.escapeHtml(work.date)}</td>
            <td><span class="badge ${isManual ? 'badge-cancel' : 'badge-progress'}">${TeodUI.escapeHtml(sourceLabel)}</span></td>
            <td><strong>${TeodUI.escapeHtml(work.clientName)}</strong></td>
            <td>${TeodUI.escapeHtml(work.category)}</td>
            <td>${TeodUI.escapeHtml(work.title)}</td>
            <td style="max-width:250px;">${TeodUI.escapeHtml(work.detail)}</td>
            <td><span class="badge ${work.status === '완료' ? 'badge-done' : 'badge-progress'}">${TeodUI.escapeHtml(work.status)}</span></td>
            <td>${TeodUI.renderAttachmentsHtml(work.attachments || []) || '-'}</td>
            <td style="white-space:nowrap;">
              ${isManual ? `<button type="button" class="btn btn-sm" data-action="edit" data-id="${id}">수정</button> ` : ''}
              <button type="button" class="btn btn-sm btn-danger" data-action="delete" data-id="${id}">삭제</button>
            </td>
          </tr>`;
      }).join('');
  }

  async function deleteWork(id) {
    const db = TeodStore.getDB();
    const work = db.works.find((item) => item.id === id);
    if (!work) return;
    if (!confirm('선택한 업무를 삭제하시겠습니까?')) return;
    db.works = db.works.filter((item) => item.id !== id);
    await TeodStore.saveDB(db);
    renderTable();
  }

  return { init, editWork, deleteWork };
})();
