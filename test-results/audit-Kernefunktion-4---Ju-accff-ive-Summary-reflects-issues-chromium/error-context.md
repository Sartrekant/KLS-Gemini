# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: audit.spec.ts >> Kernefunktion 4 - Juridisk Audit Trail & Forsikringseksport >> AI Payload Hallucination Test: Executive Summary reflects issues
- Location: tests/audit.spec.ts:75:3

# Error details

```
Error: page.evaluate: TypeError: Failed to execute 'fetch' on 'Window': Failed to parse URL from /api/insurance-export
    at eval (eval at evaluate (:302:30), <anonymous>:2:25)
    at UtilityScript.evaluate (<anonymous>:304:16)
    at UtilityScript.<anonymous> (<anonymous>:1:44)
```