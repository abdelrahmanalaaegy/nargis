#!/usr/bin/env node
/**
 * لا تُطبَّق قبل تأكيد الـ backup
 * DRAFT ONLY. Never run against production or the current shared staging project.
 *
 * Requires a temporary restored Supabase project and explicit --apply.
 * Default mode is a read-only dry run. Processes at most 10 records per batch.
 * Uploads WebP derivatives to Storage, then updates only storage_path/thumb_path.
 * Original image_b64 is never removed or modified.
 */
import { createClient } from '@supabase/supabase-js';
import sharp from 'sharp';

const APPLY = process.argv.includes('--apply');
const SUPABASE_URL = process.env.SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const BUCKET = process.env.NARGIS_PHOTO_BUCKET || 'nargis-media-v1';
const BATCH_SIZE = Math.min(10, Math.max(1, Number(process.env.BATCH_SIZE || 10)));
if (!SUPABASE_URL || !KEY) throw new Error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the temporary project environment.');
if (!/supabase\.co$/.test(new globalThis.URL(SUPABASE_URL).hostname)) throw new Error('Unexpected Supabase URL.');
if (process.env.NARGIS_ALLOW_TEMP_PROJECT !== '1') throw new Error('Set NARGIS_ALLOW_TEMP_PROJECT=1 only for the isolated restored project.');
const supabase = createClient(SUPABASE_URL, KEY, { auth: { persistSession: false, autoRefreshToken: false } });

let totalSeen = 0;
for (const table of ['entity_photos', 'listing_photos_v5']) {
  let cursor = '00000000-0000-0000-0000-000000000000';
  for (;;) {
    const { data, error } = await supabase.from(table)
      .select('id,image_b64,storage_path,thumb_path')
      .eq('status', 'approved')
      .is('storage_path', null)
      .gt('id', cursor)
      .order('id', { ascending: true })
      .limit(BATCH_SIZE);
    if (error) throw error;
    if (!data?.length) break;
    for (const row of data) {
      cursor = row.id;
      if (!row.image_b64) continue;
      const input = Buffer.from(row.image_b64.replace(/^data:image\\/[^;]+;base64,/, ''), 'base64');
      const base = `${table}/${row.id}`;
      const fullPath = `${base}-1024.webp`;
      const thumbPath = `${base}-320.webp`;
      const full = await sharp(input).rotate().resize({ width: 1024, withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
      const thumb = await sharp(input).rotate().resize({ width: 320, withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
      totalSeen++;
      console.log(JSON.stringify({ table, id: row.id, fullBytes: full.length, thumbBytes: thumb.length, mode: APPLY ? 'apply' : 'dry-run' }));
      if (!APPLY) continue;
      for (const [path, body] of [[fullPath, full], [thumbPath, thumb]]) {
        const uploaded = await supabase.storage.from(BUCKET).upload(path, body, {
          contentType: 'image/webp', upsert: true, cacheControl: '31536000'
        });
        if (uploaded.error) throw uploaded.error;
      }
      const saved = await supabase.from(table).update({
        storage_path: fullPath, thumb_path: thumbPath
      }).eq('id', row.id).eq('status', 'approved').is('storage_path', null).select('id').single();
      if (saved.error) throw saved.error;
    }
    if (data.length < BATCH_SIZE) break;
  }
}
console.log(JSON.stringify({ processed: totalSeen, tables: ['entity_photos', 'listing_photos_v5'], batchSize: BATCH_SIZE, approvedOnly: true, applied: APPLY }));
