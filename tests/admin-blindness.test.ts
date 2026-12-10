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

describe('Admin Blindness & Controlled Single-Row Reveal Enforcement', () => {
  it('ensures no non-reveal admin API route ever imports assignment read/recovery functions or queries assignment fields', () => {
    const adminApiDir = path.resolve(process.cwd(), 'src/app/api/admin');
    const revealRouteSuffix = path.join('participants', '[id]', 'reveal', 'route.ts');
    const files = listFilesRecursive(adminApiDir).filter(
      (file) => !file.endsWith(revealRouteSuffix)
    );
    expect(files.length).toBeGreaterThan(0);

    const forbiddenIdentifiers = [
      'revealSingleAssignmentForAdmin',
      'adminRecipientEnc',
      'admin_recipient_enc',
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

  it('ensures single-row admin reveal route requires admin auth + explicit confirmation and never touches recovery codes', () => {
    const revealRouteFile = path.resolve(
      process.cwd(),
      'src/app/api/admin/participants/[id]/reveal/route.ts'
    );
    const source = fs.readFileSync(revealRouteFile, 'utf8');
    expect(source).toContain('getAuthenticatedAdmin');
    expect(source).toContain('z.literal(true)');
    expect(source).toContain('revealSingleAssignmentForAdmin');
    for (const forbidden of [
      'recoveryCodeHash',
      'recovery_code_hash',
      'sealedRecipientCt',
      'sealed_recipient_ct',
    ]) {
      expect(source).not.toContain(forbidden);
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
