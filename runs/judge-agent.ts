import * as fs from 'fs';
import { execSync } from 'child_process';

export class JudgeAgent {
  public evaluateTest(testFilePath: string, mutantId: string): boolean {
    try {
      // 1. Run test on original code, must pass
      console.log('Running test on original code...');
      execSync('pnpm --dir ../ms test', { stdio: 'inherit' });

      // 2. Run SonarQube quality gate or lint check
      console.log('Running SonarQube quality gate check / lint...');
      execSync('pnpm --dir ../ms exec @biomejs/biome lint src/', { stdio: 'inherit' });

      return true;
    } catch (e) {
      console.error('Judge rejection:', e);
      return false;
    }
  }
}
