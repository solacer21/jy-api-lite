# API 使用指南

## 文档命名与位置
- 命名: `API_{接口功能}_{版本}.md`
- 位置: 项目根目录，综合指南为 `API_USAGE_GUIDE.md`；其他文档在 `docs/` 下扩展

## 接口总览
- 创建草稿: `POST /api/drafts/create_draft` — 详见 `API_CREATE_DRAFT.md`
- 添加素材: `POST /api/drafts/easy_create_material` — 详见 `API_EASY_CREATE_MATERIAL.md`
- 添加音频: `POST /api/drafts/add_audios` — 详见 `API_ADD_AUDIOS.md`
- 获取草稿: `GET /api/drafts/:id` — 详见 `API_GET_DRAFT.md`
 - 批量添加视频: `POST /api/drafts/add_videos` — 详见 `API_ADD_VIDEOS.md`

## 鉴权
- 若设置环境变量 `API_KEY`，需携带 `Authorization: Bearer <API_KEY>` 或 `x-api-key: <API_KEY>`。

## 调试建议
- 首先调用创建草稿接口获取 `draft_id`，再调用添加素材和查询详情接口。

## 变更记录
- v1: 初版汇总（2025-08-11）
