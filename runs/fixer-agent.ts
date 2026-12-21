import { Agent } from '@future-agi/agent';
import { Core } from '@future-agi/core';
import * as fs from 'fs';
import * as path from 'path';
import { execSync } from 'child_process';

// Fixer agent using @future-agi packages
export class FixerAgent {
  private core: Core;

  constructor() {
    this.core = new Core({ scope: 'future-agi' });
  }

  public async generateTestForMutant(mutantDescription: string, mutantFile: string, mutantLine: number): Promise<string> {
    const prompt = `Write a Jest test in TypeScript for ../ms/src/index.test.ts or a new test file that specifically kills this mutant:
Mutant description: ${mutantDescription}
File: ${mutantFile}
Line: ${mutantLine}

Return only the valid TypeScript test code that reproduces the failure on the mutant and passes on the original code.`;

    // Call tirion --prompt via shell or agent tool
    const command = `npx tirion --prompt "${prompt.replace(/"/g, '\\"')}"`;
    try {
      const result = execSync(command, { encoding: 'utf8', cwd: '../ms' });
      return result;
    } catch (e: any) {
      return e.stdout || e.message;
    }
  }
}
