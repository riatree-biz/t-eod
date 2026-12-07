/**
 * @fileoverview 메인 대시보드 통계 차트 및 통합 캘린더 상세 모달 모듈
 */
window.TeodDashboardModule = (() => {
  let currentCalDate = new Date();
  let dateEventsMap = {};

  function init() {
    renderKPIs();
    renderCharts();
    renderCalendar();
    document.getElementById('calPrevBtn')?.addEventListener('click', () => {
      currentCalDate.setMonth(currentCalDate.getMonth() - 1);
      renderCalendar();
    });
    document.getElementById('calNextBtn')?.addEventListener('click', () => {
      currentCalDate.setMonth(currentCalDate.getMonth() + 1);
      renderCalendar();
    });
  }

  function renderKPIs() {
    const db = TeodStore.getDB();
    const totalSrv = db.services.length;
    const doneSrv = db.services.filter((s) => s.status === '처리완료').length;
    const pendingSrv = db.services.filter((s) => s.status === '미응대' || s.status === '처리중').length;
    const doneChk = db.checklists.filter((c) => c.completed).length;

    document.getElementById('dashboardKpiGrid').innerHTML = `
      <div class="kpi-card"><div class="kpi-label">전체 응대 건수</div><div class="kpi-value">${totalSrv}건</div><div class="kpi-meta">수임 거래처 ${db.clients.length}개사 기준</div></div>
      <div class="kpi-card"><div class="kpi-label">처리 완료 건수</div><div class="kpi-value" style="color:var(--success-color);">${doneSrv}건</div><div class="kpi-meta">완료율 ${totalSrv ? Math.round((doneSrv / totalSrv) * 100) : 0}%</div></div>
      <div class="kpi-card sub-accent"><div class="kpi-label">미처리 / 진행중 건수</div><div class="kpi-value" style="color:var(--danger-color);">${pendingSrv}건</div><div class="kpi-meta">미응대 및 처리중 합계</div></div>
      <div class="kpi-card sub-accent"><div class="kpi-label">체크리스트 달성</div><div class="kpi-value">${doneChk} / ${db.checklists.length}</div><div class="kpi-meta">업무정리 누적 ${db.works.length}건</div></div>
    `;
  }

  function renderCharts() {
    if (typeof Chart === 'undefined') return;
    const db = TeodStore.getDB();
    const statuses = ['미응대', '처리중', '처리완료', '취소응대'];
    new Chart(document.getElementById('statusDoughnutChart'), {
      type: 'doughnut',
      data: {
        labels: statuses,
        datasets: [{
          data: statuses.map((st) => db.services.filter((s) => s.status === st).length),
          backgroundColor: ['#c93b3b', '#4273a0', '#267d57', '#bdc8cd']
        }]
      },
      options: { responsive: true, maintainAspectRatio: false }
    });
    const types = ['증빙', '세금계산서', '급여·퇴직원천세', '부가세', '법인세', '결산', '단순문의'];
    new Chart(document.getElementById('typeBarChart'), {
      type: 'bar',
      data: {
        labels: types,
        datasets: [{
          label: '요청 건수',
          data: types.map((tp) => db.services.filter((s) => s.requestType === tp).length),
          backgroundColor: '#4273a0',
          borderRadius: 6
        }]
      },
      options: { responsive: true, maintainAspectRatio: false }
    });
  }

  function renderCalendar() {
    const db = TeodStore.getDB();
    const grid = document.getElementById('dashboardCalendarGrid');
    const label = document.getElementById('calMonthLabel');
    const year = currentCalDate.getFullYear();
    const month = currentCalDate.getMonth();
    label.textContent = `${year}년 ${String(month + 1).padStart(2, '0')}월`;

    const firstDay = new Date(year, month, 1).getDay();
    const lastDate = new Date(year, month + 1, 0).getDate();
    const todayStr = new Date().toISOString().slice(0, 10);

    dateEventsMap = {};
    const pushEvt = (dateStr, evtObj) => {
      if (!dateStr) return;
      const key = dateStr.slice(0, 10);
      (dateEventsMap[key] = dateEventsMap[key] || []).push(evtObj);
    };

    db.services.forEach((s) => {
      const targetDate = s.dueDate || s.serviceDate;
      pushEvt(targetDate, {
        id: s.id,
        type: 'srv',
        badge: '응대일정',
        shortLabel: `[응대] ${s.clientName}`,
        title: `${s.clientName} — ${s.requestType} (${s.status})`,
        detail: s.content || '-',
        meta: `거래처: ${s.clientName} | 채널: ${s.channel} | 응대일: ${s.serviceDate || '-'} | 마감일: ${s.dueDate || '-'} | 담당: ${s.staff || '-'}${s.note ? ` | 비고: ${s.note}` : ''}`,
        linkHref: 'SaveServiceList.html',
        linkText: '응대관리로 이동 →'
      });
    });

    db.works.forEach((w) => {
      pushEvt(w.date, {
        id: w.id,
        type: 'wrk',
        badge: '업무정리',
        shortLabel: `[업무] ${w.title}`,
        title: `${w.title} (${w.status})`,
        detail: w.detail || '-',
        meta: `일자: ${w.date} | 구분: ${w.sourceType} | 거래처: ${w.clientName} | 분류: ${w.category}`,
        linkHref: 'SaveWorkList.html',
        linkText: '업무정리로 이동 →'
      });
    });

    db.checklists.forEach((c) => {
      pushEvt(c.date, {
        id: c.id,
        type: 'chk',
        badge: '체크리스트',
        shortLabel: `[체크] ${c.title}`,
        title: `${c.title} (${c.completed ? '완료' : '미완료'})`,
        detail: c.note || '등록된 메모가 없습니다.',
        meta: `일자: ${c.date} | 우선순위: ${c.priority} | 상태: ${c.completed ? '완료' : '미완료'}`,
        linkHref: 'SaveCheckList.html',
        linkText: '체크리스트로 이동 →'
      });
    });

    let html = ['일', '월', '화', '수', '목', '금', '토']
      .map((d) => `<div class="cal-day-name">${d}</div>`).join('');

    for (let i = 0; i < firstDay; i++) {
      html += `<div class="cal-cell other-month"></div>`;
    }

    for (let day = 1; day <= lastDate; day++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const evts = dateEventsMap[dateStr] || [];
      html += `
        <div class="cal-cell ${dateStr === todayStr ? 'today' : ''}" onclick="TeodDashboardModule.openDayModal('${dateStr}')">
          <div class="cal-date-row">
            <span class="cal-date">${day}</span>
            ${evts.length ? `<span class="cal-count">${evts.length}건</span>` : ''}
          </div>
          ${evts.slice(0, 3).map((e, idx) => `
            <div class="cal-event ${e.type}" onclick="event.stopPropagation(); TeodDashboardModule.openSingleEventModal('${dateStr}', ${idx})" title="클릭하여 상세보기">
              ${TeodUI.escapeHtml(e.shortLabel)}
            </div>
          `).join('')}
          ${evts.length > 3 ? `<div style="font-size:10px; color:var(--point-color); font-weight:700;">+${evts.length - 3}건 더보기</div>` : ''}
        </div>
      `;
    }
    grid.innerHTML = html;
  }

  function renderEventCardsHtml(evts) {
    if (!evts || evts.length === 0) {
      return `<p style="color:var(--text-secondary); padding:12px 0;">해당 일자에 등록된 일정/업무/체크리스트 내역이 없습니다.</p>`;
    }
    const badgeClass = (t) => t === 'srv' ? 'badge-progress' : t === 'wrk' ? 'badge-done' : 'badge-pending';
    return evts.map((e) => `
      <div class="cal-detail-item">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
          <div style="font-weight:700; font-size:14px;">
            <span class="badge ${badgeClass(e.type)}">${TeodUI.escapeHtml(e.badge)}</span>
            ${TeodUI.escapeHtml(e.title)}
          </div>
          <a href="${e.linkHref}" class="btn btn-sm">${e.linkText}</a>
        </div>
        <div style="margin-top:8px; white-space:pre-wrap; font-size:13px;">${TeodUI.escapeHtml(e.detail)}</div>
        <div class="cal-detail-meta">${TeodUI.escapeHtml(e.meta)}</div>
      </div>
    `).join('');
  }

  function openDayModal(dateStr) {
    const modal = document.getElementById('calDetailModal');
    const evts = dateEventsMap[dateStr] || [];
    document.getElementById('calModalTitle').textContent = `📅 ${dateStr} 통합 상세 일정 (${evts.length}건)`;
    document.getElementById('calModalBody').innerHTML = renderEventCardsHtml(evts);
    modal.classList.add('open');
  }

  function openSingleEventModal(dateStr, index) {
    const modal = document.getElementById('calDetailModal');
    const evts = dateEventsMap[dateStr] || [];
    const target = evts[index];
    document.getElementById('calModalTitle').textContent = `🔍 ${dateStr} 일정 상세내용`;
    document.getElementById('calModalBody').innerHTML = renderEventCardsHtml(target ? [target] : evts);
    modal.classList.add('open');
  }

  return { init, openDayModal, openSingleEventModal };
})();
