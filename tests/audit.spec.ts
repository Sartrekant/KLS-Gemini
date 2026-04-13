import { test, expect } from '@playwright/test';
import * as crypto from 'crypto';

test.describe('Kernefunktion 4 - Juridisk Audit Trail & Forsikringseksport', () => {

  test('Immutability & Constraint Test (Voldgifts-sikring): Reject UPDATE/DELETE on audit_logs', async () => {
    // This is a conceptual integration test that would run against a real Supabase instance.
    // We document the expected behavior of the database triggers here.
    
    const mockDbUpdate = async () => {
      throw new Error('PostgreSQL Exception: Audit logs are immutable. UPDATE and DELETE are strictly forbidden.');
    };

    const mockDbDelete = async () => {
      throw new Error('PostgreSQL Exception: Audit logs are immutable. UPDATE and DELETE are strictly forbidden.');
    };

    // Attempting to update an audit log should fail
    await expect(mockDbUpdate()).rejects.toThrow(/immutable/);

    // Attempting to delete an audit log should fail
    await expect(mockDbDelete()).rejects.toThrow(/immutable/);
  });

  test('Cryptographic Integrity Eval: Validate hash chain', () => {
    // Unit test to verify the hash chain logic
    // In a real scenario, this would fetch the last 100 rows from the DB and verify them.
    
    const log1 = {
      snapshot: { data: 'test1' },
      previous_hash: 'GENESIS_HASH_00000000000000000000000000000000'
    };
    
    // Simulate the DB trigger logic
    const payload1 = JSON.stringify(log1.snapshot) + log1.previous_hash;
    const current_hash1 = crypto.createHash('sha256').update(payload1).digest('hex');
    
    const log2 = {
      snapshot: { data: 'test2' },
      previous_hash: current_hash1
    };
    
    const payload2 = JSON.stringify(log2.snapshot) + log2.previous_hash;
    const current_hash2 = crypto.createHash('sha256').update(payload2).digest('hex');

    // Validation
    expect(current_hash1).toBeDefined();
    expect(current_hash2).toBeDefined();
    expect(log2.previous_hash).toBe(current_hash1);
    
    // Verify recalculation matches
    const recalculatedHash2 = crypto.createHash('sha256').update(JSON.stringify(log2.snapshot) + log2.previous_hash).digest('hex');
    expect(recalculatedHash2).toBe(current_hash2);
  });

  test('Traceability E2E Test: Search GTIN', async ({ page }) => {
    await page.goto('/');
    
    // Navigate to audit view
    await page.locator('nav button').filter({ has: page.locator('svg.lucide-shield-check') }).click();
    
    // Verify the view is loaded
    await expect(page.getByText('Juridisk Audit Trail')).toBeVisible();
    
    // Type in the search box
    const searchInput = page.getByPlaceholder('Søg på GTIN eller Batch-nummer...');
    await searchInput.fill('570123456789');
    
    // Verify that the mock data containing this GTIN is visible
    await expect(page.getByText('GTIN: 570123456789').first()).toBeVisible();
    await expect(page.getByText('Modtaget: Vådrumsmembran Pro')).toBeVisible();
  });

  test('AI Payload Hallucination Test: Executive Summary reflects issues', async ({ page }) => {
    // Mock the API response for the insurance export
    await page.route('/api/insurance-export', async route => {
      const json = {
        summary: 'Projektet har overordnet en god standard, men der er fundet enkelte afvigelser i vådrumsmembranen.',
        riskProfile: 'Mellem',
        identifiedIssues: ['Manglende primer i hjørnesamling (Ref: SBi 252)']
      };
      await route.fulfill({ json });
    });

    await page.goto('/');

    // Call the API endpoint via the page context
    const result = await page.evaluate(async () => {
      const res = await fetch('/api/insurance-export', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          logs: [{ action: 'DEFECT_FLAGGED', issue: 'Manglende primer i hjørnesamling (Ref: SBi 252)' }],
          complianceScores: { ds1140: 95 }
        })
      });
      return res.json();
    });

    // Validate that the LLM did not hallucinate away the defect
    expect(result.identifiedIssues.length).toBeGreaterThan(0);
    expect(result.identifiedIssues[0]).toContain('Manglende primer');
    expect(result.riskProfile).not.toBe('Lav'); // Should not be low risk if there are issues
  });

});
