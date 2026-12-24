#!/usr/bin/env python3
"""Keeps part of the machine free: sets the CPU cap of container.slice so that at least 10 % of all processors stay idle, whatever other projects do.
Looks every 10 s; steps down at once when idle time is short, up slowly when there is plenty. Ends by itself when stopped; tools/run.sh then falls back to a fixed cap. Changes nothing but the cap of our own slice."""
import os, subprocess, sys, time
LOW, HIGH = 4, 18  # cores
FREE, PLENTY = 0.11, 0.17
run = os.environ.get('XDG_RUNTIME_DIR', '/tmp') + '/container-slots'; os.makedirs(run, exist_ok=True); mark = run + '/governor'
n = os.cpu_count(); cap = 10.0; low_since = 0
def stat(): v = [int(x) for x in open('/proc/stat').readline().split()[1:9]]; return v[3] + v[4], sum(v)
def put(c): subprocess.run(['systemctl', '--user', 'set-property', '--runtime', 'container.slice', f'CPUQuota={int(c * 100)}%'], check=False)
put(cap); a = stat(); hist = []
while True:
    open(mark, 'w').write(str(time.time())); time.sleep(10); b = stat(); idle = (b[0] - a[0]) / max(1, b[1] - a[1]); a = b; old = cap
    if idle < FREE: cap = max(LOW, cap - max(0.5, (FREE - idle) * n))
    elif idle > PLENTY: cap = min(HIGH, cap + min(1.0, (idle - PLENTY) * n * 0.5))
    if abs(cap - old) > 0.05: put(cap)
    hist.append((idle, cap))
    if len(hist) == 30: print(time.strftime('%H:%M:%S'), f'idle {sum(h[0] for h in hist) / 30:.0%}, lowest {min(h[0] for h in hist):.0%}, our cap {min(h[1] for h in hist):.1f} to {max(h[1] for h in hist):.1f} cores', flush=True); hist = []
