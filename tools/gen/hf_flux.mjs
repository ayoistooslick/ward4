#!/usr/bin/env node
/**
 * Free FLUX.1-schnell generator through the public Hugging Face Space.
 * Usage: node tools/gen/hf_flux.mjs <promptFile|prompt> <outFile> [width] [height] [seed]
 * Writes a PNG/JPEG to outFile. Exits non-zero on failure.
 */
import { readFileSync, writeFileSync } from 'node:fs';

const SPACE = process.env.FLUX_SPACE || 'https://black-forest-labs-flux-1-schnell.hf.space';
const [, , promptArg, outFile, widthArg = '1024', heightArg = '1024', seedArg = '7'] = process.argv;
if (!promptArg || !outFile) {
  console.error('usage: hf_flux.mjs <prompt|@promptFile> <outFile> [w] [h] [seed]');
  process.exit(2);
}
const prompt = promptArg.startsWith('@') ? readFileSync(promptArg.slice(1), 'utf8').trim() : promptArg;
const width = Number(widthArg);
const height = Number(heightArg);
const seed = Number(seedArg);

async function main() {
  const callUrl = `${SPACE}/gradio_api/call/infer`;
  const post = await fetch(callUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ data: process.env.FLUX_MODE === 'dev' ? [prompt, seed, false, width, height, 3.5, 28] : [prompt, seed, false, width, height, 4] }),
  });
  if (!post.ok) throw new Error(`POST ${post.status}: ${(await post.text()).slice(0, 300)}`);
  const { event_id: eventId } = await post.json();
  if (!eventId) throw new Error('no event_id in response');
  const res = await fetch(`${callUrl}/${eventId}`, { headers: { accept: 'text/event-stream' } });
  if (!res.ok || !res.body) throw new Error(`SSE ${res.status}`);
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  let done = false;
  let dataPayload = null;
  while (!done) {
    const { value, done: streamDone } = await reader.read();
    if (streamDone) break;
    buf += decoder.decode(value, { stream: true });
    let idx;
    while ((idx = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, idx).trimEnd();
      buf = buf.slice(idx + 1);
      if (line.startsWith('event:')) {
        const ev = line.slice(6).trim();
        if (ev === 'error') {
          const m = buf.match(/data:\s*(.*)/);
          throw new Error(`generation error: ${m ? m[1] : 'unknown'}`);
        }
        if (ev === 'complete') {
          // data line follows
        }
      } else if (line.startsWith('data:')) {
        const raw = line.slice(5).trim();
        if (raw === '[DONE]') continue;
        try {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed[0] && typeof parsed[0] === 'object') {
            dataPayload = parsed;
            done = true;
          }
        } catch {
          /* partial */
        }
      }
    }
  }
  if (!dataPayload) throw new Error('no image payload in stream');
  const item = dataPayload[0];
  const url = item.url || item.path;
  if (!url) throw new Error('no url in payload: ' + JSON.stringify(item).slice(0, 200));
  const imgRes = await fetch(url, { headers: url.includes('hf.space') ? { ...Object.fromEntries([['user-agent', 'Mozilla/5.0']]) } : {} });
  if (!imgRes.ok) throw new Error(`image fetch ${imgRes.status} for ${url}`);
  const bufImg = Buffer.from(await imgRes.arrayBuffer());
  if (bufImg.length < 1000) throw new Error('image too small');
  writeFileSync(outFile, bufImg);
  console.log(`OK ${outFile} ${bufImg.length} bytes url=${url.slice(0, 120)} seed=${dataPayload[1]}`);
}

main().catch((err) => {
  console.error('FAIL', err.message);
  process.exit(1);
});
