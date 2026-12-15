import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const source = readFileSync(new URL('./index.vue', import.meta.url), 'utf8')

test('播报详情页复用共享音频条外壳', () => {
  assert.match(source, /import BriefingAudioBar from '@\/pages-sub-app\/briefing\/components\/BriefingAudioBar\.vue'/)
  assert.match(source, /<BriefingAudioBar/)
  assert.match(source, /:detailable="false"/)
  assert.doesNotMatch(source, /class="audio-bar"/)
})
