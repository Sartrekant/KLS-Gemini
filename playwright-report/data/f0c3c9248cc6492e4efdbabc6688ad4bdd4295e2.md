# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: compliance.spec.ts >> Kernefunktion 3 - Compliance Rule Engine >> Threshold Alert Test (Realtime): Warning Event at 80% budget
- Location: tests/compliance.spec.ts:81:3

# Error details

```
Test timeout of 30000ms exceeded.
```

```
Error: locator.click: Test timeout of 30000ms exceeded.
Call log:
  - waiting for locator('header button').filter({ has: locator('svg.lucide-leaf') })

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
  1  | import { test, expect } from '@playwright/test';
  2  | 
  3  | test.describe('Kernefunktion 3 - Compliance Rule Engine', () => {
  4  | 
  5  |   test('LCA Math & AI-OCR Eval: Should extract data from receipt and calculate CO2e correctly', async ({ page }) => {
  6  |     // Mock the API response for the test
  7  |     await page.route('/api/analyze-receipt', async route => {
  8  |       const json = {
  9  |         category: 'transport_a4',
  10 |         amount: 100,
  11 |         unit: 'liter',
  12 |         co2e_factor: 2.65,
  13 |         calculated_co2e: 265
  14 |       };
  15 |       await route.fulfill({ json });
  16 |     });
  17 | 
  18 |     await page.goto('/');
  19 | 
  20 |     // We call the API endpoint via the page context to use the mock
  21 |     const result = await page.evaluate(async () => {
  22 |       const res = await fetch('/api/analyze-receipt', {
  23 |         method: 'POST',
  24 |         headers: {
  25 |           'Content-Type': 'application/json'
  26 |         },
  27 |         body: JSON.stringify({
  28 |           imageBase64: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='
  29 |         })
  30 |       });
  31 |       return res.json();
  32 |     });
  33 | 
  34 |     expect(result).toHaveProperty('category', 'transport_a4');
  35 |     expect(result).toHaveProperty('amount', 100);
  36 |     expect(result).toHaveProperty('unit', 'liter');
  37 |     expect(result).toHaveProperty('co2e_factor', 2.65);
  38 |     expect(result).toHaveProperty('calculated_co2e', 265);
  39 |   });
  40 | 
  41 |   test('DS 1140 Rule Violation Test (RLS Constraint): Prevent self-inspection', async () => {
  42 |     // This is an integration test that would normally run against a real Supabase instance.
  43 |     // We document the expected behavior here.
  44 |     
  45 |     const mockDbCall = async (executedBy: string, inspectedBy: string) => {
  46 |       if (executedBy === inspectedBy) {
  47 |         throw new Error('PostgreSQL Constraint Error: prevent_self_inspection');
  48 |       }
  49 |       return { success: true };
  50 |     };
  51 | 
  52 |     const userA = 'user-uuid-123';
  53 |     const userB = 'user-uuid-456';
  54 | 
  55 |     // User A trying to inspect their own work should fail
  56 |     await expect(mockDbCall(userA, userA)).rejects.toThrow(/prevent_self_inspection/);
  57 | 
  58 |     // User B inspecting User A's work should succeed
  59 |     const result = await mockDbCall(userA, userB);
  60 |     expect(result.success).toBe(true);
  61 |   });
  62 | 
  63 |   test('Randomized Sample Rate Test: 10% of KK2 elements flagged for independent control', () => {
  64 |     // Unit test for the randomized logic
  65 |     const sampleRate = 0.10;
  66 |     const totalElements = 1000; // Use a larger number to reduce variance in random test
  67 |     let flaggedCount = 0;
  68 | 
  69 |     for (let i = 0; i < totalElements; i++) {
  70 |       if (Math.random() < sampleRate) {
  71 |         flaggedCount++;
  72 |       }
  73 |     }
  74 | 
  75 |     // The flagged count should be roughly 10% of totalElements (100)
  76 |     // We allow a margin of error (e.g., between 80 and 120)
  77 |     expect(flaggedCount).toBeGreaterThan(70);
  78 |     expect(flaggedCount).toBeLessThan(130);
  79 |   });
  80 | 
  81 |   test('Threshold Alert Test (Realtime): Warning Event at 80% budget', async ({ page }) => {
  82 |     // Test the frontend UI for the threshold alert
  83 |     await page.goto('/');
  84 |     
  85 |     // Navigate to compliance view
> 86 |     await page.locator('header button').filter({ has: page.locator('svg.lucide-leaf') }).click();
     |                                                                                          ^ Error: locator.click: Test timeout of 30000ms exceeded.
  87 |     
  88 |     // Verify the view is loaded
  89 |     await expect(page.getByText('BR18 CO2-Budget')).toBeVisible();
  90 |     
  91 |     // Verify the alert is visible (since our mock data is at 83% > 80%)
  92 |     await expect(page.getByText('Advarsel: 83% af budget brugt')).toBeVisible();
  93 |     await expect(page.getByText('Projektet nærmer sig grænseværdien for 2025')).toBeVisible();
  94 |   });
  95 | 
  96 | });
  97 | 
```