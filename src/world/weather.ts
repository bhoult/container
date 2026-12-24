// Stub: falling rain and snow, drops on glass, puddles.
import type { Home } from '../house/home';
import type { Conditions, Ctx, PrecipitationLike } from '../state';
export class Precipitation implements PrecipitationLike { constructor(_ctx: Ctx) {} setHome(_h: Home | null) {} update(_dt: number, _c: Conditions) {} }
