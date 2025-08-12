import express from "express";
import cors from "cors";
import rateLimit from "express-rate-limit";
import dotenv from "dotenv";
import { randomUUID } from "crypto";

import fs from "node:fs/promises";
import { createWriteStream } from "node:fs";
import path from "node:path";
import { pipeline } from "node:stream";
import { promisify } from "node:util";

dotenv.config();

// ---------- helpers ----------
const streamPipe = promisify(pipeline);
const ensureDir = async (p) => fs.mkdir(p, { recursive: true });
const toWin = (p) => String(p).replace(/\//g, "\\");
const n = (v, d = 0) => (Number.isFinite(+v) ? +v : d);
const isHttp = (s) => /^https?:\/\//i.test(String(s));
const extFromUrl = (u, def) => {
    try {
        return path.extname(new URL(u).pathname) || def;
    } catch {
        return path.extname(String(u)) || def;
    }
};
// 支援 http(s) 下載，也支援複製本機檔案
async function downloadTo(src, filePath) {
    await ensureDir(path.dirname(filePath));
    if (isHttp(src)) {
        const r = await fetch(src);
        if (!r.ok) throw new Error(`download fail ${r.status} ${src}`);
        await streamPipe(r.body, createWriteStream(filePath));
    } else {
        await fs.copyFile(src, filePath);
    }
    return filePath;
}

// ---------- app 基本設定 ----------
const app = express();
app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(rateLimit({ windowMs: 60_000, max: 120 }));

// auth: x-api-key 或 Bearer
const API_KEY = process.env.API_KEY || "";
function auth(req, res, next) {
    if (!API_KEY) return next();
    const bearer = (req.headers.authorization || "").replace(/^Bearer\s+/, "");
    const key = req.headers["x-api-key"] || bearer;
    if (key !== API_KEY) return res.status(401).json({ status: "error", message: "Unauthorized" });
    next();
}

// in-memory drafts
const drafts = new Map(); // id -> {meta, images, videos, audios, captions}
const nowMs = () => Date.now();

// ---------- routes ----------
// 根路由：服务信息
app.get("/", (_req, res) => {
    res.json({
        message: "欢迎使用JY API服务",
        version: "1.0.0",
        endpoints: {
            drafts: {
                create_draft: "/api/drafts/create_draft",
                easy_create_material: "/api/drafts/easy_create_material",
                add_audios: "/api/drafts/add_audios"
            }
        }
    });
});

app.get("/health", (_req, res) => res.json({ status: "ok", ts: new Date().toISOString() }));

// 查草稿詳情
app.get("/api/drafts/:id", auth, (req, res) => {
    const d = drafts.get(req.params.id);
    if (!d) return res.status(404).json({ status: "error", message: "draft not found" });
    res.json({
        status: "success",
        data: {
            id: d.id,
            meta: d.meta,
            images: d.images,
            videos: d.videos,
            audios: d.audios,
            captions: d.captions
        }
    });
});

// 建草稿
app.post("/api/drafts/create_draft", auth, (req, res) => {
    const { name, width = 1080, height = 1920, fps = 30 } = req.body || {};
    if (!name) return res.status(422).json({ status: "error", message: "name is required" });
    const id = randomUUID();
    drafts.set(id, {
        id,
        meta: { name, width: n(width, 1080), height: n(height, 1920), fps: n(fps, 30), createTime: nowMs(), modifyTime: nowMs() },
        images: [],
        videos: [],
        audios: [],
        captions: []
    });
    const draft_url = `https://ts.fyshark.com/#/cozeToJianyin?drafId=${encodeURIComponent(id)}`;
    res.json({
        status: "success",
        message: "草稿创建成功",
        data: { draft_id: id, name, draft_url, record_saved: false }
    });
});

// 批量加圖片/影片（秒）
app.post("/api/drafts/easy_create_material", auth, (req, res) => {
    const { draft_id, images = [], videos = [] } = req.body || {};
    const d = drafts.get(draft_id);
    if (!d) return res.status(404).json({ status: "error", message: "draft not found" });
    for (const it of images) {
        if (!it?.url) return res.status(422).json({ status: "error", message: "images[].url required" });
        d.images.push({ url: it.url, duration: n(it.duration, 0), start: it.start != null ? n(it.start, 0) : null });
    }
    for (const it of videos) {
        if (!it?.url) return res.status(422).json({ status: "error", message: "videos[].url required" });
        d.videos.push({ url: it.url, duration: it.duration != null ? n(it.duration, 0) : null, start: it.start != null ? n(it.start, 0) : null });
    }
    d.meta.modifyTime = nowMs();
    const draft_url = `https://ts.fyshark.com/#/cozeToJianyin?drafId=${encodeURIComponent(d.id)}`;
    res.json({
        status: "success",
        message: "素材创建成功",
        data: { images: d.images.length, videos: d.videos.length, draft_url }
    });
});

// 批量加影片（支援進階屬性；時間用「微秒」輸入，內部換算秒）
app.post("/api/drafts/add_videos", auth, (req, res) => {
    try {
        const body = req.body || {};
        const draftId = body.draft_id || body.draft_url; // 兼容字段名，但實際使用 id
        if (!draftId) return res.status(422).json({ status: "error", message: "draft_id is required" });
        const d = drafts.get(draftId);
        if (!d) return res.status(404).json({ status: "error", message: "draft not found" });

        // video_infos 可為 JSON 字串或陣列
        let videoInfos = body.video_infos;
        if (!videoInfos) return res.status(422).json({ status: "error", message: "video_infos is required" });
        if (typeof videoInfos === "string") {
            try {
                videoInfos = JSON.parse(videoInfos);
            } catch {
                return res.status(422).json({ status: "error", message: "video_infos must be a valid JSON string" });
            }
        }
        if (!Array.isArray(videoInfos) || videoInfos.length === 0) {
            return res.status(422).json({ status: "error", message: "video_infos must be a non-empty array" });
        }

        // 允許的遮罩類型
        const allowedMasks = new Set(["圆形", "矩形", "心形", "星形", "三角形", "菱形"]);

        // 整體屬性（可選）
        const globalAlpha = body.alpha;
        const globalScaleX = body.scale_x;
        const globalScaleY = body.scale_y;
        const globalTx = body.transform_x;
        const globalTy = body.transform_y;

        const errors = [];
        let inserted = 0;

        for (let i = 0; i < videoInfos.length; i++) {
            const it = videoInfos[i] || {};
            const url = it.video_url || it.url;
            if (!url) {
                errors.push(`video_infos[${i}].video_url required`);
                continue;
            }

            // 轉換時間：輸入微秒 -> 秒
            const startUs = n(it.start, 0);
            const endUs = n(it.end, null);
            const durationUs = it.duration != null ? n(it.duration, 0) : endUs != null ? Math.max(0, endUs - startUs) : null;
            if (endUs != null && endUs <= startUs) errors.push(`video_infos[${i}].end must be greater than start`);
            if (durationUs != null && durationUs <= 0) errors.push(`video_infos[${i}].duration must be a positive number`);

            const start = Math.max(0, startUs / 1_000_000);
            const duration = durationUs != null ? Math.max(0, durationUs / 1_000_000) : null;

            // 寬高（可選，但若提供需為正）
            const width = it.width != null ? n(it.width, 0) : null;
            const height = it.height != null ? n(it.height, 0) : null;
            if (width != null && width <= 0) errors.push(`video_infos[${i}].width must be a positive number`);
            if (height != null && height <= 0) errors.push(`video_infos[${i}].height must be a positive number`);

            // 透明度、音量（0~1）
            const volume = it.volume != null ? +it.volume : undefined;
            if (volume != null && (volume < 0 || volume > 1)) errors.push(`video_infos[${i}].volume must be between 0 and 1`);
            if (globalAlpha != null && (globalAlpha < 0 || globalAlpha > 1)) errors.push(`alpha must be between 0 and 1`);

            // 遮罩
            const mask = it.mask;
            if (mask != null && !allowedMasks.has(String(mask))) errors.push(`video_infos[${i}].mask is invalid`);

            // 轉場（可選；時長 100000~2500000 微秒）
            const transition = it.transition;
            const transitionDuration = it.transition_duration != null ? n(it.transition_duration, 0) : null;
            if (transitionDuration != null && (transitionDuration < 100_000 || transitionDuration > 2_500_000)) {
                errors.push(`video_infos[${i}].transition_duration must be between 100000 and 2500000`);
            }

            // 變換（可選）
            const scaleX = it.scale_x != null ? +it.scale_x : globalScaleX;
            const scaleY = it.scale_y != null ? +it.scale_y : globalScaleY;
            const tx = it.transform_x != null ? +it.transform_x : globalTx;
            const ty = it.transform_y != null ? +it.transform_y : globalTy;

            // 聚合寫入 videos（保留擴展欄位，不干擾既有導出）
            d.videos.push({
                url,
                start,
                duration,
                width,
                height,
                volume,
                alpha: globalAlpha,
                scale_x: scaleX,
                scale_y: scaleY,
                transform_x: tx,
                transform_y: ty,
                mask,
                transition,
                transition_duration: transitionDuration
            });
            inserted++;
        }

        if (errors.length > 0) {
            return res.status(422).json({ status: "error", message: "validation failed", errors });
        }

        d.meta.modifyTime = nowMs();
        return res.json({ status: "success", data: { inserted, videos: d.videos.length } });
    } catch (err) {
        return res.status(500).json({ status: "error", message: String(err) });
    }
});

// 批量加音訊（秒；用 end 或 duration 其一）
app.post("/api/drafts/add_audios", auth, (req, res) => {
    const body = req.body || {};
    const draftId = body.draft_id || body.draft_url;
    if (!draftId) return res.status(422).json({ status: "error", message: "draft_id is required" });
    const d = drafts.get(draftId);
    if (!d) return res.status(404).json({ status: "error", message: "draft not found" });

    // 兼容字段：items | audio_infos（数组或 JSON 字符串）
    let audioInfos = body.audio_infos ?? body.items;
    if (!audioInfos) return res.status(422).json({ status: "error", message: "audio_infos is required" });
    if (typeof audioInfos === "string") {
        try {
            audioInfos = JSON.parse(audioInfos);
        } catch {
            return res.status(422).json({ status: "error", message: "audio_infos must be a valid JSON string" });
        }
    }
    if (!Array.isArray(audioInfos) || audioInfos.length === 0) {
        return res.status(422).json({ status: "error", message: "audio_infos must be a non-empty array" });
    }

    const allowedEffects = new Set(["none", "fade_in", "fade_out", "echo", "reverb"]);
    const errors = [];
    const audioIds = [];
    let inserted = 0;

    for (let i = 0; i < audioInfos.length; i++) {
        const it = audioInfos[i] || {};
        const url = it.audio_url || it.url;
        if (!url) {
            errors.push(`audio_infos[${i}].audio_url is required`);
            continue;
        }

        // 微秒 -> 秒；優先使用 duration，其次 end-start
        const startUs = n(it.start, 0);
        const endUs = it.end != null ? n(it.end, 0) : null;
        const durationUs = it.duration != null ? n(it.duration, 0) : endUs != null ? Math.max(0, endUs - startUs) : null;
        if (endUs != null && endUs <= startUs) errors.push(`audio_infos[${i}].end must be greater than start`);
        if (durationUs != null && durationUs <= 0) errors.push(`audio_infos[${i}].duration must be a positive number`);
        const start = Math.max(0, startUs / 1_000_000);
        const duration = durationUs != null ? Math.max(0, durationUs / 1_000_000) : 0;

        // 音量：0.0 ~ 2.0（1.0 為原始）
        const volume = it.volume != null ? +it.volume : 1.0;
        if (!(volume >= 0 && volume <= 2)) errors.push(`audio_infos[${i}].volume must be between 0.0 and 2.0`);

        // 音效（可選）
        const effect = it.effect ?? "none";
        if (!allowedEffects.has(String(effect))) errors.push(`audio_infos[${i}].effect is invalid`);

        // 若該條出錯則跳過插入
        if (errors.length > 0) continue;

        const id = randomUUID();
        d.audios.push({ id, url, start, duration, volume, effect });
        audioIds.push(id);
        inserted++;
    }

    if (errors.length > 0) {
        return res.status(422).json({ status: "error", message: "音频信息验证失败", errors });
    }

    d.meta.modifyTime = nowMs();
    return res.json({ status: "success", message: "音频添加成功", data: { track_id: randomUUID(), audio_ids: audioIds, inserted } });
});

// 簡化版 export（純 JSON，不下載媒體）
app.get("/api/drafts/:id/export", auth, (req, res) => {
    const d = drafts.get(req.params.id);
    if (!d) return res.status(404).json({ status: "error", message: "draft not found" });

    const totalDur =
        Math.max(
            0,
            ...[
                ...d.images.map((x) => n(x.start, 0) + n(x.duration, 0)),
                ...d.videos.map((x) => n(x.start, 0) + n(x.duration, 0)),
                ...d.audios.map((a) => a.start + a.duration),
                ...d.captions.map((c) => n(c.end, 0))
            ]
        ) || 0;

    const draft_content = {
        resolution: { width: d.meta.width, height: d.meta.height, fps: d.meta.fps },
        materials: { images: d.images, videos: d.videos, audios: d.audios, captions: d.captions },
        tracks: [], // 簡化：不含 tracks
        duration: totalDur
    };
    const draft_meta_info = {
        id: d.id,
        name: d.meta.name,
        appVersion: "5.0.0",
        createTime: d.meta.createTime,
        modifyTime: d.meta.modifyTime
    };
    res.json({ status: "success", data: { draft_content, draft_meta_info, duration: totalDur } });
});

// 完整本地相容導出：下載到 .res 並生成 tracks（微秒）
app.post("/api/drafts/:id/export_capcut_local", auth, async (req, res) => {
    try {
        const d = drafts.get(req.params.id);
        if (!d) return res.status(404).json({ status: "error", message: "draft not found" });

        const target = req.body?.target;
        if (!target) return res.status(422).json({ status: "error", message: "target path required" });

        const root = toWin(target);
        const resDir = path.join(root, ".res");
        await ensureDir(root);
        await ensureDir(resDir);

        // materials & tracks
        let seq = 1;
        const materials = { images: [], videos: [], audios: [] };
        const tracks = [
            { id: "v1", type: "video", segments: [] },
            { id: "a1", type: "audio", segments: [] }
        ];

        async function addMat(kind, url, startSec, durationSec) {
            const id = `m${seq++}`;
            const ext = extFromUrl(url, kind === "audios" ? ".mp3" : kind === "images" ? ".jpg" : ".mp4");
            const local = path.join(resDir, `${id}${ext}`);
            await downloadTo(url, local);

            // material
            materials[kind].push({
                id,
                path: toWin(local),
                type: kind.slice(0, -1) // image/video/audio
            });

            // segment（用「微秒」＋ source_timerange）
            const seg = {
                id: `s${Date.now()}${Math.floor(Math.random() * 1000)}`,
                material_id: id,
                source_timerange: {
                    start: 0,
                    duration: Math.max(1, Math.round(n(durationSec, 0) * 1_000_000))
                },
                target_timerange: {
                    start: Math.max(0, Math.round(n(startSec, 0) * 1_000_000)),
                    duration: Math.max(1, Math.round(n(durationSec, 0) * 1_000_000))
                }
            };
            if (kind === "audios") tracks[1].segments.push(seg);
            else tracks[0].segments.push(seg);
        }

        // 順排圖/影（若 start 缺省），音訊用 start+duration
        let cursor = 0;
        for (const it of d.images) {
            const dur = n(it.duration, 2.0);
            const st = it.start != null ? n(it.start, 0) : cursor;
            await addMat("images", it.url, st, dur);
            cursor = st + dur;
        }
        for (const it of d.videos) {
            const dur = it.duration != null ? n(it.duration, 0) : 0;
            const st = it.start != null ? n(it.start, 0) : cursor;
            await addMat("videos", it.url, st, dur || 0.001); // 至少給極小 duration 以建立段
            if (dur) cursor = st + dur;
        }
        for (const it of d.audios) {
            const st = n(it.start, 0);
            const dur = it.duration != null ? n(it.duration, 0) : Math.max(0, n(it.end, 0) - st);
            await addMat("audios", it.url, st, dur);
        }

        // 計算總時長（微秒）
        const endUs = (arr) => arr.reduce((m, s) => Math.max(m, n(s.target_timerange?.start, 0) + n(s.target_timerange?.duration, 0)), 0);
        const vEnd = endUs(tracks[0].segments);
        const aEnd = endUs(tracks[1].segments);
        const totalUs = Math.max(vEnd, aEnd);

        // 草稿內容（常見 schema，包含 tracks/materials）
        const draft_content = {
            resolution: { width: d.meta.width, height: d.meta.height, fps: d.meta.fps },
            materials,
            tracks,
            duration: totalUs / 1_000_000
        };

        const draft_meta_info = {
            id: d.id,
            name: d.meta.name,
            appVersion: "5.0.0",
            draft_json_file: "draft_content.json",
            createTime: d.meta.createTime,
            modifyTime: Date.now()
        };

        await fs.writeFile(path.join(root, "draft_content.json"), JSON.stringify(draft_content), "utf8");
        const metaStr = JSON.stringify(draft_meta_info);
        await fs.writeFile(path.join(root, "draft_meta_info.json"), metaStr, "utf8");
        await fs.writeFile(path.join(root, "draft_mate_info.json"), metaStr, "utf8"); // 兼容舊拼字

        res.json({
            status: "success",
            data: {
                target: root,
                total_ms: Math.round(totalUs / 1000),
                materials_count: {
                    images: materials.images.length,
                    videos: materials.videos.length,
                    audios: materials.audios.length
                }
            }
        });
    } catch (err) {
        res.status(500).json({ status: "error", message: String(err) });
    }
});

// ---------- listen ----------
const port = Number(process.env.PORT || 5173);
app.listen(port, () => console.log(`JY API lite listening on http://localhost:${port}`));
