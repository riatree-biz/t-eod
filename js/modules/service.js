/**
 * @fileoverview 응대관리 모듈 (SaveServiceList.html) - 거래처 매핑, 예문 삽입, 검색 지원
 */
window.TeodServiceModule = (() => {
  function populateClientAndTemplates() {
    const db = TeodStore.getDB();
    const clientSelect = document.getElementById('srvClientSelect');
    const tplSelect = document.getElementById('srvTemplateSelect');

    if (clientSelect) {
      const prevClient = clientSelect.value;
      clientSelect.innerHTML = `<option value="">-- 거래처 선택 (${db.clients.length}개 등록됨) --</option>` +
        db.clients.map((c) => {
          const contactHint = c.mobile || c.phone || '';
          return `<option value="${c.id}">${TeodUI.escapeHtml(c.name)}${contactHint ? ` (${TeodUI.escapeHtml(contactHint)})` : ''}</option>`;
        }).join('');
      if (prevClient && db.clients.some((c) => c.id === prevClient)) {
        clientSelect.value = prevClient;
      }
    }

    if (tplSelect) {
      const srvTemplates = (db.settings && db.settings.templates && Array.isArray(db.settings.templates.service))
        ? db.settings.templates.service
        : [];
      tplSelect.innerHTML = `<option value="">-- 자주 쓰는 응대 예문 선택 (${srvTemplates.length}개) --</option>` +
        srvTemplates.map((t) => `<option value="${TeodUI.escapeHtml(t)}">${TeodUI.escapeHtml(t)}</option>`).join('');
    }
  }

  function applySelectedTemplate() {
    const tplSelect = document.getElementById('srvTemplateSelect');
    if (!tplSelect || !tplSelect.value) return;
    const contentEl = document.getElementById('srvContent');
    if (contentEl) {
      contentEl.value = contentEl.value ? `${contentEl.value}\n${tplSelect.value}` : tplSelect.value;
      contentEl.focus();
    }
    tplSelect.value = '';
  }

  function init() {
    populateClientAndTemplates();
    setDefaultDates();

    document.getElementById('srvClientSelect')?.addEventListener('change', (e) => {
      const client = TeodStore.getDB().clients.find((c) => c.id === e.target.value);
      const contactInput = document.getElementById('srvContact');
      if (client && contactInput) {
        contactInput.value = client.mobile || client.phone || '';
      }
    });

    document.getElementById('srvTemplateSelect')?.addEventListener('change', applySelectedTemplate);
    document.getElementById('srvInsertTplBtn')?.addEventListener('click', () => {
      const tplSelect = document.getElementById('srvTemplateSelect');
      if (!tplSelect.value && tplSelect.options.length > 1) {
        tplSelect.selectedIndex = 1;
      }
      applySelectedTemplate();
    });

    document.getElementById('srvStatusFilter')?.addEventListener('change', renderTable);
    document.getElementById('srvSearchInput')?.addEventListener('input', renderTable);
    document.getElementById('srvSearchResetBtn')?.addEventListener('click', () => {
      document.getElementById('srvSearchInput').value = '';
      document.getElementById('srvStatusFilter').value = 'ALL';
      renderTable();
    });

    document.getElementById('srvForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const curDb = TeodStore.getDB();
      const clientId = document.getElementById('srvClientSelect').value;
      const client = curDb.clients.find((c) => c.id === clientId);
      const attachments = await TeodUI.readFilesAsAttachments(document.getElementById('srvFiles').files);

      curDb.services.unshift({
        id: TeodStore.createId('SRV'),
        clientId,
        clientName: client ? client.name : '미지정 거래처',
        contact: document.getElementById('srvContact').value.trim(),
        serviceDate: document.getElementById('srvServiceDate').value.replace('T', ' '),
        dueDate: document.getElementById('srvDueDate').value.replace('T', ' '),
        completedDate: document.getElementById('srvCompletedDate').value.replace('T', ' '),
        channel: document.getElementById('srvChannel').value,
        requestType: document.getElementById('srvRequestType').value,
        status: document.getElementById('srvStatus').value,
        staff: document.getElementById('srvStaff').value.trim(),
        content: document.getElementById('srvContent').value.trim(),
        note: document.getElementById('srvNote').value.trim(),
        attachments
      });
      await TeodStore.saveDB(curDb);
      e.target.reset();
      populateClientAndTemplates();
      setDefaultDates();
      renderTable();
    });

    document.getElementById('srvExcelTplBtn')?.addEventListener('click', () => TeodExcel.downloadTemplate('service'));
    document.getElementById('srvExcelExportBtn')?.addEventListener('click', () => {
      const rows = TeodStore.getDB().services.map((s) => ({
        '거래처': s.clientName, '연락처': s.contact, '응대일자': s.serviceDate, '마감일자': s.dueDate,
        '처리일자': s.completedDate, '응대채널': s.channel, '요청유형': s.requestType,
        '처리상태': s.status, '응대자': s.staff, '응대내용': s.content, '비고': s.note
      }));
      TeodExcel.exportToExcel(rows, '응대관리', `t-eod_응대관리_${new Date().toISOString().slice(0, 10)}.xlsx`);
    });

    const uploadInput = document.getElementById('srvExcelInput');
    document.getElementById('srvExcelUploadBtn')?.addEventListener('click', () => uploadInput?.click());
    uploadInput?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const rows = await TeodExcel.parseExcelFile(file);
      const curDb = TeodStore.getDB();
      rows.forEach((r) => curDb.services.unshift({
        id: TeodStore.createId('SRV'), clientId: '',
        clientName: String(r['거래처명'] || r['거래처'] || '엑셀등록'), contact: String(r['연락처'] || ''),
        serviceDate: String(r['응대일자'] || TeodStore.getFormattedNow()), dueDate: String(r['마감일자'] || ''),
        completedDate: String(r['처리일자'] || ''), channel: String(r['응대채널'] || '전화'),
        requestType: String(r['요청유형'] || '단순문의'), status: String(r['처리상태'] || '미응대'),
        staff: String(r['응대자'] || '담당자'), content: String(r['응대내용'] || ''), note: String(r['비고'] || ''), attachments: []
      }));
      await TeodStore.saveDB(curDb);
      renderTable();
      alert(`${rows.length}건 업로드 완료`);
    });

    renderTable();
    checkDueDateAlerts();
    setInterval(checkDueDateAlerts, 60000);
  }

  function setDefaultDates() {
    const nowIso = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    const dueIso = new Date(Date.now() + 7200000 - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    document.getElementById('srvServiceDate').value = nowIso;
    document.getElementById('srvDueDate').value = dueIso;
  }

  function checkDueDateAlerts() {
    const now = Date.now();
    const urgent = TeodStore.getDB().services.filter((s) => {
      if (s.status === '처리완료' || s.status === '취소응대' || !s.dueDate) return false;
      const dueMs = new Date(s.dueDate.replace(' ', 'T')).getTime();
      return !isNaN(dueMs) && dueMs - now <= 30 * 60 * 1000;
    });
    if (urgent.length > 0 && !sessionStorage.getItem('t_eod_due_alert_shown')) {
      sessionStorage.setItem('t_eod_due_alert_shown', 'true');
      alert(`⏰ [응대 마감 시간 도래/임박 알림]\n\n` + urgent.map((u) => `• [${u.clientName}] ${u.requestType} (마감: ${u.dueDate})`).join('\n'));
    }
  }

  function renderTable() {
    const db = TeodStore.getDB();
    const filter = document.getElementById('srvStatusFilter')?.value || 'ALL';
    const keyword = (document.getElementById('srvSearchInput')?.value || '').trim().toLowerCase();

    const list = db.services.filter((s) => {
      const matchStatus = filter === 'ALL' || s.status === filter;
      const matchKeyword = !keyword ||
        (s.clientName || '').toLowerCase().includes(keyword) ||
        (s.contact || '').toLowerCase().includes(keyword) ||
        (s.requestType || '').toLowerCase().includes(keyword) ||
        (s.content || '').toLowerCase().includes(keyword) ||
        (s.staff || '').toLowerCase().includes(keyword) ||
        (s.note || '').toLowerCase().includes(keyword);
      return matchStatus && matchKeyword;
    });

    const badgeClass = (st) => st === '처리완료' ? 'badge-done' : st === '처리중' ? 'badge-progress' : st === '취소응대' ? 'badge-cancel' : 'badge-pending';

    document.getElementById('srvTableBody').innerHTML = list.length === 0
      ? `<tr><td colspan="12" style="text-align:center; color:var(--text-secondary); padding:18px;">검색 또는 필터 조건에 일치하는 응대 내역이 없습니다.</td></tr>`
      : list.map((s) => `
      <tr onclick="TeodServiceModule.openDetailModal('${s.id}')">
        <td><span class="badge ${badgeClass(s.status)}">${s.status}</span></td>
        <td><strong>${TeodUI.escapeHtml(s.clientName)}</strong></td>
        <td>${TeodUI.escapeHtml(TeodSecurity.maskPhone(s.contact))}</td>
        <td>${TeodUI.escapeHtml(s.serviceDate)}</td>
        <td>${TeodUI.escapeHtml(s.dueDate)}</td>
        <td>${TeodUI.escapeHtml(s.completedDate || '-')}</td>
        <td>${TeodUI.escapeHtml(s.channel)}</td>
        <td>${TeodUI.escapeHtml(s.requestType)}</td>
        <td style="max-width:220px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${TeodUI.escapeHtml(s.content)}</td>
        <td>${TeodUI.escapeHtml(TeodSecurity.maskName(s.staff))}</td>
        <td>${s.attachments?.length ? `📎 ${s.attachments.length}` : '-'}</td>
        <td onclick="event.stopPropagation()"><button type="button" class="btn btn-sm btn-danger" onclick="TeodServiceModule.deleteRow('${s.id}')">삭제</button></td>
      </tr>`).join('');
  }

  function openDetailModal(id) {
    const db = TeodStore.getDB();
    const item = db.services.find((s) => s.id === id);
    if (!item) return;
    const modal = document.getElementById('srvDetailModal');
    document.getElementById('srvModalBody').innerHTML = `
      <form id="srvEditForm" class="form-grid">
        <div class="form-group"><label class="form-label">거래처</label><input type="text" id="editSrvClient" class="form-control" value="${TeodUI.escapeHtml(item.clientName)}" /></div>
        <div class="form-group"><label class="form-label">연락처</label><input type="text" id="editSrvContact" class="form-control" value="${TeodUI.escapeHtml(item.contact)}" /></div>
        <div class="form-group"><label class="form-label">처리상태</label><select id="editSrvStatus" class="form-control">${['미응대', '처리중', '처리완료', '취소응대'].map((st) => `<option value="${st}" ${item.status === st ? 'selected' : ''}>${st}</option>`).join('')}</select></div>
        <div class="form-group"><label class="form-label">처리일자</label><input type="text" id="editSrvCompleted" class="form-control" value="${TeodUI.escapeHtml(item.completedDate)}" /></div>
        <div class="form-group full"><label class="form-label">응대내용</label><textarea id="editSrvContent" class="form-control">${TeodUI.escapeHtml(item.content)}</textarea></div>
        <div class="form-group full"><label class="form-label">비고</label><input type="text" id="editSrvNote" class="form-control" value="${TeodUI.escapeHtml(item.note)}" /></div>
        <div class="form-group full"><label class="form-label">첨부파일 및 이미지 미리보기</label>${TeodUI.renderAttachmentsHtml(item.attachments) || '없음'}</div>
        <div class="modal-footer full" style="grid-column:1/-1;"><button type="submit" class="btn btn-primary">수정사항 저장</button></div>
      </form>`;
    modal.classList.add('open');
    document.getElementById('srvEditForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      item.clientName = document.getElementById('editSrvClient').value;
      item.contact = document.getElementById('editSrvContact').value;
      item.status = document.getElementById('editSrvStatus').value;
      item.completedDate = document.getElementById('editSrvCompleted').value || (item.status === '처리완료' ? TeodStore.getFormattedNow() : '');
      item.content = document.getElementById('editSrvContent').value;
      item.note = document.getElementById('editSrvNote').value;
      await TeodStore.saveDB(db);
      modal.classList.remove('open');
      renderTable();
    });
  }

  async function deleteRow(id) {
    if (!confirm('삭제하시겠습니까?')) return;
    const db = TeodStore.getDB();
    db.services = db.services.filter((s) => s.id !== id);
    await TeodStore.saveDB(db);
    renderTable();
  }

  return { init, openDetailModal, deleteRow };
})();
