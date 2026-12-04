import { randomUUID } from 'node:crypto';
import {
  AGENT_STORE,
  type AgentRunInput,
  type AgentRunStartOptions,
  type AgentRunner,
  type AgentStore,
  type HumanReply,
} from '@dudousxd/nestjs-agent-core';
import { WorkflowService } from '@dudousxd/nestjs-durable';
import {
  RunGateway,
  type RunResult,
  WorkflowEngine,
  isWorkflowControlFlowSignal,
} from '@dudousxd/nestjs-durable-core';
import { Inject, Injectable, Logger } from '@nestjs/common';
import type { OpenCodeHost } from '../host.js';
import { OPENCODE_HOST, OPENCODE_OPTIONS } from '../tokens.js';
import { OpenCodeReplyMismatchError, errorText, isDecision } from '../turn.js';
import {
  type OpenCodeEngineSettings,
  type OpenCodeToolDispatch,
  OpenCodeToolNotStartedError,
  OpenCodeTurns,
} from '../turns.js';
import { type OpenCodeToolOutcome, OpenCodeToolWorkflow } from './tool-workflow.js';
import { OpenCodeRunWorkflow, decisionToken } from './workflow.js';

/** How long a tool call waits for its step when the engine sets no turn timeout. */
const DEFAULT_TOOL_WAIT_MS = 30 * 60_000;

function isRunInput(value: unknown): value is AgentRunInput {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as AgentRunInput).threadId === 'string' &&
    typeof (value as AgentRunInput).actor === 'object'
  );
}

/**
 * Runs OpenCode turns as `@dudousxd/nestjs-durable` workflows ({@link OpenCodeRunWorkflow}): a
 * person's decision is a durable signal, so a turn waiting on one survives restarts and is resumed
 * by whichever process receives it. Needs a cross-process `TokenStreamSink` when more than one
 * process serves the agent.
 */
@Injectable()
export class DurableOpenCodeAgentRunner implements AgentRunner {
  private readonly logger = new Logger(DurableOpenCodeAgentRunner.name);

  constructor(
    private readonly workflows: WorkflowService,
    private readonly engine: WorkflowEngine,
    @Inject(RunGateway) private readonly runs: RunGateway,
    private readonly turns: OpenCodeTurns,
    @Inject(OPENCODE_OPTIONS) private readonly settings: OpenCodeEngineSettings,
    @Inject(OPENCODE_HOST) private readonly host: OpenCodeHost,
    @Inject(AGENT_STORE) private readonly store: AgentStore,
  ) {
    turns.startNext = (next, runId) => this.start(next, { runId });
    turns.dispatchTool = (call) => this.runTool(call);
  }

  /**
   * Run one tool call OpenCode made, as a durable step on a worker ({@link OpenCodeToolWorkflow}),
   * and wait for it: the process that received the MCP request only admitted the call. The wait is
   * for a terminal status, read off the store, so it sees a run a worker of another process
   * finished. A run that does not end in time is cancelled (a step a worker already runs may still
   * finish: the call says so), and a run that ends any way but
   * `completed`, or completes with the tool's error, answers the call with that error. A run that
   * could not be started at all throws {@link OpenCodeToolNotStartedError}, so the endpoint can give
   * back the approval the call spent.
   */
  async runTool(call: OpenCodeToolDispatch): Promise<unknown> {
    const runId = randomUUID();
    try {
      await this.workflows.start(OpenCodeToolWorkflow, call, runId);
    } catch (error) {
      throw new OpenCodeToolNotStartedError(call.name, error);
    }
    const timeoutMs = this.settings.turnTimeoutMs ?? DEFAULT_TOOL_WAIT_MS;
    let settled: RunResult;
    try {
      settled = await this.engine.waitForRun(runId, { timeoutMs, until: 'terminal' });
    } catch (error) {
      // A run no worker took yet never runs; a step already running may still finish.
      await this.runs.cancel(runId).catch(() => undefined);
      this.logger.warn(
        `tool run ${runId} (${call.name}) did not end: ${errorText(error, 'error')}`,
      );
      throw new Error(
        `the tool "${call.name}" did not answer in time; it was cancelled, but if it had already started it may still finish`,
      );
    }
    if (settled.status !== 'completed') {
      throw new Error(`the tool "${call.name}" did not complete (${settled.status})`);
    }
    const outcome = settled.output as OpenCodeToolOutcome;
    if (!outcome.ok) throw new Error(outcome.error);
    return outcome.output;
  }

  runIdFor(input: AgentRunInput): string {
    return this.settings.runId?.(input) ?? randomUUID();
  }

  async start(
    input: AgentRunInput,
    options: AgentRunStartOptions = {},
  ): Promise<{ runId: string }> {
    const runId = options.runId ?? this.runIdFor(input);
    const durable = this.settings.durable;
    const startOptions = {
      ...((await durable?.start?.(input, runId)) ?? {}),
      ...((await this.host.startOptions?.(input, runId)) ?? {}),
    };
    try {
      await this.workflows.start(
        OpenCodeRunWorkflow,
        input,
        runId,
        startOptions as Parameters<WorkflowService['start']>[3],
      );
    } catch (error) {
      // A run that suspends on its first step under a driving dispatcher surfaces the runtime's
      // suspend signal here: the run is persisted and will be resumed, not failed.
      if (isWorkflowControlFlowSignal(error)) return { runId };
      throw this.host.startError?.(error, input) ?? durable?.startError?.(error, input) ?? error;
    }
    return { runId };
  }

  async isRunActive(runId: string): Promise<boolean> {
    try {
      const status = (await this.runs.getRunDetail(runId))?.run.status;
      return !(
        status === 'completed' ||
        status === 'failed' ||
        status === 'cancelled' ||
        status === 'dead'
      );
    } catch {
      return true;
    }
  }

  /**
   * Signal a person's reply into the run. Answers addressed at an approval (a call recorded with an
   * approver; questions have none) are refused ({@link OpenCodeReplyMismatchError}, a 409) before
   * they reach the workflow, which would otherwise spend its wait on them.
   */
  async signal(runId: string, toolCallId: string, reply: HumanReply): Promise<void> {
    if (!isDecision(reply)) {
      const call = await this.store.toolCallApproval?.(toolCallId);
      if (call != null && call.approver !== null) {
        throw new OpenCodeReplyMismatchError(runId, toolCallId);
      }
    }
    await this.workflows.signal(decisionToken(runId, toolCallId), reply);
  }

  /**
   * Interrupt OpenCode, cancel the run in the runtime (a run parked on a person never runs its body
   * again), and settle it here: the queue, the thread, the `cancelled` frame and the run row.
   */
  async cancel(runId: string): Promise<void> {
    this.logger.log(`cancelling agent run ${runId}`);
    const input = await this.runs
      .getRunDetail(runId)
      .then((detail) => detail?.run.input)
      .catch(() => undefined);
    if (isRunInput(input)) await this.turns.interrupt(input).catch(() => undefined);
    await this.runs.cancel(runId, { compensate: true });
    if (isRunInput(input)) await this.turns.settle(runId, input, { status: 'interrupted' }, 0);
  }
}
