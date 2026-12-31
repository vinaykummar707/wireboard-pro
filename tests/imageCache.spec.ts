import { expect, test } from '@playwright/test';
import { CanvasImageCache } from '../src/utils/canvasImageCache';

function fixture(maxEntries: number, maxBytes: number) {
  let invalidations = 0;
  const created: HTMLImageElement[] = [];
  const cache = new CanvasImageCache(() => invalidations++, maxEntries, maxBytes, () => {
    const image = { naturalWidth: 0, naturalHeight: 0, src: '', onload: null } as unknown as HTMLImageElement;
    created.push(image);
    return image;
  });
  const load = (image: HTMLImageElement, width: number, height: number) => {
    Object.assign(image, { naturalWidth: width, naturalHeight: height });
    image.onload?.call(image, {} as Event);
  };
  return { cache, created, load, invalidations: () => invalidations };
}

test('bounds retained images by entry count and keeps weak images reusable after eviction', () => {
  const { cache, created } = fixture(2, 500);
  const a = {}, b = {}, c = {};
  cache.retainSources(new Set(['a', 'b', 'c']));
  const imageA = cache.get(a, 'a');
  const imageB = cache.get(b, 'b');
  expect(cache.get(a, 'a')).toBe(imageA);
  cache.get(c, 'c');
  expect(cache.retainedCount).toBe(2);
  expect(cache.get(a, 'a')).toBe(imageA);
  expect(cache.get(b, 'b')).toBe(imageB);
  expect(created).toHaveLength(3);
  expect(cache.retainedCount).toBe(2);
});

test('applies the decoded byte budget at load and prunes pages without late redraws', () => {
  const { cache, load, invalidations } = fixture(5, 500);
  cache.retainSources(new Set(['a', 'b', 'oversize']));
  const a = cache.get({}, 'a');
  const b = cache.get({}, 'b');
  const oversized = cache.get({}, 'oversize');
  load(a, 8, 8);
  load(b, 8, 8);
  load(oversized, 30, 30);
  expect(cache.retainedBytes).toBe(256);
  expect(cache.retainedCount).toBe(1);
  const pending = cache.get({}, 'a');
  cache.retainSources(new Set());
  expect(cache.retainedCount).toBe(0);
  expect(cache.retainedBytes).toBe(0);
  const count = invalidations();
  load(pending, 8, 8);
  expect(invalidations()).toBe(count);
});
