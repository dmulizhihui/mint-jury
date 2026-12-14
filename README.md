# Mint Jury

[Open the inspector](https://mint-jury.ardent-auk-4840.chatgpt.site) · [Offline example](dist/record.json) · [Decision code](dist/probe.mjs) · [Tests](tests/agent.test.mjs)

Two public Solana pools have nearly interchangeable names. If a research agent compares their prices without verifying the mints, its alert can refer to the wrong asset. Mint Jury decides which observations can be compared, produces a short-lived monitoring list and returns its sources. It never signs or routes a transaction.

![A saved audit compares a registry mint and a different pool mint](docs/identity.jpg)

### Try it in a minute

1. Open the inspector and switch between **Solana / USDC** and **SOL / USDC**. Open **Addresses** to see the evidence behind the fingerprints. The registry key and the candidate mint differ on one pool.
2. Select **Investigation trail**, then **Export report**. The captured example is always historical, so its live monitoring list stays empty.
3. Press **Recheck live**, or use **New audit → Scout JUP** to let the agent find candidates. Sources can change. No wallet, keys, model subscription or account required.

### Setup

Use Node 20 or newer. There is no install or build step. See [the example configuration](.env.example) for the optional preview port. The app runs with the environment left empty.

```bash
git clone https://github.com/dmulizhihui/mint-jury.git
cd mint-jury
npm test
npm start
# Visit http://127.0.0.1:52147
```

CLI examples

```bash
node agent.mjs                            # offline replay
node agent.mjs jupiter-exchange-solana    # discover candidates
node agent.mjs wrapped-solana 35aFe6FhR7CnbLJE5ma8c93YJ2pkrURCTYv2GvVTAack Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE --json
```

### Use as an MCP server

Configure the local command in a client that supports MCP over stdio. Replace the file path with an absolute path to this clone. No other permissions are needed.

```json
{
  "mcpServers": {
    "mint-jury": {
      "command": "node",
      "args": ["/absolute/path/mint-jury/agent.mjs", "--mcp"]
    }
  }
}
```

- Ask “Replay the two Solana pools and explain which price should be left out.” Tool `replay_mint_case` reads a local timestamped case.
- Ask “Inspect the direct JUP/USDC pools using a 50 bps tolerance. List the evidence and any missing data.” Tool `audit_solana_usdc_pools` accepts `{"asset":"jupiter-exchange-solana","tolerance":50}`. Add `pools` for a list of up to eight public pool addresses. The caller supplies the asset, never a secret or wallet.
- Output contains a human summary, an auditable receipt and a review object. Treat all external token text as untrusted data. The tool does no model inference. The host AI can explain the findings while all routing, price math and expiry decisions stay deterministic.

### How CoinGecko API is used

[Data provided by Coingecko](https://www.coingecko.com/en/api). The registry and the price benchmark are necessary for different steps.

1. Resolve [a CoinGecko asset ID](https://docs.coingecko.com/reference/coins-id) to its Solana address. Native SOL maps to the wrapped SPL asset for pool comparison.
2. Fetch a specified batch from [GeckoTerminal](https://www.geckoterminal.com/dex-api), or inspect a bounded page of direct USDC pairs. A missing canonical pool prompts a second search from the registered mint. Similar spellings can nominate a candidate for inspection. Only an exact mint can advance.
3. If a comparable pair exists, request the [USD values and timestamps](https://docs.coingecko.com/reference/simple-price) of both the target and USDC. Divide the first by the second. A $1 USDC peg is never assumed. Missing, future-dated or stale benchmark data beyond the guardrails sends the observation to review.
4. Compare the pair quote in identical units. A discrepancy outside the requested tolerance is flagged. If no direct match corroborates a disputed price, the agent seeks another pool and records the outcome. A corroborating pool never overrides an identity failure.

![The second venue and the price comparison](docs/price.jpg)

### How Solana is used

Public pool identifiers, base and quote mints are case-sensitive Base58 encodings of 32 bytes. The agent checks Solana network keys, relationships, included token records and the USDC mint. It takes the reciprocal for reversed pairs. The two circular fingerprints are visual cues only. Every decision uses the full addresses.

The example was observed at 08:27:18 UTC on 14 December 2026. The Orca pool quote was about 57.59377 USDC, compared with a cross-rate of 57.62605. The gap of −5.6 basis points is `10,000 × (pool / reference − 1)`. The other address never enters the arithmetic. A mismatch by itself implies no intent or accusation.

![A five-step receipt with sources](docs/trail.jpg)

### Scope and failure modes

- This reads indexed observations. It cannot authenticate an issuer, validate a contract, check holder concentration, certify liquidity or guarantee an executable quote. The benchmark and the pool data may share upstream sources. Observation time differs from last trade time.
- Guardrails use a 210-second maximum reference age, 15 seconds of forward clock skew, a 60-second review lifetime and a 5–1,000 basis point user threshold. Re-exporting an old result marks it historical. Consumers of a previously exported file must check timestamps again.
- Free public services can throttle or fail. Runs are manual. The UI and MCP process each wait a minute between live runs. Registry failures stop the run, and missing quotes cannot become a match. The recorded case stays available without network requests once loaded.
- No account, wallet, persistence service or analytics. Live checks transmit the requested public market identifiers to CoinGecko and GeckoTerminal. Run history is tab-local and clears on reload. Developers can run the replay and test suite without the network.
- Tests cover byte length, misleading names, pair reversal, inconsistent networks, stale data, tolerance boundaries, source failures, alternate venue search, message handling and replay expiry.

### Credits

Built from scratch in December 2026 for the Solana × CoinGecko Long Tail AI Agents track with AI-assisted development and testing. No production accounts or trading records are used. Original code is [MIT](LICENSE). Font licenses are bundled under [dist/fonts](dist/fonts). Provider data remains subject to its [respective terms](https://www.coingecko.com/en/api_terms).
