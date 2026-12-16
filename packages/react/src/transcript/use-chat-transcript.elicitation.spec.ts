// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react';
import type { UIMessage } from 'ai';
import { createElement, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { AgentBackend } from '../backend.js';
import { AgentProvider } from '../provider.js';
import type { TranscriptElicitationBlock, TranscriptToolBlock } from './model.js';
import { type UseChatTranscriptOptions, useChatTranscript } from './use-chat-transcript.js';

const QUESTIONS = [
  {
    id: 'scope',
    prompt: 'How much should I cover?',
    options: [
      { value: 'file', label: 'This file', hotkey: 'a' },
      { value: 'module', label: 'The whole module', hotkey: 'b' },
    ],
    defaults: ['module'],
  },
  {
    id: 'tests',
    prompt: 'Which tests should I touch?',
    multiple: true,
    options: [
      { value: 'unit', label: 'Unit' },
      { value: 'e2e', label: 'End to end' },
    ],
    defaults: ['unit'],
  },
];

function parked(): UIMessage[] {
  return [
    { id: 'm1', role: 'user', parts: [{ type: 'text', text: 'refactor this' }] },
    {
      id: 'm2',
      role: 'assistant',
      parts: [
        {
          type: 'tool-ask',
          toolCallId: 'intake-run-1',
          state: 'input-available',
          input: { preamble: 'A few questions first.', questions: QUESTIONS },
        } as UIMessage['parts'][number],
      ],
    },
  ];
}

function transcript(options: Partial<UseChatTranscriptOptions> = {}) {
  return renderHook(() => useChatTranscript({ messages: parked(), status: 'ready', ...options }));
}

function questionSet(result: { current: ReturnType<typeof useChatTranscript> }) {
  const block = result.current.items.at(-1)?.blocks[0];
  return block as TranscriptElicitationBlock;
}

describe('useChatTranscript — settling a question set', () => {
  it('keeps it a tool card when the host opts out with onAnswer: null', () => {
    const { result } = transcript({ onAnswer: null });
    expect(result.current.items.at(-1)?.blocks[0]?.kind).toBe('tools');
  });

  it('is a working form by default — answered through the in-scope backend', async () => {
    const answerToolCall = vi.fn(async () => undefined);
    const backend = { answerToolCall, skipToolCall: vi.fn() } as unknown as AgentBackend;
    const { result } = renderHook(
      () => useChatTranscript({ messages: parked(), status: 'ready' }),
      {
        wrapper: ({ children }: { children: ReactNode }) =>
          createElement(AgentProvider, { backend }, children),
      },
    );
    expect(questionSet(result).kind).toBe('elicitation');
    act(() => questionSet(result).questions[0]?.options[0]?.select());
    act(() => questionSet(result).answer.run());
    await waitFor(() =>
      expect(answerToolCall).toHaveBeenCalledWith({
        toolCallId: 'intake-run-1',
        answers: { scope: ['file'] },
      }),
    );
  });

  it('holds the picks so a chosen option survives the next render', () => {
    const { result } = transcript({ onAnswer: () => undefined });

    expect(questionSet(result).questions[0]?.selected).toEqual(['module']);
    act(() => questionSet(result).questions[0]?.options[0]?.select());
    expect(questionSet(result).questions[0]?.selected).toEqual(['file']);
    expect(questionSet(result).questions[0]?.isPristine).toBe(false);
    // Untouched questions are still showing what the agent pre-picked.
    expect(questionSet(result).questions[1]?.selected).toEqual(['unit']);
  });

  it('submits only the questions the user touched, so the rest persist as defaulted', async () => {
    const onAnswer = vi.fn();
    const { result } = transcript({ onAnswer });

    act(() => questionSet(result).questions[0]?.options[0]?.select());
    act(() => questionSet(result).answer.run());

    await waitFor(() => expect(onAnswer).toHaveBeenCalledTimes(1));
    expect(onAnswer).toHaveBeenCalledWith({
      toolCallId: 'intake-run-1',
      answers: { scope: ['file'] },
    });
  });

  it("keeps one set's picks out of another set's submission", async () => {
    const onAnswer = vi.fn();
    const earlier: UIMessage = {
      id: 'm0',
      role: 'assistant',
      parts: [
        {
          type: 'tool-ask',
          toolCallId: 'ask-earlier',
          state: 'input-available',
          input: { questions: QUESTIONS },
        } as UIMessage['parts'][number],
      ],
    };
    const { result } = renderHook(() =>
      useChatTranscript({ messages: [earlier, ...parked()], status: 'ready', onAnswer }),
    );
    const setAt = (index: number) =>
      result.current.items[index]?.blocks[0] as TranscriptElicitationBlock;

    act(() => setAt(0).questions[0]?.options[0]?.select());
    act(() => setAt(2).questions[1]?.options[1]?.select());
    act(() => setAt(2).answer.run());

    await waitFor(() => expect(onAnswer).toHaveBeenCalledTimes(1));
    expect(onAnswer).toHaveBeenCalledWith({
      toolCallId: 'intake-run-1',
      answers: { tests: ['unit', 'e2e'] },
    });
  });

  it('submits nothing at all when the user just confirmed', async () => {
    const onAnswer = vi.fn();
    const { result } = transcript({ onAnswer });

    act(() => questionSet(result).answer.run());

    await waitFor(() =>
      expect(onAnswer).toHaveBeenCalledWith({ toolCallId: 'intake-run-1', answers: {} }),
    );
  });

  it('reports the submission in flight', async () => {
    let release: () => void = () => undefined;
    const onAnswer = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          release = resolve;
        }),
    );
    const { result } = transcript({ onAnswer });

    act(() => questionSet(result).answer.run());
    await waitFor(() => expect(questionSet(result).answer.isSubmitting).toBe(true));
    await act(async () => {
      release();
    });
    // The run is still parked until its own frame settles the part, so the form stays busy.
    expect(questionSet(result).answer.isSubmitting).toBe(true);
  });

  it('surfaces a refused submission instead of dropping it on the floor', async () => {
    const onAnswer = vi.fn(() => Promise.reject(new Error('Agent request failed: 403 Forbidden')));
    const { result } = transcript({ onAnswer });

    act(() => questionSet(result).answer.run());

    await waitFor(() =>
      expect(questionSet(result).error).toBe('Agent request failed: 403 Forbidden'),
    );
    expect(questionSet(result).answer.isSubmitting).toBe(false);
    expect(questionSet(result).answer.available).toBe(true);
  });

  it('clears a previous failure when the user tries again', async () => {
    const onAnswer = vi
      .fn<(input: { toolCallId: string; answers?: Record<string, string[]> }) => Promise<void>>()
      .mockRejectedValueOnce(new Error('nope'))
      .mockResolvedValueOnce(undefined);
    const { result } = transcript({ onAnswer });

    act(() => questionSet(result).answer.run());
    await waitFor(() => expect(questionSet(result).error).toBe('nope'));
    act(() => questionSet(result).answer.run());
    await waitFor(() => expect(questionSet(result).error).toBeNull());
  });

  it('routes a skip to its own handler — declining is not answering', async () => {
    const onAnswer = vi.fn();
    const onSkip = vi.fn();
    const { result } = transcript({ onAnswer, onSkip });

    act(() => questionSet(result).skip.run());

    await waitFor(() => expect(onSkip).toHaveBeenCalledWith({ toolCallId: 'intake-run-1' }));
    expect(onAnswer).not.toHaveBeenCalled();
  });
});

describe('useChatTranscript — approving a parked tool call', () => {
  function pendingApproval(): UIMessage[] {
    return [
      {
        id: 'm2',
        role: 'assistant',
        parts: [
          {
            type: 'tool-purgeCache',
            toolCallId: 'call-2',
            state: 'input-available',
            input: { key: 'all' },
            toolMetadata: { toolKind: 'action' },
          } as UIMessage['parts'][number],
        ],
      },
    ];
  }

  function call(result: { current: ReturnType<typeof useChatTranscript> }) {
    const block = result.current.items.at(-1)?.blocks[0] as TranscriptToolBlock;
    return block.calls[0];
  }

  it('offers approve and reject on an action tool waiting for a person', async () => {
    const onApprove = vi.fn();
    const { result } = renderHook(() =>
      useChatTranscript({
        messages: pendingApproval(),
        status: 'streaming',
        onApprove,
        onReject: null,
      }),
    );

    expect(call(result)?.isAwaitingApproval).toBe(true);
    expect(call(result)?.approve.available).toBe(true);
    expect(call(result)?.reject.available).toBe(false);
    act(() => call(result)?.approve.run());
    await waitFor(() => expect(onApprove).toHaveBeenCalledWith({ toolCallId: 'call-2' }));
  });

  it('approves through the in-scope backend when no handler is given', async () => {
    const approveToolCall = vi.fn(async () => undefined);
    const rejectToolCall = vi.fn(async () => undefined);
    const backend = { approveToolCall, rejectToolCall } as unknown as AgentBackend;
    const { result } = renderHook(
      () => useChatTranscript({ messages: pendingApproval(), status: 'streaming' }),
      {
        wrapper: ({ children }: { children: ReactNode }) =>
          createElement(AgentProvider, { backend }, children),
      },
    );
    expect(call(result)?.approve.available).toBe(true);
    expect(call(result)?.reject.available).toBe(true);
    act(() => call(result)?.approve.run({ remember: true }));
    await waitFor(() =>
      expect(approveToolCall).toHaveBeenCalledWith({ toolCallId: 'call-2', remember: true }),
    );
  });

  it('surfaces a refused decision on the call it belongs to', async () => {
    const onReject = vi.fn(() => Promise.reject(new Error('not your thread')));
    const { result } = renderHook(() =>
      useChatTranscript({ messages: pendingApproval(), status: 'streaming', onReject }),
    );

    act(() => call(result)?.reject.run());
    await waitFor(() => expect(call(result)?.error).toBe('not your thread'));
    expect(call(result)?.errorCode).toBeNull();
  });

  it('carries the code of a refusal, so a dead turn’s card can be worded by the app', async () => {
    const refusal = Object.assign(new Error('This request is no longer waiting for an answer'), {
      status: 409,
      code: 'run_not_active',
    });
    const onApprove = vi.fn(() => Promise.reject(refusal));
    const { result } = renderHook(() =>
      useChatTranscript({ messages: pendingApproval(), status: 'ready', onApprove }),
    );

    act(() => call(result)?.approve.run());
    await waitFor(() => expect(call(result)?.errorCode).toBe('run_not_active'));
    expect(call(result)?.error).toBe('This request is no longer waiting for an answer');
  });
});

describe('useChatTranscript — readOnly', () => {
  const backend = {
    answerToolCall: vi.fn(),
    skipToolCall: vi.fn(),
    approveToolCall: vi.fn(),
    rejectToolCall: vi.fn(),
  } as unknown as AgentBackend;
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(AgentProvider, { backend }, children);

  it('shows a question set as a form nobody can settle, even with a backend in scope', () => {
    const { result } = renderHook(
      () => useChatTranscript({ messages: parked(), status: 'ready', readOnly: true }),
      { wrapper },
    );
    const block = questionSet(result);
    expect(block.kind).toBe('elicitation');
    expect(block.answer.available).toBe(false);
    expect(block.skip.available).toBe(false);
  });

  it('offers no approve/reject, fork, regenerate, edit or stop — whatever handlers are in scope', () => {
    const messages: UIMessage[] = [
      { id: 'u1', role: 'user', parts: [{ type: 'text', text: 'purge it' }] },
      {
        id: 'a1',
        role: 'assistant',
        parts: [
          {
            type: 'tool-purgeCache',
            toolCallId: 'call-2',
            state: 'input-available',
            input: { key: 'all' },
            toolMetadata: { toolKind: 'action' },
          } as UIMessage['parts'][number],
        ],
      },
    ];
    const { result } = renderHook(
      () =>
        useChatTranscript({
          messages,
          status: 'streaming',
          readOnly: true,
          onApprove: vi.fn(),
          onFork: vi.fn(),
          regeneratable: true,
          onRegenerate: vi.fn(),
          editable: true,
          onEditSubmit: vi.fn(),
          onStop: vi.fn(),
        }),
      { wrapper },
    );
    const [user, answer] = result.current.items;
    const call = (answer?.blocks[0] as TranscriptToolBlock | undefined)?.calls[0];
    expect(call?.isAwaitingApproval).toBe(true);
    expect(call?.approve.available).toBe(false);
    expect(call?.reject.available).toBe(false);
    expect(answer?.fork.available).toBe(false);
    expect(answer?.regenerate.available).toBe(false);
    expect(user?.edit.available).toBe(false);
    expect(result.current.stop.available).toBe(false);
  });
});
