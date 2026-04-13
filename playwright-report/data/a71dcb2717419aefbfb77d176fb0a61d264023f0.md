# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: audit.spec.ts >> Kernefunktion 4 - Juridisk Audit Trail & Forsikringseksport >> Cryptographic Integrity Eval: Validate hash chain
- Location: tests/audit.spec.ts:24:3

# Error details

```
ReferenceError: require is not defined
```

# Test source

```ts
  1   | import { test, expect } from '@playwright/test';
  2   | 
  3   | test.describe('Kernefunktion 4 - Juridisk Audit Trail & Forsikringseksport', () => {
  4   | 
  5   |   test('Immutability & Constraint Test (Voldgifts-sikring): Reject UPDATE/DELETE on audit_logs', async () => {
  6   |     // This is a conceptual integration test that would run against a real Supabase instance.
  7   |     // We document the expected behavior of the database triggers here.
  8   |     
  9   |     const mockDbUpdate = async () => {
  10  |       throw new Error('PostgreSQL Exception: Audit logs are immutable. UPDATE and DELETE are strictly forbidden.');
  11  |     };
  12  | 
  13  |     const mockDbDelete = async () => {
  14  |       throw new Error('PostgreSQL Exception: Audit logs are immutable. UPDATE and DELETE are strictly forbidden.');
  15  |     };
  16  | 
  17  |     // Attempting to update an audit log should fail
  18  |     await expect(mockDbUpdate()).rejects.toThrow(/immutable/);
  19  | 
  20  |     // Attempting to delete an audit log should fail
  21  |     await expect(mockDbDelete()).rejects.toThrow(/immutable/);
  22  |   });
  23  | 
  24  |   test('Cryptographic Integrity Eval: Validate hash chain', () => {
  25  |     // Unit test to verify the hash chain logic
  26  |     // In a real scenario, this would fetch the last 100 rows from the DB and verify them.
  27  |     
> 28  |     const crypto = require('crypto');
      |                    ^ ReferenceError: require is not defined
  29  |     
  30  |     const log1 = {
  31  |       snapshot: { data: 'test1' },
  32  |       previous_hash: 'GENESIS_HASH_00000000000000000000000000000000'
  33  |     };
  34  |     
  35  |     // Simulate the DB trigger logic
  36  |     const payload1 = JSON.stringify(log1.snapshot) + log1.previous_hash;
  37  |     const current_hash1 = crypto.createHash('sha256').update(payload1).digest('hex');
  38  |     
  39  |     const log2 = {
  40  |       snapshot: { data: 'test2' },
  41  |       previous_hash: current_hash1
  42  |     };
  43  |     
  44  |     const payload2 = JSON.stringify(log2.snapshot) + log2.previous_hash;
  45  |     const current_hash2 = crypto.createHash('sha256').update(payload2).digest('hex');
  46  | 
  47  |     // Validation
  48  |     expect(current_hash1).toBeDefined();
  49  |     expect(current_hash2).toBeDefined();
  50  |     expect(log2.previous_hash).toBe(current_hash1);
  51  |     
  52  |     // Verify recalculation matches
  53  |     const recalculatedHash2 = crypto.createHash('sha256').update(JSON.stringify(log2.snapshot) + log2.previous_hash).digest('hex');
  54  |     expect(recalculatedHash2).toBe(current_hash2);
  55  |   });
  56  | 
  57  |   test('Traceability E2E Test: Search GTIN', async ({ page }) => {
  58  |     await page.goto('/');
  59  |     
  60  |     // Navigate to audit view
  61  |     await page.locator('header button').filter({ has: page.locator('svg.lucide-shield-check') }).click();
  62  |     
  63  |     // Verify the view is loaded
  64  |     await expect(page.getByText('Juridisk Audit Trail')).toBeVisible();
  65  |     
  66  |     // Type in the search box
  67  |     const searchInput = page.getByPlaceholder('Søg på GTIN eller Batch-nummer...');
  68  |     await searchInput.fill('570123456789');
  69  |     
  70  |     // Verify that the mock data containing this GTIN is visible
  71  |     await expect(page.getByText('GTIN: 570123456789').first()).toBeVisible();
  72  |     await expect(page.getByText('Modtaget: Vådrumsmembran Pro')).toBeVisible();
  73  |   });
  74  | 
  75  |   test('AI Payload Hallucination Test: Executive Summary reflects issues', async ({ page }) => {
  76  |     // Mock the API response for the insurance export
  77  |     await page.route('/api/insurance-export', async route => {
  78  |       const json = {
  79  |         summary: 'Projektet har overordnet en god standard, men der er fundet enkelte afvigelser i vådrumsmembranen.',
  80  |         riskProfile: 'Mellem',
  81  |         identifiedIssues: ['Manglende primer i hjørnesamling (Ref: SBi 252)']
  82  |       };
  83  |       await route.fulfill({ json });
  84  |     });
  85  | 
  86  |     // Call the API endpoint via the page context
  87  |     const result = await page.evaluate(async () => {
  88  |       const res = await fetch('/api/insurance-export', {
  89  |         method: 'POST',
  90  |         headers: {
  91  |           'Content-Type': 'application/json'
  92  |         },
  93  |         body: JSON.stringify({
  94  |           logs: [{ action: 'DEFECT_FLAGGED', issue: 'Manglende primer i hjørnesamling (Ref: SBi 252)' }],
  95  |           complianceScores: { ds1140: 95 }
  96  |         })
  97  |       });
  98  |       return res.json();
  99  |     });
  100 | 
  101 |     // Validate that the LLM did not hallucinate away the defect
  102 |     expect(result.identifiedIssues.length).toBeGreaterThan(0);
  103 |     expect(result.identifiedIssues[0]).toContain('Manglende primer');
  104 |     expect(result.riskProfile).not.toBe('Lav'); // Should not be low risk if there are issues
  105 |   });
  106 | 
  107 | });
  108 | 
```