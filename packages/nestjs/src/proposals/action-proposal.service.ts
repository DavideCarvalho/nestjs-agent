import {
  type ActionProposalMutationView,
  type ActionProposalOutcomeStore,
  type ActionProposalScope,
  type ActionProposalStore,
  type ActionProposalView,
  type Actor,
  AGENT_OPTIONS,
  AGENT_STORE,
  type AgentStore,
  CONTEXT_ACCESSOR,
  DEFAULT_TEXT_ACTION_PROPOSAL_REPLIES,
  DEFAULT_TEXT_ACTION_PROPOSAL_VOCABULARY,
  type ListActionProposals,
  mayDecideApproval,
  parseTextActionProposalCommand,
  readTenancy,
  resolveTextActionProposalDecision,
  type TextActionProposalReplies,
  type TextActionProposalVocabulary,
  tenantRowFilter,
  tenantRowVisible,
  textActionProposalReply,
  toActionProposalMutationView,
  toActionProposalView,
} from '@dudousxd/nestjs-agent-core';
import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  NotImplementedException,
  Optional,
} from '@nestjs/common';
import type { AgentModuleOptions } from '../agent.options.js';
import { ActionProposalWorkerService } from './action-proposal-worker.service.js';

@Injectable()
export class ActionProposalService {
  constructor(
    @Inject(AGENT_STORE) private readonly store: AgentStore,
    @Inject(AGENT_OPTIONS)
    private readonly options: Pick<
      AgentModuleOptions,
      'approvalPolicy' | 'actionProposalText' | 'tenancy'
    >,
    @Optional()
    @Inject(CONTEXT_ACCESSOR)
    private readonly contextAccessor?: unknown,
    @Optional()
    @Inject(ActionProposalWorkerService)
    private readonly worker?: ActionProposalWorkerService,
  ) {
    const text = options.actionProposalText;
    this.vocabulary = { ...DEFAULT_TEXT_ACTION_PROPOSAL_VOCABULARY, ...text?.vocabulary };
    this.replies = { ...DEFAULT_TEXT_ACTION_PROPOSAL_REPLIES, ...text?.replies };
  }
  /** The words a text decision is made of, and what the agent answers — English unless configured. */
  private readonly vocabulary: TextActionProposalVocabulary;
  private readonly replies: TextActionProposalReplies;
  private hasCapability(): boolean {
    const store = this.store as Partial<ActionProposalStore & ActionProposalOutcomeStore>;
    return (
      typeof store.getThreadActionProposalScope === 'function' &&
      typeof store.listActionProposals === 'function'
    );
  }
  private capability(): AgentStore & ActionProposalStore & ActionProposalOutcomeStore {
    const store = this.store as AgentStore & ActionProposalStore & ActionProposalOutcomeStore;
    if (!this.hasCapability())
      throw new NotImplementedException('Action proposals are unavailable');
    return store;
  }
  private async scope(threadId: string, actor: Actor): Promise<ActionProposalScope> {
    const scope = await this.capability().getThreadActionProposalScope(threadId);
    if (!scope) throw new NotFoundException('Thread not found');
    // With tenancy on, a thread the request's tenant may not see is not found, never forbidden.
    const filter = tenantRowFilter(
      readTenancy(
        this.options.tenancy ?? 'inherit',
        this.contextAccessor,
        // An actor that names its tenant needs none from the context, even when one is `required`.
        typeof actor.tenantRef === 'string' ? { required: false } : {},
      ),
      actor.tenantRef,
    );
    if (filter !== undefined && !tenantRowVisible(filter, scope.tenantRef))
      throw new NotFoundException('Thread not found');
    if (scope.tenantRef !== (actor.tenantRef ?? null))
      throw new ForbiddenException('Wrong proposal tenant');
    return scope;
  }
  private mayDecide(
    actor: Actor,
    proposal: { originToolCallId: string; approver: string; actorRef: string },
  ) {
    return mayDecideApproval(this.options.approvalPolicy, actor, {
      toolCallId: proposal.originToolCallId,
      approver: proposal.approver,
      requesterRef: proposal.actorRef,
    });
  }
  /**
   * One page of a thread's proposals this actor may see. A store without the proposal capability
   * can only run blocking approvals, so a thread there has no proposals: an empty, final page rather
   * than `501` — a client that lists by default (React's `useAgentChat`) needs no flag. Deciding one
   * still answers `501`.
   */
  async listPage(
    threadId: string,
    actor: Actor,
    query: Pick<ListActionProposals, 'after' | 'limit'> = {},
  ): Promise<{ items: ActionProposalView[]; next?: NonNullable<ListActionProposals['after']> }> {
    if (!this.hasCapability()) return { items: [] };
    const scope = await this.scope(threadId, actor);
    const limit = query.limit ?? 1000;
    const rows = await this.capability().listActionProposals(scope, { ...query, limit });
    const visible = [];
    for (const row of rows)
      if (scope.actorRef === actor.id || (await this.mayDecide(actor, row))) visible.push(row);
    const last = rows.at(-1);
    return {
      // The public view: a row carries the worker's lease token and the tool's idempotency key.
      items: visible.map(toActionProposalView),
      ...(rows.length === limit && last
        ? { next: { createdAt: last.createdAt, id: last.id } }
        : {}),
    };
  }
  async list(threadId: string, actor: Actor) {
    return (await this.listPage(threadId, actor)).items;
  }
  async decide(
    threadId: string,
    proposalId: string,
    actor: Actor,
    command: {
      decision: 'approved' | 'rejected';
      remember?: boolean;
      reason?: string;
      via?: string;
    },
  ): Promise<ActionProposalMutationView> {
    const scope = await this.scope(threadId, actor);
    const proposal = await this.capability().getActionProposal(scope, proposalId);
    if (!proposal) throw new NotFoundException('Proposal not found');
    if (!(await this.mayDecide(actor, proposal)))
      throw new ForbiddenException('May not decide this proposal');
    const result = await this.capability().decideActionProposal(scope, proposalId, {
      decision: command.decision,
      actorRef: actor.id,
      via: command.via ?? 'web',
      ...(command.remember !== undefined ? { remember: command.remember } : {}),
      ...(command.reason !== undefined ? { reason: command.reason } : {}),
    });
    this.worker?.wake();
    return toActionProposalMutationView(result);
  }
  async handleTextDecision(threadId: string, actor: Actor, text: string) {
    const command = parseTextActionProposalCommand(text, this.vocabulary);
    if (command.status === 'unmatched') return command;
    if (command.proposalId !== undefined) {
      const result = await this.decide(threadId, command.proposalId, actor, {
        decision: command.decision,
        remember: command.remember,
        via: 'text',
      });
      return this.textReceipt(threadId, result, command.decision);
    }
    const candidates = [];
    const scope = await this.scope(threadId, actor);
    const pending = await this.capability().listActionProposals(scope, {
      decision: 'pending',
      limit: 1000,
    });
    for (const proposal of pending)
      if (await this.mayDecide(actor, proposal)) candidates.push(proposal);
    const resolution = resolveTextActionProposalDecision(text, candidates, this.vocabulary);
    if (resolution.status === 'unmatched') return resolution;
    // A saturated page may hide other candidates: a bare command cannot safely pick one.
    const saturated = pending.length === 1000 && !text.includes('#');
    if (resolution.status === 'ambiguous' || saturated) {
      const proposalIds = candidates.map(({ id }) => id);
      return {
        threadId,
        proposalDecision: { status: 'ambiguous' as const, proposalIds },
        text: saturated ? this.replies.tooMany : this.replies.ambiguous(proposalIds),
      };
    }
    const result = await this.decide(threadId, resolution.proposalId, actor, {
      decision: resolution.decision,
      remember: resolution.remember,
      via: 'text',
    });
    return this.textReceipt(threadId, result, resolution.decision);
  }
  private textReceipt(
    threadId: string,
    result: ActionProposalMutationView,
    decision: 'approved' | 'rejected',
  ) {
    return { threadId, proposalDecision: result, text: this.reply(result, decision) };
  }
  /** The configured words a text decision is made of (`actionProposalText.vocabulary`). */
  textVocabulary(): TextActionProposalVocabulary {
    return this.vocabulary;
  }
  /** The configured reply to a decision the store answered with `result`. */
  reply(
    result: Pick<ActionProposalMutationView, 'status' | 'proposal'>,
    decision: 'approved' | 'rejected',
  ): string {
    return textActionProposalReply(result, decision, this.replies);
  }
}
