/**
 * @fileoverview 데이터 접근 보안 잠금 및 개인정보 마스킹(*) 모듈 (security.js)
 */
window.TeodSecurity = (() => {
  const SESSION_AUTH_KEY = 't_eod_session_unlocked';

  function guardPageAccess(onUnlockedCallback) {
    const db = window.TeodStore.getDB();
    if (!db.settings.securityEnabled || sessionStorage.getItem(SESSION_AUTH_KEY) === 'true') {
      onUnlockedCallback();
      return;
    }
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop open';
    backdrop.innerHTML = `
      <div class="modal-box" style="max-width:400px;">
        <div class="modal-header"><div class="card-title">🔒 t-eod 데이터 접근 보안 인증</div></div>
        <p style="color:var(--text-secondary); font-size:13px; margin-bottom:14px;">
          데이터 보안 기능이 <strong>ON</strong> 상태입니다.<br>비밀번호를 입력해야 데이터를 불러옵니다.
        </p>
        <div class="form-group">
          <label class="form-label">접근 비밀번호 (초기값: 1234)</label>
          <input type="password" id="lockPwInput" class="form-control" placeholder="비밀번호 입력" autofocus />
        </div>
        <p id="lockErrorMsg" style="color:var(--danger-color); font-size:12px; margin-top:6px; display:none;">비밀번호가 일치하지 않습니다.</p>
        <div class="modal-footer">
          <button type="button" id="lockSubmitBtn" class="btn btn-primary" style="width:100%;">인증 및 데이터 불러오기</button>
        </div>
      </div>
    `;
    document.body.appendChild(backdrop);
    const input = backdrop.querySelector('#lockPwInput');
    const verify = () => {
      if (input.value === String(db.settings.accessPassword)) {
        sessionStorage.setItem(SESSION_AUTH_KEY, 'true');
        backdrop.remove();
        onUnlockedCallback();
      } else {
        backdrop.querySelector('#lockErrorMsg').style.display = 'block';
        input.value = '';
        input.focus();
      }
    };
    backdrop.querySelector('#lockSubmitBtn').addEventListener('click', verify);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') verify(); });
  }

  function lockSession() {
    sessionStorage.removeItem(SESSION_AUTH_KEY);
    location.reload();
  }

  function isMaskingOn() { return Boolean(window.TeodStore.getDB().settings.maskingEnabled); }
  function maskName(name) {
    if (!name || !isMaskingOn()) return name || '';
    if (name.length <= 1) return '*';
    if (name.length === 2) return name[0] + '*';
    return name[0] + '*'.repeat(name.length - 2) + name[name.length - 1];
  }
  function maskPhone(phone) {
    if (!phone || !isMaskingOn()) return phone || '';
    return phone.replace(/(\d{2,3})-?(\d{3,4})-?(\d{4})/, '$1-****-$3');
  }
  function maskSensitive(val) {
    if (!val || !isMaskingOn()) return val || '';
    return val.length <= 4 ? '****' : val.slice(0, 4) + '****' + val.slice(-2);
  }
  function maskPassword(pw) {
    if (!pw) return '-';
    return isMaskingOn() ? '••••••••' : pw;
  }

  return { guardPageAccess, lockSession, isMaskingOn, maskName, maskPhone, maskSensitive, maskPassword };
})();
