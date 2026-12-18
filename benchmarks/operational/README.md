# Operational intelligence pilot (#46)

Phase 1: offline synthetic foundation. No inference or network calls. Run node --test test/operational.test.mjs and node benchmarks/operational/run.mjs after npm ci and the pinned research SDK build.

Protocol: compare identical JSON-compatible values using minified JSON, TOON, SXL and column JSON (explicit columns and rows; irregular collections remain objects). Native type and real inventory experiments are separate pending phases. Report UTF-8, gzip9, cl100k and o200k payload tokens, round-trip fidelity. No inference, memory or latency claims from these measurements. Seeds 42 (development), 314159 and 271828 (reserved evaluation); sizes 1 and 10 units. The largest synthetic workload has 15,700 records. Do not tune on held-out seeds. Current generator is patterned, not representative of actual enterprises.

Provisional decision criteria before inference: 20% input savings vs JSON, 15% lower modeled or actual cost per correct task, at least 5% input savings vs both TOON and column JSON on an important workload, accuracy margin 2 percentage points. No noninferiority claim without a paired sample-size plan; pilot descriptive only. Report all failures. Free calls only; no paid inference. Future retrieval comparison must use equivalent tools and account for all costs. See #46 for remaining phases.

## Development inference scoring
Export with `node benchmarks/operational/prompts.mjs > suite.json`. Keep expected answers out of model requests; send only the prompt. Score with `node benchmarks/operational/score.mjs suite.json responses.json`. Response envelope: suiteHash, model, repeats, responses (id = seed/serverId/format, repeat zero-based, status completed or transport-error, output, totalTokens if provider reports it). Strict JSON exact matching; missing trials and transport failures prevent complete-run token-per-correct claims. No inference client or paid calls are enabled. Development seed only; no confirmatory accuracy claims. Randomize paired trial order before external execution and retain model settings and raw outputs.

## Offline retrieval baseline

Run `node benchmarks/operational/retrieval-baseline.mjs` after the pinned SDK build. CI retains the output alongside the full-fixture comparison. Seed 42 only: at each scale, select ten servers at evenly spaced positions, without looking at outcomes. Reserved seeds remain untouched. Compare full JSON and SXL once per fixture, and filtered JSON and SXL for each server using the exact same subset. The subset includes candidate incident statuses and relationship edges; it does not include the computed answer. Verify full round-trip equality and that the ordinary JavaScript investigation yields the same answer after all four decode paths. A fidelity or answer mismatch fails the command.

The report separates raw UTF-8 bytes, gzip level 9 bytes and reference payload tokens for both tokenizers. Compare filtered JSON versus full JSON to isolate filtering, then filtered SXL versus filtered JSON to isolate encoding. The reports omit prompt framing and do not measure retrieval CPU, latency, provider tokens, accuracy or cost. The synthetic fixture is not evidence of production advantage.

### Development baseline snapshot

Seed 42, Node 24.24.0, research SDK pinned at `9d9ffb9158f37a75793d0b58e81ef356cbae946d`. Each row totals ten independent investigation payloads; the full JSON count repeats the same full fixture for each request. Gzip is computed per payload, not across the batch. All four paths per case preserved the expected answer.

| Fixture | Full JSON cl100k | Filtered JSON cl100k | Filtered SXL cl100k | Filtered JSON / SXL gzip bytes |
|---|---:|---:|---:|---:|
| 1,570 records | 390,000 | 2,894 | 2,058 | 3,065 / 2,949 |
| 15,700 records | 4,106,170 | 3,307 | 2,341 | 3,377 / 3,237 |

Retrieval cut JSON payload tokens by over 99% on this highly selective synthetic task. With retrieval fixed, SXL cut reference payload tokens by 28.9–29.8% across both reference tokenizers and both sizes, but gzip size by only 3.8–4.1%. These are descriptive development figures, not model or production results. Next compare JSON and SXL on the same broader workload before spending effort on language changes to support this use case.

### Broader fleet triage

The same report now includes a `fleet` section for each fixture. Identify active servers in a selected region with a change in a half-open time window and an open or pending priority-1 or priority-2 incident. Filter only by region and change window before encoding; keep inactive servers and all candidate incident states and priorities. Six predetermined region/window queries per scale cover narrow, half-day and all-day windows. A direct per-server join in the tests independently checks answers. The benchmark checks round-trip fidelity and answer equality for JSON, SXL, column JSON and TOON on both full and retrieved inputs.

Development snapshot (seed 42, same SDK and Node as above). Totals are over six payloads per fixture; retrieved inputs are identical across formats.

| Records | Full JSON cl100k | Filtered JSON | Filtered SXL | Filtered column JSON | Filtered TOON |
|---|---:|---:|---:|---:|---:|
| 1,570 | 234,000 | 29,071 | 17,557 | 18,793 | 32,947 |
| 15,700 | 2,463,702 | 299,950 | 182,588 | 194,626 | 337,416 |

Filtering by region and window cut JSON payload tokens by about 88%, rather than over 99% for one-server lookups. On the same filtered data, SXL used about 39% fewer reference tokens than JSON and 6–7% fewer than column JSON; TOON used more tokens than ordinary JSON on this fixture. SXL gzip savings versus filtered JSON were about 8%. These remain payload-only measurements on the development fixture; no model accuracy, cost, latency, or general production advantage is established.

### Held-out, JSON-first model pilot

The preregistered run on the `issue-46/heldout-json-first` branch holds the model, question, retrieved records and required JSON answer constant. It uses two previously reserved seeds (314159 and 271828) and four fixed server indexes per seed. Confirm the exact answer on at least 7 of 8 completed plain JSON inputs before attempting the 16 randomized matched column JSON and SXL inputs. The stage gate fails closed on incomplete transport or unverified zero billing. The output reports exact correctness, actual input and completion tokens, total tokens per correct answer and median request latency. Compare the matched formats only with adequate coverage and check the actual served model/provider; mixed routing or cache effects limit attribution. A useful lead requires no fewer correct answers and a material reduction in actual tokens per correct answer against column JSON; this small pilot cannot establish accuracy equivalence, production economics or broad adoption.

Run `node benchmarks/operational/heldout.mjs prepare /tmp/heldout` offline to reproduce the two frozen suites. Only the existing zero-price OpenRouter runner receives prompts (never answer keys) when the guarded one-off workflow is explicitly launched by opening the same-repository trial PR.
