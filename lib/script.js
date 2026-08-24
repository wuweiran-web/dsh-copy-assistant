// dsh-copy-assistant — injected into the DSH renderer <head>.
// Runs once on load; adds a right-click copy/paste menu and image click/drag copy.
(function () {
  'use strict';

  if (window.__DSH_COPY_ASSISTANT__) return;      // guard against double injection
  window.__DSH_COPY_ASSISTANT__ = true;

  // ------------------------------------------------------------------
  // 1) Right-click context menu
  // ------------------------------------------------------------------
  // 记录右键时点击的可编辑元素，防止菜单弹出后焦点被夺走
  let menuEditable = null;

  function buildMenu(x, y, target) {
    removeMenu();
    // 右键时记住此刻的可编辑输入框（菜单弹出会抢焦点，但粘贴要用它）
    menuEditable = findEditable(target);
    const img = target && target.closest ? target.closest('img') : null;
    const menu = document.createElement('div');
    menu.id = 'dsh-copy-menu';
    Object.assign(menu.style, {
      position: 'fixed', zIndex: 2147483647, minWidth: '142px',
      background: '#fff', border: '1px solid #d0d0d0', borderRadius: '8px',
      boxShadow: '0 6px 20px rgba(0,0,0,.18)', padding: '4px',
      fontSize: '13px', color: '#222', fontFamily: 'system-ui, sans-serif'
    });

    const addItem = (label, fn, disabled) => {
      const it = document.createElement('div');
      it.textContent = label;
      Object.assign(it.style, {
        padding: '6px 12px', borderRadius: '6px',
        cursor: disabled ? 'default' : 'pointer', opacity: disabled ? '.45' : '1'
      });
      it.addEventListener('mouseenter', () => { it.style.background = '#f0f0f0'; });
      it.addEventListener('mouseleave', () => { it.style.background = 'transparent'; });
      // 用 mousedown + preventDefault：阻止菜单项点击抢走输入框焦点
      it.addEventListener('mousedown', (e) => e.preventDefault());
      if (!disabled) it.addEventListener('click', () => { fn(); removeMenu(); });
      menu.appendChild(it);
    };

    if (img) {
      addItem('复制图片', () => copyImage(img));
      addItem('复制图片地址', () => copyText(img.currentSrc || img.src));
    }

    const sel = window.getSelection ? window.getSelection().toString() : '';
    addItem('复制选中文本', () => copyText(sel), !sel);
    addItem('粘贴', () => pasteText(), false);
    addItem('全选', () => selectAll(), false);

    document.body.appendChild(menu);
    const mw = menu.offsetWidth, mh = menu.offsetHeight;
    menu.style.left = Math.min(x, window.innerWidth - mw - 8) + 'px';
    menu.style.top = Math.min(y, window.innerHeight - mh - 8) + 'px';
  }

  // 从目标或其祖先里找出可编辑输入框
  function findEditable(node) {
    if (!node) return document.activeElement;
    const isEditable = (n) => n && (n.tagName === 'TEXTAREA' || (n.tagName === 'INPUT' && /text|search|url|email|password/i.test(n.type)) || n.isContentEditable);
    if (isEditable(node)) return node;
    const p = node.closest ? node.closest('textarea, input[type=text], input[type=search], [contenteditable="true"]') : null;
    if (p) return p;
    return document.activeElement;
  }

  function removeMenu() {
    const m = document.getElementById('dsh-copy-menu');
    if (m) m.remove();
  }

  document.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    buildMenu(e.clientX, e.clientY, e.target);
  }, true);
  document.addEventListener('click', removeMenu, true);
  document.addEventListener('scroll', removeMenu, true);

  // ------------------------------------------------------------------
  // 2) Clipboard helpers
  // ------------------------------------------------------------------
  function copyText(text) {
    if (!text) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(() => fallbackCopyText(text));
    } else fallbackCopyText(text);
    toast('已复制');
  }

  function fallbackCopyText(text) {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    ta.remove();
  }

  function copyImage(img) {
    const src = img.currentSrc || img.src;
    if (!src) return;
    if (img.complete && img.naturalWidth > 0) {
      try {
        const c = document.createElement('canvas');
        c.width = img.naturalWidth; c.height = img.naturalHeight;
        c.getContext('2d').drawImage(img, 0, 0);
        c.toBlob((blob) => { if (blob) writeClipboardImage(blob); else fetchCopy(src); }, 'image/png');
        return;
      } catch (e) {}
    }
    fetchCopy(src);
  }

  function fetchCopy(src) {
    fetch(src).then(r => r.blob()).then(b => writeClipboardImage(b))
      .catch(() => fallbackCopyText(src));
  }

  function writeClipboardImage(blob) {
    if (!blob) return;
    if (navigator.clipboard && navigator.clipboard.write) {
      const ClipItem = window.ClipboardItem;
      if (ClipItem) {
        navigator.clipboard.write([new ClipItem({ [blob.type || 'image/png']: blob })])
          .then(() => toast('已复制图片'))
          .catch(() => fallbackCopyText('图片已复制(格式受限)'));
      } else fallbackCopyText('图片已复制(格式受限)');
    } else toast('当前环境不支持复制位图');
  }

  function pasteText() {
    // 用右键时捕获的输入框，而不是当前 activeElement（菜单弹出已抢走焦点）
    const el = menuEditable || (document.activeElement && (document.activeElement.tagName === 'TEXTAREA' || document.activeElement.tagName === 'INPUT' || document.activeElement.isContentEditable) ? document.activeElement : null);
    if (!el) {
      toast('未定位到输入框：请先点击输入框再右键粘贴');
      return;
    }
    // 重新聚焦到输入框（放在菜单项 mousedown preventDefault 之后仍稳定）
    try { el.focus(); } catch (e) {}

    // 读剪贴板文本；失败时把真实原因显示出来
    navigator.clipboard.readText().then(text => {
      if (!text) { toast('剪贴板为空'); return; }
      let inserted = false;
      try { inserted = document.execCommand('insertText', false, text); } catch (e) { inserted = false; }
      if (!inserted) insertManually(el, text);
      toast('已粘贴');
    }).catch(err => {
      toast('无法读取剪贴板: ' + (err && err.message ? err.message : '权限被拒'));
    });
  }

  // 手动把文本插到光标处（不依赖 execCommand 的兜底实现）
  function insertManually(el, text) {
    try {
      const start = el.selectionStart ?? el.value.length;
      const end = el.selectionEnd ?? start;
      el.value = el.value.slice(0, start) + text + el.value.slice(end);
      const pos = start + text.length;
      try { el.setSelectionRange(pos, pos); } catch (e) {}
      el.dispatchEvent(new Event('input', { bubbles: true }));
    } catch (e) {}
  }

  // 给可编辑区挂 paste 监听（保留原生默认，不覆盖）
  function attachPasteTarget(root) {
    root.querySelectorAll('textarea, input[type=text], input[type=search], [contenteditable="true"]').forEach(el => {
      if (el.__dshPasteReady) return;
      el.__dshPasteReady = true;
      el.addEventListener('paste', (e) => {
        // 让默认粘贴行为自己处理；这里不做覆盖，避免和原生冲突
      });
    });
  }

  function selectAll() {
    const el = document.activeElement;
    if (el && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT')) { el.select(); return; }
    document.execCommand('selectAll', false, null);
  }

  // ------------------------------------------------------------------
  // 3) Bubble images: click-to-copy + drag-to-copy
  // ------------------------------------------------------------------
  function attachImageHandlers(img) {
    if (img.__dshCopyReady) return;
    img.__dshCopyReady = true;
    img.style.cursor = img.style.cursor || 'copy';
    img.title = img.title || '单击复制图片 · 可拖动保存';
    img.addEventListener('click', (e) => { e.preventDefault(); copyImage(img); }, true);
    img.addEventListener('dragstart', (e) => {
      e.preventDefault();
      const src = img.currentSrc || img.src;
      if (src) { e.dataTransfer.setData('text/uri-list', src); e.dataTransfer.setData('text/plain', src); }
      copyImage(img); toast('图片已复制');
    }, true);
  }

  const seen = new WeakSet();
  function scanImages(root) {
    (root || document).querySelectorAll('img').forEach(img => {
      if (!seen.has(img)) { seen.add(img); attachImageHandlers(img); }
    });
    attachPasteTarget(root || document);
  }

  scanImages(document);
  const obs = new MutationObserver((muts) => {
    for (const m of muts) m.addedNodes.forEach(n => {
      if (n.nodeType === 1) scanImages(n);
    });
  });
  if (document.body) obs.observe(document.body, { childList: true, subtree: true });
  else document.addEventListener('DOMContentLoaded', () => obs.observe(document.body, { childList: true, subtree: true }));

  // ------------------------------------------------------------------
  // 4) Toast
  // ------------------------------------------------------------------
  function toast(text) {
    let t = document.getElementById('dsh-copy-toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'dsh-copy-toast';
      Object.assign(t.style, {
        position: 'fixed', bottom: '24px', left: '50%', transform: 'translateX(-50%)',
        background: 'rgba(0,0,0,.78)', color: '#fff', padding: '8px 16px',
        borderRadius: '8px', zIndex: 2147483647, fontSize: '13px',
        boxShadow: '0 4px 14px rgba(0,0,0,.3)', transition: 'opacity .3s'
      });
      document.body.appendChild(t);
    }
    t.textContent = text; t.style.opacity = '1';
    clearTimeout(t.__h);
    t.__h = setTimeout(() => { t.style.opacity = '0'; }, 1200);
  }

  function downloadBlob(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name || 'clipboard.png';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  console.log('[DSH Copy Assistant] loaded');
})();
