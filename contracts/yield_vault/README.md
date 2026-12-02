# YieldAnchor YieldVault — Phase 1

This crate contains the Phase 1 core YieldVault contract.

## Scope

Implemented in this phase:

- One-time initialization with admin, arbitrary underlying token, name, symbol, and decimals.
- Initialization bound to the account that created the contract, so a front-runner cannot install an admin.
- Asset deposits with proportional vault-share minting.
- Share redemption and asset withdrawal.
- Integer-only accounting with checked arithmetic and explicit floor/ceiling rounding.
- Admin pause/unpause controls.
- Soroban address authorization for initialization, user operations, and admin operations.
- Vault state, initialization, pause, balance, conversion, share-price, and liquidity read methods.
- Initialization, deposit, withdrawal, share mint/burn, yield, and pause events.

## Initialization

`initialize` is bound to the account that created the contract:

- The caller passes the `deployer` address and the `salt` the instance was created with.
- The contract derives the address that pair produces and rejects the call when it is not
  this contract's own address, so a `deployer` and `salt` that did not create this contract
  are refused with `BadDeployer`.
- The `deployer` has to authorize the call, and so does the proposed `admin` when that is a
  different account.
- A second call returns `AlreadyInit`, so the admin can never be replaced afterwards.

Without this binding, whoever reaches a freshly created contract first could name themselves
as admin and authorize that choice, taking control of the vault permanently: the admin owns
`pause`/`unpause` and nothing can replace it. Requiring the admin's own signature does not
close that window, because the front-runner signs for the admin it names itself. Requiring
the creator's signature does, because the creator is the only account that can authorize the
setup.

Both deploy scripts therefore pick the salt themselves, create the contract with it, and pass
it to `initialize` together with the deployer address. `deployVaultContract` returns the salt
it used for the same reason.

## Simulated yield warning

The contract includes a deterministic simple-interest simulation at `8.00%` APR, derived only from Soroban ledger timestamps. This is enabled solely to support Phase 1 Testnet development and is exposed through the `simulation` field in `VaultState`.

It is **not** a Treasury Bill integration, RWA integration, oracle, strategy, reserve proof, NAV calculation, or real yield source. Simulated accounting yield does not mint underlying tokens; Testnet redemption tests must explicitly provide any additional token liquidity. Do not deploy this simulation for production funds or mainnet use.

## Accounting model

- `principal` tracks assets deposited through the vault.
- `accrued` tracks crystallized simulated yield.
- `rem` preserves fractional integer yield between accruals.
- `total_assets = principal + accrued` plus pending ledger-time simulation in read-only views.
- Initial deposits mint one share per underlying unit.
- Later deposits use floor rounding: `assets * total_shares / total_assets`.
- Redemptions use floor rounding for assets.
- Asset-targeted withdrawals use ceiling rounding for shares and transfer exactly the requested assets.
- Share price is returned at `1e18` precision.

## Sizing redemptions

`max_redeemable` (TypeScript: `YieldVaultClient.maxRedeemable()`) returns the largest vault-wide share amount that current token liquidity can settle at the current ledger timestamp. It is read-only, includes pending simulated yield, and uses the same floor rounding as `redeem`. Empty, paused, or zero-liquidity vaults return zero; an uninitialized vault still returns `NotInit`.

When liquidity covers all accounted assets, the limit is total share supply. Otherwise the exact upper bound is `ceil((liquidity + 1) * totalShares / totalAssets) - 1`, evaluated using checked arithmetic without an overflowing intermediate product. For example, 100 liquid units with 108 accounted units and 100 shares can settle 93 shares, not merely the 92 obtained by floor-converting liquidity to shares.

Callers must also cap this value by their own share balance. The view does not reserve liquidity or include a guessed delay margin: time, another redemption, or a pause between reading and submission can invalidate the result. Re-simulate before signing and allow for those changes; no future transaction success is guaranteed. Existing deployed contracts need a new deployment to expose this additional view.

## Verification

Run from the repository root:

```bash
cargo fmt --all -- --check
cargo check -p yield_vault
cargo test -p yield_vault
cargo clippy -p yield_vault --all-targets -- -D warnings
```
