// Cloudflare Cron dùng giờ UTC. Mỗi sự kiện chỉ kích hoạt một khung Fanpage.
const REPO = 'PROT1407/mocqua-demo';
const DISPATCH_URL = 'https://api.github.com/repos/' + REPO + '/actions/workflows/fb-autopost.yml/dispatches';

const CRONS = {
  '45 0,3 * * *': {
    0: { mode: 'draft', slot: 'morning' },
    3: { mode: 'draft', slot: 'noon' },
  },
  '30 1,4 * * *': {
    1: { mode: 'post', slot: 'morning' },
    4: { mode: 'post', slot: 'noon' },
  },
  '15 12 * * *': {
    12: { mode: 'draft', slot: 'evening' },
  },
  '0 13 * * *': {
    13: { mode: 'post', slot: 'evening' },
  },
};

export function targetFor(controller) {
  const scheduled = new Date(controller.scheduledTime);
  if (!Number.isFinite(scheduled.getTime())) throw new Error('Thời điểm cron không hợp lệ.');
  const mapping = Object.hasOwn(CRONS, controller.cron) ? CRONS[controller.cron] : null;
  const target = mapping?.[scheduled.getUTCHours()];
  const [minute] = String(controller.cron || '').split(' ');
  if (!target || scheduled.getUTCMinutes() !== Number(minute)) {
    throw new Error('Không nhận diện được lịch cron Fanpage.');
  }
  const date = new Date(scheduled.getTime() + 7 * 3600000).toISOString().slice(0, 10);
  return { ...target, target_date: date };
}

export async function dispatchScheduled(controller, env, {
  dryRun = false,
  fetchImpl = globalThis.fetch,
  wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
} = {}) {
  const target = targetFor(controller);
  const token = String(env.GH_DISPATCH_TOKEN || '').trim();
  if (!token) throw new Error('Thiếu GH_DISPATCH_TOKEN.');
  const inputs = dryRun
    ? { mode: 'check', slot: target.slot, target_date: target.target_date }
    : { mode: target.mode, slot: target.slot, target_date: target.target_date, dry_run: false };

  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetchImpl(DISPATCH_URL, {
      method: 'POST',
      headers: {
        authorization: 'Bearer ' + token,
        accept: 'application/vnd.github+json',
        'content-type': 'application/json',
        'x-github-api-version': '2022-11-28',
        'user-agent': 'mocqua-fb-cron',
      },
      body: JSON.stringify({ ref: 'main', inputs, return_run_details: true }),
      signal: AbortSignal.timeout(15000),
    });
    if (res.ok) {
      const data = res.status === 204 ? null : await res.json().catch(() => null);
      const result = { ...target, dryRun, runId: data?.workflow_run_id || null };
      console.log('Đã kích hoạt Fanpage:', JSON.stringify(result));
      return result;
    }
    if (res.status >= 500 && attempt === 0) {
      await wait(1000);
      continue;
    }
    throw new Error('GitHub từ chối kích hoạt Fanpage: HTTP ' + res.status);
  }
}

export default {
  async scheduled(controller, env, ctx) {
    ctx.waitUntil(dispatchScheduled(controller, env, { dryRun: env.DRY_RUN === 'true' }));
  },
};
