/**
 * @fileoverview 거래처관리 모듈 (SaveClientManagement.html)
 */
window.TeodClientModule = (() => {
  function init() {
    document.getElementById('cliSearchInput')?.addEventListener('input', renderTable);
    document.getElementById('cliSearchResetBtn')?.addEventListener('click', () => {
      document.getElementById('cliSearchInput').value = '';
      renderTable();
    });
    document.getElementById('cliResetBtn')?.addEventListener('click', () => {
      document.getElementById('cliForm').reset();
      document.getElementById('cliEditId').value = '';
    });

    document.getElementById('cliForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const db = TeodStore.getDB();
      const editId = document.getElementById('cliEditId').value;
      const attachments = await TeodUI.readFilesAsAttachments(document.getElementById('cliFiles').files);
      const payload = {
        name: document.getElementById('cliName').value.trim(),
        owner: document.getElementById('cliOwner').value.trim(),
        phone: document.getElementById('cliPhone').value.trim(),
        mobile: document.getElementById('cliMobile').value.trim(),
        account: document.getElementById('cliAccount').value.trim(),
        taxId: document.getElementById('cliTaxId').value.trim(),
        taxPw: document.getElementById('cliTaxPw').value.trim(),
        note: document.getElementById('cliNote').value.trim()
      };

      if (editId) {
        const idx = db.clients.findIndex((c) => c.id === editId);
        if (idx !== -1) db.clients[idx] = { ...db.clients[idx], ...payload, attachments: [...(db.clients[idx].attachments || []), ...attachments] };
      } else {
        db.clients.unshift({ id: TeodStore.createId('CLI'), ...payload, attachments, createdAt: TeodStore.getFormattedNow() });
      }
      await TeodStore.saveDB(db);
      e.target.reset();
      document.getElementById('cliEditId').value = '';
      renderTable();
    });

    document.getElementById('cliExcelTplBtn')?.addEventListener('click', () => TeodExcel.downloadTemplate('client'));
    document.getElementById('cliExcelExportBtn')?.addEventListener('click', () => {
      const rows = TeodStore.getDB().clients.map((c) => ({
        '거래처명': c.name, '거래주': c.owner, '업체연락처': c.phone, '휴대전화': c.mobile,
        '계좌번호': c.account, 'Tax_ID': c.taxId, '비밀번호': c.taxPw, '비고': c.note
      }));
      TeodExcel.exportToExcel(rows, '거래처관리', `t-eod_거래처관리_${new Date().toISOString().slice(0, 10)}.xlsx`);
    });

    const uploadInput = document.getElementById('cliExcelInput');
    document.getElementById('cliExcelUploadBtn')?.addEventListener('click', () => uploadInput?.click());
    uploadInput?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const rows = await TeodExcel.parseExcelFile(file);
      const db = TeodStore.getDB();
      rows.forEach((r) => {
        const name = String(r['거래처명(필수)'] || r['거래처명'] || '').trim();
        const owner = String(r['거래주(필수)'] || r['거래주'] || '').trim();
        if (name && owner) {
          db.clients.unshift({
            id: TeodStore.createId('CLI'), name, owner,
            phone: String(r['업체연락처'] || ''), mobile: String(r['휴대전화'] || ''),
            account: String(r['계좌번호'] || ''), taxId: String(r['Tax_ID'] || r['Tax ID'] || ''),
            taxPw: String(r['비밀번호'] || ''), note: String(r['비고'] || ''), attachments: [], createdAt: TeodStore.getFormattedNow()
          });
        }
      });
      await TeodStore.saveDB(db);
      renderTable();
      alert(`${rows.length}건 업로드 완료`);
    });

    renderTable();
  }

  function renderTable() {
    const db = TeodStore.getDB();
    const keyword = (document.getElementById('cliSearchInput')?.value || '').trim().toLowerCase();
    const list = db.clients.filter((c) =>
      !keyword ||
      (c.name || '').toLowerCase().includes(keyword) ||
      (c.owner || '').toLowerCase().includes(keyword) ||
      (c.taxId || '').toLowerCase().includes(keyword) ||
      (c.note || '').toLowerCase().includes(keyword)
    );
    document.getElementById('cliTableBody').innerHTML = list.length === 0
      ? `<tr><td colspan="10" style="text-align:center; color:var(--text-secondary); padding:18px;">검색 조건에 일치하는 거래처가 없습니다.</td></tr>`
      : list.map((c) => `
      <tr onclick="TeodClientModule.loadForEdit('${c.id}')">
        <td><strong>${TeodUI.escapeHtml(c.name)}</strong></td>
        <td>${TeodUI.escapeHtml(TeodSecurity.maskName(c.owner))}</td>
        <td>${TeodUI.escapeHtml(TeodSecurity.maskPhone(c.phone))}</td>
        <td>${TeodUI.escapeHtml(TeodSecurity.maskPhone(c.mobile))}</td>
        <td>${TeodUI.escapeHtml(TeodSecurity.maskSensitive(c.account))}</td>
        <td>${TeodUI.escapeHtml(TeodSecurity.maskSensitive(c.taxId))}</td>
        <td><code>${TeodUI.escapeHtml(TeodSecurity.maskPassword(c.taxPw))}</code></td>
        <td>${TeodUI.escapeHtml(c.note)}</td>
        <td>${TeodUI.renderAttachmentsHtml(c.attachments) || '-'}</td>
        <td onclick="event.stopPropagation()"><button type="button" class="btn btn-sm btn-danger" onclick="TeodClientModule.deleteClient('${c.id}')">삭제</button></td>
      </tr>`).join('');
  }

  function loadForEdit(id) {
    const c = TeodStore.getDB().clients.find((item) => item.id === id);
    if (!c) return;
    document.getElementById('cliEditId').value = c.id;
    document.getElementById('cliName').value = c.name;
    document.getElementById('cliOwner').value = c.owner;
    document.getElementById('cliPhone').value = c.phone;
    document.getElementById('cliMobile').value = c.mobile;
    document.getElementById('cliAccount').value = c.account;
    document.getElementById('cliTaxId').value = c.taxId;
    document.getElementById('cliTaxPw').value = c.taxPw;
    document.getElementById('cliNote').value = c.note;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function deleteClient(id) {
    if (!confirm('삭제하시겠습니까?')) return;
    const db = TeodStore.getDB();
    db.clients = db.clients.filter((c) => c.id !== id);
    await TeodStore.saveDB(db);
    renderTable();
  }

  return { init, loadForEdit, deleteClient };
})();
