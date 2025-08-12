#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const required = [
  '## 接口信息',
  '## 请求参数',
  '## 响应格式',
  '## 使用示例',
  '## 注意事项',
  '## 错误排查',
  '## 更新日志'
];

function isApiDoc(file) {
  if (!/^API_.*\.md$/i.test(file)) return false;
  // 排除综合指南等非单接口文档
  if (/API_.*USAGE_GUIDE.*\.md$/i.test(file)) return false;
  return true;
}

async function loadApiDocs() {
  const files = await fs.readdir(root);
  return files.filter(isApiDoc);
}

async function checkFile(file) {
  const content = await fs.readFile(path.join(root, file), 'utf8');
  const missing = required.filter((h) => !content.includes(h));
  return { file, ok: missing.length === 0, missing };
}

(async () => {
  const docs = await loadApiDocs();
  if (docs.length === 0) {
    console.error('No API_*.md documents found in project root.');
    process.exit(2);
  }
  const results = await Promise.all(docs.map(checkFile));
  let ok = true;
  for (const r of results) {
    if (!r.ok) ok = false;
    const status = r.ok ? 'OK' : 'MISSING';
    console.log(`${status} ${r.file}${r.ok ? '' : ' -> ' + r.missing.join(', ')}`);
  }
  process.exit(ok ? 0 : 1);
})();
