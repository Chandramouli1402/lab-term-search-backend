// backend/scripts/parse_csv.js
const fs = require('fs');
const path = require('path');
const csv = require('csv-parser');

const inputPath = path.join(__dirname, '..', 'data', 'loinc.csv'); // CSV input
const outputPath = path.join(__dirname, '..', 'data', 'loinc.json'); // JSON output

const rows = [];

fs.createReadStream(inputPath)
  .pipe(csv())
  .on('data', (row) => {
    rows.push({
      loinc_num: row['LOINC_NUM'] || '',
      component: row['COMPONENT'] || '',
      related_names: (row['RELATEDNAMES2'] || '').split('|').map(s => s.trim()).filter(Boolean),
      shortname: row['SHORTNAME'] || '',
      long_common_name: row['LONG_COMMON_NAME'] || '',
      example_units: row['EXAMPLE_UNITS'] || '',
      property: row['PROPERTY'] || '',
      scale_typ: row['SCALE_TYP'] || '',
      method_typ: row['METHOD_TYP'] || ''
    });
  })
  .on('end', () => {
    fs.writeFileSync(outputPath, JSON.stringify(rows, null, 2));
    console.log('✅ Wrote', rows.length, 'records to', outputPath);
  })
  .on('error', (err) => {
    console.error('❌ CSV parse error:', err);
  });
