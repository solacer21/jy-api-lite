# 创建草稿 API 文档

## 接口信息
- 接口地址: POST /api/drafts/create_draft
- 接口功能: 创建一个新的草稿并返回草稿 ID

## 请求参数
| 参数名 | 类型 | 必填 | 默认值 | 说明 |
|--------|------|------|--------|------|
| name | string | 是 | - | 草稿名称 |
| width | number | 否 | 1080 | 画布宽度 |
| height | number | 否 | 1920 | 画布高度 |
| fps | number | 否 | 30 | 帧率 |

## 响应格式
### 成功响应
```json
{
  "status": "success",
  "data": { "draft_id": "<uuid>", "name": "<name>" }
}
```

### 错误响应
- 422 参数缺失
```json
{ "status": "error", "message": "name is required" }
```

## 使用示例
### cURL 示例
```bash
curl -X POST "http://localhost:5173/api/drafts/create_draft" \
  -H "Content-Type: application/json" \
  -d '{"name":"demo-draft","width":720,"height":1280,"fps":24}'
```

### JavaScript 示例
```js
const res = await fetch("http://localhost:5173/api/drafts/create_draft", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ name: "demo-draft", width: 720, height: 1280, fps: 24 })
});
const data = await res.json();
```

## 注意事项
- 若启用鉴权（环境变量 `API_KEY` 存在），请在请求头加入 `Authorization: Bearer <API_KEY>` 或 `x-api-key: <API_KEY>`。

## 错误排查
- 401 Unauthorized: 未携带或携带的 API Key 不正确
- 422 name is required: 未提供 `name`

## 更新日志
- v1: 初版发布（2025-08-11）
