# Operational intelligence pilot (#46)

Phase 1: offline synthetic foundation. No inference or network calls. Run node --test test/operational.test.mjs and node benchmarks/operational/run.mjs after npm ci and the pinned research SDK build.

Protocol: compare identical JSON-compatible values using minified JSON, TOON, SXL and column JSON (explicit columns and rows; irregular collections remain objects). Native type and real inventory experiments are separate pending phases. Report UTF-8, gzip9, cl100k and o200k payload tokens, round-trip fidelity. No inference, memory or latency claims from these measurements. Seeds 42 (development), 314159 and 271828 (reserved evaluation); sizes 1 and 10 units. The largest synthetic workload has 15,700 records. Do not tune on held-out seeds. Current generator is patterned, not representative of actual enterprises.

Provisional decision criteria before inference: 20% input savings vs JSON, 15% lower modeled or actual cost per correct task, at least 5% input savings vs both TOON and column JSON on an important workload, accuracy margin 2 percentage points. No noninferiority claim without a paired sample-size plan; pilot descriptive only. Report all failures. Free calls only; no paid inference. Future retrieval comparison must use equivalent tools and account for all costs. See #46 for remaining phases.
