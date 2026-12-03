'use strict';

const paths = {
  grid: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 9v12m6-12v12M3 15h18"/>',
  table: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M10 9v11M3 14h18"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5m-18 4 9 5 9-5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
  file: '<path d="M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10Zm0 0v7h7M8 14h8m-8 3h6"/>',
  shield: '<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/>',
  spark: '<path d="M12 2c0 5-4 10-9 10 5 0 9 5 9 10 0-5 4-10 9-10-5 0-9-5-9-10Z"/>',
  upload: '<path d="M12 16V4m-4 4 4-4 4 4M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/>',
  download: '<path d="M12 4v12m-4-4 4 4 4-4M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>'
};

function icon(name) {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths[name] + '</svg>';
}

document.querySelectorAll('[data-icon]').forEach(element => { element.innerHTML = icon(element.dataset.icon); });
const byId = id => document.getElementById(id);
const grid = byId('grid');
const picker = byId('picker');
const folderPicker = byId('folder-picker');
const dropzone = byId('dropzone');
const fileList = byId('file-list');
const format = byId('format');
const size = byId('page-size');
const number = new Intl.NumberFormat();
const pathOrder = new Intl.Collator(undefined, {numeric: true});
const files = [];
let selected = null;
let workspacePage = location.hash === '#data-options' ? 'data-options' : 'combined';
let sheet = {headers: [], rows: []};
let page = 0;
let imports = Promise.resolve();
let driveReady = false;
let driveBusy = false;

function plural(count, word) {
  return number.format(count) + ' ' + word + (count === 1 ? '' : 's');
}

function report(message, error = false) {
  const status = byId('status');
  status.textContent = message;
  status.hidden = !message;
  status.classList.toggle('error', error);
}

function renderSidebar() {
  byId('combined-count').textContent = number.format(files.reduce((total, file) => total + file.rows.length, 0));
  byId('combined').classList.toggle('selected', !selected && workspacePage === 'combined');
  byId('combined').setAttribute('aria-pressed', String(!selected && workspacePage === 'combined'));
  byId('data-options').classList.toggle('selected', !selected && workspacePage === 'data-options');
  byId('data-options').setAttribute('aria-pressed', String(!selected && workspacePage === 'data-options'));
  byId('no-files').hidden = files.length > 0;
  fileList.replaceChildren();

  for (const file of files) {
    const item = document.createElement('li');
    const open = document.createElement('button');
    open.type = 'button';
    open.className = 'side-item';
    open.classList.toggle('selected', file === selected);
    open.setAttribute('aria-pressed', String(file === selected));
    open.title = file.name;
    open.innerHTML = icon('file');
    const label = document.createElement('span');
    label.textContent = file.name;
    open.append(label);
    open.addEventListener('click', () => navigate('combined', file));

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'remove';
    remove.innerHTML = icon('close');
    remove.title = 'Remove ' + file.name;
    remove.setAttribute('aria-label', remove.title);
    remove.addEventListener('click', () => {
      files.splice(files.indexOf(file), 1);
      select(selected === file ? null : selected);
      byId('combined').focus();
      report('Removed ' + file.name + '.');
    });

    item.append(open, remove);
    fileList.append(item);
  }
}

function select(file) {
  selected = file;
  page = 0;
  const active = file ? [file] : files;
  const optionsPage = workspacePage === 'data-options' && !file;
  const mode = optionsPage ? byId('data-kind').value : 'both';
  byId('data-selection').hidden = !optionsPage;
  const data = SheetData.selectedData(active, mode);
  sheet = file ? {headers: data.headers.slice(1), rows: data.rows.map(row => row.slice(1))} : data;
  const excluded = active.filter(item => !SheetData.selectedData([item], mode).rows.length).length;
  byId('selection-info').textContent = excluded
    ? plural(excluded, 'file') + ' with no matching data for this selection.'
    : '';
  byId('selection-info').hidden = !excluded;
  const title = file?.name ?? (optionsPage ? 'Data options' : 'Combined sheet');
  byId('title').textContent = title;
  byId('crumb').textContent = title;
  byId('description').textContent = file
    ? 'Preview and export this file’s data table.'
    : optionsPage ? 'Choose recorded data to preview and export from your imported files.'
    : files.length ? plural(files.length, 'file') + ' in import order.' : 'Import lab files and combine their rows into a single sheet.';
  byId('metadata').hidden = !file?.metadata.length;
  byId('metadata').open = false;
  byId('metadata-text').textContent = file?.metadata.join('\n') ?? '';
  byId('sheet-note').hidden = Boolean(file);
  renderSidebar();
  renderGrid();
}

function addHeader(row, label, className = '') {
  const cell = document.createElement('th');
  cell.scope = 'col';
  cell.className = className;
  cell.textContent = label;
  row.append(cell);
}

function renderGrid() {
  const {headers, rows} = sheet;
  const pageSize = Number(size.value);
  const start = page * pageSize;
  const end = Math.min(start + pageSize, rows.length);
  byId('grid-scroll').scrollTop = 0;
  grid.tHead.replaceChildren();
  const body = grid.tBodies[0];
  body.replaceChildren();
  const headings = grid.tHead.insertRow();
  addHeader(headings, '#', 'index');
  const labels = headers.length ? headers : Array.from({length: 5}, (_, index) => SheetData.columnName(index));
  labels.forEach(label => addHeader(headings, label));

  if (rows.length) {
    const fragment = document.createDocumentFragment();
    for (let index = start; index < end; index++) {
      const row = document.createElement('tr');
      const rowNumber = document.createElement('th');
      rowNumber.className = 'index';
      rowNumber.scope = 'row';
      rowNumber.textContent = number.format(index + 1);
      row.append(rowNumber);
      headers.forEach((_, col) => {
        const cell = row.insertCell();
        const value = rows[index][col] ?? '';
        if (!selected && col === 0) cell.className = 'source';
        else if (SheetData.isNumber(value)) cell.className = 'numeric';
        cell.textContent = value;
      });
      fragment.append(row);
    }
    body.append(fragment);
  } else {
    for (let index = 0; index < 8; index++) {
      const row = body.insertRow();
      row.className = 'empty-row';
      row.insertCell().className = 'index';
      for (let col = 0; col < labels.length; col++) row.insertCell();
    }
    const overlay = document.createElement('div');
    overlay.className = 'empty-message';
    overlay.innerHTML = '<div><span>' + icon('table') + '</span><strong>No matching data</strong><p>Import files or change the data selection.</p></div>';
    const wrapper = document.createElement('div');
    wrapper.className = 'empty-wrap';
    wrapper.append(overlay);
    const cell = body.rows[0].cells[1];
    cell.colSpan = labels.length;
    cell.rowSpan = 8;
    cell.append(wrapper);
    while (body.rows[0].cells.length > 2) body.rows[0].deleteCell(-1);
    for (let index = 1; index < 8; index++) {
      while (body.rows[index].cells.length > 1) body.rows[index].deleteCell(-1);
    }
  }

  byId('sheet-count').textContent = plural(rows.length, 'row') + ' · ' + plural(headers.length, 'column');
  byId('range').textContent = rows.length ? number.format(start + 1) + '–' + number.format(end) + ' of ' + plural(rows.length, 'row') : '0 rows';
  byId('prev').disabled = page === 0;
  byId('next').disabled = end >= rows.length;
  byId('export').disabled = !rows.length;
  updateDriveButtons();
}

function queueImport(collect) {
  imports = imports.then(async () => {
    report('Reading files…');
    const errors = [];
    let incoming;
    try {
      incoming = await collect(errors);
    } catch (error) {
      report('Could not read the selected files. ' + error.message, true);
      return;
    }
    let loaded = 0;
    for (const {file, path} of incoming) {
      try {
        files.push(SheetData.parse(path, SheetData.decode(await file.arrayBuffer())));
        loaded++;
      } catch (error) {
        errors.push(path + ' — ' + error.message);
      }
    }
    if (loaded) select(null);
    const summary = [];
    if (loaded) summary.push('Imported ' + plural(loaded, 'file') + '.');
    if (errors.length) summary.push('Skipped ' + plural(errors.length, 'item') + '.');
    if (!summary.length) summary.push('No files found.');
    report([summary.join(' '), ...errors].join('\n'), errors.length > 0);
  });
  return imports;
}

for (const id of ['import', 'browse', 'side-import']) byId(id).addEventListener('click', () => picker.click());
byId('browse-folder').hidden = !('webkitdirectory' in folderPicker);
byId('browse-folder').addEventListener('click', () => folderPicker.click());

function pickedFiles(input, folder = false) {
  const incoming = Array.from(input.files, file => ({file, path: file.webkitRelativePath || file.name}));
  input.value = '';
  if (!incoming.length) return;
  if (folder) incoming.sort((a, b) => pathOrder.compare(a.path, b.path));
  queueImport(() => incoming);
}

picker.addEventListener('change', () => pickedFiles(picker));
folderPicker.addEventListener('change', () => pickedFiles(folderPicker, true));

async function readDroppedEntry(entry, path, incoming, errors) {
  try {
    if (entry.isFile) {
      const file = await new Promise((resolve, reject) => entry.file(resolve, reject));
      incoming.push({file, path});
      return;
    }
    if (!entry.isDirectory) return;

    const reader = entry.createReader();
    const children = [];
    for (;;) {
      const batch = await new Promise((resolve, reject) => reader.readEntries(resolve, reject));
      if (!batch.length) break;
      for (const child of batch) children.push(child);
    }
    children.sort((a, b) => pathOrder.compare(a.name, b.name));
    for (const child of children) await readDroppedEntry(child, path + '/' + child.name, incoming, errors);
  } catch {
    errors.push(path + ' — Could not read this file or folder.');
  }
}

function importDrop(transfer) {
  // Capture entries while the browser still grants access to the drop event's data.
  const items = Array.from(transfer.items ?? []).filter(item => item.kind === 'file');
  const entries = items.map(item => {
    const entry = item.webkitGetAsEntry?.();
    return entry ? {entry} : {file: item.getAsFile()};
  });
  const fallback = Array.from(transfer.files, file => ({file, path: file.name}));
  if (!entries.length && !fallback.length) return;
  queueImport(async errors => {
    if (!entries.length) return fallback;
    const incoming = [];
    for (const {entry, file} of entries) {
      if (entry) await readDroppedEntry(entry, entry.name, incoming, errors);
      else if (file) incoming.push({file, path: file.name});
    }
    return incoming;
  });
}

let dragDepth = 0;
const isFileDrag = event => Array.from(event.dataTransfer?.types ?? []).includes('Files');
window.addEventListener('dragover', event => {
  if (isFileDrag(event)) event.preventDefault();
});
window.addEventListener('drop', event => {
  if (isFileDrag(event)) event.preventDefault();
});
dropzone.addEventListener('dragenter', event => {
  if (!isFileDrag(event)) return;
  event.preventDefault();
  dragDepth++;
  dropzone.classList.add('dragging');
});
dropzone.addEventListener('dragleave', () => {
  dragDepth = Math.max(0, dragDepth - 1);
  if (!dragDepth) dropzone.classList.remove('dragging');
});
dropzone.addEventListener('drop', event => {
  event.preventDefault();
  dragDepth = 0;
  dropzone.classList.remove('dragging');
  importDrop(event.dataTransfer);
});

function navigate(destination, file = null) {
  workspacePage = destination;
  // Store navigation in the URL while keeping the imported workspace in memory.
  history.pushState(null, '', '#' + destination);
  select(file);
  report('');
}

window.addEventListener('popstate', () => {
  workspacePage = location.hash === '#data-options' ? 'data-options' : 'combined';
  select(null);
  report('');
});
window.addEventListener('hashchange', () => {
  workspacePage = location.hash === '#data-options' ? 'data-options' : 'combined';
  select(null);
  report('');
});
byId('combined').addEventListener('click', () => navigate('combined'));
byId('data-options').addEventListener('click', () => navigate('data-options'));
byId('data-kind').addEventListener('change', () => select(selected));
byId('prev').addEventListener('click', () => { page--; renderGrid(); });
byId('next').addEventListener('click', () => { page++; renderGrid(); });
size.addEventListener('change', () => { page = 0; renderGrid(); });

byId('demo').addEventListener('click', () => {
  if (files.some(file => file.demo)) {
    report('Demo files are already in the workspace.');
    return;
  }
  const motorHeader = 'Time (s)\tCommand Voltage (V)\tVoltage (V)\tCurrent (A)\tTachometer (V)';
  const makeRun = (filename, rpm, command) => {
    const rows = Array.from({length: 30}, (_, i) => {
      const response = 1 - Math.exp(-i / 8);
      return [(i * 0.005).toFixed(3), command.toFixed(4), (command * response).toFixed(4),
        (2.1 * response).toFixed(4), (rpm / 310 * response).toFixed(4)].join('\t');
    });
    const file = SheetData.parse(filename, ['Motor Control Demo', 'Sample Rate (Hz) = 200.00', motorHeader, ...rows].join('\n'));
    file.demo = true;
    return file;
  };
  files.push(makeRun('Demo-motor-500RPM.run', 500, 11), makeRun('Demo-motor-750RPM.run', 750, 16.5));
  select(null);
  report('Loaded 2 demo runs with 60 simulated rows.');
});

function exportFile() {
  const type = format.value;
  const {headers, rows} = sheet;
  if (!rows.length) throw new Error('Import data to export first.');
  const blob = type === 'xlsx'
    ? SheetData.xlsx(headers, rows, !selected)
    : new Blob([SheetData.delimited(headers, rows, type === 'tsv' ? '\t' : ',')],
      {type: type === 'tsv' ? 'text/tab-separated-values;charset=utf-8' : 'text/csv;charset=utf-8'});
  const base = selected ? selected.name.split('/').at(-1).replace(/[\\:*?"<>|\u0000-\u001f]/g, '_')
    : workspacePage === 'data-options' ? 'selected-data-' + byId('data-kind').value : 'combined-data';
  return {blob, name: base + '.' + type, rows: rows.length, type};
}

byId('export').addEventListener('click', () => {
  try {
    const file = exportFile();
    const url = URL.createObjectURL(file.blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = file.name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    report('Exported ' + plural(file.rows, 'row') + ' as ' + file.type.toUpperCase() + '.');
  } catch (error) {
    report(error.message, true);
  }
});

function updateDriveButtons() {
  byId('drive-import').disabled = !driveReady || driveBusy;
  byId('drive-export').disabled = !driveReady || driveBusy || !sheet.rows.length;
  byId('drive-disconnect').disabled = !driveReady || driveBusy;
  byId('drive-form').querySelector('button').disabled = driveBusy;
}

async function configureDrive(value, save = false) {
  driveReady = false;
  driveBusy = true;
  updateDriveButtons();
  byId('drive-state').textContent = 'Loading Google services…';
  try {
    await DriveFiles.configure(value);
    if (save) {
      try { localStorage.setItem('lab-data-drive-config', JSON.stringify(value)); }
      catch { report('Drive is ready for this session. Browser settings could not be saved.'); }
    }
    driveReady = true;
    byId('drive-state').textContent = 'Ready. Choose an action to connect your Google account.';
    byId('drive-setup').open = false;
  } catch (error) {
    byId('drive-state').textContent = error.message;
    byId('drive-setup').open = true;
  } finally {
    driveBusy = false;
    updateDriveButtons();
  }
}

byId('drive-form').addEventListener('submit', event => {
  event.preventDefault();
  configureDrive({
    clientId: byId('drive-client').value.trim(),
    apiKey: byId('drive-key').value.trim(),
    projectNumber: byId('drive-project').value.trim()
  }, true);
});

async function driveAction(action) {
  if (driveBusy || !driveReady) return;
  driveBusy = true;
  updateDriveButtons();
  byId('drive-state').textContent = 'Connecting to Google…';
  try {
    await DriveFiles.authorize();
    byId('drive-state').textContent = 'Connected to Google Drive.';
    await action();
  } catch (error) {
    report(error.message, true);
    byId('drive-state').textContent = 'Google Drive action did not complete.';
  } finally {
    driveBusy = false;
    updateDriveButtons();
  }
}

byId('drive-import').addEventListener('click', () => driveAction(async () => {
  const documents = await DriveFiles.pick();
  if (!documents.length) return;
  await queueImport(async errors => {
    const incoming = [];
    for (const document of documents) {
      try {
        const file = await DriveFiles.download(document);
        incoming.push({file, path: file.name});
      } catch (error) {
        errors.push(document.name + ' — ' + error.message);
      }
    }
    return incoming;
  });
}));

byId('drive-export').addEventListener('click', () => {
  let file;
  try { file = exportFile(); }
  catch (error) { report(error.message, true); return; }
  driveAction(async () => {
    report('Saving ' + file.name + ' to My Drive…');
    const saved = await DriveFiles.upload(file.name, file.blob);
    report('Saved ' + file.name + ' to My Drive.');
    if (saved.webViewLink) {
      const url = new URL(saved.webViewLink);
      if (url.protocol === 'https:' && ['drive.google.com', 'docs.google.com'].includes(url.hostname)) {
        const link = document.createElement('a');
        link.href = url.href;
        link.textContent = ' Open saved file';
        link.target = '_blank';
        link.rel = 'noopener';
        byId('status').append(link);
      }
    }
  });
});

byId('drive-disconnect').addEventListener('click', () => {
  DriveFiles.disconnect();
  byId('drive-state').textContent = 'Disconnected. Choose an action to reconnect.';
});

let driveConfig = window.LAB_DRIVE_CONFIG ?? {};
try { driveConfig = JSON.parse(localStorage.getItem('lab-data-drive-config')) || driveConfig; } catch {}
byId('drive-client').value = driveConfig.clientId ?? '';
byId('drive-key').value = driveConfig.apiKey ?? '';
byId('drive-project').value = driveConfig.projectNumber ?? '';
if (driveConfig.clientId && driveConfig.apiKey && driveConfig.projectNumber) configureDrive(driveConfig);

select(null);
