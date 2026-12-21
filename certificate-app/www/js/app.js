(function () {
  const STORAGE_HISTORY = 'euphoria_cert_history_v1';
  const STORAGE_RECENT_COURSES = 'euphoria_cert_recent_courses_v1';

  const els = {
    studentName: document.getElementById('studentName'),
    countryCode: document.getElementById('countryCode'),
    whatsappNumber: document.getElementById('whatsappNumber'),
    courseName: document.getElementById('courseName'),
    clearCourseBtn: document.getElementById('clearCourseBtn'),
    courseSuggestions: document.getElementById('courseSuggestions'),
    issueDate: document.getElementById('issueDate'),
    nativeDatePicker: document.getElementById('nativeDatePicker'),
    certCanvas: document.getElementById('certCanvas'),
    sendWaBtn: document.getElementById('sendWaBtn'),
    downloadPngBtn: document.getElementById('downloadPngBtn'),
    openChatBtn: document.getElementById('openChatBtn'),
    actionStatus: document.getElementById('actionStatus'),
    historyList: document.getElementById('historyList'),
    toast: document.getElementById('statusToast'),
  };

  let allCourses = [];
  let renderTimer = null;

  function setStatus(msg, isError) {
    if (!els.actionStatus) return;
    els.actionStatus.textContent = msg;
    els.actionStatus.classList.toggle('error', !!isError);
    els.actionStatus.hidden = !msg;
  }

  function showToast(msg, isError) {
    setStatus(msg, !!isError);
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => els.toast.classList.remove('show'), 3200);
  }

  function formatOrdinalDate(dateObj) {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const d = dateObj.getDate();
    let suffix = 'th';
    if (d % 10 === 1 && d !== 11) suffix = 'st';
    else if (d % 10 === 2 && d !== 12) suffix = 'nd';
    else if (d % 10 === 3 && d !== 13) suffix = 'rd';
    return `${d}${suffix} ${months[dateObj.getMonth()]} ${dateObj.getFullYear()}`;
  }

  function cleanPhone(ccInput, numInput) {
    const cc = (ccInput || '91').replace(/\D/g, '') || '91';
    let digits = (numInput || '').replace(/\D/g, '');
    if (digits.length > 10 && digits.startsWith(cc)) {
      digits = digits.slice(cc.length);
    }
    if (digits.length === 11 && digits.startsWith('0')) {
      digits = digits.slice(1);
    }
    return digits ? `${cc}${digits}` : '';
  }

  function sanitizeFilename(name) {
    return (name || 'student')
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 48) || 'certificate';
  }

  function getNativePlugin() {
    const cap = window.Capacitor;
    if (!cap) return null;
    if (cap.Plugins && cap.Plugins.WhatsAppShare) return cap.Plugins.WhatsAppShare;
    if (typeof cap.nativePromise === 'function') {
      return {
        shareCertificate: (opts) => cap.nativePromise('WhatsAppShare', 'shareCertificate', opts),
        openChat: (opts) => cap.nativePromise('WhatsAppShare', 'openChat', opts),
        saveToDownloads: (opts) => cap.nativePromise('WhatsAppShare', 'saveToDownloads', opts),
      };
    }
    return null;
  }

  function scheduleRender() {
    clearTimeout(renderTimer);
    renderTimer = setTimeout(() => {
      CertificateRenderer.renderCertificate(els.certCanvas, {
        studentName: els.studentName.value,
        courseName: els.courseName.value,
        issueDate: els.issueDate.value,
      }).catch((err) => console.error('Render error:', err));
    }, 60);
  }

  function saveHistory(entry) {
    const list = loadHistory();
    const filtered = list.filter(
      (item) => !(item.studentName === entry.studentName && item.phone === entry.phone && item.courseName === entry.courseName)
    );
    filtered.unshift(entry);
    localStorage.setItem(STORAGE_HISTORY, JSON.stringify(filtered.slice(0, 20)));
    renderHistory();
  }

  function loadHistory() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_HISTORY) || '[]');
    } catch {
      return [];
    }
  }

  function renderHistory() {
    const list = loadHistory();
    if (!list.length) {
      els.historyList.innerHTML = '<div class="helper-note">No certificates generated yet on this device.</div>';
      return;
    }
    els.historyList.innerHTML = '';
    list.forEach((item) => {
      const row = document.createElement('div');
      row.className = 'history-item';

      const meta = document.createElement('div');
      meta.className = 'history-meta';

      const nameEl = document.createElement('div');
      nameEl.className = 'history-name';
      nameEl.textContent = item.studentName;

      const subEl = document.createElement('div');
      subEl.className = 'history-sub';
      subEl.textContent = `${item.phone ? '+' + item.phone + ' • ' : ''}${item.courseName} • ${item.issueDate}`;

      meta.appendChild(nameEl);
      meta.appendChild(subEl);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'history-reload';
      btn.textContent = 'Load';
      btn.addEventListener('click', () => {
        els.studentName.value = item.studentName;
        els.whatsappNumber.value = item.rawPhone || (item.phone ? item.phone.replace(/^91/, '') : '');
        els.courseName.value = item.courseName;
        updateClearCourseBtn();
        els.issueDate.value = item.issueDate;
        scheduleRender();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });

      row.appendChild(meta);
      row.appendChild(btn);
      els.historyList.appendChild(row);
    });
  }

  function loadRecentCourses() {
    try {
      const list = JSON.parse(localStorage.getItem(STORAGE_RECENT_COURSES) || '[]');
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  }

  function saveRecentCourse(courseName) {
    const clean = (courseName || '').trim();
    if (!clean) return;
    const lower = clean.toLowerCase();
    const list = loadRecentCourses().filter((c) => c.trim().toLowerCase() !== lower);
    list.unshift(clean);
    localStorage.setItem(STORAGE_RECENT_COURSES, JSON.stringify(list.slice(0, 30)));
  }

  function updateClearCourseBtn() {
    if (els.clearCourseBtn) {
      els.clearCourseBtn.hidden = !els.courseName.value.trim();
    }
  }

  function renderSuggestions(query) {
    const q = (query || '').trim().toLowerCase();
    const recent = loadRecentCourses();
    const recentMatches = q
      ? recent.filter((c) => c.toLowerCase().includes(q))
      : recent;

    const seen = new Set(recentMatches.map((c) => c.toLowerCase()));
    const catalogMatches = (q
      ? allCourses.filter((c) => c.toLowerCase().includes(q))
      : allCourses
    ).filter((c) => !seen.has(c.toLowerCase()));

    const combined = [
      ...recentMatches.map((title) => ({ title, isRecent: true })),
      ...catalogMatches.slice(0, 20).map((title) => ({ title, isRecent: false })),
    ];

    if (!combined.length) {
      els.courseSuggestions.classList.remove('open');
      return;
    }

    els.courseSuggestions.innerHTML = '';
    combined.forEach(({ title, isRecent }) => {
      const div = document.createElement('div');
      div.className = 'course-item';

      const textSpan = document.createElement('span');
      textSpan.textContent = title;
      div.appendChild(textSpan);

      if (isRecent) {
        const badge = document.createElement('span');
        badge.className = 'course-badge';
        badge.textContent = 'Recent';
        div.appendChild(badge);
      }

      const selectCourse = (e) => {
        e.preventDefault();
        els.courseName.value = title;
        updateClearCourseBtn();
        els.courseSuggestions.classList.remove('open');
        scheduleRender();
      };
      div.addEventListener('pointerdown', selectCourse);
      div.addEventListener('mousedown', selectCourse);
      els.courseSuggestions.appendChild(div);
    });
    els.courseSuggestions.classList.add('open');
  }

  async function renderPngDataUrl() {
    await CertificateRenderer.renderCertificate(els.certCanvas, {
      studentName: els.studentName.value,
      courseName: els.courseName.value,
      issueDate: els.issueDate.value,
    });
    return els.certCanvas.toDataURL('image/png');
  }

  function triggerDownload(dataUrl, fileName) {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  async function handleSendWhatsApp() {
    const studentName = els.studentName.value.trim();
    const courseName = els.courseName.value.trim();
    const issueDate = els.issueDate.value.trim();
    const fullPhone = cleanPhone(els.countryCode.value, els.whatsappNumber.value);

    if (!studentName) {
      showToast('Please enter Student Name', true);
      els.studentName.focus();
      return;
    }
    if (!courseName) {
      showToast('Please enter or select Course Name', true);
      els.courseName.focus();
      return;
    }

    saveRecentCourse(courseName);
    setStatus('Preparing certificate...', false);

    try {
      const dataUrl = await renderPngDataUrl();
      const base64 = dataUrl.split(',')[1];
      const fileName = `Certificate_${sanitizeFilename(studentName)}.png`;
      const caption = `Congratulations ${studentName}! Here is your Certificate of Achievement for completing "${courseName}" from Euphoria Live Classes.`;

      saveHistory({
        studentName,
        courseName,
        issueDate,
        phone: fullPhone,
        rawPhone: els.whatsappNumber.value.trim(),
        createdAt: new Date().toISOString(),
      });

      const plugin = getNativePlugin();
      if (plugin) {
        const res = await plugin.shareCertificate({
          base64,
          fileName,
          phone: fullPhone,
          caption,
        });
        showToast(`Opened ${(res && res.package) || 'WhatsApp'} with certificate`);
        return;
      }

      const blob = await (await fetch(dataUrl)).blob();
      const file = new File([blob], fileName, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: 'Euphoria Certificate',
          text: caption,
        });
      } else {
        triggerDownload(dataUrl, fileName);
        if (fullPhone) {
          window.open(`https://wa.me/${fullPhone}?text=${encodeURIComponent(caption)}`, '_blank');
        }
        showToast('Certificate downloaded.');
      }
    } catch (err) {
      console.error(err);
      const msg = (err && (err.message || err.errorMessage)) || String(err);
      showToast('Could not open WhatsApp: ' + msg, true);
    }
  }

  async function handleDownloadPng() {
    const studentName = els.studentName.value.trim() || 'Student';
    const courseName = els.courseName.value.trim();
    if (courseName) saveRecentCourse(courseName);
    const dataUrl = await renderPngDataUrl();
    const fileName = `Certificate_${sanitizeFilename(studentName)}.png`;

    const plugin = getNativePlugin();
    if (plugin && plugin.saveToDownloads) {
      try {
        const res = await plugin.saveToDownloads({
          base64: dataUrl.split(',')[1],
          fileName,
        });
        showToast(`Saved to Gallery: ${res.savedName || fileName}`);
        return;
      } catch (err) {
        console.warn('Native save fallback:', err);
      }
    }
    triggerDownload(dataUrl, fileName);
    showToast('Certificate PNG saved!');
  }

  async function handleOpenChatOnly() {
    const studentName = els.studentName.value.trim();
    const courseName = els.courseName.value.trim();
    const issueDate = els.issueDate.value.trim();
    const fullPhone = cleanPhone(els.countryCode.value, els.whatsappNumber.value);

    if (!studentName) {
      showToast('Please enter Student Name', true);
      els.studentName.focus();
      return;
    }
    if (!fullPhone || fullPhone.length < 10) {
      showToast('Enter a valid 10-digit WhatsApp Number first', true);
      els.whatsappNumber.focus();
      return;
    }
    if (!courseName) {
      showToast('Please enter or select Course Name', true);
      els.courseName.focus();
      return;
    }

    saveRecentCourse(courseName);
    setStatus('Saving certificate & opening student chat...', false);

    try {
      const dataUrl = await renderPngDataUrl();
      const fileName = `Certificate_${sanitizeFilename(studentName)}.png`;
      const text = `Congratulations ${studentName}! Here is your Certificate of Achievement for completing "${courseName}" from Euphoria Live Classes.`;

      saveHistory({
        studentName,
        courseName,
        issueDate,
        phone: fullPhone,
        rawPhone: els.whatsappNumber.value.trim(),
        createdAt: new Date().toISOString(),
      });

      const plugin = getNativePlugin();
      if (plugin) {
        if (plugin.saveToDownloads) {
          await plugin.saveToDownloads({
            base64: dataUrl.split(',')[1],
            fileName,
          });
        }
        await plugin.openChat({
          phone: fullPhone,
          text,
        });
        showToast('Saved cert to Gallery & opened WhatsApp chat!');
        return;
      }

      triggerDownload(dataUrl, fileName);
      window.open(`https://wa.me/${fullPhone}?text=${encodeURIComponent(text)}`, '_blank');
    } catch (err) {
      console.error(err);
      const msg = (err && (err.message || err.errorMessage)) || String(err);
      showToast('Open chat failed: ' + msg, true);
    }
  }

  async function init() {
    els.issueDate.value = formatOrdinalDate(new Date());
    els.courseName.value = '';
    updateClearCourseBtn();

    try {
      const resp = await fetch('data/courses.json');
      allCourses = await resp.json();
    } catch (e) {
      console.warn('Could not load courses.json:', e);
    }

    renderHistory();

    ['input', 'change'].forEach((ev) => {
      els.studentName.addEventListener(ev, scheduleRender);
      els.issueDate.addEventListener(ev, scheduleRender);
    });

    els.courseName.addEventListener('input', () => {
      updateClearCourseBtn();
      renderSuggestions(els.courseName.value);
      scheduleRender();
    });
    els.courseName.addEventListener('focus', () => renderSuggestions(els.courseName.value));
    els.courseName.addEventListener('click', () => renderSuggestions(els.courseName.value));
    els.courseName.addEventListener('blur', () => {
      setTimeout(() => els.courseSuggestions.classList.remove('open'), 200);
    });

    if (els.clearCourseBtn) {
      els.clearCourseBtn.addEventListener('click', () => {
        els.courseName.value = '';
        updateClearCourseBtn();
        renderSuggestions('');
        scheduleRender();
        els.courseName.focus();
      });
    }

    els.nativeDatePicker.addEventListener('change', () => {
      if (els.nativeDatePicker.value) {
        const [y, m, d] = els.nativeDatePicker.value.split('-').map(Number);
        els.issueDate.value = formatOrdinalDate(new Date(y, m - 1, d));
        scheduleRender();
      }
    });

    els.sendWaBtn.addEventListener('click', handleSendWhatsApp);
    els.downloadPngBtn.addEventListener('click', handleDownloadPng);
    els.openChatBtn.addEventListener('click', handleOpenChatOnly);

    await CertificateRenderer.renderCertificate(els.certCanvas, {
      studentName: els.studentName.value || 'Mrs. Shampa Mukherjee',
      courseName: els.courseName.value,
      issueDate: els.issueDate.value,
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
