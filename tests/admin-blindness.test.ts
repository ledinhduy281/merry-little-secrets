import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

function listFilesRecursive(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...listFilesRecursive(full));
    } else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) {
      files.push(full);
    }
  }
  return files;
}

describe('Admin Blindness Architectural Enforcement', () => {
  it('ensures no admin API route ever imports assignment read/recovery functions or queries sealed fields', () => {
    const adminApiDir = path.resolve(process.cwd(), 'src/app/api/admin');
    const files = listFilesRecursive(adminApiDir);
    expect(files.length).toBeGreaterThan(0);

    const forbiddenIdentifiers = [
      'claimDraw',
      'recoverWithCode',
      'getRevealedRecipientForSession',
      'changeRecoveryCode',
      'unclaimedRecipientEnc',
      'sealedRecipientCt',
      'recoveryCodeHash',
      'unclaimed_recipient_enc',
      'sealed_recipient_ct',
      'recovery_code_hash',
    ];

    for (const file of files) {
      const source = fs.readFileSync(file, 'utf8');
      for (const token of forbiddenIdentifiers) {
        expect(source, `${file} must not reference ${token}`).not.toContain(token);
      }
    }
  });

  it('ensures community/bootstrap public routes never return assignment mappings', () => {
    const bootstrapFile = path.resolve(
      process.cwd(),
      'src/app/api/public/bootstrap/route.ts'
    );
    const source = fs.readFileSync(bootstrapFile, 'utf8');
    expect(source).not.toContain('SELECT * FROM assignments');
    expect(source).not.toContain('unclaimedRecipientEnc');
    expect(source).not.toContain('recoveryCodeHash');
  });
});
