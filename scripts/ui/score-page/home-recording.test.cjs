const assert = require('node:assert/strict');
const test = require('node:test');
const { load } = require('../../p23/regressions/load.cjs');

function recordingSession(t) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const react = {
    createContext: () => null,
    useRef: (current) => ({ current }),
    useState: (value) => [value, () => {}],
    useCallback: (callback) => callback,
    useEffect: (effect) => effect(),
  };
  class TestAudio extends EventTarget {
    currentTime = 0;
    duration = 780;
    paused = false;
    ended = false;
    pause() { this.paused = true; }
  }
  const { PlayerProvider } = load('src/components/player/PlayerProvider.tsx', {
    react,
    'react/jsx-runtime': { jsx: (_, { value }) => value },
    './track-audio': {
      getTrackAudioSources: () => ['/track.mp3'],
      playTrackSources: async (_, [source]) => source,
    },
    './playback-focus': { requestPlaybackFocus() {}, subscribePlaybackFocus() {} },
    './session/audio-events': load('src/components/player/session/audio-events.ts', {}),
  }, { Audio: TestAudio });
  const player = PlayerProvider({});
  const { useRecorder } = load('src/hooks/useRecorder.ts', {
    react,
    '@/src/components/player/PlayerProvider': { usePlayer: () => player },
  }, { setTimeout, clearTimeout, console: { log() {} } });
  const recordings = [];
  const recorder = useRecorder({ onComplete: (result) => recordings.push(result) });
  return { player, recorder, recordings };
}

function saveHandler(saved) {
  const { POST } = load('app/api/score/save/route.ts', {
    'next/server': { NextResponse: { json: (body, { status }) => ({ body, status }) } },
    '@/src/lib/supabase': {
      supabaseAdmin: {
        from: () => ({ select: () => ({ eq: () => ({ single: () => ({ data: { id: 'track' } }) }) }) }),
        rpc: async (_, args) => {
          saved.push(args.p_events_data);
          return { data: [{ score_id: 'draft', score_expires_at: args.p_expires_at }] };
        },
      },
    },
    '@/src/lib/auth/middleware': { authenticateRequest: async () => ({ userId: 'user' }) },
    '@/src/lib/constants': { DRAFT_TTL_MS: 86_400_000 },
    '@/src/lib/rate-limit/quota': { takeQuota: async () => ({ allowed: true }) },
    '@/src/lib/sound-set': { isSoundKey: (key) => ['a', 'b'].includes(key) },
  }, { Buffer });
  return (eventsData) => POST({
    headers: new Headers(),
    json: async () => ({ clientDraftId: 'long-mix-001', trackId: 'track', eventsData, createdAt: new Date().toISOString() }),
  });
}

test('13 分钟原曲播完才保存，保留第 500 个音符之后的事件', async (t) => {
  const { player, recorder, recordings } = recordingSession(t);
  await player.toggle({ id: 'track' });
  const audio = player.getAudioElement();
  for (let index = 0; index < 620; index += 1) {
    audio.currentTime = 61 + index;
    recorder.recordKeyDown('a');
    audio.currentTime += 0.05;
    recorder.recordKeyUp('a');
    t.mock.timers.tick(1000);
  }
  assert.equal(recordings.length, 0);
  audio.currentTime = 775;
  recorder.recordKeyDown('b');
  audio.currentTime = 780;
  audio.dispatchEvent(new Event('ended'));
  recorder.recordKeyUp('b');
  assert.equal(recordings.length, 1);
  const [{ events }] = recordings;
  assert.equal(events.length, 621);
  assert.equal(events[0].time, 61_000);
  assert.equal(events[620].time, 775_000);
  assert.equal(events[620].duration, 5000);

  const saved = [];
  assert.equal((await saveHandler(saved)(events)).status, 201);
  assert.equal(saved[0], events);
});

test('手动停止使用归零前的播放位置结束仍按住的键', async (t) => {
  const { player, recorder, recordings } = recordingSession(t);
  await player.toggle({ id: 'track' });
  const audio = player.getAudioElement();
  audio.currentTime = 120;
  recorder.recordKeyDown('a');
  audio.currentTime = 127;
  player.stop();
  assert.equal(audio.currentTime, 0);
  assert.equal(recordings.length, 1);
  assert.equal(recordings[0].events[0].duration, 7000);
});

test('拔耳机或来电时系统暂停：录音按当时位置收尾，只保存一次', async (t) => {
  const { player, recorder, recordings } = recordingSession(t);
  await player.toggle({ id: 'track' });
  const audio = player.getAudioElement();
  audio.paused = false;
  audio.currentTime = 30;
  recorder.recordKeyDown('a');
  audio.currentTime = 32;
  audio.paused = true;
  audio.dispatchEvent(new Event('pause'));
  audio.dispatchEvent(new Event('pause'));
  assert.equal(recordings.length, 1);
  assert.equal(recordings[0].events[0].duration, 2000);
});

test('自然播完时先到的 pause 不当成中断；播放中途断流也会保存录音', async (t) => {
  const { player, recordings } = recordingSession(t);
  await player.toggle({ id: 'track' });
  const audio = player.getAudioElement();
  audio.currentTime = 780; audio.paused = true; audio.ended = true;
  audio.dispatchEvent(new Event('pause'));
  assert.equal(recordings.length, 0);
  audio.dispatchEvent(new Event('ended'));
  assert.equal(recordings.length, 1);
  audio.paused = false; audio.ended = false;
  await player.toggle({ id: 'other' });
  audio.dispatchEvent(new Event('error'));
  assert.equal(recordings.length, 2);
});

test('保存仍拒绝无效时间和超过既有大小限制的请求', async () => {
  const saved = [];
  const save = saveHandler(saved);
  for (const time of [-1, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    assert.equal((await save([{ key: 'a', time, duration: 10 }])).status, 400);
  }
  const largeEvents = Array.from({ length: 3000 }, (_, index) => ({ key: 'a', time: index * 100, duration: 50 }));
  const response = await save(largeEvents);
  assert.equal(response.status, 400);
  assert.match(response.body.error, /100KB/);
  assert.equal(saved.length, 0);
});
