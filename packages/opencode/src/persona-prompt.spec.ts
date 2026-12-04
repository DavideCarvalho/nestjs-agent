import 'reflect-metadata';
import { Agent, SystemPrompt } from '@dudousxd/nestjs-agent';
import type { Actor, PromptContext } from '@dudousxd/nestjs-agent-core';
import { Injectable } from '@nestjs/common';
import { afterEach, describe, expect, it } from 'vitest';
import { openCode } from './engine.js';
import { type Harness, bootEngine, frames } from './testing/harness.js';

const actor: Actor = { id: 'u1', roles: ['ADMIN'] };

/** An agent whose own prompt varies by the turn's persona, and a persona that wraps it. */
@Agent({
  name: 'default',
  personas: [
    { id: 'plain', label: 'Plain' },
    { id: 'debug', label: 'Debug' },
    {
      id: 'terse',
      label: 'Terse',
      systemPrompt: (ctx: PromptContext) => `${ctx.basePrompt ?? ''}\nAnswer in one line.`,
    },
  ],
  defaultPersona: 'plain',
})
@Injectable()
class PersonaAgent {
  @SystemPrompt()
  prompt(ctx: PromptContext): string {
    return `You help. Persona: ${ctx.persona?.id ?? 'none'}.`;
  }
}

/** The agent's prompt the engine put on the turn's session. */
function systemOf(h: Harness): string {
  const put = h.fake
    .callsOf('session.instructions.entry.put')
    .filter((c) => c.args.key === 'aviary.system')
    .at(-1);
  return String(put?.args.value ?? '');
}

describe("openCode engine: the turn's persona in the agent's prompt", () => {
  let h: Harness | undefined;
  afterEach(async () => {
    await h?.app.close();
    h = undefined;
  });

  async function turn(persona?: string): Promise<string> {
    h = await bootEngine({ engine: (host) => openCode({ host }), providers: [PersonaAgent] });
    const { runId } = await h.service.chat({
      actor,
      message: 'hi',
      ...(persona !== undefined ? { personaId: persona } : {}),
    });
    await frames(h.service, runId);
    return systemOf(h);
  }

  it("hands the agent's prompt the persona the turn runs under", async () => {
    expect(await turn('debug')).toBe('You help. Persona: debug.');
  });

  it("puts a persona's own prompt in place of the base, which it may wrap", async () => {
    expect(await turn('terse')).toBe('You help. Persona: terse.\nAnswer in one line.');
  });
});
