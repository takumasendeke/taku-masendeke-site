/** Runs the LiDAR bake (src/worldview/scan.ts) off the main thread; the maps come back transferred. */
import { bakeScan } from './scan'

type Job = { rgba: Uint8ClampedArray; w: number; h: number; eyes: { x: number; y: number } }

self.onmessage = (e: MessageEvent<Job>) => {
  const { rgba, w, h, eyes } = e.data
  const scan = bakeScan(rgba, w, h, eyes)
  self.postMessage(scan, { transfer: [scan.mask.buffer, scan.depth.buffer, scan.inten.buffer] })
}
