# 获取草稿详情 API 文档

## 接口信息
- 接口地址: GET /api/drafts/:id
- 接口功能: 根据草稿 ID 获取草稿的元信息与已添加的素材列表

## 请求参数
| 参数名 | 类型 | 必填 | 默认值 | 说明 |
|--------|------|------|--------|------|
| id | string | 是 | - | 路径参数，草稿 ID |

## 响应格式
### 成功响应
```json
{
  "status": "success",
  "data": {
    "id": "<draft_id>",
    "meta": {
      "name": "string",
      "width": 1080,
      "height": 1920,
      "fps": 30,
      "createTime": 0,
      "modifyTime": 0
    },
    "images": [ { "url": "string", "duration": 2, "start": 0|null } ],
    "videos": [ { "url": "string", "duration": 1|null, "start": 0|null } ],
    "audios": [ { "url": "string", "start": 0, "duration": 1 } ],
    "captions": [ { "text": "string", "start": 0, "end": 1 } ]
  }
}
```

### 错误响应
```json
{ "status": "error", "message": "draft not found" }
```

## 使用示例
### cURL 示例
```bash
curl -X GET "http://localhost:5173/api/drafts/<draft_id>" \
  -H "Authorization: Bearer <API_KEY>"
```

### JavaScript 示例
```js
const res = await fetch(`http://localhost:5173/api/drafts/${draftId}`, {
  headers: { Authorization: `Bearer ${process.env.API_KEY}` },
});
const data = await res.json();
```

## 注意事项
- 若启用了鉴权（设置了环境变量 `API_KEY`），需在请求头携带 `Authorization: Bearer <API_KEY>` 或 `x-api-key: <API_KEY>`。
- 当草稿不存在时返回 404 与错误信息。

## 错误排查
- 401 Unauthorized: 未携带或携带的 API Key 不正确。
- 404 draft not found: `id` 不存在或已被清理。

## 更新日志
- v1: 初版发布（2025-08-11）


