/**
 * @fileoverview 공통 UI 레이아웃, 파일/이미지 첨부 미리보기, 테마 적용 모듈 (ui.js)
 */
window.TeodUI = (() => {
  const MENU_ITEMS = [
    { href: 'index.html', icon: '📊', label: '대시보드 & 캘린더' },
    { href: 'SaveCheckList.html', icon: '☑️', label: '체크리스트' },
    { href: 'SaveServiceList.html', icon: '🎧', label: '응대관리' },
    { href: 'SaveWorkList.html', icon: '🗂️', label: '업무정리' },
    { href: 'SaveClientManagement.html', icon: '🏢', label: '거래처관리' },
    { href: 'SaveSatting.html', icon: '⚙️', label: '설정관리' }
  ];

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', window.TeodStore.getDB().settings.theme || 'light');
  }

  function initShell(activePage) {
    applyTheme();
    const db = window.TeodStore.getDB();

    const headerEl = document.getElementById('appHeader');
    if (headerEl) {
      headerEl.className = 'app-header';
      headerEl.innerHTML = `
        <div class="header-left">
          <button type="button" id="sandwichToggleBtn" class="sandwich-btn" title="사이드 메뉴 열기/닫기">☰</button>
          <a href="index.html" class="brand-logo">
            <span class="logo-mark">t-eod</span>
            <span>t-eod</span>
            <span class="logo-sub">TAX CRM</span>
          </a>
        </div>
        <div class="header-actions">
          <span class="sync-badge"><span id="syncDot" class="sync-dot"></span><span id="syncLabel">로컬 캐시 활성</span></span>
          <button type="button" id="btnConnectLocalDir" class="btn btn-sm">📁 data폴더 연결</button>
          <button type="button" id="btnPullJson" class="btn btn-sm">⬇️ JSON Pull</button>
          <input type="file" id="globalJsonPullInput" accept=".json" style="display:none;" />
          <button type="button" id="btnPushJson" class="btn btn-primary btn-sm">⬆️ JSON Push</button>
          ${db.settings.securityEnabled ? `<button type="button" id="btnLockNow" class="btn btn-sm" title="즉시 잠금">🔒</button>` : ''}
        </div>
      `;
    }

    const sidebarEl = document.getElementById('appSidebar');
    if (sidebarEl) {
      sidebarEl.className = 'app-sidebar';
      sidebarEl.innerHTML = `
        <div>
          <div class="nav-group-label">TAX WORKSPACE</div>
          <ul class="nav-list">
            ${MENU_ITEMS.map((item) => `<li><a href="${item.href}" class="nav-link ${item.href === activePage ? 'active' : ''}"><span>${item.icon}</span><span>${item.label}</span></a></li>`).join('')}
          </ul>
        </div>
        <div class="sidebar-status-box">
          <div style="font-weight:700; color:var(--text-primary); margin-bottom:4px;">시스템 상태</div>
          <div>보안잠금: <strong>${db.settings.securityEnabled ? 'ON' : 'OFF'}</strong></div>
          <div>정보마스킹: <strong>${db.settings.maskingEnabled ? 'ON' : 'OFF'}</strong></div>
          <div style="margin-top:4px; font-size:11px;">최근동기화: ${db.meta.updatedAt || '-'}</div>
        </div>
      `;
    }

    const footerEl = document.getElementById('appFooter');
    if (footerEl) {
      footerEl.className = 'app-footer';
      footerEl.innerHTML = `
        <span><strong>t-eod</strong> — Tax End-Of-Day Management System</span>
        <span>Copyright &copy; 2026 <strong>riatree</strong>. All rights reserved.</span>
      `;
    }

    const toggleBtn = document.getElementById('sandwichToggleBtn');
    const sidebar = document.getElementById('appSidebar');
    const wrapper = document.getElementById('appWrapper');
    toggleBtn?.addEventListener('click', () => {
      if (window.innerWidth <= 1024) sidebar.classList.toggle('mobile-open');
      else { sidebar.classList.toggle('collapsed'); wrapper.classList.toggle('expanded'); }
    });

    document.getElementById('btnConnectLocalDir')?.addEventListener('click', async () => {
      if (await window.TeodStore.connectLocalDirectory()) { alert('로컬 data 폴더가 연결되었습니다.'); location.reload(); }
    });
    document.getElementById('btnPushJson')?.addEventListener('click', () => window.TeodStore.pushJsonFile());

    const pullBtn = document.getElementById('btnPullJson');
    const pullInput = document.getElementById('globalJsonPullInput');
    pullBtn?.addEventListener('click', () => pullInput?.click());
    pullInput?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try { await window.TeodStore.pullJsonFile(file); alert(`[${file.name}] 불러오기 완료`); location.reload(); }
      catch (err) { alert('JSON 불러오기 실패: ' + err.message); }
    });
    document.getElementById('btnLockNow')?.addEventListener('click', () => window.TeodSecurity.lockSession());
  }

  function readFilesAsAttachments(fileList) {
    if (!fileList || fileList.length === 0) return Promise.resolve([]);
    return Promise.all(Array.from(fileList).map((file) => new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve({ id: window.TeodStore.createId('ATT'), name: file.name, type: file.type || 'application/octet-stream', size: file.size, dataUrl: String(e.target?.result || '') });
      reader.onerror = () => reject(new Error('파일 읽기 실패'));
      reader.readAsDataURL(file);
    })));
  }

  function renderAttachmentsHtml(attachments) {
    if (!attachments || attachments.length === 0) return '';
    return `<div class="attach-list">` + attachments.map((att) => {
      const isImg = att.type.startsWith('image/');
      return `<div class="attach-chip" onclick="event.stopPropagation()">
        ${isImg ? `<img src="${att.dataUrl}" class="attach-thumb" onclick="TeodUI.openImagePreview('${att.dataUrl}', '${escapeHtml(att.name)}')" />` : `<span>📄</span>`}
        <a href="${att.dataUrl}" download="${escapeHtml(att.name)}" style="color:var(--text-primary); text-decoration:none; max-width:130px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(att.name)}</a>
      </div>`;
    }).join('') + `</div>`;
  }

  function openImagePreview(dataUrl, title) {
    let modal = document.getElementById('globalImgPreviewModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'globalImgPreviewModal';
      modal.className = 'modal-backdrop';
      modal.innerHTML = `<div class="modal-box" style="max-width:820px; text-align:center;">
        <div class="modal-header"><div class="card-title" id="imgPreviewTitle">이미지 미리보기</div><button type="button" class="btn btn-sm" onclick="document.getElementById('globalImgPreviewModal').classList.remove('open')">닫기 ✕</button></div>
        <img id="imgPreviewTarget" src="" style="max-width:100%; max-height:68vh; border-radius:8px;" />
      </div>`;
      document.body.appendChild(modal);
    }
    modal.querySelector('#imgPreviewTitle').textContent = title || '이미지 미리보기';
    modal.querySelector('#imgPreviewTarget').src = dataUrl;
    modal.classList.add('open');
  }

  function escapeHtml(str) {
    return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  return { initShell, applyTheme, readFilesAsAttachments, renderAttachmentsHtml, openImagePreview, escapeHtml };
})();
