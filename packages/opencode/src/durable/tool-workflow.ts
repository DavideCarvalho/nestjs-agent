import { Workflow } from '@dudousxd/nestjs-durable';
import { type WorkflowCtx, runOutsideWorkflowCtx } from '@dudousxd/nestjs-durable-core';
import { Injectable } from '@nestjs/common';
import { errorText } from '../turn.js';
import { type OpenCodeToolDispatch, OpenCodeTurns } from '../turns.js';

export const OPENCODE_TOOL_WORKFLOW = 'agent.opencode.tool';

/**
 * What a tool call's run returns: the tool's output, or why it failed — as data, so a tool's error
 * reaches the model as the call's error instead of failing the run.
 */
export type OpenCodeToolOutcome = { ok: true; output: unknown } | { ok: false; error: string };

/**
 * One tool call of an OpenCode turn, as a durable workflow with one step, so the tool runs on a
 * worker the way the loop runs its tools (`AgentRunSteps.tool`), not in the process that received
 * OpenCode's MCP request. The endpoint admits the call first (the turn, its allow-list, an action's
 * approval) and waits for this run's outcome ({@link DurableOpenCodeAgentRunner.runTool}).
 *
 *   invoke
 *
 * The step has no retries: a tool may not be idempotent, and its own error is the call's answer.
 * It runs at least once, though: a worker that dies after the tool ran and before the step was
 * checkpointed leaves the step to run again when the run is recovered, as with any durable step.
 * A tool is the application's code, so whatever it starts is a run of its own, never a position in
 * this one's journal.
 */
@Injectable()
@Workflow({ name: OPENCODE_TOOL_WORKFLOW, version: '1' })
export class OpenCodeToolWorkflow {
  constructor(private readonly turns: OpenCodeTurns) {}

  async run(ctx: WorkflowCtx, call: OpenCodeToolDispatch): Promise<OpenCodeToolOutcome> {
    return ctx.localStep('invoke', () =>
      runOutsideWorkflowCtx(async (): Promise<OpenCodeToolOutcome> => {
        try {
          return { ok: true, output: await this.turns.invokeTool(call) };
        } catch (error) {
          return { ok: false, error: errorText(error, 'the tool failed') };
        }
      }),
    );
  }
}
