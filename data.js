'use strict';

const SheetData = (() => {
  const numberPattern = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[Ee][+-]?\d+)?$/;
  const isNumber = value => numberPattern.test(value) && Number.isFinite(Number(value));
  const encoder = new TextEncoder();

  function decode(buffer) {
    const bytes = new Uint8Array(buffer);
    if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
    if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);
    try {
      return new TextDecoder('utf-8', {fatal: true}).decode(bytes);
    } catch {
      return new TextDecoder('windows-1252').decode(bytes);
    }
  }

  function splitRecords(text, delimiter) {
    const records = [];
    let row = [];
    let field = '';
    let quoted = false;
    let literal = false;

    function finishField() {
      row.push(literal ? field : field.trim());
      field = '';
      literal = false;
    }

    function finishRow() {
      finishField();
      if (row.length > 1 || row[0] !== '') records.push(row);
      row = [];
    }

    for (let i = 0; i < text.length; i++) {
      const character = text[i];
      if (quoted) {
        if (character !== '"') {
          field += character;
        } else if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          quoted = false;
        }
      } else if (character === '"' && field === '' && !literal) {
        quoted = true;
        literal = true;
      } else if (character === delimiter) {
        finishField();
      } else if (character === '\n') {
        finishRow();
      } else {
        field += character;
      }
    }
    if (quoted) throw new Error('A quoted field is missing its closing quote.');
    finishRow();
    return records;
  }

  function tableKind(header) {
    const labels = header.map(value => value.toLowerCase().replace(/[^a-z0-9]/g, ''));
    if (labels.some(value => /^(time|timestamp|elapsedtime)(s|sec|seconds|ms|min|minutes)?$/.test(value))) return 'timed';
    if (labels.some(value => /^(mean|average|std|stddev|standarddeviation|stddevofmean|sem)$/.test(value))) return 'summary';
    return 'other';
  }

  function findTable(records) {
    const recognized = records.findIndex(row => row.length > 1 && tableKind(row) !== 'other');
    if (recognized >= 0) return {index: recognized, score: Infinity};
    const index = records.findIndex((row, i) => row.length > 1 &&
      records[i + 1]?.length === row.length && row.some(Boolean) && records[i + 1].some(Boolean));
    if (index < 0) return null;
    const width = records[index].length;
    let end = index + 1;
    while (end < records.length && records[end].length === width) end++;
    return {index, score: (end - index) * width};
  }

  function makeTable(header, rows, kind) {
    const headerless = header.some(isNumber) && header.every(value => value === '' || isNumber(value));
    const seen = new Map();
    const columns = header.map((value, i) => {
      const label = (headerless ? '' : value.trim()) || `Column ${i + 1}`;
      const occurrence = (seen.get(label) ?? 0) + 1;
      seen.set(label, occurrence);
      return {key: JSON.stringify([label, occurrence]), label: occurrence === 1 ? label : `${label} (${occurrence})`};
    });
    return {columns, rows: headerless ? [header, ...rows] : rows, kind};
  }

  function parse(name, contents) {
    const text = contents.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    if (!text.trim()) throw new Error('The file is empty.');
    if (text.includes('\0') || text.startsWith('PK\u0003\u0004')) throw new Error('Choose a tab- or comma-delimited text file.');

    const options = [];
    let parseError;
    for (const delimiter of ['\t', ',']) {
      try {
        const records = splitRecords(text, delimiter);
        const match = findTable(records);
        if (match) options.push({records, delimiter, ...match});
      } catch (error) {
        parseError = error;
      }
    }
    options.sort((left, right) => right.score - left.score);
    if (!options.length) throw parseError ?? new Error('Could not find a tab- or comma-delimited table.');
    const {records, delimiter, index} = options[0];
    const tables = [];
    const metadata = records.slice(0, index).map(row => row.join(delimiter));
    let cursor = index;
    while (cursor < records.length) {
      const header = records[cursor++];
      const kind = tableKind(header);
      const rows = [];
      while (cursor < records.length) {
        const row = records[cursor];
        if (row.length > 1 && tableKind(row) !== 'other') break;
        if (row.length !== header.length) break;
        cursor++;
        if (row.some(Boolean)) rows.push(row);
      }
      const table = makeTable(header, rows, kind);
      if (table.rows.length) tables.push(table);
      // Preserve text between tables as file metadata.
      while (cursor < records.length && tableKind(records[cursor]) === 'other') {
        metadata.push(records[cursor++].join(delimiter));
      }
    }
    if (!tables.length) throw new Error('The table contains no data rows.');
    const merged = combined(tables.map(table => ({...table, name})));
    return {name, tables, columns: merged.headers.slice(1).map(label => ({key: JSON.stringify([label, 1]), label})),
      rows: merged.rows.map(row => row.slice(1)), metadata};
  }

  function selectedData(files, mode = 'both') {
    const tables = [];
    for (const file of files) {
      for (const table of file.tables ?? [{columns: file.columns, rows: file.rows, kind: tableKind(file.columns.map(column => column.label))}]) {
        if (mode === 'both' || table.kind === mode) tables.push({...table, name: file.name});
      }
    }
    return combined(tables);
  }

  function combined(files) {
    const columns = new Map();
    for (const file of files) {
      for (const column of file.columns) {
        if (!columns.has(column.key)) columns.set(column.key, column);
      }
    }

    let source = 'Source File';
    const labels = new Set(Array.from(columns.values(), column => column.label));
    while (labels.has(source)) source += ' (import)';
    const headers = files.length ? [source, ...labelsInOrder(columns)] : [];
    const indexes = new Map(Array.from(columns.keys(), (key, index) => [key, index + 1]));
    const rows = [];
    for (const file of files) {
      const targets = file.columns.map(column => indexes.get(column.key));
      for (const row of file.rows) {
        const result = Array(headers.length).fill('');
        result[0] = file.name;
        row.forEach((value, i) => { result[targets[i]] = value; });
        rows.push(result);
      }
    }
    return {headers, rows};
  }

  function labelsInOrder(columns) {
    return Array.from(columns.values(), column => column.label);
  }

  function delimited(headers, rows, separator) {
    const escape = value => {
      const text = String(value ?? '');
      return text.includes(separator) || /["\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
    };
    return '\uFEFF' + [headers, ...rows].map(row => headers.map((_, i) => escape(row[i])).join(separator)).join('\r\n') + '\r\n';
  }

  function escapeXml(value) {
    // Excel uses these escape sequences for control characters in cell text.
    return String(value ?? '')
      .replace(/_x[\da-fA-F]{4}_/g, match => '_x005F_' + match.slice(1))
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, ch => '_x' + ch.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0') + '_')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function columnName(index) {
    let name = '';
    for (let value = index + 1; value > 0; value = Math.floor((value - 1) / 26)) {
      name = String.fromCharCode(65 + (value - 1) % 26) + name;
    }
    return name;
  }

  function excelNumber(value) {
    if (!isNumber(value) || /^[+-]?0\d/.test(value)) return false;
    const significant = value.split(/[Ee]/)[0].replace(/[+.-]/g, '').replace(/^0+|0+$/g, '');
    return significant.length <= 15 && (Number(value) !== 0 || !/[1-9]/.test(significant));
  }

  function xlsx(headers, rows, sourceColumn = false) {
    if (headers.length > 16384 || rows.length >= 1048576) throw new Error('This sheet exceeds Excel’s row or column limit. Export CSV or TSV for the full sheet.');
    const xmlStart = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    const sheetNamespace = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
    const relationships = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    const packageRelationships = 'http://schemas.openxmlformats.org/package/2006/relationships';
    const sheetRows = [headers, ...rows].map((row, rowIndex) => {
      const rowNumber = rowIndex + 1;
      const cells = row.map((value, colIndex) => {
        if (value === '' || value == null) return '';
        const address = columnName(colIndex) + rowNumber;
        if (rowIndex > 0 && !(sourceColumn && colIndex === 0) && excelNumber(value)) {
          return `<c r="${address}"><v>${Number(value)}</v></c>`;
        }
        if (String(value).length > 32767) throw new Error('A cell exceeds Excel’s text limit. Export CSV or TSV to retain its full contents.');
        return `<c r="${address}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
      }).join('');
      return `<row r="${rowNumber}">${cells}</row>`;
    }).join('');

    return zip([
      ['[Content_Types].xml', `${xmlStart}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`],
      ['_rels/.rels', `${xmlStart}<Relationships xmlns="${packageRelationships}"><Relationship Id="rId1" Type="${relationships}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ['xl/workbook.xml', `${xmlStart}<workbook xmlns="${sheetNamespace}" xmlns:r="${relationships}"><sheets><sheet name="Data" sheetId="1" r:id="rId1"/></sheets></workbook>`],
      ['xl/_rels/workbook.xml.rels', `${xmlStart}<Relationships xmlns="${packageRelationships}"><Relationship Id="rId1" Type="${relationships}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`],
      ['xl/worksheets/sheet1.xml', `${xmlStart}<worksheet xmlns="${sheetNamespace}"><sheetData>${sheetRows}</sheetData></worksheet>`]
    ]);
  }

  // XLSX is a ZIP package. Store each XML member uncompressed so exports work offline.
  const crcTable = Uint32Array.from({length: 256}, (_, index) => {
    let crc = index;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    return crc;
  });

  function zip(entries) {
    const local = [];
    const central = [];
    let offset = 0;
    let directorySize = 0;

    for (const [path, contents] of entries) {
      const name = encoder.encode(path);
      const data = encoder.encode(contents);
      let crc = 0xffffffff;
      for (const byte of data) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 0xff];
      crc = (crc ^ 0xffffffff) >>> 0;

      const header = new DataView(new ArrayBuffer(30));
      header.setUint32(0, 0x04034b50, true);
      header.setUint16(4, 20, true);
      header.setUint16(12, 33, true);
      header.setUint32(14, crc, true);
      header.setUint32(18, data.length, true);
      header.setUint32(22, data.length, true);
      header.setUint16(26, name.length, true);
      local.push(header.buffer, name, data);

      const directory = new DataView(new ArrayBuffer(46));
      directory.setUint32(0, 0x02014b50, true);
      directory.setUint16(4, 20, true);
      directory.setUint16(6, 20, true);
      directory.setUint16(14, 33, true);
      directory.setUint32(16, crc, true);
      directory.setUint32(20, data.length, true);
      directory.setUint32(24, data.length, true);
      directory.setUint16(28, name.length, true);
      directory.setUint32(42, offset, true);
      central.push(directory.buffer, name);
      offset += header.byteLength + name.length + data.length;
      directorySize += directory.byteLength + name.length;
    }

    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, entries.length, true);
    end.setUint16(10, entries.length, true);
    end.setUint32(12, directorySize, true);
    end.setUint32(16, offset, true);
    return new Blob([...local, ...central, end.buffer], {type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  }

  return {decode, parse, combined, selectedData, delimited, xlsx, isNumber, columnName};
})();
