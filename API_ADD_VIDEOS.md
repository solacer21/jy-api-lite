# 批量添加视频 API 文档

## 接口信息
- 接口地址: POST /api/drafts/add_videos
- 接口功能: 向指定草稿批量添加视频素材，支持时间范围、遮罩、转场、音量、透明度、缩放/位移等高级参数

## 请求参数
| 参数名 | 类型 | 必填 | 默认值 | 说明 |
|--------|------|------|--------|------|
| draft_id | string | 是 | - | 草稿 ID（兼容 `draft_url` 字段，但内部按 ID 使用） |
| video_infos | array/string(JSON) | 是 | - | 视频信息数组或其 JSON 字符串表示 |
| alpha | number | 否 | - | 全局透明度 0~1 |
| scale_x | number | 否 | - | 全局缩放 X |
| scale_y | number | 否 | - | 全局缩放 Y |
| transform_x | number | 否 | - | 全局平移 X |
| transform_y | number | 否 | - | 全局平移 Y |

video_infos 子项（数组元素）字段：
| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| video_url/url | string | 是 | 视频地址 |
| start | number | 否 | 片段开始时间（微秒） |
| end | number | 否 | 片段结束时间（微秒，需 > start） |
| duration | number | 否 | 片段播放时长（微秒，>0；与 end 二选一，优先用 duration） |
| width | number | 否 | 视频宽度（若提供需 >0） |
| height | number | 否 | 视频高度（若提供需 >0） |
| volume | number | 否 | 音量 0~1 |
| alpha | number | 否 | 覆盖全局透明度（0~1） |
| scale_x | number | 否 | 覆盖全局缩放 X |
| scale_y | number | 否 | 覆盖全局缩放 Y |
| transform_x | number | 否 | 覆盖全局平移 X |
| transform_y | number | 否 | 覆盖全局平移 Y |
| mask | string | 否 | 遮罩类型（允许：圆形、矩形、心形、星形、三角形、菱形） |
| transition | string | 否 | 转场类型（如：淡入淡出） |
| transition_duration | number | 否 | 转场时长（微秒，100000~2500000） |

注意：时间类输入为“微秒”，服务内部会转换为“秒”存储。

## 响应格式
### 成功响应
```json
{
  "status": "success",
  "data": { "inserted": 2, "videos": 5 }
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
  "message": "validation failed",
  "errors": [
    "video_infos[0].width must be a positive number",
    "video_infos[0].end must be greater than start",
    "alpha must be between 0 and 1"
  ]
}
```

## 使用示例
### cURL 示例
```bash
curl -X POST "http://localhost:5173/api/drafts/add_videos" \
  -H "Content-Type: application/json" \
  -d '{
    "draft_id": "<draft_id>",
    "video_infos": "[{\"video_url\":\"https://example.com/a.mp4\",\"width\":1920,\"height\":1080,\"start\":0,\"end\":5000000,\"duration\":10000000}]",
    "alpha": 0.8,
    "scale_x": 1.2,
    "scale_y": 1.2
  }'
```

### JavaScript 示例
```js
await fetch("http://localhost:5173/api/drafts/add_videos", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    draft_id,
    video_infos: JSON.stringify([
      { video_url: "https://example.com/a.mp4", width: 1920, height: 1080, start: 0, end: 5_000_000, duration: 10_000_000 }
    ]),
    alpha: 0.8,
    scale_x: 1.2,
    scale_y: 1.2
  })
});
```

## 注意事项
- 若启用鉴权（环境变量 `API_KEY`），需在请求头携带 `Authorization` 或 `x-api-key`。
- `video_infos` 支持数组或 JSON 字符串；推荐传数组（避免转义）。
- 仅进行参数校验与元数据记录；复杂特效渲染/导出由后续导出流程处理。

## 错误排查
- 401 Unauthorized: API Key 缺失或错误。
- 404 draft not found: `draft_id` 不存在。
- 422 validation failed: 查看 `errors` 具体项并修正。

## 更新日志
- v1: 初版发布（2025-08-11）
