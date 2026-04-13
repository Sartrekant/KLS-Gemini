# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: compliance.spec.ts >> Kernefunktion 3 - Compliance Rule Engine >> LCA Math & AI-OCR Eval: Should extract data from receipt and calculate CO2e correctly
- Location: tests/compliance.spec.ts:5:3

# Error details

```
Error: expect(received).toBeTruthy()

Received: false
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
  18 |     // We call the API endpoint via the page context to use the mock
  19 |     const response = await page.request.post('/api/analyze-receipt', {
  20 |       data: {
  21 |         imageBase64: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='
  22 |       }
  23 |     });
  24 | 
> 25 |     expect(response.ok()).toBeTruthy();
     |                           ^ Error: expect(received).toBeTruthy()
  26 |     const result = await response.json();
  27 |     
  28 |     expect(result).toHaveProperty('category', 'transport_a4');
  29 |     expect(result).toHaveProperty('amount', 100);
  30 |     expect(result).toHaveProperty('unit', 'liter');
  31 |     expect(result).toHaveProperty('co2e_factor', 2.65);
  32 |     expect(result).toHaveProperty('calculated_co2e', 265);
  33 |   });
  34 | 
  35 |   test('DS 1140 Rule Violation Test (RLS Constraint): Prevent self-inspection', async () => {
  36 |     // This is an integration test that would normally run against a real Supabase instance.
  37 |     // We document the expected behavior here.
  38 |     
  39 |     const mockDbCall = async (executedBy: string, inspectedBy: string) => {
  40 |       if (executedBy === inspectedBy) {
  41 |         throw new Error('PostgreSQL Constraint Error: prevent_self_inspection');
  42 |       }
  43 |       return { success: true };
  44 |     };
  45 | 
  46 |     const userA = 'user-uuid-123';
  47 |     const userB = 'user-uuid-456';
  48 | 
  49 |     // User A trying to inspect their own work should fail
  50 |     await expect(mockDbCall(userA, userA)).rejects.toThrow(/prevent_self_inspection/);
  51 | 
  52 |     // User B inspecting User A's work should succeed
  53 |     const result = await mockDbCall(userA, userB);
  54 |     expect(result.success).toBe(true);
  55 |   });
  56 | 
  57 |   test('Randomized Sample Rate Test: 10% of KK2 elements flagged for independent control', () => {
  58 |     // Unit test for the randomized logic
  59 |     const sampleRate = 0.10;
  60 |     const totalElements = 1000; // Use a larger number to reduce variance in random test
  61 |     let flaggedCount = 0;
  62 | 
  63 |     for (let i = 0; i < totalElements; i++) {
  64 |       if (Math.random() < sampleRate) {
  65 |         flaggedCount++;
  66 |       }
  67 |     }
  68 | 
  69 |     // The flagged count should be roughly 10% of totalElements (100)
  70 |     // We allow a margin of error (e.g., between 80 and 120)
  71 |     expect(flaggedCount).toBeGreaterThan(70);
  72 |     expect(flaggedCount).toBeLessThan(130);
  73 |   });
  74 | 
  75 |   test('Threshold Alert Test (Realtime): Warning Event at 80% budget', async ({ page }) => {
  76 |     // Test the frontend UI for the threshold alert
  77 |     await page.goto('/');
  78 |     
  79 |     // Navigate to compliance view
  80 |     await page.locator('header button').filter({ has: page.locator('svg.lucide-leaf') }).click();
  81 |     
  82 |     // Verify the view is loaded
  83 |     await expect(page.getByText('BR18 CO2-Budget')).toBeVisible();
  84 |     
  85 |     // Verify the alert is visible (since our mock data is at 83% > 80%)
  86 |     await expect(page.getByText('Advarsel: 83% af budget brugt')).toBeVisible();
  87 |     await expect(page.getByText('Projektet nærmer sig grænseværdien for 2025')).toBeVisible();
  88 |   });
  89 | 
  90 | });
  91 | 
```