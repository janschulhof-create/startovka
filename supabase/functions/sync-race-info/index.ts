// VYPNUTO 26. 12. 2026: popisy závodů už z termínovky ČAS nepřebíráme, skládáme vlastní z údajů (src/lib/describe.ts).
Deno.serve(() => new Response(JSON.stringify({ ok: false, vypnuto: true }), { status: 410, headers: { 'Content-Type': 'application/json' } }))
