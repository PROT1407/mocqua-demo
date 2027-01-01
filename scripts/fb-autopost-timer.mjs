#!/usr/bin/env node
// Bộ hẹn giờ riêng: chờ đến giờ nháp và giờ đăng, không giữ khóa của workflow đăng bài.
import { setTimeout as delay } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import {
  draftAt, postAt, endsAt, validTarget, nextTarget, initialTarget,
  slotDone, currentDraft, repairMisdatedEvening,
} from './fb-autopost-time.mjs';

const TIMER = 'fb-autopost.yml';
const POSTER = 'fb-autopost.yml';
const ACTIVE = ['queued', 'in_progress', 'waiting', 'pending', 'requested'];
const MAX_RUN_MS = 5 * 3600000 + 10 * 60000;
const log = (...a) => console.log(...a);

function client() {
  const repo = process.env.GITHUB_REPOSITORY || '';
  const token = process.env.GITHUB_TOKEN || '';
  if (!repo || !token) throw new Error('Thiếu GITHUB_REPOSITORY hoặc GITHUB_TOKEN.');
  return async (method, endpoint, body, raw = false) => {
    let last;
    // Không tự thử lại lệnh dispatch khi không rõ kết quả, để tránh tạo lượt chạy trùng.
    const attempts = method === 'GET' ? 4 : 1;
    for (let i = 0; i < attempts; i++) {
      try {
        const res = await fetch('https://api.github.com/repos/' + repo + '/' + endpoint, {
          method,
          headers: {
            authorization: 'Bearer ' + token,
            accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
            'x-github-api-version': '2022-11-28',
            'user-agent': 'mocqua-fb-timer',
            ...(body ? { 'content-type': 'application/json' } : {}),
          },
          body: body ? JSON.stringify(body) : undefined,
          signal: AbortSignal.timeout(30000),
        });
        if (!res.ok) {
          const err = new Error('GitHub ' + method + ' ' + endpoint.split('?')[0] + ': HTTP ' + res.status);
          err.status = res.status;
          throw err;
        }
        if (raw) return await res.json();
        if (res.status === 204) return null;
        const text = await res.text();
        return text ? JSON.parse(text) : null;
      } catch (e) {
        last = e;
        if (e.status && e.status < 500 && e.status !== 429) throw e;
        if (i + 1 < attempts) await delay(2000 * (i + 1));
      }
    }
    throw last;
  };
}

async function activeTimers(api) {
  const lists = await Promise.all(ACTIVE.map((status) =>
    api('GET', 'actions/workflows/' + TIMER + '/runs?status=' + status + '&per_page=100')));
  const runs = new Map();
  for (const list of lists) for (const r of list?.workflow_runs || []) {
    if (r.status !== 'completed') runs.set(String(r.id), r);
  }
  // Bỏ qua lượt chạy thử timer, nếu có.
  return [...runs.values()].filter((r) => String(r.display_title || '') === 'Fanpage timer');
}

async function readJson(api, branch, file) {
  return api('GET', 'contents/' + file + '?ref=' + encodeURIComponent(branch), null, true);
}
async function readState(api) {
  const s = await readJson(api, 'fb-autopost-state', 'fb-autopost-state.json');
  if (!s || !Array.isArray(s.posts) || !Array.isArray(s.drafts)) throw new Error('Không đọc được lịch sử Fanpage.');
  repairMisdatedEvening(s);
  return s;
}
async function enabled(api) {
  const s = await readJson(api, 'catalog-live', 'store.json');
  return s?.fbAutoPost === true;
}

async function dispatch(api, workflow, inputs) {
  const before = Date.now();
  const result = await api('POST', 'actions/workflows/' + workflow + '/dispatches', {
    ref: 'main', inputs, return_run_details: true,
  });
  if (result?.workflow_run_id) return String(result.workflow_run_id);
  return { before };
}

async function runPoster(api, mode, t) {
  const title = 'Fanpage ' + mode + ' ' + t.date + ' ' + t.slot;
  log('Kích hoạt ' + title);
  const result = await dispatch(api, POSTER, {
    mode, slot: t.slot, target_date: t.date, dry_run: false,
  });
  let id = typeof result === 'string' ? result : '';
  if (!id) {
    for (let i = 0; i < 20 && !id; i++) {
      await delay(6000);
      const list = await api('GET', 'actions/workflows/' + POSTER + '/runs?event=workflow_dispatch&per_page=20');
      const found = (list?.workflow_runs || []).find((r) =>
        r.display_title === title && Date.parse(r.created_at) >= result.before - 10000);
      if (found) id = String(found.id);
    }
  }
  if (!id) throw new Error('Không tìm thấy lượt chạy vừa kích hoạt: ' + title);
  log('Lượt chạy: ' + id);
  for (let i = 0; i < 90; i++) {
    await delay(10000);
    const run = await api('GET', 'actions/runs/' + id);
    if (run.status === 'completed') {
      log('Lượt chạy ' + id + ': ' + run.conclusion);
      return run.conclusion === 'success';
    }
  }
  throw new Error('Lượt chạy quá lâu: ' + id);
}

export function publishTime(state, t) {
  const first = (state.drafts || [])
    .filter((d) => d && d.date === t.date && d.slot === t.slot && d.sentAt)
    .slice().sort((a, b) => (a.version || 0) - (b.version || 0))[0];
  if (!first) return postAt(t);
  const sent = Date.parse(first.sentAt);
  // Nháp gửi trễ vẫn phải có đủ 45 phút để chủ shop duyệt hoặc bỏ.
  if (sent > draftAt(t) + 5 * 60000) {
    const latest = currentDraft(state, t);
    if (latest?.status === 'approved') return postAt(t);
    return Math.max(postAt(t), sent + 45 * 60000);
  }
  return postAt(t);
}

async function ensure(api) {
  if (process.env.REPO_PRIVATE === 'true') {
    log('Repo riêng tư: không khởi động bộ hẹn giờ chạy dài.');
    return;
  }
  if (!(await enabled(api))) return;
  const runs = await activeTimers(api);
  if (runs.length) {
    log('Bộ hẹn giờ đang chạy: ' + runs.map((r) => r.id).join(', '));
    return;
  }
  const t = initialTarget();
  await dispatch(api, TIMER, { mode: 'timer', target_date: t.date, slot: t.slot });
  log('Đã khởi động lại bộ hẹn giờ cho ' + t.date + ' ' + t.slot);
}

async function main() {
  const started = Date.now();
  const deadline = started + MAX_RUN_MS;
  const dry = process.env.INPUT_DRY_RUN === 'true' || process.argv.includes('--dry-run');
  let t = process.env.TARGET_DATE
    ? { date: process.env.TARGET_DATE, slot: process.env.TARGET_SLOT }
    : initialTarget(new Date(started));
  if (!validTarget(t)) throw new Error('Ngày hoặc khung giờ không hợp lệ.');

  if (dry) {
    log('Chạy thử bộ hẹn giờ, không gửi nháp và không đăng bài.');
    log(JSON.stringify({
      ...t,
      draft: new Date(draftAt(t)).toISOString(),
      post: new Date(postAt(t)).toISOString(),
      next: nextTarget(t),
    }));
    return;
  }

  const api = client();
  if (process.argv.includes('--ensure')) return ensure(api);
  if (process.env.REPO_PRIVATE === 'true') {
    log('Repo riêng tư: không chạy bộ hẹn giờ dài; dùng lịch dự phòng.');
    return;
  }

  const self = String(process.env.GITHUB_RUN_ID || '');
  const parent = String(process.env.PARENT_RUN || '');
  // Cho các lượt khởi động gần nhau thời gian xuất hiện trong danh sách.
  await delay(10000);
  const others = (await activeTimers(api)).filter((r) => String(r.id) !== self && String(r.id) !== parent);
  const older = others.filter((r) => Number(r.run_number || r.id) < Number(process.env.GITHUB_RUN_NUMBER || self));
  if (older.length) {
    log('Đã có bộ hẹn giờ khác, kết thúc lượt này: ' + older.map((r) => r.id).join(', '));
    return;
  }

  const handoff = async (target) => {
    let last;
    for (let i = 0; i < 3; i++) {
      try {
        await dispatch(api, TIMER, { mode: 'timer', target_date: target.date, slot: target.slot, parent_run: self });
        log('Đã chuyển bộ hẹn giờ sang ' + target.date + ' ' + target.slot);
        return;
      } catch (e) {
        last = e;
        // Chỉ thử lại khi GitHub từ chối rõ ràng bằng lỗi HTTP.
        if (!e.status) break;
        if (i < 2) await delay(5000 * (i + 1));
      }
    }
    throw last;
  };

  // Trả về false nếu phải chuyển sang lượt chạy mới trước giới hạn thời gian.
  const waitUntil = async (at) => {
    log('Chờ đến ' + new Date(at).toISOString() + ' (' + t.date + ' ' + t.slot + ')');
    while (Date.now() < at) {
      if (Date.now() >= deadline) return false;
      await delay(Math.max(1, Math.min(at - Date.now(), deadline - Date.now(), 5 * 60000)));
    }
    return true;
  };

  // Mỗi lượt chỉ xử lý một khung, rồi chuyển tiếp để dùng mã mới nhất trên main.
  if (!(await waitUntil(Math.min(draftAt(t), postAt(t))))) return handoff(t);

  let workError = null;
  try {
    if (!(await enabled(api))) {
      log('Công tắc tự đăng đang tắt. Dừng bộ hẹn giờ; lịch dự phòng sẽ khởi động lại khi bật.');
      return;
    }
    let state = await readState(api);
    if (Date.now() >= endsAt(t)) {
      log('Khung giờ đã quá hạn, bỏ qua.');
    } else if (!slotDone(state, t)) {
      let d = currentDraft(state, t);
      if (!d?.sentAt) {
        await runPoster(api, 'draft', t);
        state = await readState(api);
        d = currentDraft(state, t);
        if (!d?.sentAt && !slotDone(state, t) && Date.now() + 60000 < endsAt(t)) {
          await delay(60000);
          state = await readState(api);
          if (!slotDone(state, t) && !currentDraft(state, t)?.sentAt) {
            await runPoster(api, 'draft', t);
            state = await readState(api);
            d = currentDraft(state, t);
          }
        }
      }
      if (d?.sentAt && !slotDone(state, t)) {
        const at = publishTime(state, t);
        if (!(await waitUntil(at))) return handoff(t);
        state = await readState(api);
        if (!slotDone(state, t) && Date.now() < endsAt(t) && await enabled(api)) {
          const ok = await runPoster(api, 'post', t);
          state = await readState(api);
          // Chỉ thử lại nếu lần trước báo hoàn tất nhưng chưa đăng (ví dụ Telegram tạm lỗi).
          // Nếu lần đăng báo lỗi, không tự đăng lại để tránh trùng khi Facebook đã nhận bài.
          if (ok && !slotDone(state, t)) {
            await delay(2 * 60000);
            state = await readState(api);
            if (!slotDone(state, t) && Date.now() < endsAt(t)) await runPoster(api, 'post', t);
          }
        }
      }
    } else {
      log('Khung này đã xử lý: ' + slotDone(state, t));
    }
  } catch (e) {
    workError = e;
    log('::error::Bộ hẹn giờ gặp lỗi: ' + (e?.message || e));
  }

  if (!(await enabled(api).catch(() => true))) {
    log('Công tắc tự đăng đang tắt. Dừng bộ hẹn giờ.');
    return;
  }
  let next = nextTarget(t);
  // Nếu đã lỡ nhiều khung, chuyển tới khung hiện tại hoặc khung gần nhất.
  const current = initialTarget();
  if (draftAt(current) > draftAt(next)) next = current;
  await handoff(next);
  if (workError) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => {
    console.log('::error::' + (e?.message || e));
    process.exitCode = 1;
  });
}
