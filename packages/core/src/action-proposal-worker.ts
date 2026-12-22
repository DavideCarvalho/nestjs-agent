import type { ActionProposalExecutor } from './action-proposal-executor.js';
import type {
  ActionProposalOutcome,
  ActionProposalOutcomeStore,
} from './spi/action-proposal-outcome-store.js';
import type { ActionProposal, ActionProposalStore } from './spi/action-proposal-store.js';
import type { ActionProposalWorkerStore } from './spi/action-proposal-worker-store.js';
export interface ActionProposalWorkerOptions {
  store: ActionProposalStore & ActionProposalWorkerStore & ActionProposalOutcomeStore;
  executor: ActionProposalExecutor;
  workerId: string;
  pollIntervalMs?: number;
  /**
   * The longest an idle worker waits between polls. While `hasActionProposalWork()` finds nothing, the
   * wait doubles from `pollIntervalMs` up to this; work, or {@link ActionProposalWorker.wake}, puts it
   * back. A proposal approved in ANOTHER process is noticed within this time. Default 5000, kept under a
   * third of the lease; at or below `pollIntervalMs` the worker polls at one steady pace.
   */
  maxIdlePollIntervalMs?: number;
  leaseMs?: number;
  maxConcurrency?: number;
  onError?(error: unknown): void;
  onSettled?(proposal: ActionProposal): Promise<void>;
  /**
   * After a settled proposal's outcome was written to its thread (the thread was free) — the moment
   * to continue the conversation from it. A throw goes to `onError`; the outcome stays admitted.
   */
  onAdmitted?(outcome: ActionProposalOutcome): void | Promise<void>;
}
export class ActionProposalWorker {
  private readonly leaseMs: number;
  private readonly pollIntervalMs: number;
  private readonly maxIdlePollIntervalMs: number;
  private waitMs: number;
  private woken = false;
  private tickNow: (() => void) | undefined;
  private readonly maxConcurrency: number;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private stopped = false;
  private readonly renewals = new Set<ReturnType<typeof setInterval>>();
  private active: Promise<void> | undefined;
  constructor(private readonly options: ActionProposalWorkerOptions) {
    this.leaseMs = options.leaseMs ?? 30000;
    this.pollIntervalMs = options.pollIntervalMs ?? 1000;
    this.maxConcurrency = options.maxConcurrency ?? 1;
    for (const value of [this.leaseMs, this.pollIntervalMs, this.maxConcurrency])
      if (!Number.isSafeInteger(value) || value <= 0)
        throw new RangeError('Worker configuration must be positive safe integers');
    if (this.pollIntervalMs >= this.leaseMs / 3)
      throw new RangeError('Worker poll interval must be below one third of lease');
    const maxIdle = options.maxIdlePollIntervalMs ?? 5000;
    if (!Number.isSafeInteger(maxIdle) || maxIdle <= 0)
      throw new RangeError('Worker configuration must be positive safe integers');
    this.maxIdlePollIntervalMs = Math.max(
      this.pollIntervalMs,
      Math.min(maxIdle, Math.ceil(this.leaseMs / 3) - 1),
    );
    this.waitMs = this.pollIntervalMs;
    if (!options.workerId) throw new TypeError('workerId is required');
  }
  start(): void {
    if (this.tickNow !== undefined || this.stopped) return;
    const tick = async () => {
      if (this.stopped) return;
      this.timer = undefined;
      this.woken = false;
      try {
        await this.runOnce();
      } catch (error) {
        this.options.onError?.(error);
      }
      if (!this.stopped) this.timer = setTimeout(tick, this.woken ? 0 : this.waitMs);
    };
    this.tickNow = () => {
      if (this.timer === undefined) return;
      clearTimeout(this.timer);
      this.timer = setTimeout(tick, 0);
    };
    this.timer = setTimeout(tick, 0);
  }
  /** Look now: this process just made work. During a pass, the next one follows it at once. */
  wake(): void {
    this.waitMs = this.pollIntervalMs;
    this.woken = true;
    if (!this.stopped) this.tickNow?.();
  }
  async stop(): Promise<void> {
    this.stopped = true;
    for (const timer of this.renewals) clearInterval(timer);
    this.renewals.clear();
    if (this.timer !== undefined) clearTimeout(this.timer);
    await this.active;
  }
  runOnce(): Promise<void> {
    if (this.active) return this.active;
    if (this.stopped) return Promise.resolve();
    const task = this.tick();
    this.active = task;
    return task.finally(() => {
      if (this.active === task) this.active = undefined;
    });
  }
  private async tick(): Promise<void> {
    if ((await this.options.store.hasActionProposalWork?.()) === false) {
      this.waitMs = Math.min(this.waitMs * 2, this.maxIdlePollIntervalMs);
      return;
    }
    this.waitMs = this.pollIntervalMs;
    await this.options.store.expireActionProposals({ limit: 100 });
    const work: Promise<void>[] = [];
    for (let index = 0; index < this.maxConcurrency && !this.stopped; index++) {
      const proposal = await this.options.store.claimNextActionProposal({
        workerId: this.options.workerId,
        leaseMs: this.leaseMs,
      });
      if (!proposal) break;
      work.push(this.execute(proposal));
    }
    await Promise.all(work);
    for (let index = 0; index < 32 && !this.stopped; index++) {
      const delivery = await this.options.store.claimNextActionProposalOutcome({
        workerId: this.options.workerId,
        leaseMs: this.leaseMs,
      });
      if (!delivery) break;
      const admitted = await this.options.store.admitActionProposalOutcome(delivery.lease);
      if (admitted.status === 'applied') {
        try {
          await this.options.onAdmitted?.(delivery.outcome);
        } catch (error) {
          // The outcome is already in the thread: a broken listener must not fail the tick.
          this.options.onError?.(error);
        }
      }
    }
  }
  private async execute(proposal: ActionProposal): Promise<void> {
    const lease = proposal.execution?.lease;
    if (!lease) throw new Error('Claimed action lacks execution lease');
    let fenced = true;
    let renewing: Promise<void> | undefined;
    const renew = () => {
      if (renewing || !fenced) return;
      renewing = this.options.store
        .extendActionProposalLease(proposal, proposal.id, {
          token: lease.token,
          generation: lease.generation,
          leaseMs: this.leaseMs,
        })
        .then(
          (result) => {
            if (result.status !== 'applied') fenced = false;
          },
          (error) => {
            fenced = false;
            this.options.onError?.(error);
          },
        )
        .finally(() => {
          renewing = undefined;
        });
    };
    const timer = setInterval(renew, this.leaseMs / 3);
    this.renewals.add(timer);
    try {
      const result = await this.options.executor.execute(proposal);
      clearInterval(timer);
      await renewing;
      if (!fenced) return;
      const settled = await this.options.store.settleActionProposal(proposal, proposal.id, {
        ...result,
        token: lease.token,
        generation: lease.generation,
      });
      if (settled.status === 'applied' && settled.proposal)
        await this.options.onSettled?.(settled.proposal);
    } finally {
      clearInterval(timer);
      this.renewals.delete(timer);
      await renewing;
    }
  }
}
