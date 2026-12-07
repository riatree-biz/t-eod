/**
 * @fileoverview 데일리 체크리스트 및 검색 모듈 (SaveCheckList.html)
 */
window.TeodChecklistModule = (() => {
  let showAll = false;

  function init() {
    const today = new Date().toISOString().slice(0, 10);
    document.getElementById('chkFilterDate').value = today;
    document.getElementById('chkDate').value = today;

    document.getElementById('chkFilterDate')?.addEventListener('change', () => { showAll = false; renderList(); });
    document.getElementById('chkShowAllBtn')?.addEventListener('click', () => { showAll = !showAll; renderList(); });
    document.getElementById('chkSearchInput')?.addEventListener('input', renderList);
    document.getElementById('chkSearchResetBtn')?.addEventListener('click', () => {
      document.getElementById('chkSearchInput').value = '';
      renderList();
    });

    document.getElementById('chkForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const db = TeodStore.getDB();
      const attachments = await TeodUI.readFilesAsAttachments(document.getElementById('chkFiles').files);
      db.checklists.unshift({
        id: TeodStore.createId('CHK'),
        date: document.getElementById('chkDate').value,
        title: document.getElementById('chkTitle').value.trim(),
        priority: document.getElementById('chkPriority').value,
        completed: false,
        note: document.getElementById('chkNote').value.trim(),
        attachments
      });
      await TeodStore.saveDB(db);
      e.target.reset();
      document.getElementById('chkDate').value = today;
      renderList();
    });
    renderList();
  }

  function renderList() {
    const db = TeodStore.getDB();
    const targetDate = document.getElementById('chkFilterDate').value;
    const keyword = (document.getElementById('chkSearchInput')?.value || '').trim().toLowerCase();
    const container = document.getElementById('chkListContainer');

    const baseList = keyword
      ? db.checklists
      : (showAll ? db.checklists : db.checklists.filter((i) => i.date === targetDate));

    const list = keyword
      ? baseList.filter((i) =>
          (i.title || '').toLowerCase().includes(keyword) ||
          (i.note || '').toLowerCase().includes(keyword) ||
          (i.date || '').toLowerCase().includes(keyword) ||
          (i.priority || '').toLowerCase().includes(keyword)
        )
      : baseList;

    const doneCount = list.filter((i) => i.completed).length;
    document.getElementById('chkProgressBadge').textContent =
      `완료율 ${list.length ? Math.round((doneCount / list.length) * 100) : 0}% (${doneCount}/${list.length})`;

    container.innerHTML = list.length === 0
      ? `<p style="color:var(--text-secondary); padding:16px 0;">조건에 맞는 체크리스트 항목이 없습니다.</p>`
      : list.map((item) => `
        <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:12px; padding:12px; border-bottom:1px solid var(--border-color);">
          <div style="display:flex; gap:10px; align-items:flex-start;">
            <input type="checkbox" ${item.completed ? 'checked' : ''} onchange="TeodChecklistModule.toggleItem('${item.id}')" style="margin-top:4px; width:17px; height:17px; accent-color:var(--point-color);" />
            <div>
              <div style="font-weight:700; ${item.completed ? 'text-decoration:line-through; opacity:0.6;' : ''}">
                <span class="badge ${item.priority === '긴급' ? 'badge-pending' : 'badge-progress'}">${item.priority}</span>
                [${item.date}] ${TeodUI.escapeHtml(item.title)}
              </div>
              ${item.note ? `<div style="font-size:12px; color:var(--text-secondary); margin-top:3px;">${TeodUI.escapeHtml(item.note)}</div>` : ''}
              ${TeodUI.renderAttachmentsHtml(item.attachments)}
            </div>
          </div>
          <button type="button" class="btn btn-sm btn-danger" onclick="TeodChecklistModule.deleteItem('${item.id}')">삭제</button>
        </div>`).join('');
  }

  async function toggleItem(id) {
    const db = TeodStore.getDB();
    const target = db.checklists.find((c) => c.id === id);
    if (target) target.completed = !target.completed;
    await TeodStore.saveDB(db);
    renderList();
  }

  async function deleteItem(id) {
    if (!confirm('삭제하시겠습니까?')) return;
    const db = TeodStore.getDB();
    db.checklists = db.checklists.filter((c) => c.id !== id);
    await TeodStore.saveDB(db);
    renderList();
  }

  return { init, toggleItem, deleteItem };
})();
