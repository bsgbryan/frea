// Frea · local cadence study by Mira (ChatGPT) for Bryan Maynard.
class Gaps {
  private bins = new Uint32Array(252)
  count = 0
  max = 0
  over25 = 0
  over50 = 0
  recovered = 0
  private delayed = false
  private run = 0
  longest = 0
  episodes = 0

  break() { this.delayed = false; this.run = 0 }

  add(ms: number) {
    if (!Number.isFinite(ms) || ms < 0) throw new Error('Invalid clock interval')
    this.bins[Math.min(251,Math.ceil(ms))]++
    this.count++
    this.max = Math.max(this.max,ms)
    if (!this.delayed && ms > 25) this.episodes++
    if (ms > 25) this.over25++
    if (ms > 50) this.over50++
    if (this.delayed && ms <= 25) this.recovered++
    this.delayed = ms > 25
    this.run = this.delayed ? this.run+1 : 0
    this.longest = Math.max(this.longest,this.run)
  }

  report() {
    const percentile = (fraction: number) => {
      if (!this.count) return null
      let rank = Math.ceil(this.count*fraction)
      for (let i=0; i<251; i++) if ((rank-=this.bins[i]) <= 0) return i
      return '>250'
    }
    return {longest_run:this.longest,episodes:this.episodes,count:this.count,p50:percentile(.5),p95:percentile(.95),p99:percentile(.99),max:this.max,
      over25:this.over25,over50:this.over50,recovered:this.recovered,zeros:this.bins[0],over250:this.bins[251]}
  }
}

const fields = ['callback','gap_ms','pending_before','view','z','stones','prepare_ms','submit_ms','notification_ms','panel','submission_gap_ms']
const radius = 6, length = 2*radius+1

export class Recorder {
  readonly callbacks = new Gaps()
  readonly submissions = new Gaps()
  private readonly rings = Array.from({length:2},() => Array.from({length},() => new Float64Array(fields.length)))
  private marked = -1
  private segments = 0
  private trigger = -1
  private cursor = 0
  private previous = -1
  private sent = -1
  updates = 0
  peak = 0
  blocked = 0
  saturated = false

  private marker?: {after_callback_ms:number | null,moving:boolean,trusted:boolean,segment:number}

  mark(now?: number, moving = false, trusted = false) {
    if (this.marked >= 0 || !this.cursor || this.saturated) return
    this.marked = this.cursor-1
    const elapsed = now !== undefined && this.previous >= 0 ? now-this.previous : NaN
    this.marker = {after_callback_ms:Number.isFinite(elapsed) && elapsed>=0 ? elapsed : null,
      moving,trusted,segment:this.segments}
  }

  pause() {
    this.previous = this.sent = -1
    this.callbacks.break()
    this.submissions.break()
  }

  begin(now: number, pending: number, z: number) {
    if (this.cursor >= 0xffffffff) {
      this.saturated = true
      return -1
    }
    if (this.previous < 0) this.segments++
    const gap = this.previous < 0 ? 0 : now-this.previous
    if (this.previous >= 0) this.callbacks.add(gap)
    this.previous = now
    const id = this.cursor++
    if (this.trigger < 0 && gap > 25) this.trigger = id
    for (let i=0; i<2; i++) {
      const center = i ? this.marked : this.trigger
      if (center >= 0 && id > center+radius) continue
      const row = this.rings[i][id%length]
      row.fill(-1)
      row[0] = id
      row[1] = gap
      row[2] = pending
      row[4] = z
    }
    return id
  }

  draw(id: number, view: number, z: number, stones: number, start: number, timing: Float64Array, update: boolean) {
    if (id < 0) return
    const gap = this.sent < 0 ? 0 : timing[1]-this.sent
    if (this.sent >= 0) this.submissions.add(gap)
    this.sent = timing[1]
    if (update) this.updates++
    if (this.trigger < 0 && gap > 25) this.trigger = id
    for (const ring of this.rings) {
      const row = ring[id%length]
      if (row[0] !== id) continue
      row[3] = view
      row[4] = z
      row[5] = stones
      row[6] = timing[0]-start
      row[7] = timing[1]-timing[0]
      row[9] = Number(update)
      row[10] = gap
    }
  }

  complete(id: number, ms: number) {
    // A delayed promise must not annotate a newer occupant of the same slot.
    if (id < 0) return
    for (const ring of this.rings) {
      const row = ring[id%length]
      if (row[0] === id && row[3] > 0 && row[8] === -1 && Number.isFinite(ms) && ms >= 0) row[8] = ms
    }
  }

  // Experimental tripwires, not a verdict on perceived smoothness.
  budget(wait: number | undefined, minimum = 120, fraction = .01, max_wait = 25) {
    const assess = (gaps: Gaps) => {
      if (this.saturated || gaps.count < minimum) return null
      return {frequency:gaps.over25 <= gaps.count*fraction,severity:gaps.over50 === 0,
        recovery:gaps.longest > 1 ? false : gaps.episodes === gaps.recovered ? true : null}
    }
    return {callbacks:assess(this.callbacks),submissions:assess(this.submissions),
      wait:wait === undefined || this.callbacks.count < minimum || this.saturated ? null : wait <= max_wait,
      input_to_display:null,transition_stability:null}
  }

  report() {
    const window = (center: number, ring: Float64Array[]) => {
      const rows: number[][] = []
      if (center >= 0)
        for (let i=Math.max(0,center-radius); i<Math.min(this.cursor,center+radius+1); i++)
          rows.push(Array.from(ring[i%length]))
      return rows
    }
    return {callbacks:this.callbacks.report(),submissions:this.submissions.report(),updates:this.updates,peak:this.peak,
      blocked:this.blocked,trigger:this.trigger,fields:[...fields],trace:window(this.trigger,this.rings[0]),
      marker:this.marker && {...this.marker},marked:this.marked,manual:window(this.marked,this.rings[1]),segments:this.segments,saturated:this.saturated}
  }
}
