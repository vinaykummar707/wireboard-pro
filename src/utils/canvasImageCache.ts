const DEFAULT_ENTRIES = 64;
const DEFAULT_BYTES = 64 * 1024 * 1024;

interface CachedImage {
  image: HTMLImageElement;
  bytes: number;
}

// Strong references are bounded. A weak fallback lets images already in use
// finish loading and be drawn when an image-heavy view exceeds the working set.
export class CanvasImageCache {
  private readonly images = new Map<string, CachedImage>();
  private readonly failed = new Set<string>();
  private visible = new WeakMap<object, { source: string; image: WeakRef<HTMLImageElement> }>();
  private sources = new Set<string>();
  private bytes = 0;

  constructor(
    private readonly invalidate: () => void,
    private readonly maxEntries = DEFAULT_ENTRIES,
    private readonly maxBytes = DEFAULT_BYTES,
    private readonly makeImage = () => new Image(),
  ) {}

  get retainedCount() { return this.images.size; }
  get retainedBytes() { return this.bytes; }

  getStatus(source: string): 'loaded' | 'loading' | 'error' {
    if (this.failed.has(source)) return 'error';
    const hit = this.images.get(source);
    if (hit && hit.image.complete && hit.image.naturalWidth > 0) return 'loaded';
    return 'loading';
  }

  retainSources(sources: Set<string>) {
    this.sources = sources;
    for (const source of this.images.keys()) {
      if (!sources.has(source)) this.evict(source);
    }
    for (const source of this.failed) {
      if (!sources.has(source)) this.failed.delete(source);
    }
  }

  clear() {
    this.images.clear();
    this.failed.clear();
    this.visible = new WeakMap();
    this.sources.clear();
    this.bytes = 0;
  }

  get(element: object, source: string): HTMLImageElement {
    const hit = this.images.get(source);
    if (hit) {
      this.images.delete(source);
      this.images.set(source, hit);
      this.visible.set(element, { source, image: new WeakRef(hit.image) });
      return hit.image;
    }

    const before = this.visible.get(element);
    let image = before?.source === source ? before.image.deref() : undefined;
    if (!image) {
      const created = this.makeImage();
      image = created;
      if (/^https?:\/\//i.test(source)) created.crossOrigin = 'anonymous';
      created.onload = () => {
        this.failed.delete(source);
        const current = this.images.get(source);
        if (current?.image === created) {
          this.bytes -= current.bytes;
          current.bytes = this.estimate(created);
          this.bytes += current.bytes;
          if (current.bytes > this.maxBytes) this.evict(source);
          this.trim();
        }
        created.onload = null;
        created.onerror = null;
        if (this.sources.has(source)) this.invalidate();
      };
      created.onerror = () => {
        // Retry once without crossOrigin if an external image rejected CORS
        if (created.crossOrigin) {
          created.crossOrigin = null;
          created.src = source;
          return;
        }
        this.failed.add(source);
        created.onload = null;
        created.onerror = null;
        if (this.sources.has(source)) this.invalidate();
      };
      created.src = source;
    }

    this.visible.set(element, { source, image: new WeakRef(image) });
    const bytes = this.estimate(image);
    if (this.sources.has(source) && bytes <= this.maxBytes) {
      this.images.set(source, { image, bytes });
      this.bytes += bytes;
      this.trim();
    }
    return image;
  }

  private estimate(image: HTMLImageElement) {
    return image.naturalWidth * image.naturalHeight * 4;
  }

  private evict(source: string) {
    const entry = this.images.get(source);
    if (!entry) return;
    this.bytes -= entry.bytes;
    this.images.delete(source);
  }

  private trim() {
    for (const source of this.images.keys()) {
      if (this.images.size <= this.maxEntries && this.bytes <= this.maxBytes) break;
      this.evict(source);
    }
  }
}
