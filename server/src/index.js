/**
 * 希望小树 · 真实玩家匿名漂流瓶后端（Cloudflare Workers + D1）
 * 接口：
 *   GET  /api/health
 *   GET  /api/bottles/random?exclude=<senderId>&seen=1,2,3
 *   POST /api/bottles            { text, senderId, from }
 *   POST /api/bottles/:id/warm   { senderId }
 *   POST /api/bottles/:id/report { senderId }
 */

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

// 基础合规与反广告过滤（上线后可按需扩充或接入第三方审核 API）
const BLOCK_PATTERNS = [
  /https?:\/\/|www\.|\.com|\.cn|\.net/i,
  /(加微|微信|vx|v信|威信|扣扣|qq号|兼职|刷单|代考|代写|色情|赌博|彩票|贷款|套现)/i,
  /(去死|自杀|跳楼|割腕|傻逼|操你|妈的|滚蛋|废物)/i,
  /\d{7,}/
];

const FROM_LABELS = [
  '来自另一扇雨夜的窗',
  '从很远的河边漂来的',
  '来自另一栋亮灯的楼',
  '顺着晚风飘到窗台的'
];

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS }
  });
}

function cleanText(raw) {
  return String(raw || '').replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function isBlocked(text) {
  return BLOCK_PATTERNS.some((re) => re.test(text));
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS });
    }

    const url = new URL(request.url);
    const path = url.pathname;

    try {
      if (path === '/api/health' && request.method === 'GET') {
        return json({ ok: true, service: 'hope-tree-bottles' });
      }

      // 1. 随机捞一个真实玩家的漂流瓶（排除自己和最近看过的）
      if (path === '/api/bottles/random' && request.method === 'GET') {
        const exclude = (url.searchParams.get('exclude') || '').slice(0, 64);
        const seenRaw = (url.searchParams.get('seen') || '').split(',').map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 40);

        let sql = `SELECT id, text, from_label, warms, created_at FROM bottles WHERE status = 'active' AND sender_id != ?`;
        const binds = [exclude];
        if (seenRaw.length) {
          sql += ` AND id NOT IN (${seenRaw.map(() => '?').join(',')})`;
          binds.push(...seenRaw);
        }
        sql += ` ORDER BY RANDOM() LIMIT 1`;

        let row = await env.DB.prepare(sql).bind(...binds).first();
        // 如果全看完了，放宽 seen 再捞一条别人的
        if (!row && seenRaw.length) {
          row = await env.DB.prepare(
            `SELECT id, text, from_label, warms, created_at FROM bottles WHERE status = 'active' AND sender_id != ? ORDER BY RANDOM() LIMIT 1`
          ).bind(exclude).first();
        }
        if (!row) return json({ ok: true, bottle: null });
        return json({
          ok: true,
          bottle: {
            id: row.id,
            text: row.text,
            from: row.from_label,
            warms: row.warms,
            createdAt: row.created_at
          }
        });
      }

      // 2. 丢出一个真实漂流瓶
      if (path === '/api/bottles' && request.method === 'POST') {
        const body = await request.json().catch(() => ({}));
        const text = cleanText(body.text);
        const senderId = String(body.senderId || '').slice(0, 64);

        if (!senderId) return json({ ok: false, error: 'missing_sender' }, 400);
        if (text.length < 3 || text.length > 40) {
          return json({ ok: false, error: '字数请保持在 3 到 40 字之间。' }, 400);
        }
        if (isBlocked(text)) {
          return json({ ok: false, error: '这句话里包含了不适合漂流的词或联系方式，换一句温柔的话吧。' }, 400);
        }

        // 每台设备 24 小时最多丢 5 个，防止刷屏灌水
        const dayAgo = Date.now() - 86400000;
        const cnt = await env.DB.prepare(
          `SELECT COUNT(*) AS c FROM bottles WHERE sender_id = ? AND created_at > ?`
        ).bind(senderId, dayAgo).first();
        if (cnt && cnt.c >= 5) {
          return json({ ok: false, error: '今天已经放走 5 个瓶子了，明天夜里再来写吧。' }, 429);
        }

        const fromLabel = FROM_LABELS[Math.floor(Math.random() * FROM_LABELS.length)];
        const now = Date.now();
        const res = await env.DB.prepare(
          `INSERT INTO bottles (text, sender_id, from_label, warms, reports, status, created_at) VALUES (?, ?, ?, 0, 0, 'active', ?)`
        ).bind(text, senderId, fromLabel, now).run();

        return json({
          ok: true,
          id: res.meta ? res.meta.last_row_id : null,
          from: fromLabel,
          createdAt: now
        }, 201);
      }

      // 3. 给某个漂流瓶送一点暖光
      const warmMatch = path.match(/^\/api\/bottles\/(\d+)\/warm$/);
      if (warmMatch && request.method === 'POST') {
        const id = Number(warmMatch[1]);
        await env.DB.prepare(`UPDATE bottles SET warms = warms + 1 WHERE id = ? AND status = 'active'`).bind(id).run();
        const row = await env.DB.prepare(`SELECT warms FROM bottles WHERE id = ?`).bind(id).first();
        return json({ ok: true, warms: row ? row.warms : 1 });
      }

      // 4. 举报不适内容（累计 2 次自动隐藏）
      const repMatch = path.match(/^\/api\/bottles\/(\d+)\/report$/);
      if (repMatch && request.method === 'POST') {
        const id = Number(repMatch[1]);
        await env.DB.prepare(
          `UPDATE bottles SET reports = reports + 1, status = CASE WHEN reports + 1 >= 2 THEN 'hidden' ELSE status END WHERE id = ?`
        ).bind(id).run();
        return json({ ok: true });
      }

      return json({ ok: false, error: 'not_found' }, 404);
    } catch (err) {
      return json({ ok: false, error: 'server_error' }, 500);
    }
  }
};
