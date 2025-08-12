#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';

const [,, rawName, method = 'GET', route = '/api/xxx', version = 'V1'] = process.argv;
if (!rawName) {
  console.error('Usage: node scripts/create-api-doc.mjs <NAME> [METHOD] [ROUTE] [VERSION]');
  process.exit(2);
}
const NAME = rawName.toUpperCase();
const file = `API_${NAME}.md`;
const title = `${NAME} API 文档`;

const tpl = `# ${title}

## 接口信息
- 接口地址: ${method.toUpperCase()} ${route}
- 接口功能: 简述接口用途

## 请求参数
| 参数名 | 类型 | 必填 | 默认值 | 说明 |
|--------|------|------|--------|------|

## 响应格式
### 成功响应
### 错误响应

## 使用示例
### cURL 示例
### JavaScript 示例
### 其他语言示例（可选）

## 注意事项
## 错误排查
## 更新日志
- ${version}: 初版创建（${new Date().toISOString().slice(0,10)}）
`;

const target = path.join(process.cwd(), file);

const exists = await fs.access(target).then(() => true).catch(() => false);
if (exists) {
  console.error(`${file} already exists.`);
  process.exit(1);
}
await fs.writeFile(target, tpl, 'utf8');
console.log(`Created ${file}`);
