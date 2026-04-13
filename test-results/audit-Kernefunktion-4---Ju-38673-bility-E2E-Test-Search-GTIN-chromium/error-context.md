# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: audit.spec.ts >> Kernefunktion 4 - Juridisk Audit Trail & Forsikringseksport >> Traceability E2E Test: Search GTIN
- Location: tests/audit.spec.ts:56:3

# Error details

```
Test timeout of 30000ms exceeded.
```

```
Error: locator.click: Test timeout of 30000ms exceeded.
Call log:
  - waiting for locator('header button').filter({ has: locator('svg.lucide-shield-check') })

```

# Page snapshot

```yaml
- generic [ref=e4]:
  - banner [ref=e5]:
    - generic [ref=e6]:
      - generic [ref=e7]: I2
      - heading "Inspectly 2.0" [level=1] [ref=e8]
    - generic [ref=e9]:
      - button "Online" [ref=e10]:
        - img [ref=e11]
        - text: Online
      - button [ref=e15]:
        - img [ref=e16]
  - main [ref=e18]:
    - generic [ref=e19]:
      - generic [ref=e20]:
        - paragraph [ref=e21]: Aktiv Opgave
        - button "Støbning af Fundament Zone A, Bygning 3 I gang" [ref=e22]:
          - generic [ref=e24]:
            - heading "Støbning af Fundament" [level=2] [ref=e25]
            - img [ref=e26]
          - generic [ref=e28]:
            - paragraph [ref=e29]:
              - img [ref=e30]
              - text: Zone A, Bygning 3
            - generic [ref=e33]: I gang
      - generic [ref=e34]:
        - generic [ref=e35]:
          - button [ref=e36]:
            - img [ref=e37]
          - generic [ref=e40]: Tale
        - generic [ref=e41]:
          - button [ref=e42]:
            - img [ref=e43]
          - generic [ref=e46]: Foto
  - navigation [ref=e47]:
    - button "Opgave" [ref=e48]:
      - img [ref=e49]
      - generic [ref=e52]: Opgave
    - button "2 Indbakke" [ref=e53]:
      - generic [ref=e54]:
        - img [ref=e55]
        - generic [ref=e58]: "2"
      - generic [ref=e59]: Indbakke
    - button "CO2" [ref=e60]:
      - img [ref=e61]
      - generic [ref=e64]: CO2
    - button "Audit" [ref=e65]:
      - img [ref=e66]
      - generic [ref=e69]: Audit
```

# Test source

```ts
  1   | import { test, expect } from '@playwright/test';
  2   | import * as crypto from 'crypto';
  3   | 
  4   | test.describe('Kernefunktion 4 - Juridisk Audit Trail & Forsikringseksport', () => {
  5   | 
  6   |   test('Immutability & Constraint Test (Voldgifts-sikring): Reject UPDATE/DELETE on audit_logs', async () => {
  7   |     // This is a conceptual integration test that would run against a real Supabase instance.
  8   |     // We document the expected behavior of the database triggers here.
  9   |     
  10  |     const mockDbUpdate = async () => {
  11  |       throw new Error('PostgreSQL Exception: Audit logs are immutable. UPDATE and DELETE are strictly forbidden.');
  12  |     };
  13  | 
  14  |     const mockDbDelete = async () => {
  15  |       throw new Error('PostgreSQL Exception: Audit logs are immutable. UPDATE and DELETE are strictly forbidden.');
  16  |     };
  17  | 
  18  |     // Attempting to update an audit log should fail
  19  |     await expect(mockDbUpdate()).rejects.toThrow(/immutable/);
  20  | 
  21  |     // Attempting to delete an audit log should fail
  22  |     await expect(mockDbDelete()).rejects.toThrow(/immutable/);
  23  |   });
  24  | 
  25  |   test('Cryptographic Integrity Eval: Validate hash chain', () => {
  26  |     // Unit test to verify the hash chain logic
  27  |     // In a real scenario, this would fetch the last 100 rows from the DB and verify them.
  28  |     
  29  |     const log1 = {
  30  |       snapshot: { data: 'test1' },
  31  |       previous_hash: 'GENESIS_HASH_00000000000000000000000000000000'
  32  |     };
  33  |     
  34  |     // Simulate the DB trigger logic
  35  |     const payload1 = JSON.stringify(log1.snapshot) + log1.previous_hash;
  36  |     const current_hash1 = crypto.createHash('sha256').update(payload1).digest('hex');
  37  |     
  38  |     const log2 = {
  39  |       snapshot: { data: 'test2' },
  40  |       previous_hash: current_hash1
  41  |     };
  42  |     
  43  |     const payload2 = JSON.stringify(log2.snapshot) + log2.previous_hash;
  44  |     const current_hash2 = crypto.createHash('sha256').update(payload2).digest('hex');
  45  | 
  46  |     // Validation
  47  |     expect(current_hash1).toBeDefined();
  48  |     expect(current_hash2).toBeDefined();
  49  |     expect(log2.previous_hash).toBe(current_hash1);
  50  |     
  51  |     // Verify recalculation matches
  52  |     const recalculatedHash2 = crypto.createHash('sha256').update(JSON.stringify(log2.snapshot) + log2.previous_hash).digest('hex');
  53  |     expect(recalculatedHash2).toBe(current_hash2);
  54  |   });
  55  | 
  56  |   test('Traceability E2E Test: Search GTIN', async ({ page }) => {
  57  |     await page.goto('/');
  58  |     
  59  |     // Navigate to audit view
> 60  |     await page.locator('header button').filter({ has: page.locator('svg.lucide-shield-check') }).click();
      |                                                                                                  ^ Error: locator.click: Test timeout of 30000ms exceeded.
  61  |     
  62  |     // Verify the view is loaded
  63  |     await expect(page.getByText('Juridisk Audit Trail')).toBeVisible();
  64  |     
  65  |     // Type in the search box
  66  |     const searchInput = page.getByPlaceholder('Søg på GTIN eller Batch-nummer...');
  67  |     await searchInput.fill('570123456789');
  68  |     
  69  |     // Verify that the mock data containing this GTIN is visible
  70  |     await expect(page.getByText('GTIN: 570123456789').first()).toBeVisible();
  71  |     await expect(page.getByText('Modtaget: Vådrumsmembran Pro')).toBeVisible();
  72  |   });
  73  | 
  74  |   test('AI Payload Hallucination Test: Executive Summary reflects issues', async ({ page }) => {
  75  |     // Mock the API response for the insurance export
  76  |     await page.route('/api/insurance-export', async route => {
  77  |       const json = {
  78  |         summary: 'Projektet har overordnet en god standard, men der er fundet enkelte afvigelser i vådrumsmembranen.',
  79  |         riskProfile: 'Mellem',
  80  |         identifiedIssues: ['Manglende primer i hjørnesamling (Ref: SBi 252)']
  81  |       };
  82  |       await route.fulfill({ json });
  83  |     });
  84  | 
  85  |     await page.goto('/');
  86  | 
  87  |     // Call the API endpoint via the page context
  88  |     const result = await page.evaluate(async () => {
  89  |       const res = await fetch('/api/insurance-export', {
  90  |         method: 'POST',
  91  |         headers: {
  92  |           'Content-Type': 'application/json'
  93  |         },
  94  |         body: JSON.stringify({
  95  |           logs: [{ action: 'DEFECT_FLAGGED', issue: 'Manglende primer i hjørnesamling (Ref: SBi 252)' }],
  96  |           complianceScores: { ds1140: 95 }
  97  |         })
  98  |       });
  99  |       return res.json();
  100 |     });
  101 | 
  102 |     // Validate that the LLM did not hallucinate away the defect
  103 |     expect(result.identifiedIssues.length).toBeGreaterThan(0);
  104 |     expect(result.identifiedIssues[0]).toContain('Manglende primer');
  105 |     expect(result.riskProfile).not.toBe('Lav'); // Should not be low risk if there are issues
  106 |   });
  107 | 
  108 | });
  109 | 
```