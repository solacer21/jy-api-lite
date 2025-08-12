# 添加素材（简易） API 文档

## 接口信息
- 接口地址: POST /api/drafts/easy_create_material
- 接口功能: 批量向指定草稿添加图片与视频素材

## 请求参数
| 参数名 | 类型 | 必填 | 默认值 | 说明 |
|--------|------|------|--------|------|
| draft_id | string | 是 | - | 草稿 ID |
| images | array | 否 | [] | 图片数组，元素形如 `{ url, duration?, start? }` |
| videos | array | 否 | [] | 视频数组，元素形如 `{ url, duration?, start? }` |

子项说明：
- images[]: `url` 必填；`duration`(秒) 可选；`start`(秒|null) 可选；
- videos[]: `url` 必填；`duration`(秒|null) 可选；`start`(秒|null) 可选；

## 响应格式
### 成功响应
```json
{
  "status": "success",
  "data": { "images": 3, "videos": 1 }
}
```

### 错误响应
- 404 草稿不存在
```json
{ "status": "error", "message": "draft not found" }
```
- 422 参数不完整
```json
{ "status": "error", "message": "images[].url required" }
```
或
```json
{ "status": "error", "message": "videos[].url required" }
```

## 使用示例
### cURL 示例
```bash
curl -X POST "http://localhost:5173/api/drafts/easy_create_material" \
  -H "Content-Type: application/json" \
  -d '{
    "draft_id": "<draft_id>",
    "images": [ { "url": "https://example.com/1.jpg", "duration": 2 } ],
    "videos": [ { "url": "https://example.com/1.mp4", "start": 0 } ]
  }'
```

### JavaScript 示例
```js
await fetch("http://localhost:5173/api/drafts/easy_create_material", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ draft_id, images: [{ url: "...", duration: 2 }], videos: [{ url: "...", start: 0 }] })
});
```

## 注意事项
- 添加素材后会更新草稿 `modifyTime`。
- 若启用鉴权需携带 `Authorization` 或 `x-api-key`。

## 错误排查
- 401 Unauthorized: API Key 缺失或错误。
- 404 draft not found: `draft_id` 不存在。
- 422 images[].url/videos[].url required: 子项缺少 `url`。

## 更新日志
- v1: 初版发布（2025-08-11）
