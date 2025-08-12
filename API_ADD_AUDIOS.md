# 批量添加音频 API 文档

## 接口信息
- 接口地址: POST /api/drafts/add_audios
- 接口功能: 批量向草稿添加音频片段，支持微秒精度时间、音量与音效参数

## 请求参数
| 参数名 | 类型 | 必填 | 默认值 | 说明 |
|--------|------|------|--------|------|
| draft_id | string | 是 | - | 草稿 ID（兼容 `draft_url`） |
| audio_infos/items | array/string(JSON) | 是 | - | 音频信息数组或其 JSON 字符串表示 |

audio_infos 子项字段：
| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| audio_url/url | string | 是 | 音频地址 |
| start | number | 否 | 开始时间（微秒） |
| end | number | 否 | 结束时间（微秒，需 > start） |
| duration | number | 否 | 时长（微秒，>0；与 end 二选一，优先用 duration） |
| volume | number | 否 | 0.0~2.0（1.0 为原始） |
| effect | string | 否 | 音效：`none`/`fade_in`/`fade_out`/`echo`/`reverb` |

## 响应格式
### 成功响应
```json
{
  "status": "success",
  "message": "音频添加成功",
  "data": {
    "track_id": "<uuid>",
    "audio_ids": ["<uuid>", "<uuid>"]
  }
}
```

### 错误响应
- 404 草稿不存在
```json
{ "status": "error", "message": "draft not found" }
```
- 422 参数不合法
```json
{
  "status": "error",
  "message": "音频信息验证失败",
  "errors": [
    "audio_infos[0].audio_url is required",
    "audio_infos[0].end must be greater than start",
    "audio_infos[0].volume must be between 0.0 and 2.0"
  ]
}
```

## 使用示例
### cURL 示例
```bash
curl -X POST "http://localhost:5173/api/drafts/add_audios" \
  -H "Content-Type: application/json" \
  -d '{
    "draft_id": "<draft_id>",
    "audio_infos": "[{\"audio_url\":\"https://example.com/a.mp3\",\"start\":0,\"end\":5000000,\"duration\":5000000,\"volume\":1.2,\"effect\":\"fade_in\"}]"
  }'
```

### JavaScript 示例
```js
await fetch("http://localhost:5173/api/drafts/add_audios", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    draft_id,
    audio_infos: JSON.stringify([
      { audio_url: "https://example.com/a.mp3", start: 0, end: 5_000_000, duration: 5_000_000, volume: 1.2, effect: "fade_in" }
    ])
  })
});
```

### Python 示例
```python
import requests, json
r = requests.post("http://localhost:5173/api/drafts/add_audios", json={
  "draft_id": "<draft_id>",
  "audio_infos": json.dumps([
    {"audio_url": "https://example.com/a.mp3", "start": 0, "duration": 5_000_000, "volume": 1.0}
  ])
})
print(r.json())
```

## 注意事项
- 若启用鉴权需携带 `Authorization` 或 `x-api-key`。
- 时间输入单位为微秒，内部自动换算为秒。
- 同一请求中某条目验证失败会在 `errors` 中返回，同时其它有效条目仍会插入（若无全局错误）。

## 工作流程
- 建议先创建草稿，再添加素材与音频，最后执行导出。

## 错误排查指南
- 401 Unauthorized: API Key 缺失或错误。
- 404 draft not found: `draft_id` 不存在。
- 422 音频信息验证失败: 根据 `errors` 提示修正。

## 更新日志
- v1: 初版发布（2025-08-11）
