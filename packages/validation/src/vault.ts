import {
  MAX_VAULT_NAME_LENGTH,
  MAX_VAULT_SYMBOL_LENGTH,
} from '@yieldanchor/constants';
import { z } from 'zod';

import {
  contractIdSchema,
  decimalsSchema,
  positiveBaseUnitAmountSchema,
  stellarAccountIdSchema,
  stellarAddressSchema,
} from './stellar.js';

/**
 * Input schemas for the vault's state-changing entry points.
 *
 * These mirror the contract's own checks so a malformed call fails locally with
 * a useful message instead of costing a simulation round trip and a rejected
 * transaction. They are a convenience, not a security boundary: the contract
 * re-enforces every one of these conditions on-chain.
 */

export const vaultNameSchema = z
  .string()
  .min(1, 'Vault name cannot be empty')
  .max(
    MAX_VAULT_NAME_LENGTH,
    `Vault name cannot exceed ${MAX_VAULT_NAME_LENGTH} characters`,
  );

export const vaultSymbolSchema = z
  .string()
  .min(1, 'Vault symbol cannot be empty')
  .max(
    MAX_VAULT_SYMBOL_LENGTH,
    `Vault symbol cannot exceed ${MAX_VAULT_SYMBOL_LENGTH} characters`,
  );

export const vaultMetadataSchema = z.object({
  name: vaultNameSchema,
  symbol: vaultSymbolSchema,
  decimals: decimalsSchema,
});

/**
 * The 32-byte contract-creation salt, hex-encoded (64 characters).
 *
 * This is the value `create_contract` derived the instance address from, so
 * `initialize` needs the identical bytes to re-derive it. Hex keeps it a
 * plain string across JSON, environment files, and CLI arguments.
 */
export const createContractSaltSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{64}$/, 'Not a 32-byte salt in hex (64 characters)');

/**
 * `initialize(deployer, salt, admin, asset, name, symbol, decimals)`.
 *
 * `deployer` and `salt` must be the pair the instance was created with: the
 * contract re-derives its own address from them and rejects any other pair.
 */
export const initializeVaultInputSchema = vaultMetadataSchema.extend({
  /**
   * The creator the instance's address was derived from. Mirrors the
   * contract's `Address` parameter: an account (`G...`) for a keypair
   * deployment, or a contract (`C...`) when another contract created the
   * instance.
   */
  deployer: stellarAddressSchema,
  salt: createContractSaltSchema,
  admin: stellarAccountIdSchema,
  asset: contractIdSchema,
});

/** `deposit(user, assets)`. */
export const depositInputSchema = z.object({
  vaultId: contractIdSchema,
  user: stellarAccountIdSchema,
  assets: positiveBaseUnitAmountSchema,
});

/** `redeem(user, shares)`. */
export const redeemInputSchema = z.object({
  vaultId: contractIdSchema,
  user: stellarAccountIdSchema,
  shares: positiveBaseUnitAmountSchema,
});

/** `withdraw(user, assets)`. */
export const withdrawInputSchema = z.object({
  vaultId: contractIdSchema,
  user: stellarAccountIdSchema,
  assets: positiveBaseUnitAmountSchema,
});

/** Admin-only calls that change vault control state. */
export const vaultControlInputSchema = z.object({
  vaultId: contractIdSchema,
});

/** A query for a vault's projected events. */
export const vaultEventQuerySchema = z.object({
  vaultId: contractIdSchema,
  limit: z.number().int().min(1).max(200).default(100),
});

/**
 * Caller-facing input types (`z.input`).
 *
 * Amounts are transformed to `bigint` by the schema, so the *parsed* type is
 * `bigint` while the accepted input is a `bigint` or an integer string. These
 * aliases describe what a caller may pass.
 */
export type InitializeVaultInput = z.input<typeof initializeVaultInputSchema>;
export type DepositInput = z.input<typeof depositInputSchema>;
export type RedeemInput = z.input<typeof redeemInputSchema>;
export type WithdrawInput = z.input<typeof withdrawInputSchema>;
export type VaultEventQuery = z.input<typeof vaultEventQuerySchema>;

/** Parsed shapes: what the schemas produce after transformation. */
export type ParsedDepositInput = z.output<typeof depositInputSchema>;
export type ParsedRedeemInput = z.output<typeof redeemInputSchema>;
export type ParsedWithdrawInput = z.output<typeof withdrawInputSchema>;
