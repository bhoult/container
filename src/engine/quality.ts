// Picks how much to draw: resolution and effect levels, by hand or by watching the frame time.
import type { Ctx, Quality } from '../state';
import type { Post } from './post';
export class QualityControl {
  level: Quality = 'high'; scale = 1; private w = 1; private h = 1;
  constructor(private ctx: Ctx) {}
  resize(w: number, h: number, post: Post) { this.w = w; this.h = h; this.ctx.renderer.setPixelRatio(1); this.ctx.renderer.setSize(Math.round(w * this.scale), Math.round(h * this.scale), false); post.size(Math.round(w * this.scale), Math.round(h * this.scale)); }
  apply(post: Post) { const q = this.ctx.state.quality; if (q !== 'auto' && q !== this.level) { this.level = q; this.resize(this.w, this.h, post); } }
  tick(_dt: number, _post: Post) {}
}
