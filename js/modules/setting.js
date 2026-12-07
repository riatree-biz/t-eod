/**
 * @fileoverview 전체 시스템 설정관리 모듈 (SaveSatting.html)
 */
window.TeodSettingModule = (() => {
  function init() {
    const s = TeodStore.getDB().settings;
    document.getElementById('setSecurityEnabled').checked = Boolean(s.securityEnabled);
    document.getElementById('setMaskingEnabled').checked = Boolean(s.maskingEnabled);
    document.getElementById('setTheme').value = s.theme || 'light';
    document.getElementById('setDateTimeFormat').value = s.dateTimeFormat || 'datetime';
    document.getElementById('setAccessPassword').value = s.accessPassword || '1234';
    renderTemplates();

    document.getElementById('setSaveAllBtn')?.addEventListener('click', async () => {
      const db = TeodStore.getDB();
      db.settings.securityEnabled = document.getElementById('setSecurityEnabled').checked;
      db.settings.maskingEnabled = document.getElementById('setMaskingEnabled').checked;
      db.settings.theme = document.getElementById('setTheme').value;
      db.settings.dateTimeFormat = document.getElementById('setDateTimeFormat').value;
      db.settings.accessPassword = document.getElementById('setAccessPassword').value.trim() || '1234';
      await TeodStore.saveDB(db);
      TeodUI.applyTheme();
      alert('전체 시스템 설정이 저장되었습니다.');
      location.reload();
    });

    document.getElementById('setExportConfigBtn')?.addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(TeodStore.getDB().settings, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'config.json';
      a.click();
    });

    document.getElementById('addServiceTplBtn')?.addEventListener('click', () => addTemplate('service', 'newServiceTplInput'));
    document.getElementById('addWorkTplBtn')?.addEventListener('click', () => addTemplate('work', 'newWorkTplInput'));
  }

  async function addTemplate(type, inputId) {
    const input = document.getElementById(inputId);
    const val = input.value.trim();
    if (!val) return;
    const db = TeodStore.getDB();
    db.settings.templates[type].push(val);
    await TeodStore.saveDB(db);
    input.value = '';
    renderTemplates();
  }

  async function removeTemplate(type, index) {
    const db = TeodStore.getDB();
    db.settings.templates[type].splice(index, 1);
    await TeodStore.saveDB(db);
    renderTemplates();
  }

  function renderTemplates() {
    const tpls = TeodStore.getDB().settings.templates;
    ['service', 'work'].forEach((type) => {
      const ul = document.getElementById(type === 'service' ? 'serviceTplList' : 'workTplList');
      if (ul) {
        ul.innerHTML = (tpls[type] || []).map((txt, idx) => `
          <li style="display:flex; justify-content:space-between; align-items:center; padding:8px 10px; background:var(--bg-surface); border:1px solid var(--border-color); border-radius:7px;">
            <span>${TeodUI.escapeHtml(txt)}</span>
            <button type="button" class="btn btn-sm btn-danger" onclick="TeodSettingModule.removeTemplate('${type}', ${idx})">삭제</button>
          </li>`).join('');
      }
    });
  }

  return { init, removeTemplate };
})();
