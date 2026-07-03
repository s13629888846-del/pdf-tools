// PDF 工具箱 - 核心逻辑
const { PDFDocument } = PDFLib;

let currentTool = null;
let files = [];

// 打开工具弹窗
function openTool(tool) {
  currentTool = tool;
  files = [];
  const overlay = document.getElementById('modalOverlay');
  const content = document.getElementById('modalContent');

  const config = {
    merge: { title: '合并PDF', sub: '选择多个PDF文件，合并为一个文件', accept: '.pdf', multiple: true },
    split: { title: '拆分PDF', sub: '上传一个PDF，按页面拆分成多个文件', accept: '.pdf', multiple: false },
    extract: { title: '提取页面', sub: '从一个PDF中提取指定页面', accept: '.pdf', multiple: false },
    compress: { title: '压缩PDF', sub: '减小PDF文件大小', accept: '.pdf', multiple: false },
    rotate: { title: '旋转PDF', sub: '旋转PDF页面方向', accept: '.pdf', multiple: false },
    remove: { title: '删除页面', sub: '从PDF中删除指定页面', accept: '.pdf', multiple: false }
  };

  const c = config[tool];
  content.innerHTML = `
    <h2>${c.title}</h2>
    <p class="sub">${c.sub}</p>
    <div class="dropzone" id="dropzone" onclick="document.getElementById('fileInput').click()">
      <div class="dz-icon">📁</div>
      <div class="dz-text">点击选择文件 或拖拽文件到这里</div>
      <div class="dz-hint">支持 PDF 格式</div>
    </div>
    <input type="file" id="fileInput" accept="${c.accept}" ${c.multiple ? 'multiple' : ''} style="display:none" onchange="handleFiles(this.files)">
    <div class="file-list" id="fileList"></div>
    ${tool === 'extract' || tool === 'remove' ? '<div style="margin-top:12px"><label style="font-size:13px;color:#666">页面范围（如：1,2,5-8）</label><input type="text" id="pageRange" placeholder="1,3,5-8" style="width:100%;padding:8px 12px;border:1px solid #d0d5dd;border-radius:8px;margin-top:4px;font-size:14px"></div>' : ''}
    ${tool === 'rotate' ? '<div style="margin-top:12px"><label style="font-size:13px;color:#666">旋转角度</label><select id="rotateAngle" style="width:100%;padding:8px 12px;border:1px solid #d0d5dd;border-radius:8px;margin-top:4px;font-size:14px"><option value="90">顺时针 90°</option><option value="180">180°</option><option value="270">逆时针 90°</option></select></div>' : ''}
    <button class="btn btn-primary" id="actionBtn" onclick="processPDF()" disabled>${c.title}</button>
    <div class="result-box" id="resultBox"></div>
    <button class="btn btn-secondary" style="margin-top:12px;width:100%" onclick="closeModal()">关闭</button>
  `;

  overlay.classList.add('active');
  setupDropzone();
}

function closeModal() {
  document.getElementById('modalOverlay').classList.remove('active');
  currentTool = null;
  files = [];
}

function setupDropzone() {
  const dz = document.getElementById('dropzone');
  if (!dz) return;
  dz.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('dragover'); });
  dz.addEventListener('dragleave', () => dz.classList.remove('dragover'));
  dz.addEventListener('drop', e => {
    e.preventDefault();
    dz.classList.remove('dragover');
    handleFiles(e.dataTransfer.files);
  });
}

function handleFiles(fileList) {
  const arr = Array.from(fileList).filter(f => f.type === 'application/pdf' || f.name.endsWith('.pdf'));
  if (['split','extract','compress','rotate','remove'].includes(currentTool)) {
    files = arr.slice(0, 1);
  } else {
    files = [...files, ...arr];
  }
  renderFileList();
  updateActionBtn();
}

function renderFileList() {
  const list = document.getElementById('fileList');
  if (!list) return;
  list.innerHTML = files.map((f, i) => `
    <div class="file-item">
      <span>📄 ${f.name} (${formatSize(f.size)})</span>
      <span class="remove" onclick="removeFile(${i})">✕</span>
    </div>
  `).join('');
}

function removeFile(i) {
  files.splice(i, 1);
  renderFileList();
  updateActionBtn();
}

function updateActionBtn() {
  const btn = document.getElementById('actionBtn');
  if (!btn) return;
  btn.disabled = files.length === 0;
}

function formatSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / 1048576).toFixed(1) + ' MB';
}

async function processPDF() {
  const btn = document.getElementById('actionBtn');
  const result = document.getElementById('resultBox');
  btn.disabled = true;
  btn.textContent = '处理中...';
  result.classList.remove('active');

  try {
    let outputBytes, outputName;
    switch (currentTool) {
      case 'merge': { const r = await mergePDFs(files); outputBytes = r.bytes; outputName = 'merged.pdf'; break; }
      case 'split': { const r = await splitPDF(files[0]); outputBytes = r.bytes; outputName = r.name; break; }
      case 'extract': { const range = document.getElementById('pageRange').value; const r = await extractPages(files[0], range); outputBytes = r.bytes; outputName = 'extracted.pdf'; break; }
      case 'compress': { const r = await compressPDF(files[0]); outputBytes = r.bytes; outputName = 'compressed.pdf'; break; }
      case 'rotate': { const angle = parseInt(document.getElementById('rotateAngle').value); const r = await rotatePDF(files[0], angle); outputBytes = r.bytes; outputName = 'rotated.pdf'; break; }
      case 'remove': { const range = document.getElementById('pageRange').value; const r = await removePages(files[0], range); outputBytes = r.bytes; outputName = 'removed.pdf'; break; }
    }

    const blob = new Blob([outputBytes], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    result.innerHTML = `<div class="success">✅ 处理成功！</div><div style="font-size:13px;color:#666;margin-bottom:12px">文件大小: ${formatSize(outputBytes.length)}</div><a class="btn btn-primary" href="${url}" download="${outputName}" style="text-decoration:none">⬇️ 下载文件</a>`;
    result.classList.add('active');
  } catch (err) {
    result.innerHTML = `<div style="color:#e74c3c;font-size:14px">❌ 处理失败: ${err.message}</div>`;
    result.classList.add('active');
  } finally {
    btn.disabled = false;
    btn.textContent = '重新处理';
  }
}

async function loadPDF(file) {
  const buffer = await file.arrayBuffer();
  return PDFDocument.load(buffer);
}

async function mergePDFs(fileList) {
  const mergedDoc = await PDFDocument.create();
  for (const file of fileList) {
    const doc = await loadPDF(file);
    const pages = await mergedDoc.copyPages(doc, doc.getPageIndices());
    pages.forEach(p => mergedDoc.addPage(p));
  }
  return { bytes: await mergedDoc.save() };
}

async function splitPDF(file) {
  const doc = await loadPDF(file);
  const zip = new JSZip();
  for (let i = 0; i < doc.getPageCount(); i++) {
    const newDoc = await PDFDocument.create();
    const [page] = await newDoc.copyPages(doc, [i]);
    newDoc.addPage(page);
    zip.file(`page_${i + 1}.pdf`, await newDoc.save());
  }
  const zipBytes = await zip.generateAsync({ type: 'uint8array' });
  return { bytes: zipBytes, name: 'split_pages.zip' };
}

function parseRange(rangeStr, maxPage) {
  const pages = new Set();
  rangeStr.split(',').forEach(part => {
    const trimmed = part.trim();
    if (trimmed.includes('-')) {
      const [start, end] = trimmed.split('-').map(Number);
      for (let i = start; i <= end; i++) if (i >= 1 && i <= maxPage) pages.add(i - 1);
    } else {
      const n = parseInt(trimmed);
      if (n >= 1 && n <= maxPage) pages.add(n - 1);
    }
  });
  return Array.from(pages).sort((a, b) => a - b);
}

async function extractPages(file, rangeStr) {
  const doc = await loadPDF(file);
  const indices = parseRange(rangeStr, doc.getPageCount());
  if (indices.length === 0) throw new Error('未找到有效的页面范围');
  const newDoc = await PDFDocument.create();
  const pages = await newDoc.copyPages(doc, indices);
  pages.forEach(p => newDoc.addPage(p));
  return { bytes: await newDoc.save() };
}

async function removePages(file, rangeStr) {
  const doc = await loadPDF(file);
  const toRemove = new Set(parseRange(rangeStr, doc.getPageCount()));
  const keep = [];
  for (let i = 0; i < doc.getPageCount(); i++) if (!toRemove.has(i)) keep.push(i);
  if (keep.length === 0) throw new Error('不能删除所有页面');
  const newDoc = await PDFDocument.create();
  const pages = await newDoc.copyPages(doc, keep);
  pages.forEach(p => newDoc.addPage(p));
  return { bytes: await newDoc.save() };
}

async function compressPDF(file) {
  const doc = await loadPDF(file);
  // pdf-lib save with useObjectStreams for compression
  const bytes = await doc.save({ useObjectStreams: true, addDefaultPage: false });
  return { bytes };
}

async function rotatePDF(file, angle) {
  const doc = await loadPDF(file);
  const pages = doc.getPages();
  pages.forEach(page => {
    const current = page.getRotation().angle;
    page.setRotation(PDFLib.degrees(current + angle));
  });
  return { bytes: await doc.save() };
}

// 点击遮罩关闭
document.getElementById('modalOverlay').addEventListener('click', function(e) {
  if (e.target === this) closeModal();
});
